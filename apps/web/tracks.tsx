import { useLocale } from "./i18n";
import { useState, useEffect, useRef, type ReactNode } from "react";
import {
  type Track,
  type Collection,
  type Me,
  type Result,
  type Picked,
} from "@mood/contracts";
import {
  Heart,
  ThumbsUp,
  ThumbsDown,
  Play,
  Pause,
  Plus,
  Check,
} from "lucide-react";
import { Cover } from "./art";
import { api, type Run } from "./api";
import { PreviewClock } from "./player";
export function usePlayer() {
  const clock = useRef(new PreviewClock());
  const [state, set] = useState(clock.current.state);
  useEffect(() => {
    if (state.playing) {
      const timer = setInterval(() => set(clock.current.tick()), 1000);
      return () => clearInterval(timer);
    }
  }, [state.playing, state.id]);
  return {
    state,
    play: (t: Track) => {
      const started = state.id !== t.id || state.elapsed >= 30;
      const next = clock.current.toggle(t.id, t.previewRef);
      set(next);
      return started && next.playing;
    },
  };
}
export type Library = {
  me: Me | null;
  saves: Track[];
  collections: Collection[];
  reload: () => Promise<void>;
  setSaves: (t: Track[]) => void;
  run: Run;
  player: ReturnType<typeof usePlayer>;
  toast: (s: string) => void;
};
export function Votes({
  lib,
  id,
  source,
  mix = false,
}: {
  lib: Library;
  id: string;
  source?: object;
  mix?: boolean;
}) {
  const { tr } = useLocale();
  return (
    <>
      {[1, -1].map((v) => {
        const selected = lib.me?.feedback[id] === v;
        return (
          <button
            className="icon"
            key={v}
            aria-pressed={selected}
            aria-label={v > 0 ? tr("Thumbs up") : tr("Thumbs down")}
            onClick={() =>
              lib.run(async () => {
                await api(
                  "/feedback/" + (mix ? "mix" : "track") + "/" + id,
                  selected ? "DELETE" : "PUT",
                  { vote: v, source },
                );
                await lib.reload();
              })
            }
          >
            {v > 0 ? <ThumbsUp /> : <ThumbsDown />}
          </button>
        );
      })}
    </>
  );
}
function Artwork({ track }: { track: Track }) {
  const { fa } = useLocale();
  const [failed, setFailed] = useState(false);
  const match = /^https:\/\/covers\.invalid\/(\d{2}\.svg)$/.exec(
    track.coverUrl,
  );
  if (!match || failed)
    return <Cover id={track.id} title={track.title} fa={fa} />;
  return (
    <img
      className="cover"
      src={"/covers/" + match[1]}
      alt={fa ? "جلد " + track.title : track.title + " cover"}
      onError={() => setFailed(true)}
    />
  );
}
export function Tracks({
  items,
  lib,
  result,
  extra,
  guest = false,
}: {
  items: Track[];
  lib: Library;
  result?: Result;
  extra?: (t: Track, i: number) => ReactNode;
  guest?: boolean;
}) {
  const { tr, fa, num, generated } = useLocale();
  const [adding, setAdding] = useState(""),
    [name, setName] = useState("");
  const {
    me,
    player: { state, play },
    saves,
    setSaves,
    run,
    toast,
  } = lib;
  const source = result
    ? { mood: result.id, revision: result.revision }
    : undefined;
  const add = async (t: Track, cid?: string) => {
    if (!cid)
      cid = (
        await api("/collections", "POST", {
          name,
          tags: [result?.profile.tags[0] || "calm"],
        })
      ).id;
    await api("/collections/" + cid + "/tracks/" + t.id, "PUT", { source });
    await lib.reload();
    setAdding("");
    setName("");
    toast("Added to collection");
  };
  return (
    <div className="grid">
      {items.map((t, i) => {
        const saved = saves.some((x) => x.id === t.id),
          active = t.id === state.id,
          playing = active && state.playing;
        const pick = t as Picked;
        return (
          <article className="record" key={t.id}>
            <div className="art">
              <Artwork track={t} />
              <button
                className="play"
                aria-label={
                  t.previewRef
                    ? (playing ? tr("Pause ") : tr("Preview ")) + t.title
                    : tr("No preview available")
                }
                disabled={!t.previewRef}
                title={
                  t.previewRef
                    ? tr("Silent demo clock")
                    : tr("No preview available")
                }
                onClick={() => {
                  if (play(t) && me && !guest)
                    void api("/activity", "POST", {
                      track: t.id,
                      source,
                    }).catch(() =>
                      toast("Preview activity could not be saved."),
                    );
                }}
              >
                {playing ? (
                  <Pause fill="currentColor" />
                ) : (
                  <Play fill="currentColor" />
                )}
              </button>
              {me && !guest && (
                <button
                  className="heart"
                  aria-label={
                    (saved ? tr("Remove favorite ") : tr("Save ")) + t.title
                  }
                  aria-pressed={saved}
                  onClick={() =>
                    run(async () => {
                      setSaves(
                        saved
                          ? saves.filter((x) => x.id !== t.id)
                          : [t, ...saves],
                      );
                      try {
                        await api(
                          "/favorites/" + t.id,
                          saved ? "DELETE" : "PUT",
                          saved ? {} : { source },
                        );
                        toast(
                          saved
                            ? "Removed from favorites"
                            : "Saved to favorites",
                        );
                      } catch (e) {
                        setSaves(saves);
                        throw e;
                      }
                    })
                  }
                >
                  <Heart fill={saved ? "currentColor" : "none"} />
                </button>
              )}
            </div>
            {active && (
              <>
                <progress max="30" value={state.elapsed} />
                <small>
                  {tr(state.error) ||
                    (fa
                      ? "پیش‌نمایش بی‌صدا · " +
                        num(state.elapsed) +
                        " از ۳۰ ثانیه"
                      : "Silent preview · " + state.elapsed + " / 30s")}
                </small>
              </>
            )}
            <h3>
              <bdi>{t.title}</bdi>
            </h3>
            <div className="artist">
              <bdi>{t.artist}</bdi>
            </div>
            {!t.previewRef && <small>{tr("No preview available")}</small>}
            {pick.reason && (
              <p className="reason">
                <b>{tr(pick.source)}</b> {generated(pick.reason)}
              </p>
            )}
            {me && !guest && (
              <div className="actions">
                <Votes id={t.id} lib={lib} source={source} />
                <button
                  className="icon push"
                  aria-label={
                    fa
                      ? "افزودن " + t.title + " به مجموعه"
                      : "Add " + t.title + " to collection"
                  }
                  onClick={() => setAdding(adding === t.id ? "" : t.id)}
                >
                  <Plus />
                </button>
              </div>
            )}
            {adding === t.id && (
              <div className="stack add">
                <a href={"/connect?song=" + encodeURIComponent(t.id)}>
                  {tr("Share on Connect")}
                </a>
                {lib.collections
                  .filter((c) => c.moderation !== "deleted")
                  .map((c) => (
                    <button key={c.id} onClick={() => run(() => add(t, c.id))}>
                      <bdi>{c.name}</bdi>
                    </button>
                  ))}
                <input
                  dir="auto"
                  placeholder={tr("New collection")}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
                <button
                  disabled={!name.trim()}
                  onClick={() => run(() => add(t))}
                >
                  <Check /> {tr("Create & add")}
                </button>
              </div>
            )}
            {extra?.(t, i)}
          </article>
        );
      })}
    </div>
  );
}
