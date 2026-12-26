import type { Store } from "../../db";
export class Failure extends Error {
  constructor(
    public status: number,
    message: string,
    public retryAfter = 0,
  ) {
    super(message);
  }
}
export function requireThat(
  ok: unknown,
  status = 404,
  message = "This item is unavailable.",
): asserts ok {
  if (!ok) throw new Failure(status, message);
}
export class Limit {
  private slots = new Map<string, number[]>();
  constructor(private limit: number) {}
  take(key: string) {
    const now = Date.now();
    const times = (this.slots.get(key) || []).filter((t) => now - t < 60000);
    if (times.length >= this.limit)
      throw new Failure(
        429,
        "Too many requests. Please wait and retry.",
        Math.ceil((times[0] + 60000 - now) / 1000),
      );
    times.push(now);
    this.slots.set(key, times);
    if (this.slots.size > 1000)
      for (const [k, v] of this.slots)
        if (v.at(-1)! < now - 60000) this.slots.delete(k);
  }
  reset(key: string) {
    this.slots.delete(key);
  }
}
export type Event = {
  service: "catalog" | "model";
  operation: string;
  version?: string;
  duration: number;
  outcome: string;
  status?: number;
  cache?: string;
  tokens?: number;
  validation?: boolean;
  fallback: boolean;
};
export type Log = (e: Event) => Promise<void>;
export function logger(db: Store): Log {
  return async (e) => {
    await db.q(
      "insert into usage_log(service,operation,version,duration,outcome,status,cache,tokens,validation,fallback) values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)",
      [
        e.service,
        e.operation,
        e.version ?? null,
        e.duration,
        e.outcome,
        e.status ?? null,
        e.cache ?? null,
        e.tokens ?? null,
        e.validation ?? null,
        e.fallback,
      ],
    );
  };
}
export const deadline = () => Date.now() + 15000;
export async function bounded<T>(
  f: (signal: AbortSignal) => Promise<T>,
  timeout: number,
  retries: number,
  end: number,
  base: Pick<Event, "service" | "operation" | "version" | "cache">,
  log: Log,
) {
  for (let i = 0; ; i++) {
    const start = Date.now();
    const remaining = Math.min(timeout, end - start);
    if (remaining <= 0) throw new Failure(504, "Request timed out.");
    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(), remaining);
    try {
      const value = await Promise.race([
        f(abort.signal),
        new Promise<never>((_, reject) =>
          abort.signal.addEventListener(
            "abort",
            () => reject(new Failure(504, "Timeout")),
            { once: true },
          ),
        ),
      ]);
      clearTimeout(timer);
      await log({
        ...base,
        cache: i ? undefined : base.cache,
        duration: Date.now() - start,
        status: 200,
        outcome: "ok",
        validation: true,
        fallback: false,
      });
      return value;
    } catch (e) {
      clearTimeout(timer);
      const status = e instanceof Failure ? e.status : 502;
      const wait = Math.max(
        (e instanceof Failure ? e.retryAfter : 0) * 1000,
        60 * 2 ** i + Math.floor(Math.random() * 30),
      );
      const again =
        i < retries &&
        (status === 429 || status >= 500) &&
        Date.now() + wait < end;
      await log({
        ...base,
        duration: Date.now() - start,
        status,
        outcome:
          status === 504 ? "timeout" : status === 502 ? "invalid" : "failure",
        validation: false,
        fallback: !again && base.service === "model",
        cache: i ? undefined : base.cache,
      });
      if (!again) throw e;
      await new Promise((r) => setTimeout(r, wait));
    }
  }
}
