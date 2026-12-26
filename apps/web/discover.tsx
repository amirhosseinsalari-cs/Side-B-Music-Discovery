import { useEffect, useRef, useState } from "react";
import {
  choices,
  lengthOf,
  type Result,
  type Mood,
  type Card,
  type Delta,
} from "@mood/contracts";
import { ArrowRight, RotateCcw, Sparkles, Send, Copy } from "lucide-react";
import { api } from "./api";
import { Tracks, type Library } from "./tracks";

export function Tags({
  tags,
  change,
}: {
  tags: string[];
  change: (a: string[]) => void;
}) {
  return (
    <div className="row tags">
      {choices.map((t) => (
        <button
          type="button"
          key={t}
          aria-pressed={tags.includes(t)}
          onClick={() =>
            change(
              tags.includes(t) ? tags.filter((k) => k !== t) : [...tags, t],
            )
          }
        >
          {t}
        </button>
      ))}
    </div>
  );
}
export function Share({ path, lib }: { path: string; lib: Library }) {
  return (
    <div className="row">
      <a href={path} target="_blank" rel="noreferrer">
        Open public link ↗
      </a>
      <button
        onClick={() =>
          lib.run(async () => {
            await navigator.clipboard.writeText(location.origin + path);
            lib.toast("Link copied");
          })
        }
      >
        <Copy /> Copy link
      </button>
    </div>
  );
}
export function Notice() {
  return (
    <p className="notice" role="status">
      Simplified matching is active
    </p>
  );
}
export function Discover({ lib, busy }: { lib: Library; busy: boolean }) {
  const [text, setText] = useState(""),
    [tags, setTags] = useState<string[]>([]),
    [emoji, setEmoji] = useState<string[]>([]);
  const [result, setResult] = useState<Result>(),
    [original, setOriginal] = useState<Pick<Mood, "text" | "emoji">>(),
    [message, setMessage] = useState("");
  const [selected, setSelected] = useState<string[]>([]),
    [shareText, setShare] = useState(false),
    [shareEmoji, setEmojiShare] = useState(false),
    [card, setCard] = useState<Card>();
  const [energy, setEnergy] = useState<number>();
  const { run } = lib;
  const count = lengthOf(text.trim());
  const sequence = useRef(0);
  useEffect(() => {
    const id = new URLSearchParams(location.search).get("replay");
    if (id && /^[a-f0-9-]{36}$/.test(id))
      run(async () => {
        const { input } = await api("/history/" + id);
        setText(input.text);
        setTags(input.tags);
        setEmoji(input.emoji);
      });
  }, []);
  function search() {
    const key = crypto.randomUUID(),
      input = { text, tags, emoji };
    const request = ++sequence.current;
    run(async () => {
      const r = await api<Result>("/discovery", "POST", input, key);
      if (sequence.current !== request) return;
      setResult(r);
      setOriginal(input);
      setMessage("");
      setSelected([]);
      setEnergy(undefined);
      setCard(undefined);
      setShare(false);
      setEmojiShare(false);
    });
  }
  function update(control?: Delta, reset = false) {
    if (!result) return;
    const request = ++sequence.current;
    run(async () => {
      const r = await api<Result>(
        "/discovery/" + result.id + (reset ? "/reset" : "/refine"),
        "POST",
        {
          revision: result.revision,
          ...(reset ? {} : control ? { control } : { message }),
        },
      );
      if (request !== sequence.current) return;
      setResult(r);
      setEnergy(undefined);
      if (!r.clarify) {
        setSelected([]);
        setMessage("");
        setCard(undefined);
      }
    });
  }
  const p = result?.profile;
  function makeCard() {
    if (!result) return;
    run(async () => {
      const data = {
        tracks: selected,
        mood: result.id,
        revision: result.revision,
        shareText,
        shareEmoji,
      };
      const draft = await api("/cards/preview", "POST", data);
      const names = draft.items.map(
        (t: { title: string; artist: string }) => t.title + " — " + t.artist,
      );
      const details = [
        draft.source + " · " + draft.caption,
        ...names,
        draft.shared.text,
        draft.shared.emoji?.join(" "),
      ].filter(Boolean);
      if (
        !window.confirm(
          ["Publish to anyone with the link?", ...details].join("\n"),
        )
      )
        return;
      if (
        (shareText || shareEmoji) &&
        !window.confirm("Also make the selected private mood fields public?")
      )
        return;
      const card = await api<Card>("/cards", "POST", {
        ...data,
        draft: draft.draft,
        confirmPrivate: shareText || shareEmoji,
        confirm: true,
      });
      setCard(card);
    });
  }
  return (
    <>
      <div className="eyebrow">Mood search</div>
      <h1>How are you feeling?</h1>
      <form
        className="panel stack"
        onSubmit={(e) => {
          e.preventDefault();
          search();
        }}
      >
        <textarea
          placeholder="Rainy Sunday, a bit nostalgic…"
          aria-label="Describe your mood"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <div className="row">
          <Tags tags={tags} change={setTags} />
          <small className="push">{count} / 300</small>
        </div>
        <div className="row">
          {["🌧️", "🌙", "⚡", "🍂", "😌", "💔", "📚", "☀️"].map((k) => (
            <button
              className="emoji"
              type="button"
              aria-pressed={emoji.includes(k)}
              key={k}
              onClick={() =>
                setEmoji(
                  emoji.includes(k)
                    ? emoji.filter((x) => x !== k)
                    : [...emoji, k],
                )
              }
            >
              {k}
            </button>
          ))}
          <button
            className="primary push"
            disabled={
              busy || count > 300 || (!count && !tags.length && !emoji.length)
            }
          >
            Find music <ArrowRight />
          </button>
        </div>
      </form>
      {result && p && (
        <>
          {result.fallback && <Notice />}
          <div className="section">
            <div>
              <div className="eyebrow">{result.source} · Mood profile</div>
              <h2>{p.tags.join(" + ")}</h2>
              <p>
                {p.genres.join(" · ")} · Energy {Math.round(p.energy * 100)}% ·{" "}
                {p.tempo} tempo · Vocals {p.vocals}{" "}
                {p.yearBefore && " · Before " + p.yearBefore}
              </p>
            </div>
            <button onClick={() => update(undefined, true)}>
              <RotateCcw /> Reset
            </button>
          </div>
          <div className="row controls">
            <button onClick={() => update({ energyDelta: 0.2 })}>
              More upbeat
            </button>
            <button onClick={() => update({ vocals: "reduced" })}>
              Less vocals
            </button>
            <button onClick={() => update({ yearBefore: 2000 })}>
              Older songs
            </button>
            <label>
              Energy{" "}
              <input
                type="range"
                min="0"
                max="1"
                step=".05"
                value={energy ?? p.energy}
                onChange={(e) => setEnergy(+e.target.value)}
                onPointerUp={(e) => update({ energy: +e.currentTarget.value })}
                onKeyUp={(e) => {
                  if (e.key.startsWith("Arrow"))
                    update({ energy: +e.currentTarget.value });
                }}
              />
            </label>
            <label>
              Tempo{" "}
              <select
                value={p.tempo}
                onChange={(e) =>
                  update({ tempo: e.target.value as Delta["tempo"] })
                }
              >
                {["any", "fast", "medium", "slow"].map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </select>
            </label>
            <label>
              New vs. familiar{" "}
              <select
                value={p.familiarity}
                onChange={(e) =>
                  update({
                    familiarity: e.target.value as Delta["familiarity"],
                  })
                }
              >
                {["balanced", "new", "familiar"].map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </select>
            </label>
          </div>
          <p className="muted">
            Vocals and missing tempo or energy values are estimated from tags.
            Older favors releases before 2000.
          </p>
          <p role="status">
            {result.changes} {result.notice} {result.clarify}
          </p>
          {!result.items.length && (
            <p>No matches. Try another mood or reset the filters.</p>
          )}
          <Tracks
            items={result.items}
            result={result}
            lib={lib}
            extra={(t) => (
              <label className="check">
                <input
                  type="checkbox"
                  checked={selected.includes(t.id)}
                  disabled={selected.length === 5 && !selected.includes(t.id)}
                  onChange={(e) =>
                    setSelected(
                      e.target.checked
                        ? [...selected, t.id]
                        : selected.filter((k) => k !== t.id),
                    )
                  }
                />{" "}
                Mood Card
              </label>
            )}
          />
          <form
            className="panel row"
            onSubmit={(e) => {
              e.preventDefault();
              update();
            }}
          >
            <Sparkles />
            <input
              className="grow"
              placeholder="Try “less vocals and older songs”"
              aria-label="Refine results"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
            />
            <button
              disabled={busy || !message.trim() || lengthOf(message) > 300}
              className="primary"
            >
              Refine <Send />
            </button>
          </form>
          {result.clarify && <p>{result.clarify}</p>}
          <div className="panel stack">
            <h2>Mood Card · {selected.length} / 5</h2>
            <p>
              Pick up to five tracks to share with a generated caption. Your
              mood stays private unless you include it.
            </p>
            <strong>
              {selected
                .map((k) => result.items.find((t) => t.id === k)?.title)
                .join(" • ")}
            </strong>
            {original?.text && (
              <label>
                <input
                  type="checkbox"
                  checked={shareText}
                  onChange={(e) => setShare(e.target.checked)}
                />{" "}
                Include “{original.text}”
              </label>
            )}
            {!!original?.emoji.length && (
              <label>
                <input
                  type="checkbox"
                  checked={shareEmoji}
                  onChange={(e) => setEmojiShare(e.target.checked)}
                />{" "}
                Include {original.emoji.join(" ")}
              </label>
            )}
            <button
              className="primary"
              disabled={!selected.length}
              onClick={makeCard}
            >
              Create public card
            </button>
            {card && (
              <>
                <b>
                  {card.provenance} · {card.caption}
                </b>
                {card.provenance === "Template" && <Notice />}
                <Share path={"/m/" + card.token} lib={lib} />
              </>
            )}
          </div>
        </>
      )}
    </>
  );
}
