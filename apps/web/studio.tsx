import { useLocale, LanguageSwitch } from "./i18n";
import { useEffect, useState, useRef } from "react";
import {
  ArrowRight,
  Disc3,
  LogOut,
  UserRound,
  Compass,
  Heart,
  LibraryBig,
  History as HistoryIcon,
  Radio,
  Shield,
  Users,
  Sparkles,
} from "lucide-react";
import type { Card, Collection, Me, Mix, Track, Social } from "@mood/contracts";
import { Notifications, useLive, useSharedLikes } from "./social-tools";
import { Connect, MusicProfile } from "./connect";
import { Messages } from "./inbox";
import { Yours, Finale } from "./yours";
import { Brand, Sleeve } from "./art";
import { api, ApiError, type Run } from "./api";
import { Discover, Notice } from "./discover";
import {
  Admin,
  Collections,
  History,
  Profile,
  PublicCollection,
} from "./library";
import { Tracks, usePlayer, Votes, type Library } from "./tracks";

function SignIn({
  run,
  done,
  busy,
}: {
  run: Run;
  done: () => Promise<void>;
  busy: boolean;
}) {
  const { tr } = useLocale();
  const [email, setEmail] = useState(""),
    [password, setPassword] = useState(""),
    [register, set] = useState(false);
  function go(demo = false) {
    run(async () => {
      const data = demo
        ? { email: "listener@demo.test", password: "listen-local" }
        : { email, password };
      if (register && !demo) await api("/auth/register", "POST", data);
      await api("/auth/login", "POST", data);
      await done();
    });
  }
  return (
    <div className="entry">
      <div className="intro">
        <div className="eyebrow">
          <span className="line" /> {tr("Music discovery")}
        </div>
        <h1>
          {tr("Find your")}
          <br />
          <em>{tr("frequency.")}</em>
        </h1>
        <p>
          {tr(
            "Describe a feeling. Discover a mix. Keep the tracks that stay with you.",
          )}
        </p>
        <Sleeve />
      </div>
      <div className="login">
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            go();
          }}
        >
          <div className="eyebrow">{tr("Your library")}</div>
          <h2>{register ? tr("Create account") : tr("Welcome back")}</h2>
          <label>
            {tr("Email")}
            <input
              required
              type="email"
              dir="ltr"
              placeholder="you@example.com"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          <label>
            {tr("Password")}
            <input
              required
              type="password"
              minLength={8}
              maxLength={128}
              placeholder={tr("At least 8 characters")}
              autoComplete={register ? "new-password" : "current-password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
          <button disabled={busy} className="primary">
            {register ? tr("Create account") : tr("Sign in")} <ArrowRight />
          </button>
          <div className="center">
            {register ? tr("Already a member?") : tr("New to Side B?")}{" "}
            <button
              className="link"
              type="button"
              onClick={() => set(!register)}
            >
              {register ? tr("Sign in") : tr("Create account")}
            </button>
          </div>
          <div className="divider">{tr("or")}</div>
          <button
            type="button"
            disabled={busy}
            className="demo"
            onClick={() => go(true)}
          >
            <Disc3 /> {tr("Try the listener demo")}
          </button>
          <small className="center">
            {tr("Sample tracks · Mock AI · Silent previews")}
          </small>
        </form>
      </div>
    </div>
  );
}
const nav = [
  ["home", "Home", Disc3],
  ["discover", "Discover", Compass],
  ["yours", "Make it yours", Sparkles],
  ["connect", "Connect", Users],
  ["favorites", "Favorites", Heart],
  ["collections", "Collections", LibraryBig],
  ["history", "History", HistoryIcon],
  ["following", "Following", Radio],
  ["profile", "Profile", UserRound],
  ["admin", "Admin", Shield],
] as const;
export function Studio({
  page,
  token,
  status,
}: {
  page: string;
  token: string;
  status: number;
}) {
  const { tr, generated } = useLocale();
  const [me, user] = useState<Me | null>(null),
    [collections, sets] = useState<Collection[]>([]),
    [saves, setSaves] = useState<Track[]>([]),
    [following, follows] = useState<Collection[]>([]);
  const [mix, setMix] = useState<Mix>(),
    [publicSet, share] = useState<Collection>(),
    [card, show] = useState<Card>();
  const [ready, setReady] = useState(false),
    [count, busy] = useState(0),
    [success, toast] = useState(""),
    [error, fail] = useState("");
  const retry = useRef<() => Promise<void>>(async () => {});
  const player = usePlayer();
  useEffect(() => {
    if (success) {
      const timer = setTimeout(() => toast(""), 2600);
      return () => clearTimeout(timer);
    }
  }, [success]);
  const run: Run = async (fn) => {
    busy((n) => n + 1);
    fail("");
    toast("");
    try {
      await fn();
    } catch (e) {
      retry.current = fn;
      fail(
        e instanceof ApiError
          ? e.message
          : "Connection interrupted. Try again.",
      );
    } finally {
      busy((n) => n - 1);
    }
  };
  const reload = async () => {
    const [u, s, c, f] = await Promise.all([
      api("/me"),
      api("/favorites"),
      api("/collections"),
      api("/following"),
    ]);
    user(u);
    setSaves(s);
    sets(c);
    follows(f);
  };
  const shared = page === "c" || page === "m";
  const init = async () => {
    try {
      if (page === "c") share(await api("/public/collections/" + token));
      if (page === "m") show(await api("/public/cards/" + token));
      try {
        await reload();
      } catch (e) {
        if (e instanceof ApiError && e.status === 401) {
          user(null);
          return;
        }
        throw e;
      }
      if (page === "home") setMix(await api("/mix/today"));
    } finally {
      setReady(true);
    }
  };
  useEffect(() => {
    if (status === 200) run(init);
  }, []);
  const lib = {
    run,
    me,
    saves,
    setSaves,
    collections,
    reload,
    player,
    toast,
  } satisfies Library;
  const socialPage = ["connect", "inbox", "profile"].includes(page);
  const {
    data,
    error: networkError,
    refresh,
  } = useLive<Social>(
    me && socialPage ? "/social" : "",
    page === "inbox" ? 4000 : page === "connect" ? 12000 : 0,
  );
  const network = data ? { data, lib, refresh } : null;
  const cardLikes = useSharedLikes(
    lib,
    card ? "card:" + token : "",
    card?.items ?? [],
  );
  return (
    <>
      <header>
        <Brand />
        {me && (
          <nav>
            {nav
              .filter(([path]) => path !== "admin" || me.admin)
              .map(([path, title, Icon]) => (
                <a
                  key={path}
                  aria-current={page === path ? "page" : undefined}
                  href={path === "home" ? "/" : "/" + path}
                >
                  <Icon />
                  {tr(title)}
                </a>
              ))}
          </nav>
        )}
        <div className="row">
          {me && <Notifications lib={lib} />}
          <LanguageSwitch />
          <span className="badge">{tr("Local demo")}</span>
          {me && (
            <button
              className="icon"
              aria-label={tr("Sign out")}
              onClick={() =>
                run(async () => {
                  await api("/auth/logout", "POST");
                  location.assign("/");
                })
              }
            >
              <LogOut />
            </button>
          )}
        </div>
      </header>
      {count > 0 && (
        <div role="status" className="toast">
          {tr("Loading…")}
        </div>
      )}
      {error && (
        <div role="alert" className="toast error">
          {tr(error)}{" "}
          <button onClick={() => run(retry.current)}>{tr("Retry")}</button>
          <button aria-label={tr("Dismiss")} onClick={() => fail("")}>
            ×
          </button>
        </div>
      )}
      {success && (
        <div role="status" className="toast">
          {tr(success)}
        </div>
      )}
      {status !== 200 ? (
        <main>
          <h1>
            {status === 403
              ? tr("Admin access required")
              : status === 404
                ? tr("This link is unavailable")
                : tr("Unable to open this page")}
          </h1>
          <a href="/">{tr("Return home")}</a> · <a href="">{tr("Retry")}</a>
        </main>
      ) : !ready ? (
        <main>{tr("Opening Side B…")}</main>
      ) : !me && !shared ? (
        <SignIn run={run} busy={!!count} done={init} />
      ) : (
        <main aria-busy={!!count}>
          {!shared && page !== "home" && page !== "discover" && (
            <h1>
              {tr(
                page === "inbox"
                  ? "Messages"
                  : page === "alerts"
                    ? "Notifications"
                    : nav.find(([p]) => p === page)?.[1],
              )}
            </h1>
          )}
          {socialPage &&
            !network &&
            (networkError ? (
              <button onClick={refresh}>
                {tr(networkError)} · {tr("Retry")}
              </button>
            ) : (
              <p>{tr("Loading…")}</p>
            ))}
          {network && page === "connect" && <Connect network={network} />}
          {page === "yours" && <Yours lib={lib} />}
          {network && page === "inbox" && <Messages network={network} />}
          {network && page === "profile" && <MusicProfile network={network} />}
          {page === "alerts" && <Notifications lib={lib} full />}
          {page === "home" && (
            <>
              <section className="hero">
                <div>
                  <div className="eyebrow">{tr("Mood radio / 07")}</div>
                  <h1>{tr("What’s your mood?")}</h1>
                  <p>{tr("Start with a feeling, a few tags or an emoji.")}</p>
                  <a className="primary" href="/discover">
                    {tr("Describe a mood")} <ArrowRight />
                  </a>
                </div>
                <Sleeve />
              </section>
              {mix && (
                <>
                  <div className="section">
                    <div>
                      <div className="eyebrow">
                        {tr("Your daily mix ·")} {tr(mix.copySource)}
                      </div>
                      <h2>{generated(mix.title)}</h2>
                      <p>{generated(mix.summary)}</p>
                    </div>
                    {!!mix.items.length && (
                      <div className="row">
                        <Votes mix id={mix.id} lib={lib} />
                      </div>
                    )}
                  </div>
                  {mix.fallback && <Notice />}
                  {!mix.items.length && (
                    <p>
                      {tr("No daily picks yet.")}{" "}
                      <a href="/">{tr("Retry mix")}</a>
                    </p>
                  )}
                  <Tracks items={mix.items} lib={lib} />
                </>
              )}
            </>
          )}
          {page === "discover" && <Discover lib={lib} busy={!!count} />}
          {page === "favorites" &&
            (saves.length ? (
              <Tracks items={saves} lib={lib} />
            ) : (
              <p>
                {tr("No saved tracks yet.")}{" "}
                <a href="/discover">{tr("Describe a mood")}</a>{" "}
                {tr("to find some.")}
              </p>
            ))}
          {page === "collections" && <Collections lib={lib} />}
          {page === "history" && <History lib={lib} />}
          {page === "profile" && <Profile lib={lib} />}
          {page === "following" &&
            (following.length ? (
              following.map((c) => (
                <PublicCollection key={c.id} c={c} following lib={lib} />
              ))
            ) : (
              <p>
                {tr("Open a shared collection to follow it.")}{" "}
                <a href="/discover">{tr("Explore music")}</a>
              </p>
            ))}
          {page === "admin" && me?.admin && <Admin lib={lib} />}
          {publicSet && (
            <PublicCollection
              c={publicSet}
              token={token}
              lib={lib}
              following={following.some((c) => c.id === publicSet.id)}
            />
          )}
          {card && (
            <>
              {card.provenance === "Template" && <Notice />}
              <div className="eyebrow">
                {tr("Mood Card ·")} {tr(card.provenance)}
              </div>
              <h1>{generated(card.caption)}</h1>
              <p>
                <bdi>{card.shared.text}</bdi> {card.shared.emoji?.join(" ")}
              </p>
              {cardLikes()}
              {me && card.items.length === 4 && (
                <Finale
                  lib={lib}
                  token={token}
                  existing={card.items.map((t) => t.id)}
                />
              )}
              <Tracks
                lib={lib}
                items={card.items}
                guest
                extra={(t) => cardLikes(t.id)}
              />
            </>
          )}
        </main>
      )}
      {(me || shared) && (
        <footer>
          {tr(
            "Side B / Local demo · Fictional catalog · Mock AI · Silent 30-second preview clock",
          )}
        </footer>
      )}
    </>
  );
}
