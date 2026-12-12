import { Redis } from "@upstash/redis";
import { createClient } from "redis";

/*
 * The app's database: Redis, either over a connection URL (redis://…, what Vercel's Redis integration adds)
 * or Upstash's REST API. Used for billing records and learners' notes. Server only.
 */
const REDIS_TCP_URL = process.env.KV_REDIS_URL || process.env.REDIS_URL || process.env.KV_URL;
const REST_URL = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const REST_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;

export const redisEnabled = Boolean(REDIS_TCP_URL || (REST_URL && REST_TOKEN));

/** The hash commands the app needs, over whichever Redis is configured. */
export type Store = {
  hsetnx: (key: string, field: string, value: string) => Promise<unknown>;
  hgetall: (key: string) => Promise<Record<string, unknown> | null>;
  hget: (key: string, field: string) => Promise<unknown>;
  hset: (key: string, values: Record<string, string>) => Promise<unknown>;
  hdel: (key: string, fields: string[]) => Promise<unknown>;
  hlen: (key: string) => Promise<number>;
  del: (key: string) => Promise<unknown>;
  sadd: (key: string, member: string) => Promise<unknown>;
  smembers: (key: string) => Promise<string[]>;
  srem: (key: string, member: string) => Promise<unknown>;
  set: (key: string, value: string) => Promise<unknown>;
  get: (key: string) => Promise<string | null>;
  incr: (key: string) => Promise<number>;
  hincrby: (key: string, field: string, by: number) => Promise<unknown>;
  expire: (key: string, seconds: number) => Promise<unknown>;
};

// Reuse one TCP connection per server instance (Fluid Compute keeps instances warm).
const connectTcp = () =>
  createClient({ url: REDIS_TCP_URL })
    .on("error", (e) => console.error("redis:", e))
    .connect();
type TcpClient = Awaited<ReturnType<typeof connectTcp>>;
const g = globalThis as unknown as { __ammaRedis?: Promise<TcpClient> };
function tcp(): Promise<TcpClient> {
  if (!g.__ammaRedis)
    g.__ammaRedis = connectTcp().catch((e) => {
      g.__ammaRedis = undefined; // retry on the next request
      throw e;
    });
  return g.__ammaRedis;
}

function makeStore(): Store {
  if (REDIS_TCP_URL)
    return {
      hsetnx: async (k, f, v) => (await tcp()).hSetNX(k, f, v),
      hgetall: async (k) => (await tcp()).hGetAll(k),
      hget: async (k, f) => (await tcp()).hGet(k, f),
      hset: async (k, v) => (await tcp()).hSet(k, v),
      hdel: async (k, f) => (await tcp()).hDel(k, f),
      hlen: async (k) => Number(await (await tcp()).hLen(k)),
      del: async (k) => (await tcp()).del(k),
      sadd: async (k, m) => (await tcp()).sAdd(k, m),
      smembers: async (k) => (await tcp()).sMembers(k),
      srem: async (k, m) => (await tcp()).sRem(k, m),
      set: async (k, v) => (await tcp()).set(k, v),
      get: async (k) => (await (await tcp()).get(k)) as string | null,
      incr: async (k) => Number(await (await tcp()).incr(k)),
      hincrby: async (k, f, by) => (await tcp()).hIncrBy(k, f, by),
      expire: async (k, s) => (await tcp()).expire(k, s),
    };
  const r = redisEnabled ? new Redis({ url: REST_URL!, token: REST_TOKEN!, automaticDeserialization: false }) : null;
  return {
    hsetnx: (k, f, v) => r!.hsetnx(k, f, v),
    hgetall: (k) => r!.hgetall<Record<string, unknown>>(k),
    hget: (k, f) => r!.hget(k, f),
    hset: (k, v) => r!.hset(k, v),
    hdel: (k, f) => r!.hdel(k, ...f),
    hlen: (k) => r!.hlen(k),
    del: (k) => r!.del(k),
    sadd: (k, m) => r!.sadd(k, m),
    smembers: (k) => r!.smembers(k),
    srem: (k, m) => r!.srem(k, m),
    set: (k, v) => r!.set(k, v),
    get: (k) => r!.get<string>(k),
    incr: (k) => r!.incr(k),
    hincrby: (k, f, by) => r!.hincrby(k, f, by),
    expire: (k, s) => r!.expire(k, s),
  };
}

export const store: Store = makeStore();
