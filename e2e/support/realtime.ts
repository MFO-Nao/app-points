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
  /** How many channels the app is listening to now. */
  joined(): number;
};

export async function fakeSupabaseRealtime(page: Page): Promise<FakeRealtime> {
  const sockets = new Set<WebSocketRoute>();
  const channels: Joined[] = [];
  let nextId = 1;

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
      reply({ postgres_changes: filters });
    });
  });

  return {
    insert(record) {
      const data = {
        schema: "public",
        table: "point_events",
        commit_timestamp: new Date().toISOString(),
        type: "INSERT",
        columns: [],
        record,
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
    },
    joined: () => channels.length,
  };
}
