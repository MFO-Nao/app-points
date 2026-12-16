import type { Page, WebSocketRoute } from "@playwright/test";

/**
 * Fake Supabase Realtime: answers the app's channel joins over the WebSocket, then lets a test
 * push a database change, as if the other parent had just given points on their phone.
 * Messages follow the Phoenix protocol of realtime-js 2: [join_ref, ref, topic, event, payload].
 */

type Message = [string | null, string | null, string, string, Record<string, unknown>];

type Joined = { topic: string; joinRef: string | null; ids: number[] };

export type FakeRealtime = {
  /** Sends a new point_events row to every channel the app joined. */
  insert(record: Record<string, unknown>): void;
  /** Announces that a point_events row was deleted (undone). */
  remove(id: string): void;
  /** Cuts the connection, as a change of network does: the app connects again by itself. */
  drop(): Promise<void>;
  /** How many channels the app is listening to now. */
  joined(): number;
  /** When the app last joined a channel (performance.now()), 0 before it does. */
  joinedAt(): number;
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
      channels.push({ topic, joinRef, ids: filters.map((filter) => filter.id) });
      joinedAt = performance.now();
      reply({ postgres_changes: filters });
    });
  });

  /** Sends a change to every channel the app joined; each channel keeps the ones it listens to. */
  function send(type: "INSERT" | "DELETE", change: Record<string, unknown>) {
    const data = {
      schema: "public",
      table: "point_events",
      commit_timestamp: new Date().toISOString(),
      type,
      columns: [],
      ...change,
      errors: null,
    };
    for (const channel of channels) {
      const message = [
        channel.joinRef,
        null,
        channel.topic,
        "postgres_changes",
        { ids: channel.ids, data },
      ];
      for (const ws of sockets) ws.send(JSON.stringify(message));
    }
  }

  return {
    insert: (record) => send("INSERT", { record }),
    // Like Supabase: a deleted row only carries its id.
    remove: (id) => send("DELETE", { old_record: { id } }),
    drop: async () => {
      channels.length = 0;
      const open = [...sockets];
      sockets.clear();
      await Promise.all(open.map((ws) => ws.close({ code: 1012 })));
    },
    joined: () => channels.length,
    joinedAt: () => joinedAt,
  };
}
