/**
 * HTTP security headers sent with every route of the app (see docs/adr/0020-security-headers.md).
 * Built from the Supabase project URL, so the only other origin the app may reach is the configured one.
 */

export type SecurityHeader = { key: string; value: string };

/** The Supabase origins the app may connect to: the REST and Auth API, and the Realtime WebSocket. */
function supabaseOrigins(supabaseUrl: string | undefined): string[] {
  if (!supabaseUrl) return [];
  let url: URL;
  try {
    url = new URL(supabaseUrl);
  } catch {
    return [];
  }
  const socket = url.protocol === "http:" ? "ws:" : "wss:";
  return [url.origin, `${socket}//${url.host}`];
}

export function contentSecurityPolicy(supabaseUrl: string | undefined, isDev: boolean): string {
  const directives: Record<string, string[]> = {
    "default-src": ["'self'"],
    // Next.js writes inline scripts into statically prerendered pages (the React Server Components
    // payload): without a per-request nonce, which would make every page dynamic, they need
    // 'unsafe-inline'. React needs eval in development only.
    "script-src": ["'self'", "'unsafe-inline'", ...(isDev ? ["'unsafe-eval'"] : [])],
    // The creature and the layout set style attributes (sizes, colors, animation delays).
    "style-src": ["'self'", "'unsafe-inline'"],
    "img-src": ["'self'", "data:", "blob:"],
    "font-src": ["'self'"],
    "connect-src": ["'self'", ...supabaseOrigins(supabaseUrl)],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
    "frame-ancestors": ["'none'"],
  };
  return Object.entries(directives)
    .map(([name, sources]) => `${name} ${sources.join(" ")}`)
    .join("; ");
}

export function securityHeaders(supabaseUrl: string | undefined, isDev: boolean): SecurityHeader[] {
  return [
    { key: "Content-Security-Policy", value: contentSecurityPolicy(supabaseUrl, isDev) },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
  ];
}
