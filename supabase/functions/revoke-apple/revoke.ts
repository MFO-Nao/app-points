// Withdraws Éclo from the parent's Apple account before their Éclo account is deleted, as Apple
// requires (ADR 0038). Only web standards here, so the tests run it in Node; index.ts serves it.

const APPLE = "https://appleid.apple.com";
/** Under the 15 s the app waits, for the three calls together. */
const CALL_TIMEOUT_MS = 4_000;

export type RevokeEnv = {
  supabaseUrl?: string;
  supabaseAnonKey?: string;
  /** The app's bundle ID: the authorization code comes from the iPhone app. */
  clientId?: string;
  teamId?: string;
  keyId?: string;
  /** The .p8 key of « Sign in with Apple », as PEM. */
  privateKey?: string;
};

type AppleKey = Required<Pick<RevokeEnv, "clientId" | "teamId" | "keyId" | "privateKey">>;

const answer = (status: number, body: Record<string, unknown>) => Response.json(body, { status });

const base64url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "");

const jsonPart = (value: unknown) => base64url(new TextEncoder().encode(JSON.stringify(value)));

/** The secret Apple asks for: a token signed with our key, good for five minutes. */
export async function clientSecret(key: AppleKey, now: number = Date.now()): Promise<string> {
  const der = atob(key.privateKey.replace(/-----[^-]+-----|\\n|\s/g, ""));
  const signer = await crypto.subtle.importKey(
    "pkcs8",
    Uint8Array.from(der, (char) => char.charCodeAt(0)),
    { name: "ECDSA", namedCurve: "P-256" },
    false,
    ["sign"],
  );
  const iat = Math.floor(now / 1000);
  const head = jsonPart({ alg: "ES256", kid: key.keyId });
  const claims = jsonPart({
    iss: key.teamId,
    iat,
    exp: iat + 300,
    aud: APPLE,
    sub: key.clientId,
  });
  const signature = await crypto.subtle.sign(
    { name: "ECDSA", hash: "SHA-256" },
    signer,
    new TextEncoder().encode(`${head}.${claims}`),
  );
  return `${head}.${claims}.${base64url(new Uint8Array(signature))}`;
}

/** Who an ID token is about. It comes straight from Apple over TLS: no signature to check. */
function subjectOf(idToken: unknown): string | null {
  try {
    const part = String(idToken).split(".")[1].replaceAll("-", "+").replaceAll("_", "/");
    const { sub } = JSON.parse(atob(part));
    return typeof sub === "string" ? sub : null;
  } catch {
    return null;
  }
}

/** The Apple account of the parent calling: undefined when nobody is signed in, null without one. */
async function appleAccountOf(
  authorization: string,
  env: RevokeEnv,
  fetcher: typeof fetch,
): Promise<string | null | undefined> {
  const response = await fetcher(`${env.supabaseUrl}/auth/v1/user`, {
    headers: { apikey: env.supabaseAnonKey ?? "", authorization },
    signal: AbortSignal.timeout(CALL_TIMEOUT_MS),
  });
  if (response.status >= 500) throw new Error("Supabase Auth is not answering");
  if (!response.ok) return undefined;
  const user = await response.json();
  const identities: { provider?: string; identity_data?: { sub?: string } }[] =
    user?.identities ?? [];
  return identities.find(({ provider }) => provider === "apple")?.identity_data?.sub ?? null;
}

/**
 * POST { code }: a fresh authorization code from the iPhone. Answers
 * - 200 once Apple has forgotten Éclo;
 * - 502 when Supabase or Apple cannot be reached: worth another try;
 * - anything else when it cannot be done: the app then deletes the account all the same.
 */
export async function revokeApple(
  request: Request,
  env: RevokeEnv,
  fetcher: typeof fetch = fetch,
): Promise<Response> {
  if (request.method !== "POST") return answer(405, { error: "method_not_allowed" });
  const authorization = request.headers.get("authorization");
  if (!authorization) return answer(401, { error: "not_authenticated" });
  const code = await request
    .json()
    .then((body) => body?.code)
    .catch(() => null);
  if (typeof code !== "string" || code === "" || code.length > 1_000) {
    return answer(400, { error: "no_code" });
  }
  const { clientId, teamId, keyId, privateKey } = env;
  if (!clientId || !teamId || !keyId || !privateKey) {
    console.error("revoke-apple: the Apple key is not set");
    return answer(501, { error: "not_configured" });
  }

  try {
    const account = await appleAccountOf(authorization, env, fetcher);
    if (account === undefined) return answer(401, { error: "not_authenticated" });
    if (account === null) return answer(409, { error: "no_apple_account" });

    const client = {
      client_id: clientId,
      client_secret: await clientSecret({ clientId, teamId, keyId, privateKey }),
    };
    const ask = (path: string, fields: Record<string, string>) =>
      fetcher(`${APPLE}${path}`, {
        method: "POST",
        body: new URLSearchParams({ ...client, ...fields }),
        signal: AbortSignal.timeout(CALL_TIMEOUT_MS),
      });

    const exchanged = await ask("/auth/token", { grant_type: "authorization_code", code });
    if (exchanged.status >= 500) return answer(502, { error: "apple_unreachable" });
    if (!exchanged.ok) {
      console.error("revoke-apple: Apple refused the code", exchanged.status);
      return answer(422, { error: "code_refused" });
    }
    const tokens = await exchanged.json();
    // The iPhone may be signed in with another Apple account than the one linked.
    if (subjectOf(tokens.id_token) !== account) return answer(409, { error: "other_account" });

    if (typeof tokens.refresh_token !== "string" || tokens.refresh_token === "") {
      console.error("revoke-apple: Apple gave no token to revoke");
      return answer(422, { error: "no_token" });
    }

    const revoked = await ask("/auth/revoke", {
      token: tokens.refresh_token,
      token_type_hint: "refresh_token",
    });
    if (revoked.status >= 500) return answer(502, { error: "apple_unreachable" });
    if (!revoked.ok) {
      console.error("revoke-apple: Apple refused to revoke", revoked.status);
      return answer(422, { error: "revoke_refused" });
    }
    return answer(200, { revoked: true });
  } catch (error) {
    // Neither the code nor a token is ever written to the logs.
    console.error("revoke-apple:", error instanceof Error ? error.name : "failed");
    const unreachable = !(error instanceof DOMException) || error.name === "TimeoutError";
    return answer(unreachable ? 502 : 500, { error: unreachable ? "unreachable" : "bad_key" });
  }
}
