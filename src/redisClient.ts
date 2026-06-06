import { createClient, RedisClientType } from "redis";

let client: RedisClientType | null = null;
let isConnected = false;

const REDIS_URL = process.env.REDIS_URL || process.env.REDIS || "redis://localhost:6379";

async function initClient() {
  if (client) return;

  try {
    client = createClient({
      url: REDIS_URL,
      socket: {
        reconnectStrategy: false,
      },
    });

    client.on("error", (err) => {
      isConnected = false;
      console.warn("Redis not connected, bypassing cache...", err?.message || err);
    });

    client.on("ready", () => {
      isConnected = true;
    });

    await client.connect();
    isConnected = true;
  } catch (err: any) {
    client = null;
    isConnected = false;
    console.warn("Redis not connected, bypassing cache...", err?.message || err);
  }
}

// Initialize immediately but don't throw on failure
initClient();

export async function getCache<T = any>(key: string): Promise<T | null> {
  if (!client || !isConnected) return null;
  try {
    const raw = await client.get(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch (err: any) {
    console.warn("Redis not connected, bypassing cache...", err?.message || err);
    return null;
  }
}

export async function setCache(key: string, value: any, ttlSeconds = 3600): Promise<void> {
  if (!client || !isConnected) return;
  try {
    const raw = JSON.stringify(value);
    if (ttlSeconds && ttlSeconds > 0) {
      // set with expire
      await client.setEx(key, ttlSeconds, raw);
    } else {
      await client.set(key, raw);
    }
  } catch (err: any) {
    console.warn("Redis not connected, bypassing cache...", err?.message || err);
  }
}

export async function disconnectRedis(): Promise<void> {
  if (!client) return;
  try {
    await client.quit();
  } catch {
    try {
      await client.disconnect();
    } catch {}
  } finally {
    client = null;
    isConnected = false;
  }
}

export default {
  getCache,
  setCache,
  disconnectRedis,
};
