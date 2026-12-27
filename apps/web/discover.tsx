import { useLocale } from "./i18n";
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
  const { tr } = useLocale();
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
          {tr(t)}
        </button>
      ))}
    </div>
  );
}
export function Share({ path, lib }: { path: string; lib: Library }) {
  const { tr } = useLocale();
  return (
    <div className="row">
      <a href={path} target="_blank" rel="noreferrer">
        {tr("Open public link ↗")}
      </a>
      <button
        onClick={() =>
          lib.run(async () => {
            await navigator.clipboard.writeText(location.origin + path);
            lib.toast("Link copied");
          })
        }
      >
        <Copy /> {tr("Copy link")}
      </button>
    </div>
  );
}
export function Notice() {
  const { tr } = useLocale();
  return (
    <p className="notice" role="status">
      {tr("Simplified matching is active")}
    </p>
  );
}
export function Discover({ lib, busy }: { lib: Library; busy: boolean }) {
  const { tr, fa, num, generated, changes } = useLocale();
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
        tr(draft.source) + " · " + generated(draft.caption),
        ...names,
        draft.shared.text,
        draft.shared.emoji?.join(" "),
      ].filter(Boolean);
      if (
        !window.confirm(
          [tr("Publish to anyone with the link?"), ...details].join("\n"),
        )
      )
        return;
      if (
        (shareText || shareEmoji) &&
        !window.confirm(
          tr("Also make the selected private mood fields public?"),
        )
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
      <div className="eyebrow">{tr("Mood search")}</div>
      <h1>{tr("How are you feeling?")}</h1>
      <form
        className="panel stack"
        onSubmit={(e) => {
          e.preventDefault();
          search();
        }}
      >
        <textarea
          dir="auto"
          placeholder={tr("Rainy Sunday, a bit nostalgic…")}
          aria-label={tr("Describe your mood")}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <div className="row">
          <Tags tags={tags} change={setTags} />
          <small className="push">
            <bdi dir="ltr">
              {num(count)} / {num(300)}
            </bdi>
          </small>
        </div>
        <div className="row mood-actions">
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
            {tr("Find music")} <ArrowRight />
          </button>
        </div>
      </form>
      {result && p && (
        <>
          {result.fallback && <Notice />}
          <div className="section">
            <div>
              <div className="eyebrow">
                {tr(result.source)} {tr("· Mood profile")}
              </div>
              <h2>{p.tags.map(tr).join(" + ")}</h2>
              <p>
                {p.genres.map(tr).join(" · ")} · {tr("Energy")}{" "}
                {num(Math.round(p.energy * 100))}
                {fa ? "٪" : "%"} ·{" "}
                {fa
                  ? "تمپوی " + tr(p.tempo) + " · آواز " + tr(p.vocals)
                  : p.tempo + " tempo · Vocals " + p.vocals}
                {p.yearBefore && " · " + tr("Before") + " " + num(p.yearBefore)}
              </p>
            </div>
            <button onClick={() => update(undefined, true)}>
              <RotateCcw /> {tr("Reset")}
            </button>
          </div>
          <div className="row controls">
            <button onClick={() => update({ energyDelta: 0.2 })}>
              {tr("More upbeat")}
            </button>
            <button onClick={() => update({ vocals: "reduced" })}>
              {tr("Less vocals")}
            </button>
            <button onClick={() => update({ yearBefore: 2000 })}>
              {tr("Older songs")}
            </button>
            <label>
              {tr("Energy")}{" "}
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
              {tr("Tempo")}{" "}
              <select
                value={p.tempo}
                onChange={(e) =>
                  update({ tempo: e.target.value as Delta["tempo"] })
                }
              >
                {["any", "fast", "medium", "slow"].map((k) => (
                  <option key={k} value={k}>
                    {tr(k)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {tr("New vs. familiar")}{" "}
              <select
                value={p.familiarity}
                onChange={(e) =>
                  update({
                    familiarity: e.target.value as Delta["familiarity"],
                  })
                }
              >
                {["balanced", "new", "familiar"].map((k) => (
                  <option key={k} value={k}>
                    {tr(k)}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <p className="muted">
            {tr(
              "Vocals and missing tempo or energy values are estimated from tags. Older favors releases before 2000.",
            )}
          </p>
          <p role="status">
            {changes(result.changes)} {tr(result.notice)} {tr(result.clarify)}
          </p>
          {!result.items.length && (
            <p>{tr("No matches. Try another mood or reset the filters.")}</p>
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
                {tr("Mood Card")}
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
              dir="auto"
              placeholder={tr("Try “less vocals and older songs”")}
              aria-label={tr("Refine results")}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
            />
            <button
              disabled={busy || !message.trim() || lengthOf(message) > 300}
              className="primary"
            >
              {tr("Refine")} <Send />
            </button>
          </form>

          <div className="panel stack">
            <h2>
              {tr("Mood Card ·")}{" "}
              <bdi dir="ltr">
                {num(selected.length)} / {num(5)}
              </bdi>
            </h2>
            <p>
              {tr(
                "Pick up to five tracks to share with a generated caption. Your mood stays private unless you include it.",
              )}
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
                {tr("Include")} {fa ? "«" : "“"}
                <bdi>{original.text}</bdi>
                {fa ? "»" : "”"}
              </label>
            )}
            {!!original?.emoji.length && (
              <label>
                <input
                  type="checkbox"
                  checked={shareEmoji}
                  onChange={(e) => setEmojiShare(e.target.checked)}
                />{" "}
                {tr("Include")} {original.emoji.join(" ")}
              </label>
            )}
            <button
              className="primary"
              disabled={!selected.length}
              onClick={makeCard}
            >
              {tr("Create public card")}
            </button>
            {card && (
              <>
                <b>
                  {tr(card.provenance)} · {generated(card.caption)}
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
