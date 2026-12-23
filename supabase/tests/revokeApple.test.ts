import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { clientSecret, revokeApple, type RevokeEnv } from "../functions/revoke-apple/revoke.ts";

const PARENT = "apple-parent";
let env: Required<RevokeEnv>;
let publicKey: CryptoKey;

const idToken = (sub: string) => `x.${btoa(JSON.stringify({ sub })).replaceAll("=", "")}.x`;
const json = (status: number, body: unknown) => Response.json(body, { status });

/** Supabase Auth and Apple, answering well unless a test says otherwise. */
const servers = {
  user: () => json(200, { identities: [{ provider: "apple", identity_data: { sub: PARENT } }] }),
  token: () => json(200, { refresh_token: "refresh", id_token: idToken(PARENT) }),
  revoke: () => new Response(null, { status: 200 }),
};
let answers: typeof servers;
let calls: { url: string; init: RequestInit }[];

const fetcher = (async (url: string, init: RequestInit) => {
  calls.push({ url, init });
  if (url.endsWith("/auth/v1/user")) return answers.user();
  return url.endsWith("/auth/token") ? answers.token() : answers.revoke();
}) as typeof fetch;

const ask = (
  body: unknown = { code: "fresh" },
  headers: HeadersInit = { authorization: "Bearer p" },
) =>
  new Request("https://x.test/revoke-apple", {
    method: "POST",
    headers,
    body: typeof body === "string" ? body : JSON.stringify(body),
  });

const outcome = async (request = ask(), settings: RevokeEnv = env) => {
  const response = await revokeApple(request, settings, fetcher);
  return [response.status, await response.json()];
};

const form = (index: number) => Object.fromEntries(calls[index].init.body as URLSearchParams);

beforeAll(async () => {
  const pair = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, [
    "sign",
    "verify",
  ]);
  publicKey = pair.publicKey;
  const der = Buffer.from(await crypto.subtle.exportKey("pkcs8", pair.privateKey));
  const lines = der.toString("base64").replace(/(.{64})/g, "$1\n");
  env = {
    supabaseUrl: "https://project.test",
    supabaseAnonKey: "anon",
    clientId: "app.test",
    teamId: "TEAM",
    keyId: "KEY",
    privateKey: `-----BEGIN PRIVATE KEY-----\n${lines}\n-----END PRIVATE KEY-----`,
  };
});

beforeEach(() => {
  answers = { ...servers };
  calls = [];
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("revoke-apple", () => {
  it("signs a five-minute secret Apple can check", async () => {
    const now = Date.UTC(2026, 11, 23);
    const [head, claims, signature] = (await clientSecret(env, now)).split(".");
    const read = (part: string) => JSON.parse(Buffer.from(part, "base64url").toString());
    expect(read(head)).toEqual({ alg: "ES256", kid: "KEY" });
    expect(read(claims)).toEqual({
      iss: "TEAM",
      iat: now / 1000,
      exp: now / 1000 + 300,
      aud: "https://appleid.apple.com",
      sub: "app.test",
    });
    const valid = await crypto.subtle.verify(
      { name: "ECDSA", hash: "SHA-256" },
      publicKey,
      Buffer.from(signature, "base64url"),
      new TextEncoder().encode(`${head}.${claims}`),
    );
    expect(valid).toBe(true);
  });

  it("accepts a key whose line breaks were written as \\n", async () => {
    const oneLine = { ...env, privateKey: env.privateKey.replaceAll("\n", "\\n") };
    expect((await clientSecret(oneLine)).split(".")).toHaveLength(3);
  });

  it("checks the parent, exchanges the code, then revokes the token", async () => {
    expect(await outcome()).toEqual([200, { revoked: true }]);
    expect(calls.map(({ url }) => url)).toEqual([
      "https://project.test/auth/v1/user",
      "https://appleid.apple.com/auth/token",
      "https://appleid.apple.com/auth/revoke",
    ]);
    expect(calls[0].init.headers).toEqual({ apikey: "anon", authorization: "Bearer p" });
    expect(form(1)).toMatchObject({
      client_id: "app.test",
      grant_type: "authorization_code",
      code: "fresh",
    });
    expect(form(2)).toMatchObject({ token: "refresh", token_type_hint: "refresh_token" });
  });

  it("does nothing without a signed-in parent or a code", async () => {
    expect((await outcome(ask({ code: "fresh" }, {})))[0]).toBe(401);
    for (const body of [{}, { code: "" }, { code: 3 }, "not json", { code: "x".repeat(1_001) }]) {
      expect((await outcome(ask(body)))[0]).toBe(400);
    }
    expect((await outcome(new Request("https://x.test")))[0]).toBe(405);
    expect(calls).toEqual([]);

    answers.user = () => json(403, {});
    expect((await outcome())[0]).toBe(401);
    expect(calls).toHaveLength(1);
  });

  it("never calls Apple without its key", async () => {
    expect(await outcome(ask(), { ...env, privateKey: "" })).toEqual([
      501,
      { error: "not_configured" },
    ]);
    expect(calls).toEqual([]);
  });

  it("leaves another Apple account alone", async () => {
    answers.token = () => json(200, { refresh_token: "r", id_token: idToken("someone-else") });
    expect(await outcome()).toEqual([409, { error: "other_account" }]);
    answers.token = () => json(200, { refresh_token: "r" });
    expect(await outcome()).toEqual([409, { error: "other_account" }]);
    answers.user = () => json(200, { identities: [{ provider: "email" }] });
    expect(await outcome()).toEqual([409, { error: "no_apple_account" }]);
    answers.user = () => json(200, {});
    expect(await outcome()).toEqual([409, { error: "no_apple_account" }]);
    expect(calls.some(({ url }) => url.endsWith("/auth/revoke"))).toBe(false);
  });

  it("tells a refusal from a server that cannot be reached", async () => {
    answers.token = () => json(400, { error: "invalid_grant" });
    expect((await outcome())[0]).toBe(422);
    // Nothing to revoke is no success.
    answers.token = () => json(200, { id_token: idToken(PARENT) });
    expect(await outcome()).toEqual([422, { error: "no_token" }]);
    answers.token = () => json(503, {});
    expect((await outcome())[0]).toBe(502);
    answers.token = servers.token;
    answers.revoke = () => json(400, {});
    expect((await outcome())[0]).toBe(422);
    answers.revoke = () => json(500, {});
    expect((await outcome())[0]).toBe(502);
    answers.revoke = () => {
      throw new TypeError("offline");
    };
    expect((await outcome())[0]).toBe(502);
    answers.user = () => json(500, {});
    expect((await outcome())[0]).toBe(502);
  });

  it("says when the key cannot be read, without writing it to the logs", async () => {
    expect((await outcome(ask(), { ...env, privateKey: "not a key!" }))[0]).toBe(500);
    expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain("not a key");
  });
});
