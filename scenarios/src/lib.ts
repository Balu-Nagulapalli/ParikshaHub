export const URLS = {
  payments: process.env.PAYMENTS_URL ?? 'http://localhost:3001',
  gateway: process.env.GATEWAY_URL ?? 'http://localhost:4001',
};

/** Small seeded PRNG so every run is repeatable from --seed. */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export const int = (r: () => number, lo: number, hi: number) => lo + Math.floor(r() * (hi - lo + 1));

export const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));
export async function http(method: string, url: string, body?: unknown) {
  const res = await fetch(url, { method, headers: { 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body) });
  return { status: res.status, json: await res.json().catch(() => null) as any };
}
export async function waitFor<T>(fn: () => Promise<T | null | false>, timeoutMs: number, what: string): Promise<T> {
  const end = Date.now() + timeoutMs;
  while (Date.now() < end) { const v = await fn(); if (v) return v; await sleep(100); }
  throw new Error(`timed out waiting for ${what}`);
}

export interface Check { name: string; ok: boolean; detail?: string }
export interface Scenario { id: number; title: string; run(seed: number): Promise<Check[]> }
