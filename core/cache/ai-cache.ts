import { createHash } from "node:crypto";

export interface AICacheEntry<T> {
  value: T;
  expiresAt: number;
  createdAt: number;
}

export interface AICacheOptions {
  ttlMs?: number;
}

const defaultTtlMs = 10 * 60 * 1000;

export class AICache {
  private readonly store = new Map<string, AICacheEntry<unknown>>();

  createKey(namespace: string, payload: unknown) {
    const hash = createHash("sha256")
      .update(JSON.stringify(payload))
      .digest("hex")
      .slice(0, 24);

    return `${namespace}:${hash}`;
  }

  get<T>(key: string): T | null {
    const entry = this.store.get(key);
    if (!entry) return null;

    if (entry.expiresAt < Date.now()) {
      this.store.delete(key);
      return null;
    }

    return entry.value as T;
  }

  set<T>(key: string, value: T, options: AICacheOptions = {}) {
    const now = Date.now();
    this.store.set(key, {
      value,
      createdAt: now,
      expiresAt: now + (options.ttlMs ?? defaultTtlMs)
    });
    return value;
  }

  async getOrSet<T>(key: string, factory: () => Promise<T> | T, options: AICacheOptions = {}) {
    const cached = this.get<T>(key);
    if (cached !== null) {
      return {
        value: cached,
        hit: true
      };
    }

    const value = await factory();
    this.set(key, value, options);
    return {
      value,
      hit: false
    };
  }

  clear(namespace?: string) {
    if (!namespace) {
      this.store.clear();
      return;
    }

    for (const key of this.store.keys()) {
      if (key.startsWith(`${namespace}:`)) this.store.delete(key);
    }
  }
}

export const aiCache = new AICache();
