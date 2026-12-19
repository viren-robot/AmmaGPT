import { randomBytes } from "node:crypto";
import { auth, createMCPClient, type MCPClient, type OAuthClientInformation, type OAuthClientProvider, type OAuthTokens } from "@ai-sdk/mcp";
import type { ToolSet } from "ai";
import { createGuardedFetch } from "guarded-fetch";
import { CONNECTORS, TOOL_SEP, connectorById, type Connector } from "./connectors";
import { redisEnabled, store } from "./redis";

/*
 * Per-learner sign-in to connectors (MCP servers with OAuth), stored in Redis:
 *   conn:<uid>:<id>          hash: tokens, verifier, state, authServer, enabled, connectedAt, needsReconnect
 *   connclient:<id>:<origin> hash: info, dynamic   (one dynamic client registration per connector and site)
 *   connstate:<state>        JSON {uid, id, origin}, 15 minutes: finds the learner and connector on the way back
 */
/** Connectors that can actually be used here (a pre-registered app needs its keys set). */
const isReady = (c: Connector) =>
  (!c.switchEnv || process.env[c.switchEnv] === "1") &&
  (!c.preRegistered || Boolean(process.env[c.preRegistered.idEnv] && process.env[c.preRegistered.secretEnv]));
const READY = CONNECTORS.filter(isReady);
export const connectorsEnabled = redisEnabled && READY.length > 0;

const userKey = (uid: string, id: string) => `conn:${uid}:${id}`;
const clientKey = (id: string, origin: string) => `connclient:${id}:${origin}`;
const stateKey = (state: string) => `connstate:${state}`;
const json = <T>(v: unknown): T | undefined => {
  try {
    return typeof v === "string" && v ? (JSON.parse(v) as T) : undefined;
  } catch {
    return undefined;
  }
};

/** Only for local tests that run MCP servers on this machine; never set in production. */
const TRUSTED = (process.env.CONNECTOR_TRUSTED_ORIGINS ?? "").split(",").filter(Boolean);
/** Network access that refuses private addresses and DNS tricks (servers we didn't write). */
export const guardedFetch = () => createGuardedFetch({ trustedOrigins: TRUSTED });

export const callbackUrl = (origin: string) => `${origin}/api/connectors/callback`;

/** The OAuth client for one learner and one connector. `onRedirect` receives the sign-in page URL. */
function provider(uid: string, c: Connector, origin: string, onRedirect: (url: URL) => void = () => {}): OAuthClientProvider {
  const k = userKey(uid, c.id);
  const ck = clientKey(c.id, origin);
  const allowed = new Set(c.authOrigins ?? [new URL(c.url).origin]);
  const pre = c.preRegistered;
  return {
    get redirectUrl() {
      return callbackUrl(origin);
    },
    get clientMetadata() {
      return {
        client_name: "AmmaGPT",
        client_uri: origin,
        redirect_uris: [callbackUrl(origin)],
        grant_types: ["authorization_code", "refresh_token"],
        response_types: ["code"],
        token_endpoint_auth_method: pre ? "client_secret_post" : "none",
      };
    },
    async clientInformation() {
      if (pre) {
        const id = process.env[pre.idEnv];
        const secret = process.env[pre.secretEnv];
        return id && secret ? ({ client_id: id, client_secret: secret, issuer: pre.issuer } as OAuthClientInformation) : undefined;
      }
      return json<OAuthClientInformation>(await store.hget(ck, "info"));
    },
    async saveClientInformation(info) {
      if (pre) return;
      await store.hset(ck, { info: JSON.stringify(info), dynamic: "1" });
    },
    async isClientInformationDynamicallyRegistered() {
      if (pre) return false;
      return (await store.hget(ck, "dynamic")) === "1";
    },
    async tokens() {
      return json<OAuthTokens>(await store.hget(k, "tokens"));
    },
    async saveTokens(tokens) {
      await store.hset(k, { tokens: JSON.stringify(tokens), connectedAt: String(Date.now()), needsReconnect: "" });
    },
    async saveCodeVerifier(v) {
      await store.hset(k, { verifier: v });
    },
    async codeVerifier() {
      const v = await store.hget(k, "verifier");
      if (typeof v !== "string" || !v) throw new Error("Sign-in expired. Please try connecting again.");
      return v;
    },
    state() {
      return randomBytes(24).toString("base64url");
    },
    async saveState(state) {
      await store.hset(k, { state });
      await store.set(stateKey(state), JSON.stringify({ uid, id: c.id, origin }));
      await store.expire(stateKey(state), 15 * 60);
    },
    async storedState() {
      const s = await store.hget(k, "state");
      return typeof s === "string" && s ? s : undefined;
    },
    async authorizationServerInformation() {
      return json(await store.hget(k, "authServer"));
    },
    async saveAuthorizationServerInformation(info) {
      await store.hset(k, { authServer: JSON.stringify(info) });
    },
    validateAuthorizationServerURL(_server, authServer) {
      const o = new URL(authServer).origin;
      if (!allowed.has(o)) throw new Error(`${c.name} tried to use an unapproved sign-in server (${o}).`);
    },
    async invalidateCredentials(scope) {
      if (scope === "all" || scope === "tokens") await store.hdel(k, ["tokens"]);
      if (scope === "all" || scope === "verifier") await store.hdel(k, ["verifier"]);
      if ((scope === "all" || scope === "client") && !pre) await store.del(ck);
    },
    redirectToAuthorization(url) {
      onRedirect(url);
    },
  };
}

