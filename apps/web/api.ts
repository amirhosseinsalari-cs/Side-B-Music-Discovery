export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export async function api<T = any>(
  path: string,
  method = "GET",
  body?: unknown,
  key?: string,
): Promise<T> {
  const r = await fetch("/api" + path, {
    method,
    headers: {
      "X-Mood-Request": "1",
      "Content-Type": "application/json",
      ...(key ? { "Idempotency-Key": key } : {}),
    },
    body: method === "GET" ? undefined : JSON.stringify(body ?? {}),
    cache: "no-store",
    signal: AbortSignal.timeout(17000),
  });
  const data = await r.json().catch(() => null);
  if (!r.ok || !data)
    throw new ApiError(
      r.status,
      data?.message || "Unable to connect. Please retry.",
    );
  return data;
}
export type Run = (fn: () => Promise<void>) => void;
