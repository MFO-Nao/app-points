import { revokeApple } from "./revoke.ts";

// The only server code of the project (ADR 0038), run by Supabase on Deno. Its secrets are set with
// `npx supabase secrets set`, never in the repository.

declare const Deno: {
  env: { get(name: string): string | undefined };
  serve(handler: (request: Request) => Promise<Response>): void;
};

Deno.serve((request) =>
  revokeApple(request, {
    supabaseUrl: Deno.env.get("SUPABASE_URL"),
    supabaseAnonKey: Deno.env.get("SUPABASE_ANON_KEY"),
    clientId: Deno.env.get("APPLE_CLIENT_ID"),
    teamId: Deno.env.get("APPLE_TEAM_ID"),
    keyId: Deno.env.get("APPLE_KEY_ID"),
    privateKey: Deno.env.get("APPLE_PRIVATE_KEY"),
  }),
);