export type ConnectorStatus = { id: string; name: string; icon: string; description: string; connected: boolean; enabled: boolean; needsReconnect: boolean };

/** Every approved connector, with this learner's status. */
export async function listConnectors(uid: string): Promise<ConnectorStatus[]> {
  return Promise.all(
    READY.map(async (c) => {
      const h = (redisEnabled ? await store.hgetall(userKey(uid, c.id)) : null) ?? {};
      const connected = Boolean(h.tokens);
      return { id: c.id, name: c.name, icon: c.icon, description: c.description, connected, enabled: connected && h.enabled === "1", needsReconnect: h.needsReconnect === "1" };
    }),
  );
}

/** Start connecting: returns the sign-in page to send the learner to (or null if already authorised). */
export async function startConnect(uid: string, id: string, origin: string): Promise<string | null> {
  const c = connectorById(id);
  if (!c || !isReady(c)) throw new Error("Unknown connector.");
  let target: URL | null = null;
  const fetch = guardedFetch();
  try {
    const result = await auth(provider(uid, c, origin, (u) => (target = u)), { serverUrl: c.url, scope: c.scopes, fetchFn: fetch });
    if (result === "AUTHORIZED") {
      await store.hset(userKey(uid, id), { enabled: "1", needsReconnect: "" });
      return null;
    }
    if (!target) throw new Error("The connector didn't offer a sign-in page.");
    const page = new URL(target as URL);
    for (const [k, v] of Object.entries(c.authParams ?? {})) page.searchParams.set(k, v);
    return String(page);
  } finally {
    await fetch.close();
  }
}

/** Back from the sign-in page: exchange the code for tokens and switch the connector on. Returns its id. */
export async function finishConnect(uid: string, params: URLSearchParams): Promise<string> {
  const state = params.get("state") ?? "";
  const rec = json<{ uid: string; id: string; origin: string }>(state ? await store.get(stateKey(state)) : null);
  if (!rec) throw new Error("This sign-in link has expired. Please try connecting again.");
  if (rec.uid !== uid) throw new Error("This sign-in was started from a different AmmaGPT account.");
  const c = connectorById(rec.id);
  if (!c) throw new Error("Unknown connector.");
  if (params.get("error")) throw new Error(`${c.name} sign-in was cancelled.`);
  const fetch = guardedFetch();
  try {
    await auth(provider(uid, c, rec.origin), {
      serverUrl: c.url,
      authorizationCode: params.get("code") ?? "",
      scope: c.scopes,
      callbackState: state,
      callbackIssuer: params.get("iss") ?? undefined,
      fetchFn: fetch,
    });
  } finally {
    await fetch.close();
  }
  await store.del(stateKey(state));
  await store.hset(userKey(uid, c.id), { enabled: "1", needsReconnect: "", state: "", verifier: "" });
  return c.id;
}

export async function setEnabled(uid: string, id: string, enabled: boolean) {
  if (!connectorById(id)) throw new Error("Unknown connector.");
  await store.hset(userKey(uid, id), { enabled: enabled ? "1" : "" });
}

/** Forget this learner's sign-in to one connector (or all of them). */
export async function disconnect(uid: string, id?: string) {
  for (const c of id ? CONNECTORS.filter((x) => x.id === id) : CONNECTORS) await store.del(userKey(uid, c.id));
}

/**
 * Tools from the learner's switched-on connectors, named "<connector>__<tool>". A connector that fails or needs
 * signing in again is skipped (and marked) so the chat still works. Call `close()` when the answer is done.
 */
export async function connectorTools(uid: string, origin: string): Promise<{ tools: ToolSet; names: string[]; close: () => Promise<void> }> {
  const empty = { tools: {}, names: [], close: async () => {} };
  if (!connectorsEnabled) return empty;
  const on = (await listConnectors(uid)).filter((s) => s.enabled);
  if (!on.length) return empty;
  const fetch = guardedFetch();
  const clients: MCPClient[] = [];
  const tools: ToolSet = {};
  const names: string[] = [];
  await Promise.all(
    on.map(async (s) => {
      const c = connectorById(s.id)!;
      let reconnect = false;
      try {
        const client = await createMCPClient({
          transport: { type: "http", url: c.url, authProvider: provider(uid, c, origin, () => (reconnect = true)), fetch, redirect: "error" },
        });
        clients.push(client);
        for (const [name, t] of Object.entries(await client.tools())) tools[`${c.id}${TOOL_SEP}${name}`.slice(0, 64)] = t;
        names.push(c.name);
      } catch (e) {
        console.error(`connectors: ${c.id} unavailable`, e);
        if (reconnect || /unauthori[sz]ed|401|invalid_grant/i.test(String(e))) await store.hset(userKey(uid, c.id), { needsReconnect: "1" });
      }
    }),
  );
  return {
    tools,
    names,
    close: async () => {
      await Promise.allSettled(clients.map((x) => x.close()));
      await fetch.close();
    },
  };
}
