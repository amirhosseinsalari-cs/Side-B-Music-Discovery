import { PGlite } from "@electric-sql/pglite";
import { Pool } from "pg";
import { readFileSync, readdirSync } from "node:fs";
import session from "express-session";
import { pathToFileURL } from "node:url";

type Rows = Record<string, any>[];
type Query = (sql: string, params?: any[]) => Promise<Rows>;
type Transaction = <T>(fn: (q: Query) => Promise<T>) => Promise<T>;
export type Store = { q: Query; tx: Transaction; close: () => Promise<void> };

export async function connect(url = "", dir?: string): Promise<Store> {
  if (!url) {
    const local = new PGlite(dir);
    await local.waitReady;
    return {
      q: async (s, p) => (await local.query(s, p)).rows as Rows,
      tx: (fn) =>
        local.transaction((t) =>
          fn(async (s, p) => (await t.query(s, p)).rows as Rows),
        ),
      close: () => local.close(),
    };
  }
  const pool = new Pool({
    connectionString: url,
    connectionTimeoutMillis: 4000,
  });
  return {
    q: async (s, p) => (await pool.query(s, p)).rows,
    tx: async (fn) => {
      const c = await pool.connect();
      try {
        await c.query("begin");
        const result = await fn(async (s, p) => (await c.query(s, p)).rows);
        await c.query("commit");
        return result;
      } catch (err) {
        await c.query("rollback");
        throw err;
      } finally {
        c.release();
      }
    },
    close: () => pool.end(),
  };
}
export async function migrate(db: Store) {
  await db.tx(async (q) => {
    await q(
      "create table if not exists migrations(name text primary key, applied timestamptz default now())",
    );
    await q("lock table migrations in exclusive mode");
    const dir = new URL("./migrations/", import.meta.url);
    for (const file of readdirSync(dir)
      .filter((f) => f.endsWith(".sql"))
      .sort()) {
      if ((await q("select 1 from migrations where name=$1", [file])).length)
        continue;
      // Migration files contain simple SQL statements only.
      for (const sql of readFileSync(new URL(file, dir), "utf8")
        .split(";")
        .map((s) => s.trim())
        .filter(Boolean))
        await q(sql);
      await q("insert into migrations(name) values($1)", [file]);
    }
  });
}
export const main = (url: string) =>
  process.argv[1] && pathToFileURL(process.argv[1]).href === url;
export class SessionStore extends session.Store {
  constructor(private db: Store) {
    super();
  }
  get(sid: string, cb: (err: any, data?: session.SessionData) => void) {
    this.db
      .q("select data from auth_sessions where sid=$1 and expires>now()", [sid])
      .then((r) => cb(null, r[0]?.data), cb);
  }
  set(sid: string, data: session.SessionData, cb: (err?: any) => void) {
    this.db
      .q(
        "insert into auth_sessions values($1,$2,$3,$4) on conflict(sid) do update set data=excluded.data,expires=excluded.expires",
        [sid, data.uid, JSON.stringify(data), data.cookie.expires],
      )
      .then(() => cb(), cb);
  }
  destroy(sid: string, cb: (err?: any) => void) {
    this.db
      .q("delete from auth_sessions where sid=$1", [sid])
      .then(() => cb(), cb);
  }
}
declare module "express-session" {
  interface SessionData {
    uid?: string;
    cardDraft?: {
      id: string;
      expires: number;
      selection: string;
      copy: { value: { caption: string }; source: string; fallback: boolean };
    };
  }
}
