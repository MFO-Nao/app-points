import { describe, expect, it } from "vitest";
import { contentSecurityPolicy, securityHeaders } from "./security";

const directive = (policy: string, name: string) =>
  policy
    .split("; ")
    .find((part) => part.startsWith(`${name} `))
    ?.split(" ")
    .slice(1);

describe("contentSecurityPolicy", () => {
  it("lets the app reach only itself and its Supabase project, over HTTPS and WebSocket", () => {
    const policy = contentSecurityPolicy("https://abc.supabase.co", false);
    expect(directive(policy, "connect-src")).toEqual([
      "'self'",
      "https://abc.supabase.co",
      "wss://abc.supabase.co",
    ]);
  });

  it("uses ws: for a local Supabase served over HTTP", () => {
    const policy = contentSecurityPolicy("http://127.0.0.1:54321/", false);
    expect(directive(policy, "connect-src")).toEqual([
      "'self'",
      "http://127.0.0.1:54321",
      "ws://127.0.0.1:54321",
    ]);
  });

  it.each([undefined, "", "not a url"])(
    "allows only the app itself without a valid URL (%s)",
    (url) => {
      expect(directive(contentSecurityPolicy(url, false), "connect-src")).toEqual(["'self'"]);
    },
  );

  it("forbids frames, plugins, other bases and forms sent elsewhere", () => {
    const policy = contentSecurityPolicy("https://abc.supabase.co", false);
    expect(directive(policy, "frame-ancestors")).toEqual(["'none'"]);
    expect(directive(policy, "object-src")).toEqual(["'none'"]);
    expect(directive(policy, "base-uri")).toEqual(["'self'"]);
    expect(directive(policy, "form-action")).toEqual(["'self'"]);
  });

  it("allows eval in development only", () => {
    expect(directive(contentSecurityPolicy(undefined, true), "script-src")).toContain(
      "'unsafe-eval'",
    );
    expect(directive(contentSecurityPolicy(undefined, false), "script-src")).not.toContain(
      "'unsafe-eval'",
    );
  });
});

describe("securityHeaders", () => {
  it("sends the policy with the other protections", () => {
    const headers = Object.fromEntries(
      securityHeaders("https://abc.supabase.co", false).map(({ key, value }) => [key, value]),
    );
    expect(headers["Content-Security-Policy"]).toBe(
      contentSecurityPolicy("https://abc.supabase.co", false),
    );
    expect(headers["X-Frame-Options"]).toBe("DENY");
    expect(headers["X-Content-Type-Options"]).toBe("nosniff");
    expect(headers["Referrer-Policy"]).toBe("strict-origin-when-cross-origin");
    expect(headers["Permissions-Policy"]).toBe(
      "camera=(), microphone=(), geolocation=(), payment=()",
    );
  });
});
