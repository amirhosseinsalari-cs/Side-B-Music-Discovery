import { useState } from "react";
import {
  type LabData,
  type Feeling,
  type Track,
  feeling,
  modes,
  journey,
  palette,
} from "@mood/contracts";
import { Download, Disc3, LockKeyhole, ArrowRight } from "lucide-react";
import { api } from "./api";
import { Share } from "./discover";
import { SongRow, SongSelect, useLive, useWords } from "./social-tools";
import type { Library } from "./tracks";
const base = "/social/lab";
const colors = [
  "#69b9aa",
  "#ed996a",
  "#ff592d",
  "#7684d5",
  "#a5bb72",
  "#ffcd66",
  "#c0a4ef",
  "#ff99ae",
];
const color = (s: string) => colors[modes.indexOf(feeling(s))];
function vinyl(start: Feeling, end: Feeling, tracks: Track[]) {
  const energy =
    tracks.reduce((sum, t) => sum + (t.energy ?? 0.5), 0) /
    Math.max(1, tracks.length);
  const grooves = Array.from(
    { length: 9 + Math.round(energy * 29) },
    (_, i) =>
      `<circle cx="180" cy="180" r="${68 + i * 2.55}" stroke="#faf7d7" fill="none" opacity=".22"/>`,
  ).join("");
  const grain =
    start === "nostalgic" || end === "nostalgic"
      ? '<filter id="grain"><feTurbulence baseFrequency=".7" numOctaves="3" stitchTiles="stitch"/></filter><rect width="360" height="360" filter="url(#grain)" opacity=".22"/>'
      : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 360" width="360" height="360"><defs><linearGradient id="s" x1="0" x2="1" y1="0" y2="1"><stop stop-color="${color(start)}"/><stop offset="1" stop-color="${color(end)}"/></linearGradient></defs><rect width="360" height="360" fill="url(#s)"/><circle cx="180" cy="180" r="164" fill="#172e2c"/>${grooves}<circle cx="180" cy="180" r="60" fill="url(#s)"/><path d="M125 180 Q152 ${start === "calm" || end === "calm" ? 151 : 105} 180 180 T235 180" fill="none" stroke="#193331" stroke-width="4"/><circle cx="180" cy="180" r="8" fill="#fcf8ed"/>${grain}</svg>`;
}
const svg = (s: string) =>
  "data:image/svg+xml;charset=utf-8," + encodeURIComponent(s);
export function Yours({ lib }: { lib: Library }) {
  const { data, refresh, error } = useLive<LabData>(base);
  const { tr } = useWords();
  if (!data)
    return (
      <button onClick={refresh}>{error ? tr("Retry") : tr("Loading…")}</button>
    );
  return <Workshop data={data} lib={lib} refresh={refresh} />;
}
type StudioProps = {
  data: LabData;
  lib: Library;
  refresh: () => Promise<void>;
};
function Workshop({ data, lib, refresh }: StudioProps) {
  const { catalog, cards, records, today } = data;
  const { tr, say, num } = useWords();
  const [tab, view] = useState(
    new URLSearchParams(location.search).get("tab") === "finale"
      ? "finale"
      : "journey",
  );
  const [from, start] = useState<Feeling>("sad"),
    [to, finish] = useState<Feeling>("happy"),
    [pace, rate] = useState(false),
    [duration, time] = useState(30);
  const [style, styleTo] = useState("acoustic"),
    [wild, range] = useState(40);
  const [archive, open] = useState<string[]>([]);
  const [submitted, notice] = useState("");
  const [sealed, seal] = useState(false),
    [note, write] = useState("");
  const future = (months: number) => {
    const d = new Date(today);
    d.setUTCMonth(d.getUTCMonth() + months);
    return d.toISOString().slice(0, 10);
  };
  const [opens, due] = useState(future(1));
  const [scene, pick] = useState(0);
  const scenes = [
    [say("Neon City", "شهر نئونی"), "electronic", "dance"],
    [say("Rainy Windows", "پنجره‌های بارانی"), "acoustic", "ambient"],
    [say("Forgotten Roads", "جاده‌های فراموش‌شده"), "indie", "folk"],
    [say("Midnight Café", "کافهٔ نیمه‌شب"), "soul", "acoustic"],
    [say("Another Planet", "سیاره‌ای دیگر"), "ambient", "electronic"],
  ];
  const [a, word] = useState("lonely"),
    [b, variant] = useState("peacefully alone");
  const [comparison, compare] = useState<string[][]>([]);
  const [round, next] = useState(0),
    [revealed, show] = useState(0);
  const [sample, preview] = useState<{
    note: string;
    tracks: string[];
    id: string;
  }>();
  const get = (ids: string[]) =>
    ids
      .map((id) => catalog.find((t) => t.id === id))
      .filter((t): t is Track => !!t);
  const current = archive.length
    ? get(archive)
    : journey(catalog, from, to, pace);
  const art = svg(vinyl(from, to, current));
  const showRecord = (tracks: string[], first: string, last: string) => {
    open(tracks);
    start(feeling(first));
    finish(feeling(last));
    view("journey");
    notice("");
    window.scrollTo(0, 0);
  };
  const writeRecord = () =>
    lib.run(async () => {
      await api(base + "/records", "POST", {
        tracks: current.map((t) => t.id),
        start: from,
        end: to,
        opens: sealed ? opens : null,
        note: sealed ? note : "",
      });
      write("");
      seal(false);
      await refresh();
      view("shelf");
    });
  const moodSelect = (
    label: string,
    value: Feeling,
    set: (f: Feeling) => void,
  ) => (
    <label>
      {label}
      <select
        value={value}
        onChange={(e) => {
          open([]);
          set(feeling(e.target.value));
        }}
      >
        {modes.map((m) => (
          <option key={m} value={m}>
            {tr(m)}
          </option>
        ))}
      </select>
    </label>
  );
  const feelingSelect = moodSelect(
    say("Starting mood", "حس آغاز"),
    from,
    start,
  );
  const take = (tracks: Track[]) => (
    <button
      onClick={() =>
        showRecord(
          tracks.map((t) => t.id),
          tracks[0].tags[0],
          tracks.at(-1)!.tags[0],
        )
      }
    >
      {say("Make a record", "ساخت صفحه")}
    </button>
  );
  const songList = (songs: Track[]) =>
    songs.map((t) => <SongRow key={t.id} track={t} />);
  const total = (t: Track) =>
    Number(lib.saves.some((s) => s.id === t.id)) +
    (lib.me?.feedback[t.id] ?? 0);
  const saveFinale = () =>
    lib.run(async () => {
      if (
        !confirm(
          say(
            "Publish the first four songs with an open final slot? Anyone with the link can read it. No private mood or notes are included.",
            "چهار آهنگ اول با جای خالی برای آهنگ آخر منتشر شود؟ همه با پیوند می‌توانند آن را ببینند. حس و یادداشت خصوصی نمایش داده نمی‌شوند.",
          ),
        )
      )
        return;
      await api(base + "/finale", "POST", {
        tracks: current.slice(0, 4).map((t) => t.id),
        confirm: true,
      });
      await refresh();
      view("finale");
    });
  const split = palette(catalog, from, [style], wild);
  const universes = scenes.map(([, x, y]) =>
    catalog
      .filter((t) => t.genres.some((g) => g === x || g === y))
      .sort(
        (a, b) => Number(b.tags.includes(from)) - Number(a.tags.includes(from)),
      )
      .slice(0, 5),
  );
  const sets = comparison.map((tags) =>
    [...catalog]
      .sort(
        (a, b) =>
          b.tags.filter((t) => tags.includes(t)).length -
          a.tags.filter((t) => tags.includes(t)).length,
      )
      .slice(0, 6),
  );
  const blind = catalog[(round * 17 + 6) % catalog.length];
  const guide = [
    ["journey", say("Mood Journey", "سفر احساسی")],
    ["remix", say("Explore styles", "کشف سبک‌ها")],
    ["words", say("Butterfly Effect", "اثر پروانه‌ای")],
    ["blind", say("Blind Discovery", "کشف ناشناس")],
    ["shelf", say("Vinyl & capsules", "صفحه‌ها و کپسول‌ها")],
    ["map", say("My constellation", "صورت فلکی من")],
    ["finale", say("Finish My Side B", "تکمیل روی دوم")],
  ];
  return (
    <section className="lab stack">
      <div className="row tabs">
        {guide.map(([key, label]) => (
          <button
            key={key}
            onClick={() => {
              view(key);
              notice("");
            }}
            aria-pressed={tab === key}
          >
            {label}
          </button>
        ))}
      </div>
      {submitted && <p role="status">{submitted}</p>}
      {tab === "journey" && (
        <>
          <div className="press-grid">
            <div className="press stack">
              <div className="eyebrow">
                <Disc3 />{" "}
                {archive.length
                  ? say("On the turntable", "روی گرامافون")
                  : say("Mood Journey", "سفر احساسی")}
              </div>
              <div className="row">
                {feelingSelect}
                <ArrowRight />
                {moodSelect(say("Destination", "حس مقصد"), to, finish)}
              </div>
              <div className="row">
                {[15, 30, 60].map((v) => (
                  <button
                    key={v}
                    aria-pressed={duration === v}
                    onClick={() => time(v)}
                  >
                    {num(v)} {say("min", "دقیقه")}
                  </button>
                ))}
                <button
                  onClick={() => {
                    open([]);
                    rate(!pace);
                  }}
                >
                  {pace ? say("Steep", "تند") : say("Gentle", "تدریجی")}
                </button>
              </div>
              <p>
                {say(
                  "Explore a transition through ten tracks. Times mark suggested listening slots, not audio lengths.",
                  "با ده آهنگ از یک حس به حس دیگر برو. زمان‌ها پیشنهادی‌اند و طول واقعی آهنگ نیستند.",
                )}
              </p>
              {archive.length > 0 && (
                <button onClick={() => open([])}>
                  {say("New journey", "سفر تازه")}
                </button>
              )}
              <div className="row">
                <button
                  className="primary"
                  onClick={writeRecord}
                  disabled={sealed && opens <= today}
                >
                  {sealed
                    ? say("Seal capsule", "بستن کپسول")
                    : say("Save vinyl", "ذخیرهٔ صفحه")}
                </button>
                <a className="row" href={art} download="side-b.svg">
                  <Download />
                  {say("Export artwork", "ذخیرهٔ طرح")}
                </a>
              </div>
              <label>
                <input
                  type="checkbox"
                  checked={sealed}
                  onChange={(e) => seal(e.target.checked)}
                />{" "}
                {say("Make a private time capsule", "ساخت کپسول زمان خصوصی")}
              </label>
              {sealed && (
                <>
                  <div className="row">
                    {[1, 6, 12].map((v) => (
                      <button key={v} onClick={() => due(future(v))}>
                        {num(v)} {say("months", "ماه")}
                      </button>
                    ))}
                  </div>
                  <input
                    type="date"
                    aria-label={say("Opening date", "تاریخ باز شدن")}
                    value={opens}
                    min={today}
                    onChange={(e) => due(e.target.value)}
                  />
                  <input
                    dir="auto"
                    maxLength={240}
                    placeholder={say(
                      "Note to my future self",
                      "یادداشتی برای خودم",
                    )}
                    value={note}
                    onChange={(e) => write(e.target.value)}
                  />
                </>
              )}
              {current.length >= 4 && (
                <button onClick={saveFinale}>
                  {say(
                    "Invite a friend to finish four songs",
                    "دعوت از دوست برای تکمیل چهار آهنگ",
                  )}
                </button>
              )}
            </div>
            <div className="turntable">
              <img src={art} alt={say("Emotional vinyl", "صفحهٔ احساس")} />
              <strong>
                {tr(from)} · {tr(to)}
              </strong>
            </div>
          </div>
          <div className="journey-line">
            {current.map((t, i) => (
              <div key={t.id} style={{ borderColor: color(t.tags[0]) }}>
                <small>
                  {num(Math.floor((duration * i) / current.length))}{" "}
                  {say("min", "دقیقه")} · {tr(t.tags[0])}
                </small>
                <SongRow track={t} />
              </div>
            ))}
          </div>
        </>
      )}
      {tab === "remix" && (
        <section className="panel stack">
          <h2>{say("Parallel Universes", "دنیاهای موازی")}</h2>
          {feelingSelect}
          <p>
            {say(
              "Keep one feeling across two scenes. The mock catalog has no piano, jazz or synthwave labels. Each scene shows the available styles it uses.",
              "یک حس را در دو فضا مقایسه کن. کاتالوگ نمونه برچسب پیانو، جاز یا سینث‌ویو ندارد. سبک‌های موجود هر فضا نمایش داده می‌شوند.",
            )}
          </p>
          <div className="row">
            {scenes.map(([s], i) => (
              <button
                key={s}
                aria-pressed={scene === i}
                onClick={() => pick(i)}
              >
                {s}
              </button>
            ))}
          </div>
          <div className="press-grid">
            {[scene, (scene + 1) % scenes.length].map((i) => (
              <div className="stack" key={i}>
                <h3>{scenes[i][0]}</h3>
                <small>{scenes[i].slice(1).map(tr).join(" · ")}</small>
                {songList(universes[i])}
                {take(universes[i])}
              </div>
            ))}
          </div>
          <h2>{say("Musical Comfort Zone", "محدودهٔ آشنای موسیقی")}</h2>
          <label>
            {say("Home style", "سبک آشنا")}
            <select value={style} onChange={(e) => styleTo(e.target.value)}>
              {[...new Set(catalog.flatMap((t) => t.genres))].map((g) => (
                <option key={g} value={g}>
                  {tr(g)}
                </option>
              ))}
            </select>
          </label>
          <label>
            {say("Surprise", "غافلگیری")} · {num(wild)}%{" "}
            <input
              type="range"
              step={10}
              value={wild}
              onChange={(e) => range(+e.target.value)}
            />
          </label>
          <p>
            {num(split.filter((t) => !t.genres.includes(style)).length)} /{" "}
            {num(split.length)}{" "}
            {say(
              "outside the chosen style. Shortages are filled from other genres.",
              "خارج از سبک انتخابی. کمبود با سبک‌های دیگر جبران می‌شود.",
            )}
          </p>
          <div className="press-grid">
            {split.map((t) => (
              <div key={t.id}>
                <small>{tr(t.genres[0])}</small>
                <SongRow track={t} />
              </div>
            ))}
          </div>
          {take(split)}
        </section>
      )}

      {tab === "words" && (
        <section className="panel stack">
          <h2>{say("Musical Butterfly Effect", "اثر پروانه‌ای موسیقی")}</h2>
          <p>
            {say(
              "Change a phrase and compare the same catalog. Matching tags determine the order, with ties in catalog order.",
              "عبارت را تغییر بده و همان کاتالوگ را مقایسه کن. ترتیب بر اساس برچسب‌های مشترک است.",
            )}
          </p>
          <div className="press-grid">
            {[a, b].map((v, i) => (
              <input
                key={i}
                dir="auto"
                maxLength={300}
                aria-label={say("Phrase ", "عبارت ") + num(i + 1)}
                value={v}
                onChange={(e) => {
                  (i ? variant : word)(e.target.value);
                  compare([]);
                }}
              />
            ))}
          </div>
          <button
            className="primary"
            disabled={!a.trim() || !b.trim()}
            onClick={() =>
              lib.run(async () =>
                compare(
                  await api(base + "/compare", "POST", { phrases: [a, b] }),
                ),
              )
            }
          >
            {say("Compare", "مقایسه")}
          </button>
          {sets.length > 0 && sets[0].every((t, i) => t === sets[1][i]) && (
            <p>
              {say("Same tracks, same order.", "آهنگ‌ها و ترتیب یکسان است.")}
            </p>
          )}
          <div className="press-grid">
            {sets.map((songs, i) => (
              <div className="stack" key={i}>
                <b>
                  {comparison[i].map(tr).join(" · ") ||
                    say("No recognized cue", "نشانه‌ای پیدا نشد")}
                </b>
                {songs.map((t) => (
                  <div key={t.id}>
                    <small>
                      {sets[1 - i].includes(t)
                        ? say("Kept", "مشترک")
                        : i
                          ? say("Added", "اضافه شد")
                          : say("Replaced", "جایگزین شد")}{" "}
                      ·{" "}
                      {t.tags
                        .filter((tag) => comparison[i].includes(tag))
                        .map(tr)
                        .join(" · ") || say("Catalog order", "ترتیب کاتالوگ")}
                    </small>
                    <SongRow track={t} />
                  </div>
                ))}
                {take(songs)}
              </div>
            ))}
          </div>
        </section>
      )}
      {tab === "blind" && (
        <section className="press stack">
          <h2>{say("Blind Discovery", "کشف ناشناس")}</h2>
          <p>
            {say(
              "Vote on the clues, then reveal the artist. This is a silent demo. Your vote updates private feedback.",
              "با سرنخ‌ها رأی بده تا هنرمند را ببینی. نمونه بی‌صداست. رأی در بازخورد خصوصی ذخیره می‌شود.",
            )}
          </p>
          <h3>
            {blind.tags.map(tr).join(" · ")} · {tr(blind.genres[0])}
          </h3>
          {!revealed ? (
            <div className="row">
              {[1, -1].map((v) => (
                <button
                  key={v}
                  className={v > 0 ? "primary" : ""}
                  onClick={() =>
                    lib.run(async () => {
                      await api(base + "/vote", "PUT", {
                        track: blind.id,
                        vote: v,
                      });
                      show(v);
                      await lib.reload();
                    })
                  }
                >
                  {v > 0 ? say("Love", "دوست دارم") : say("Skip", "بعدی")}
                </button>
              ))}
            </div>
          ) : (
            <>
              <SongRow track={blind} />
              <button
                onClick={() => {
                  next(round + 1);
                  show(0);
                }}
              >
                {say("Next clue", "سرنخ بعدی")}
              </button>
            </>
          )}
        </section>
      )}
      {tab === "shelf" && (
        <>
          <h2>{say("Private shelf", "قفسهٔ خصوصی")}</h2>
          <button className="link" onClick={() => view("journey")}>
            {say("Create a record or capsule", "ساخت صفحه یا کپسول")}
          </button>
          {!records.length && (
            <p>
              {say(
                "Save your first journey to keep it here.",
                "اولین سفرت را ذخیره کن تا اینجا بماند.",
              )}
            </p>
          )}
          <div className="press-grid">
            {records.map((r) => {
              const hidden = r.note === null,
                sim = sample?.id === r.id ? sample : null;
              const tracks = sim?.tracks ?? r.tracks;
              return (
                <div className="panel stack" key={r.id}>
                  {hidden ? (
                    <div className="row">
                      <LockKeyhole />
                      {say("Sealed until", "بسته تا")} <bdi>{r.opens}</bdi>
                    </div>
                  ) : (
                    <img
                      className="small-vinyl"
                      src={svg(
                        vinyl(feeling(r.start), feeling(r.end), get(tracks)),
                      )}
                      alt=""
                    />
                  )}
                  <h3>
                    {tr(r.start)} · {tr(r.end)}
                  </h3>
                  {hidden && (
                    <button
                      onClick={() =>
                        lib.run(async () => {
                          if (sim) preview(undefined);
                          else
                            preview({
                              ...(await api<{ note: string; tracks: string[] }>(
                                base + "/records/" + r.id + "/preview",
                              )),
                              id: r.id,
                            });
                        })
                      }
                    >
                      {sim
                        ? say("End simulation", "پایان شبیه‌سازی")
                        : say("Simulate opening day", "شبیه‌سازی روز باز شدن")}
                    </button>
                  )}
                  {!!tracks.length && (
                    <>
                      <p dir="auto">{sim?.note ?? r.note}</p>
                      <details>
                        <summary>
                          {say(
                            "Compare with today’s journey",
                            "مقایسه با سفر امروز",
                          )}
                        </summary>
                        {get(tracks).map((t) => (
                          <div key={t.id}>
                            {current.includes(t) && (
                              <small>
                                {say("Still in the mix", "هنوز در میکس")}
                              </small>
                            )}
                            <SongRow track={t} />
                          </div>
                        ))}
                      </details>
                      <button
                        onClick={() => showRecord(tracks, r.start, r.end)}
                      >
                        {say("Open record", "باز کردن صفحه")}
                      </button>
                    </>
                  )}
                  <button
                    className="danger link"
                    onClick={() => {
                      if (
                        confirm(
                          say(
                            "Delete this private record?",
                            "این صفحهٔ خصوصی حذف شود؟",
                          ),
                        )
                      )
                        lib.run(async () => {
                          await api(base + "/records/" + r.id, "DELETE");
                          preview(undefined);
                          await refresh();
                        });
                    }}
                  >
                    {tr("Delete")}
                  </button>
                </div>
              );
            })}
          </div>
        </>
      )}
      {tab === "map" && (
        <MapShelf
          {...{ data, lib, refresh }}
          showRecord={showRecord}
          total={total}
        />
      )}
      {tab === "finale" && (
        <>
          <h2>{say("Finish My Side B", "تکمیل روی دوم")}</h2>
          <p>
            {say(
              "Invite suggestions on a four-song card. Only you can publish the fifth track. Closing suggestions removes pending picks.",
              "برای کارت چهارآهنگی پیشنهاد بگیر. فقط خودت می‌توانی آهنگ پنجم را منتشر کنی. بستن دعوت پیشنهادها را حذف می‌کند.",
            )}
          </p>
          <button onClick={() => view("journey")}>
            {say("Choose a journey", "انتخاب سفر")}
          </button>
          {cards
            .filter((c) => c.tracks.length >= 4)
            .map((c) => (
              <div key={c.id} className="panel stack">
                <p>
                  {get(c.tracks)
                    .map((t) => t.title)
                    .join(" · ")}
                </p>
                <Share path={"/m/" + c.token} lib={lib} />
                {c.tracks.length === 4 && (
                  <button
                    onClick={() =>
                      lib.run(async () => {
                        await api(base + "/cards/" + c.id, "PUT", {
                          open: !c.open,
                        });
                        await refresh();
                      })
                    }
                  >
                    {c.open
                      ? say("Close suggestions", "بستن پیشنهادها")
                      : say("Open final slot", "باز کردن جای آخر")}
                  </button>
                )}
                {c.suggestions.map((s) => (
                  <div key={s.id} className="row">
                    <SongRow track={get([s.track])[0]} />
                    <button
                      className="primary"
                      onClick={() => {
                        if (
                          confirm(
                            say(
                              "Publish these five songs under a new link? This retires the old link and removes any shared mood text or emoji.",
                              "پنج آهنگ با پیوند جدید منتشر شود؟ پیوند قبلی و متن یا ایموجی حس قبلی حذف می‌شوند.",
                            ),
                          )
                        )
                          lib.run(async () => {
                            await api(base + "/suggestions/" + s.id, "POST", {
                              confirm: true,
                            });
                            await refresh();
                            notice(
                              say(
                                "Five songs published. Share the new link below.",
                                "پنج آهنگ منتشر شد. پیوند تازه را به اشتراک بگذار.",
                              ),
                            );
                          });
                      }}
                    >
                      {say("Accept & republish", "پذیرش و انتشار دوباره")}
                    </button>
                    <button
                      onClick={() =>
                        lib.run(async () => {
                          await api(base + "/suggestions/" + s.id, "DELETE");
                          await refresh();
                        })
                      }
                    >
                      {say("Decline", "رد کردن")}
                    </button>
                  </div>
                ))}
                <button
                  className="danger link"
                  onClick={() => {
                    if (confirm(say("Revoke this card?", "کارت لغو شود؟")))
                      lib.run(async () => {
                        await api("/cards/" + c.id, "DELETE", {
                          confirm: true,
                        });
                        await refresh();
                      });
                  }}
                >
                  {say("Revoke card", "لغو کارت")}
                </button>
              </div>
            ))}
        </>
      )}
    </section>
  );
}
export function Finale({
  lib,
  token,
  existing,
}: {
  lib: Library;
  token: string;
  existing: string[];
}) {
  const path = base + "/invite/" + token;
  const { data, refresh } = useLive<{
    closed?: boolean;
    mine?: string;
    own: boolean;
  }>(path);
  const { say } = useWords();
  const [song, choose] = useState("");
  const tracks = useLive<LabData>(
    data && !data.closed && !data.own ? base : "",
  );
  if (!data || data.closed) return null;
  if (data.own)
    return (
      <a href="/yours?tab=finale">
        {say("Review suggestions", "بررسی پیشنهادها")}
      </a>
    );
  return (
    <div className="panel stack">
      <h3>{say("Finish My Side B", "تکمیل روی دوم")}</h3>
      {data.mine && (
        <small>
          {say("Suggested", "پیشنهاد شد")} ·{" "}
          {tracks.data?.catalog.find((t) => t.id === data.mine)?.title}
        </small>
      )}
      <SongSelect
        songs={
          tracks.data?.catalog.filter((t) => !existing.includes(t.id)) ?? []
        }
        set={choose}
        value={song}
        label={say("Closing song", "آهنگ پایانی")}
      />
      <button
        disabled={!song || song === data.mine}
        onClick={() =>
          lib.run(async () => {
            await api(path, "PUT", { track: song });
            await refresh();
          })
        }
      >
        {say("Suggest a closer", "پیشنهاد آهنگ پایانی")}
      </button>
    </div>
  );
}

function MapShelf({
  data,
  lib,
  showRecord,
  total,
}: StudioProps & {
  showRecord: (tracks: string[], a: string, b: string) => void;
  total: (t: Track) => number;
}) {
  const { say, tr, num, date } = useWords();
  const [focus, select] = useState("");
  const [include, mark] = useState([false, false, false]);
  const { catalog, sessions } = data;
  const stars = catalog.filter((t) =>
    sessions.some((s) => s.tracks.includes(t.id)),
  );
  const summary = (tags: string[]) =>
    [...modes]
      .sort(
        (a, b) =>
          tags.filter((v) => v === b).length -
          tags.filter((v) => v === a).length,
      )
      .find((m) => tags.includes(m));
  const reasons = [
    summary(lib.saves.flatMap((t) => t.tags)),
    summary(
      catalog
        .filter((t) => lib.me?.feedback[t.id] === 1)
        .flatMap((t) => t.tags),
    ),
    summary(sessions.flatMap((s) => s.tags)),
  ];
  const main = summary(reasons.filter((v): v is Feeling => !!v));
  const name = main
    ? {
        calm: "Quiet Rider",
        nostalgic: "Time Traveler",
        sad: "Blue Hour",
        happy: "Sun Chaser",
        energetic: "Beat Seeker",
        dreamy: "Midnight Dreamer",
        focused: "Deep Listener",
        romantic: "Heart Collector",
      }[main]
    : "Side B";
  const names = [
    "مسافر آرام",
    "مسافر زمان",
    "ساعت آبی",
    "دنبال آفتاب",
    "ضرب‌آهنگ",
    "رؤیاپرداز نیمه‌شب",
    "شنوندهٔ عمیق",
    "کلکسیونر قلب",
  ];
  const label = main ? say(name, names[modes.indexOf(main)]) : name;
  const selected = reasons
    .filter((m, i) => include[i] && m)
    .map((m) => tr(m!))
    .join(" · ");
  const card = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 500 300"><rect width="500" height="300" fill="#16302d"/><circle cx="245" cy="30" r="190" fill="${color(main ?? "calm")}"/><circle cx="245" cy="30" r="15" fill="#173230"/><g text-anchor="middle" font-family="sans-serif"><text x="245" y="136" font-size="28">${label}</text><text x="245" y="265" fill="white" font-size="20">${selected}</text></g></svg>`;
  const chosen = stars.find((t) => t.id === focus);
  return (
    <>
      <section className="panel stack">
        <div className="eyebrow">
          {say("Music DNA · private preview", "هویت موسیقی · پیش‌نمایش خصوصی")}
        </div>
        <div className="press-grid">
          <img src={svg(card)} alt={label} className="dna-card" />
          <div className="stack">
            <h2>{label}</h2>
            <p>
              {say(
                "Your label uses the most common mood across these signals. Check a detail to include it in the exported artwork.",
                "عنوان از پرتکرارترین حس این سه بخش ساخته می‌شود. هر جزئیاتی را که می‌خواهی در تصویر باشد علامت بزن.",
              )}
            </p>
            {reasons.map((m, i) => (
              <label key={i}>
                <input
                  type="checkbox"
                  checked={!!m && include[i]}
                  disabled={!m}
                  onChange={() =>
                    mark(include.map((v, j) => (j === i ? !v : v)))
                  }
                />{" "}
                {
                  [
                    tr("Favorites"),
                    say("Positive votes", "رأی‌های مثبت"),
                    tr("History"),
                  ][i]
                }{" "}
                · {m ? tr(m) : "—"}
              </label>
            ))}
            <a download="my-music-dna.svg" href={svg(card)}>
              {say("Download my card", "دریافت کارت من")}
            </a>
          </div>
        </div>
      </section>
      <h2>{say("Mood Constellation", "صورت فلکی احساس")}</h2>
      <p>
        {say(
          "One star per track from your last 100 sessions. Colors group similar moods. Larger stars reflect saves and positive votes.",
          "هر ستاره یک آهنگ از صد جلسهٔ اخیر است. رنگ‌ها حس‌های مشابه را دسته‌بندی می‌کنند. ستاره‌های بزرگ‌تر نشانگر ذخیره و رأی مثبت هستند.",
        )}
      </p>
      {!stars.length ? (
        <a href="/discover">{tr("Discover")}</a>
      ) : (
        <>
          <svg className="sky" viewBox="0 0 640 320" aria-hidden="true">
            {modes.map((m, i) => {
              const group = stars.filter((t) => t.tags[0] === m),
                x = 80 + (i % 4) * 160,
                y = 80 + Math.floor(i / 4) * 154;
              return (
                <g key={m}>
                  <circle cx={x} cy={y} r="69" opacity=".1" fill={color(m)} />
                  {group.map((t, j) => {
                    const theta = (j * Math.PI * 2) / group.length;
                    return (
                      <circle
                        key={t.id}
                        style={{ cursor: "pointer" }}
                        stroke={focus === t.id ? "white" : "transparent"}
                        strokeWidth="3"
                        onClick={() => select(t.id)}
                        cx={x + 44 * Math.cos(theta)}
                        cy={y + 44 * Math.sin(theta)}
                        r={8 + 3 * total(t)}
                        fill={color(m)}
                      >
                        <title>{t.title}</title>
                      </circle>
                    );
                  })}
                  <text
                    x={x}
                    y={y + 4}
                    textAnchor="middle"
                    fill="white"
                    fontSize="12"
                  >
                    {tr(m)}
                  </text>
                </g>
              );
            })}
          </svg>
          <div className="row">
            {stars.map((t) => (
              <button
                key={t.id}
                aria-pressed={focus === t.id}
                onClick={() => select(t.id)}
              >
                {t.title}
              </button>
            ))}
          </div>
          <strong>
            {chosen?.title} ·{" "}
            {num(
              sessions.filter((s) => !chosen || s.tracks.includes(chosen.id))
                .length,
            )}{" "}
            {say("sessions", "جلسه")}
          </strong>
          {sessions
            .filter((s) => !chosen || s.tracks.includes(chosen.id))
            .map((s) => (
              <button
                key={s.id}
                onClick={() =>
                  showRecord(
                    s.tracks.slice(0, 10),
                    s.tags[0],
                    s.tags.at(-1) ?? s.tags[0],
                  )
                }
              >
                {date(s.created)} · {s.tags.map(tr).join(" · ")} ·{" "}
                {say("Open as vinyl", "باز کردن به شکل صفحه")}
              </button>
            ))}
        </>
      )}
    </>
  );
}
