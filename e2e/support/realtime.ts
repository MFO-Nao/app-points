import type { Page, WebSocketRoute } from "@playwright/test";

/**
 * Fake Supabase Realtime: answers the app's channel joins over the WebSocket, then lets a test
 * push a database change, as if the other parent had just given points on their phone.
 * Messages follow the Phoenix protocol of realtime-js 2: [join_ref, ref, topic, event, payload].
 */

type Message = [string | null, string | null, string, string, Record<string, unknown>];

/** A change a channel asked for, with the id the server gave it. */
type Filter = { id: number; event: string; table: string };

type Joined = { topic: string; joinRef: string | null; filters: Filter[]; at: number };

/** The tables the app listens to. */
export type RealtimeTable =
  "point_events" | "missions" | "routines" | "routine_ticks" | "meals" | "sleeps";

export type FakeRealtime = {
  /** Sends a new row (of point_events by default) to every channel listening to it. */
  insert(record: Record<string, unknown>, table?: RealtimeTable): void;
  /** Sends a changed row of a table (a mission relaunched). */
  update(record: Record<string, unknown>, table: RealtimeTable): void;
  /** Announces that a row (of point_events by default: undone points) was deleted. */
  remove(id: string, table?: RealtimeTable): void;
  /** Cuts the connection, as a change of network does: the app connects again by itself. */
  drop(): Promise<void>;
  /** How many channels the app is listening to now (of a table, when given). */
  joined(table?: RealtimeTable): number;
  /** When the app last joined a channel (of a table, when given), in performance.now(), 0 before. */
  joinedAt(table?: RealtimeTable): number;
};

export async function fakeSupabaseRealtime(page: Page): Promise<FakeRealtime> {
  const sockets = new Set<WebSocketRoute>();
  const channels: Joined[] = [];
  let nextId = 1;
  let joinedAt = 0;

  await page.routeWebSocket(/\/realtime\/v1\/websocket/, (ws) => {
    sockets.add(ws);
    ws.onClose(() => sockets.delete(ws));
    ws.onMessage((raw) => {
      const [joinRef, ref, topic, event, payload] = JSON.parse(String(raw)) as Message;
      const reply = (response: Record<string, unknown> = {}) =>
        ws.send(JSON.stringify([joinRef, ref, topic, "phx_reply", { status: "ok", response }]));
      if (event === "phx_leave") {
        const index = channels.findIndex((channel) => channel.topic === topic);
        if (index >= 0) channels.splice(index, 1);
      }
      if (event !== "phx_join") return reply();
      // The server gives each requested filter an id; changes are then sent with those ids.
      const config = payload.config as { postgres_changes?: Record<string, unknown>[] };
      const filters = (config.postgres_changes ?? []).map((filter) => ({
        ...filter,
        id: nextId++,
      }));
      joinedAt = performance.now();
      channels.push({ topic, joinRef, filters: filters as unknown as Filter[], at: joinedAt });
      reply({ postgres_changes: filters });
    });
  });

  /** Sends a change to every channel listening to it, with the ids of its matching filters. */
  function send(
    type: "INSERT" | "UPDATE" | "DELETE",
    table: RealtimeTable,
    change: Record<string, unknown>,
  ) {
    const data = {
      schema: "public",
      table,
      commit_timestamp: new Date().toISOString(),
      type,
      columns: [],
      ...change,
      errors: null,
    };
    for (const channel of channels) {
      const ids = channel.filters
        .filter((filter) => filter.table === table && [type, "*"].includes(filter.event))
        .map((filter) => filter.id);
      if (ids.length === 0) continue;
      const message = [channel.joinRef, null, channel.topic, "postgres_changes", { ids, data }];
      for (const ws of sockets) ws.send(JSON.stringify(message));
    }
  }

  return {
    insert: (record, table = "point_events") => send("INSERT", table, { record }),
    update: (record, table) => send("UPDATE", table, { record }),
    // Like Supabase: a deleted row only carries its id.
    remove: (id, table = "point_events") => send("DELETE", table, { old_record: { id } }),
    drop: async () => {
      channels.length = 0;
      const open = [...sockets];
      sockets.clear();
      await Promise.all(open.map((ws) => ws.close({ code: 1012 })));
    },
    joined: (table) =>
      table
        ? channels.filter((channel) => channel.filters.some((filter) => filter.table === table))
            .length
        : channels.length,
    joinedAt: (table) =>
      table
        ? Math.max(
            0,
            ...channels
              .filter((channel) => channel.filters.some((filter) => filter.table === table))
              .map((channel) => channel.at),
          )
        : joinedAt,
  };
}
