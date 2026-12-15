import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { z } from "./zod";
import { fetchWithTimeout } from "./fetchWithTimeout";

const envSchema = z.object({
  url: z.url({ message: "NEXT_PUBLIC_SUPABASE_URL must be the project URL (see .env.example)" }),
  anonKey: z.string().min(1, "NEXT_PUBLIC_SUPABASE_ANON_KEY is missing (see .env.example)"),
});

let client: SupabaseClient | null = null;

/**
 * Browser Supabase client, created on first use. Only the public anon key is used:
 * data access is limited by row level security, never by hiding the key.
 */
export function getSupabase(): SupabaseClient {
  if (client) return client;
  // Literal process.env reads, so Next.js inlines them in the browser bundle.
  const env = envSchema.parse({
    url: process.env.NEXT_PUBLIC_SUPABASE_URL,
    anonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  });
  client = createClient(env.url, env.anonKey, {
    // Every request, the session refresh included, gives up after a while instead of hanging.
    global: { fetch: fetchWithTimeout() },
    auth: {
      // Keep the session in the installed app's storage and refresh it in the background.
      persistSession: true,
      autoRefreshToken: true,
      // Codes are typed in the app: there is no magic link to read from the URL.
      detectSessionInUrl: false,
    },
  });
  return client;
}
