import { useCallback, useEffect, useRef, useState } from "react";
import {
  Bell,
  Bookmark,
  BookmarkCheck,
  MessageCircle,
  Heart,
  Music2,
  CheckCheck,
  ChevronDown,
} from "lucide-react";
import {
  alerts,
  reactions,
  type Counts,
  type Social,
  type Inbox,
  type Person,
  type AlertKind,
  type Song,
} from "@mood/contracts";
import { useLocale } from "./i18n";
import { api, ApiError } from "./api";
import type { Library } from "./tracks";

export function useWords() {
  const i = useLocale();
  return { ...i, say: (en: string, fa: string) => (i.fa ? fa : en) };
}
export function useLive<T>(path: string, every = 0) {
  const [data, set] = useState<T>(),
    [error, fail] = useState("");
  const seq = useRef(0);
  const refresh = useCallback(async () => {
    const current = ++seq.current;
    try {
      const value = await api<T>(path);
      if (seq.current === current) {
        set(value);
        fail("");
      }
    } catch (e) {
      if (current === seq.current) {
        set(undefined);
        fail(
          e instanceof ApiError
            ? e.message
            : "Unable to connect. Please retry.",
        );
      }
    }
  }, [path]);
  useEffect(() => {
    set(undefined);
    if (!path) return;
    void refresh();
    const poll = () => {
      if (!document.hidden) void refresh();
    };
    const timer = every ? setInterval(poll, every) : undefined;
    if (every) document.addEventListener("visibilitychange", poll);
    return () => {
      seq.current++;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", poll);
    };
  }, [path, every, refresh]);
  return { data, error, refresh };
}
export type Network = {
  lib: Library;
  data: Social;
  refresh: () => Promise<void>;
};
export function Avatar({ p }: { p: Person }) {
  return (
    <span className={"avatar tone-" + p.accent}>
      {p.photo ? (
        <img alt="" src={p.photo} />
      ) : (
        <bdi>{Array.from(p.alias)[0]}</bdi>
      )}
      {p.vibe && <span>{p.vibe}</span>}
    </span>
  );
}
export function PersonName({ p }: { p: Person }) {
  return (
    <span className="member">
      <Avatar p={p} />
      <strong>
        <bdi>{p.alias}</bdi>
      </strong>
      {p.pro && <small className="pro-tag">PRO</small>}
    </span>
  );
}
export function SongRow({
  track,
  library,
}: {
  track?: Song;
  library?: Library;
}) {
  const { say } = useWords();
  const [pending, busy] = useState(false);
  if (!track) return null;
  const saved = library?.saves.some((t) => t.id === track.id);
  const label = saved
    ? say("Remove from favorites", "حذف از پسندیده‌ها")
    : say("Save privately", "ذخیرهٔ خصوصی");
  return (
    <div className="song-row">
      <img alt="" src={"/covers/" + track.id.split(":")[1] + ".svg"} />
      <div>
        <strong>
          <bdi>{track.title}</bdi>
        </strong>
        <small>
          <bdi>{track.artist}</bdi>
        </small>
      </div>
      {library && (
        <button
          type="button"
          className="icon push"
          aria-label={label}
          title={label}
          aria-pressed={saved}
          disabled={pending}
          onClick={() => {
            library.run(async () => {
              busy(true);
              try {
                await api("/favorites/" + track.id, saved ? "DELETE" : "PUT");
                await library.reload();
              } finally {
                busy(false);
              }
            });
          }}
        >
          {saved ? <BookmarkCheck /> : <Bookmark />}
        </button>
      )}
    </div>
  );
}
export function SongSelect({
  songs,
  value,
  set,
  label,
}: {
  songs: Song[];
  value: string | null;
  set: (s: string) => void;
  label: string;
}) {
  return (
    <select
      aria-label={label}
      value={value || ""}
      onChange={(e) => set(e.target.value)}
    >
      <option value="">{label}</option>
      {songs.map((t) => (
        <option key={t.id} value={t.id}>
          {t.title} · {t.artist}
        </option>
      ))}
    </select>
  );
}
export function ReactTo({
  lib,
  topic,
  initial,
  refresh,
}: {
  lib: Library;
  topic: string;
  initial?: Counts;
  refresh?: () => Promise<void>;
}) {
  const { say, num } = useWords();
  const [info, set] = useState(initial),
    [open, toggle] = useState(false),
    [pending, busy] = useState(false);
  useEffect(() => {
    set(initial);
  }, [initial, topic]);
  if (!info) return null;
  const total = Object.values(info.counts).reduce((a, b) => a + b, 0);
  const react = (emoji: string) => {
    if (pending) return;
    const symbol = info.mine === emoji ? null : emoji;
    toggle(false);
    lib.run(async () => {
      busy(true);
      try {
        set(await api("/social/react", "PUT", { key: topic, symbol }));
        await refresh?.();
      } finally {
        busy(false);
      }
    });
  };
  return (
    <div className="react-picker">
      <div className="row">
        {info.own ? (
          <small>
            {num(total)} {say("reactions", "واکنش")}
          </small>
        ) : (
          <>
            <button
              className="like"
              disabled={pending}
              aria-label={
                info.mine
                  ? say("Remove reaction", "حذف واکنش")
                  : say("Like selection", "پسندیدن انتخاب")
              }
              aria-pressed={!!info.mine}
              onClick={() => react(info.mine ?? reactions[0])}
            >
              {info.mine || <Heart />}
              {num(total)}
            </button>
            <button
              className="icon"
              aria-expanded={open}
              aria-label={say("Choose reaction", "انتخاب واکنش")}
              onClick={() => toggle(!open)}
            >
              <ChevronDown />
            </button>
          </>
        )}
        {(info.own || !info.mine || Object.keys(info.counts).length > 1) &&
          Object.entries(info.counts).map(([symbol, count]) => (
            <small key={symbol}>
              {symbol} {num(count)}
            </small>
          ))}
      </div>
      {open && (
        <div className="row options">
          {reactions.map((symbol) => (
            <button
              className="emoji"
              onClick={() => react(symbol)}
              key={symbol}
              aria-pressed={symbol === info.mine}
            >
              {symbol}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
export function useSharedLikes(
  lib: Library,
  key: string,
  tracks: { id: string }[],
) {
  const [counts, set] = useState<Record<string, Counts>>({});
  const ids = tracks.map((t) => t.id).join(",");
  useEffect(() => {
    if (!key || !lib.me) return;
    let active = true;
    const load = () =>
      api("/social/reactions", "POST", {
        keys: [
          key,
          ...ids
            .split(",")
            .filter(Boolean)
            .map((id) => key + ":" + id),
        ],
      })
        .then((data) => {
          if (active) set(data);
        })
        .catch(() => {
          if (active) set({});
        });
    void load();
    return () => {
      active = false;
    };
  }, [key, lib.me?.id, ids]);
  return (track?: string) => {
    const target = track ? key + ":" + track : key;
    return counts[target] ? (
      <ReactTo lib={lib} topic={target} initial={counts[target]} />
    ) : null;
  };
}

const words: Record<AlertKind, [string, string]> = {
  like: ["reacted to your selection", "به انتخابت واکنش نشان داد"],
  follow: ["followed you", "تو را دنبال کرد"],
  request: ["sent a chat request", "درخواست گفتگو فرستاد"],
  accept: ["accepted your request", "درخواستت را پذیرفت"],
  message: ["sent you a message", "پیام فرستاد"],
  reply: ["sent a song letter", "نامهٔ موسیقی فرستاد"],
};
const categories: Record<AlertKind, [string, string]> = {
  like: ["Reactions", "واکنش‌ها"],
  follow: ["Followers", "دنبال‌کنندگان"],
  request: ["Chat requests", "درخواست‌های گفتگو"],
  accept: ["Accepted chats", "پذیرش گفتگو"],
  message: ["Messages", "پیام‌ها"],
  reply: ["Song letters", "نامه‌های موسیقی"],
};
export function Notifications({
  lib,
  full = false,
}: {
  lib: Library;
  full?: boolean;
}) {
  const { say, tr, num, date, generated } = useWords();
  const { data, error, refresh } = useLive<Inbox>("/social/alerts", 4500);
  const [open, toggle] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const outside = (e: MouseEvent) => {
      if (!box.current?.contains(e.target as Node)) toggle(false);
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") toggle(false);
    };
    if (open) {
      document.addEventListener("click", outside);
      document.addEventListener("keydown", escape);
    }
    return () => {
      document.removeEventListener("click", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);
  const mark = (event: string | null, href?: string) =>
    lib.run(async () => {
      await api("/social/alerts", "PUT", { event });
      if (href) location.assign(href);
      else {
        await refresh();
        window.dispatchEvent(new Event("sideb-read"));
      }
    });
  useEffect(() => {
    if (full) return;
    window.addEventListener("sideb-read", refresh);
    return () => window.removeEventListener("sideb-read", refresh);
  }, [full, refresh]);
  function prefs(quiet: boolean, muted: AlertKind[]) {
    lib.run(async () => {
      await api("/social/preferences", "PUT", { quiet, muted });
      await refresh();
      window.dispatchEvent(new Event("sideb-read"));
    });
  }
  const panel = (
    <div className={full ? "stack alerts" : "alert-drop stack alerts"}>
      {error && <button onClick={refresh}>{tr("Retry")}</button>}
      {data && (
        <>
          <div className="row">
            <strong>
              {say("Activity", "فعالیت‌ها")} · {num(data.unread)}
            </strong>
            <button
              className="link push"
              disabled={!data.unread}
              onClick={() => mark(null)}
            >
              <CheckCheck />
              {say("Mark all read", "خواندن همه")}
            </button>
          </div>
          {!data.events.length && (
            <p>
              {say(
                "Reactions and chat requests will appear here.",
                "واکنش‌ها و درخواست‌های گفتگو اینجا نمایش داده می‌شوند.",
              )}
            </p>
          )}
          {data.events.slice(0, full ? 100 : 5).map((e) => (
            <div key={e.id} className={"alert-line " + (e.seen ? "" : "fresh")}>
              <button className="alert-main" onClick={() => mark(e.id, e.href)}>
                <span>
                  <bdi>{e.alias}</bdi> {say(...words[e.kind])} {e.symbol}{" "}
                  {e.label && (
                    <bdi>
                      {e.href.startsWith("/m/") ? generated(e.label) : e.label}
                    </bdi>
                  )}
                </span>
                <small>{date(e.updated)}</small>
              </button>
              {!e.seen && (
                <button
                  className="icon"
                  aria-label={say("Mark as read", "خوانده شد")}
                  onClick={() => mark(e.id)}
                >
                  <CheckCheck />
                </button>
              )}
            </div>
          ))}
          {full ? (
            <div className="panel stack">
              <h3>{say("Notification settings", "تنظیمات اعلان‌ها")}</h3>
              <label>
                <input
                  type="checkbox"
                  checked={data.quiet}
                  onChange={() => prefs(!data.quiet, data.muted)}
                />{" "}
                {say(
                  "Do not disturb · pause header badges",
                  "مزاحم نشوید · توقف نشان اعلان‌ها",
                )}
              </label>
              <div className="row">
                {alerts.map((k) => (
                  <label key={k}>
                    <input
                      type="checkbox"
                      checked={!data.muted.includes(k)}
                      onChange={(e) =>
                        prefs(
                          data.quiet,
                          e.target.checked
                            ? data.muted.filter((x) => x !== k)
                            : [...data.muted, k],
                        )
                      }
                    />{" "}
                    {say(...categories[k])}
                  </label>
                ))}
              </div>
            </div>
          ) : (
            <a href="/alerts">
              {say("All notifications & settings", "همهٔ اعلان‌ها و تنظیمات")}
            </a>
          )}
        </>
      )}
    </div>
  );
  if (full) return panel;
  return (
    <div className="row bell" ref={box}>
      <a
        className="icon inbox-link"
        href="/inbox"
        aria-label={say("Messages", "پیام‌ها")}
      >
        <MessageCircle />
        {!!data?.messages && !data.quiet && <span>{num(data.messages)}</span>}
      </a>
      <button
        className="icon"
        aria-label={say("Notifications", "اعلان‌ها")}
        aria-expanded={open}
        onClick={() => toggle(!open)}
      >
        <Bell />
        {!!data?.unread && !data.quiet && <span>{num(data.unread)}</span>}
      </button>
      {open && panel}
    </div>
  );
}
export function Safety({
  person,
  network,
}: {
  person: Person;
  network: Network;
}) {
  const { lib, refresh } = network;
  const { say } = useWords();
  return (
    <details className="safety">
      <summary>{say("Safety", "ایمنی")}</summary>
      <div className="row">
        <button
          onClick={() => {
            const reason = prompt(
              say(
                "What should the moderator review? Only this note and the profile name will be shared.",
                "موضوع گزارش چیست؟ فقط نام پروفایل و این یادداشت برای مدیر ارسال می‌شود.",
              ),
            );
            if (reason?.trim())
              lib.run(async () => {
                await api("/social/report/" + person.id, "POST", { reason });
                lib.toast("Report sent for review");
              });
          }}
        >
          {say("Report", "گزارش")}
        </button>
        <button
          className="danger"
          onClick={() => {
            if (
              confirm(
                say(
                  "Block this listener? This removes the conversation for both of you.",
                  "این کاربر مسدود شود؟ گفتگو برای هر دو نفر پاک می‌شود.",
                ),
              )
            )
              lib.run(async () => {
                await api("/social/block/" + person.id, "PUT", { block: true });
                await refresh();
              });
          }}
        >
          {say("Block", "مسدود کردن")}
        </button>
      </div>
    </details>
  );
}
export function SocialReports({ lib }: { lib: Library }) {
  const { data, refresh } = useLive<
    { id: string; alias: string; reason: string }[]
  >("/admin/social-reports");
  const { say } = useWords();
  if (!data?.length) return null;
  return (
    <section className="stack">
      <h2>{say("Listener reports", "گزارش‌های کاربران")}</h2>
      {data.map((r) => (
        <div className="panel" key={r.id}>
          <strong>{r.alias}</strong>
          <p>{r.reason}</p>
          <button
            onClick={() =>
              lib.run(async () => {
                await api("/admin/social-reports/" + r.id, "PUT");
                await refresh();
              })
            }
          >
            {say("Mark reviewed", "بررسی شد")}
          </button>
        </div>
      ))}
    </section>
  );
}
export function SongBadge({ song }: { song?: Song }) {
  return song ? (
    <span className="song-badge">
      <Music2 />
      <bdi>{song.title}</bdi>
    </span>
  ) : null;
}
