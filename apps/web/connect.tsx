import { useEffect, useState } from "react";
import { Heart, Send, Camera, Trash2 } from "lucide-react";
import {
  accents,
  genres,
  profileSettings,
  quotas,
  type Settings,
  type Person,
  type Song,
} from "@mood/contracts";
import { api, ApiError } from "./api";
import { Clubhouse, WallEditor, WallSuggestions } from "./clubs";
import {
  Avatar,
  PersonName,
  ReactTo,
  Safety,
  SongRow,
  SongSelect,
  useWords,
  type Network,
} from "./social-tools";

export function Plan({ network }: { network: Network }) {
  const {
    data: { me, usage },
    lib,
    refresh,
  } = network;
  const { num, say } = useWords();
  const cap = me.pro ? quotas.pro : quotas.free;
  return (
    <div className="plan">
      <div className="row">
        <strong>Side B {me.pro ? "Pro" : "Free"}</strong>
        <small>{say("Demo · no payment", "نمایشی · بدون پرداخت")}</small>
        <button
          className="push"
          onClick={() =>
            lib.run(async () => {
              await api("/social/plan", "PUT", { pro: !me.pro });
              await refresh();
            })
          }
        >
          {me.pro
            ? say("Return to Free", "بازگشت به رایگان")
            : say("Try Pro", "امتحان پرو")}
        </button>
      </div>
      <div className="row">
        <span>
          {say("Messages", "پیام‌ها")}{" "}
          <bdi dir="ltr">
            {num(usage.messages)} / {cap.messages ? num(cap.messages) : "∞"}
          </bdi>
        </span>
        <span>
          {say("Requests", "درخواست‌ها")}{" "}
          <bdi dir="ltr">
            {num(usage.requests)} / {num(cap.requests)}
          </bdi>
        </span>
        <small>
          {say("Resets at 00:00 UTC", "بازنشانی در نیمه‌شب به وقت جهانی")}
        </small>
      </div>
      {!me.pro && (
        <small>
          {say(
            "Pro offers 15 requests and no daily message cap. Both plans require consent.",
            "پرو روزانه ۱۵ درخواست و پیام بدون سقف روزانه دارد. در هر دو طرح پذیرش گفتگو الزامی است.",
          )}
        </small>
      )}
    </div>
  );
}

async function thumbnail(file: File) {
  try {
    if (
      !["image/png", "image/jpeg", "image/webp"].includes(file.type) ||
      file.size > 8 * 1024 * 1024
    )
      throw Error();
    const bitmap = await createImageBitmap(file);
    const canvas = document.createElement("canvas");
    canvas.height = canvas.width = 320;
    const size = Math.min(bitmap.width, bitmap.height);
    canvas
      .getContext("2d")!
      .drawImage(
        bitmap,
        (bitmap.width - size) / 2,
        (bitmap.height - size) / 2,
        size,
        size,
        0,
        0,
        320,
        320,
      );
    bitmap.close();
    return canvas.toDataURL("image/jpeg", 0.9);
  } catch {
    throw new ApiError(422, "Choose a valid photo.");
  }
}
function ProfileArt({ person, songs }: { person: Person; songs: Song[] }) {
  const { num, say, tr } = useWords();
  return (
    <div className={"identity tone-" + person.accent}>
      <div className="lp" aria-hidden="true">
        <i />
      </div>
      <div className="portrait">
        <Avatar p={person} />
        <div>
          <h2>
            <bdi>{person.alias}</bdi>
          </h2>
          <small>
            {num(person.followers)} {tr("followers")} ·{" "}
            {person.listed
              ? say("Visible on Connect", "قابل مشاهده در ارتباطات")
              : tr("Private")}
          </small>
        </div>
      </div>
      {person.bio && <p dir="auto">{person.bio}</p>}
      <strong>{person.genres.map(tr).join(" · ")}</strong>
      <SongRow track={songs.find((t) => t.id === person.pin)} />
    </div>
  );
}
export function MusicProfile({ network }: { network: Network }) {
  const {
    lib,
    data: { me, songs, blocked },
    refresh,
  } = network;
  const { say, tr } = useWords();
  const [edit, update] = useState<Settings>(() => {
    const { alias, bio, vibe, pin, genres, listed, requests, accent } = me;
    return { alias, bio, vibe, pin, genres, listed, requests, accent };
  });
  const change = (v: Partial<Settings>) => update((x) => ({ ...x, ...v }));
  const [photo, setPhoto] = useState<string | null | undefined>();
  const [processing, busy] = useState(false);
  const fields = profileSettings.safeParse(edit);
  const stats = lib.saves
    .flatMap((t) => t.tags)
    .filter((tag) => tag !== "melodic" && tag !== "instrumental");
  const top = [...new Set(stats)]
    .sort(
      (a, b) =>
        stats.filter((x) => x === b).length -
        stats.filter((x) => x === a).length,
    )
    .slice(0, 3);
  return (
    <section className="social-page">
      <div className="profile-grid">
        <div className="stack">
          <ProfileArt
            person={{
              ...me,
              ...edit,
              photo: photo === undefined ? me.photo : photo,
            }}
            songs={songs}
          />
          <div className="row">
            <label className="upload">
              <Camera />
              {say("Choose photo", "انتخاب عکس")}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                disabled={processing}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (file)
                    lib.run(async () => {
                      busy(true);
                      try {
                        setPhoto(await thumbnail(file));
                      } finally {
                        busy(false);
                      }
                    });
                }}
              />
            </label>
            {(photo === undefined ? me.photo : photo) && (
              <button onClick={() => setPhoto(null)}>
                {say("Remove photo", "حذف عکس")}
              </button>
            )}
          </div>
          <small>
            {say(
              "Square crop · JPG, PNG or WebP up to 8 MB",
              "برش مربعی · حداکثر ۸ مگابایت",
            )}
          </small>
          <div className="dna">
            <div className="eyebrow">
              {say("Music DNA · only you", "هویت موسیقی · فقط خودت")}
            </div>
            <h3>
              {top.length
                ? top.map(tr).join(" · ")
                : say(
                    "Start with a favorite",
                    "یک آهنگ را به علاقه‌مندی‌ها اضافه کن",
                  )}
            </h3>
            <p>
              {say(
                "Your most frequent moods across saved tracks. Your favorites stay private.",
                "پرتکرارترین حس‌های آهنگ‌های ذخیره‌شده. علاقه‌مندی‌هایت خصوصی می‌مانند.",
              )}
            </p>
          </div>
        </div>
        <form
          className="stack edit-profile"
          onSubmit={(e) => {
            e.preventDefault();
            if (!fields.success) return;
            if (
              me.listed &&
              !edit.listed &&
              !confirm(
                say(
                  "Hide your profile and picks? This clears follows, reactions you sent and pending requests. Existing chats remain.",
                  "پروفایل و انتخاب‌ها پنهان شوند؟ دنبال‌کردن‌ها، واکنش‌های ارسالی و درخواست‌های باز حذف می‌شوند. گفتگوهای پذیرفته‌شده باقی می‌مانند.",
                ),
              )
            )
              return;
            lib.run(async () => {
              await api("/social/profile", "PUT", { ...fields.data, photo });
              await refresh();
              setPhoto(undefined);
              lib.toast("Profile updated");
            });
          }}
        >
          <div className="eyebrow">
            {say("Listener profile", "پروفایل شنونده")}
          </div>
          <label>
            {say("Music nickname", "نام موسیقی")}
            <input
              dir="auto"
              required
              maxLength={50}
              value={edit.alias}
              onChange={(e) => change({ alias: e.target.value })}
            />
          </label>
          <label>
            {say("Bio", "دربارهٔ من")}
            <textarea
              dir="auto"
              value={edit.bio}
              maxLength={160}
              onChange={(e) => change({ bio: e.target.value })}
            />
          </label>
          <div className="row">
            <span>{say("Cover color", "رنگ جلد")}</span>
            {accents.map((a) => (
              <button
                type="button"
                key={a}
                aria-pressed={edit.accent === a}
                aria-label={tr(a)}
                className={"swatch tone-" + a}
                onClick={() => change({ accent: a })}
              />
            ))}
          </div>
          <div className="row">
            <select
              aria-label={say("Mood aura", "حال‌وهوا")}
              value={edit.vibe}
              onChange={(e) =>
                change({ vibe: e.target.value as Settings["vibe"] })
              }
            >
              {profileSettings.shape.vibe.options.map((v) => (
                <option key={v} value={v}>
                  {v || say("No mood", "بدون حس")}
                </option>
              ))}
            </select>
            <SongSelect
              songs={songs}
              label={say("Profile song", "آهنگ پروفایل")}
              value={edit.pin}
              set={(v) => change({ pin: v || null })}
            />
          </div>
          <small>
            {say(
              "Favorite genres · up to six",
              "سبک‌های مورد علاقه · تا شش مورد",
            )}
          </small>
          <div className="row genres">
            {genres.map((g) => {
              const active = edit.genres.includes(g);
              return (
                <button
                  key={g}
                  type="button"
                  disabled={!active && edit.genres.length === 6}
                  aria-pressed={active}
                  onClick={() =>
                    change({
                      genres: active
                        ? edit.genres.filter((x) => x !== g)
                        : [...edit.genres, g],
                    })
                  }
                >
                  {tr(g)}
                </button>
              );
            })}
          </div>
          <label>
            <input
              type="checkbox"
              checked={edit.listed}
              onChange={(e) => change({ listed: e.target.checked })}
            />{" "}
            {say(
              "Show this profile and my posts to members in Connect",
              "نمایش پروفایل و پست‌هایم به اعضای ارتباطات",
            )}
          </label>
          <label>
            <input
              type="checkbox"
              checked={edit.requests}
              onChange={(e) => change({ requests: e.target.checked })}
            />{" "}
            {say("Allow new chat requests", "پذیرش درخواست‌های گفتگوی جدید")}
          </label>
          <small>
            {say(
              "Hiding your profile removes follows, reactions you sent and pending requests. Accepted chats stay open. Your posts reappear if you rejoin.",
              "اگر پروفایلت را پنهان کنی، دنبال‌کردن‌ها، واکنش‌های ارسالی و درخواست‌های در انتظار حذف می‌شوند. گفتگوهای پذیرفته‌شده باز می‌مانند. با بازگشت، پست‌هایت دوباره نمایش داده می‌شوند.",
            )}
          </small>
          <button className="primary" disabled={processing || !fields.success}>
            {say("Save music profile", "ذخیرهٔ پروفایل موسیقی")}
          </button>
        </form>
      </div>
      <Plan network={network} />
      {blocked.map((p) => (
        <div className="row" key={p.id}>
          <bdi>{p.alias}</bdi>
          <button
            onClick={() =>
              lib.run(async () => {
                await api("/social/block/" + p.id, "PUT", { block: false });
                await refresh();
              })
            }
          >
            {say("Unblock", "رفع مسدودیت")}
          </button>
        </div>
      ))}
    </section>
  );
}

const questions = [
  [
    "What song feels like a memory you never had?",
    "کدام آهنگ مثل خاطره‌ای است که هرگز نداشتی؟",
  ],
  [
    "What belongs on a midnight drive?",
    "برای رانندگی نیمه‌شب چه آهنگی انتخاب می‌کنی؟",
  ],
  [
    "What song would you send to your future self?",
    "چه آهنگی برای خود آینده‌ات می‌فرستی؟",
  ],
  ["Which track sounds like home?", "کدام آهنگ حس خانه دارد؟"],
  [
    "What song would close your favorite film?",
    "تیتراژ پایانی فیلم محبوبت چه آهنگی باشد؟",
  ],
] as const;
export function Connect({ network }: { network: Network }) {
  const { data, lib, refresh } = network,
    { me, songs, people, posts, chats, likes } = data;
  const { say, num, tr, date } = useWords();
  const query = new URLSearchParams(location.search);
  const [selected, select] = useState(query.get("person") ?? "");
  const [tab, view] = useState("feed");
  const [track, pick] = useState(query.get("song") ?? ""),
    [caption, write] = useState(""),
    [kind, choose] = useState("pick");
  const [search, filter] = useState("");
  const [sort, order] = useState("shared");
  const [place, region] = useState("");
  const listener = [me, ...people].find((p) => p.id === selected && p.listed);
  const song = (id: string | null) => songs.find((t) => t.id === id);
  const mutual = (p: Person) => p.genres.filter((g) => me.genres.includes(g));
  const matches = people
    .filter(
      (p) => p.listed && p.alias.toLowerCase().includes(search.toLowerCase()),
    )
    .sort((a, b) =>
      sort === "vibe"
        ? Number(!!b.vibe && b.vibe === me.vibe) -
          Number(!!a.vibe && a.vibe === me.vibe)
        : (sort === "opposite" ? -1 : 1) *
          (mutual(b).length - mutual(a).length),
    );
  const daily =
    questions[Math.floor(Date.parse(data.day) / 86400000) % questions.length];
  useEffect(() => {
    const key = new URLSearchParams(location.search).get("pick");
    if (key) document.getElementById(key)?.scrollIntoView({ block: "center" });
  }, []);
  const owner = (id: string) => [me, ...people].find((p) => p.id === id);
  const controls = (p: Person) => {
    const c = chats.find((c) => c.peer === p.id);
    if (p.id === me.id)
      return <a href="/profile">{say("Edit profile", "ویرایش پروفایل")}</a>;
    if (!me.listed) return null;
    return (
      <div className="row">
        <button
          className="compact"
          onClick={() =>
            lib.run(async () => {
              await api("/social/follow/" + p.id, "PUT", {
                follow: !p.following,
              });
              await refresh();
            })
          }
        >
          {p.following ? tr("Unfollow") : tr("Follow")}
        </button>
        {(c || p.requests) && (
          <a className="message-link" href={"/inbox?person=" + p.id}>
            {c
              ? c.status === "accepted"
                ? say("Message", "پیام")
                : say("View request", "مشاهدهٔ درخواست")
              : say("Request chat", "درخواست گفتگو")}
          </a>
        )}
      </div>
    );
  };
  const shown = posts.filter((p) =>
    listener
      ? p.owner === listener.id
      : tab === "wall"
        ? !!p.tracks
        : tab === "atlas"
          ? !!p.region && (!place || p.region === place)
          : tab === "friends"
            ? owner(p.owner)?.following
            : tab === "daily"
              ? p.kind === "daily" && p.day === data.day
              : tab === "stories"
                ? p.kind === "story"
                : true,
  );
  if (!listener && tab === "daily") {
    const score = (id: string) =>
      Object.values(likes["pick:" + id]?.counts ?? {}).reduce(
        (a, b) => a + b,
        0,
      );
    shown.sort((a, b) => score(b.id) - score(a.id));
  }
  if (query.has("clubs") || query.has("invite"))
    return <Clubhouse network={network} />;
  return (
    <div className="social-page social-layout">
      <div className="stack">
        <a href="/connect?clubs" className="club-link">
          {say(
            "Listening clubs · rooms, battles & secret songs",
            "باشگاه موسیقی · اتاق‌ها، رقابت‌ها و آهنگ‌های ناشناس",
          )}{" "}
          ↗
        </a>
        {listener ? (
          <>
            <button className="link" onClick={() => select("")}>
              {say("All activity", "همهٔ فعالیت‌ها")}
            </button>
            <ProfileArt person={listener} songs={songs} />
            {listener.pin && (
              <ReactTo
                key={listener.pin}
                lib={lib}
                topic={"pin:" + listener.id + ":" + listener.pin}
                initial={likes["pin:" + listener.id + ":" + listener.pin]}
                refresh={refresh}
              />
            )}
            {controls(listener)}
            {me.id !== listener.id && (
              <Safety network={network} person={listener} />
            )}
          </>
        ) : (
          <>
            {me.listed ? (
              <form
                className="composer stack"
                onSubmit={(e) => {
                  e.preventDefault();
                  lib.run(async () => {
                    await api("/social/posts", "POST", {
                      kind,
                      caption,
                      track,
                    });
                    pick("");
                    write("");
                    view(kind === "daily" ? "daily" : "feed");
                    await refresh();
                    lib.toast("Selection shared");
                  });
                }}
              >
                <div className="row">
                  <PersonName p={me} />
                  <small className="push">
                    {say("Visible to members", "قابل مشاهده برای اعضا")}
                  </small>
                </div>
                <div className="row">
                  {[
                    ["pick", say("Song pick", "انتخاب آهنگ")],
                    ["story", say("24h story", "استوری ۲۴ ساعته")],
                    ["daily", say("Daily question", "پرسش روز")],
                  ].map(([k, title]) => (
                    <button
                      type="button"
                      aria-pressed={kind === k}
                      key={k}
                      onClick={() => choose(k)}
                    >
                      {title}
                    </button>
                  ))}
                </div>
                {kind === "daily" && <h3>{say(daily[0], daily[1])}</h3>}
                <div className="row">
                  <SongSelect
                    songs={songs}
                    value={track}
                    set={pick}
                    label={say("Choose a song", "یک آهنگ انتخاب کن")}
                  />
                  <input
                    dir="auto"
                    placeholder={say("Why this song?", "چرا این آهنگ؟")}
                    maxLength={240}
                    value={caption}
                    onChange={(e) => write(e.target.value)}
                  />
                  <button disabled={!track} className="primary push">
                    <Send />
                    {say("Share", "انتشار")}
                  </button>
                </div>
              </form>
            ) : (
              <div className="composer stack">
                <h2>{say("Find your people", "هم‌سلیقه‌هایت را پیدا کن")}</h2>
                <p>
                  {say(
                    "Set up your music profile to post, react or request chats. Your listening history stays private.",
                    "برای ارسال، واکنش یا درخواست گفتگو پروفایل موسیقی بساز. تاریخچه‌ات خصوصی می‌ماند.",
                  )}
                </p>
                <a href="/profile" className="primary">
                  {say("Set up my profile", "ساخت پروفایل")}
                </a>
              </div>
            )}
            {me.listed && (
              <WallEditor
                network={network}
                done={(t) => {
                  view(t);
                  region("");
                }}
              />
            )}
            <div className="row tabs">
              {[
                ["feed", say("Everyone", "همه")],
                ["friends", tr("Following")],
                ["stories", say("Stories", "استوری‌ها")],
                ["daily", say("Today’s answers", "پاسخ‌های امروز")],
                ["wall", say("Vinyl wall", "دیوار صفحه‌ها")],
                ["atlas", say("Around the World", "دور دنیا")],
              ].map(([k, title]) => (
                <button
                  onClick={() => view(k)}
                  aria-pressed={tab === k}
                  key={k}
                >
                  {title}
                </button>
              ))}
            </div>
            {tab === "daily" && (
              <>
                <h3>{say(daily[0], daily[1])}</h3>
                <small>
                  {say(
                    "Today’s mix · most reactions first",
                    "میکس امروز · ابتدا بیشترین واکنش",
                  )}
                </small>
              </>
            )}
          </>
        )}
        {!listener && tab === "atlas" && (
          <div className="stack">
            <strong>{say("Musical passport", "گذرنامهٔ موسیقی")}</strong>
            <small>
              {say(
                "Places chosen by listeners. These are fictional tracks, with no verified regional origin.",
                "مکان‌ها را شنوندگان انتخاب کرده‌اند. آهنگ‌ها ساختگی‌اند و خاستگاه منطقه‌ای تأیید نشده است.",
              )}
            </small>
            <div className="row">
              <button onClick={() => region("")} aria-pressed={!place}>
                {say("All places", "همهٔ مکان‌ها")}
              </button>
              {[
                ...new Set(
                  posts.map((p) => p.region).filter((s): s is string => !!s),
                ),
              ].map((r) => (
                <button
                  key={r}
                  onClick={() => region(r)}
                  aria-pressed={place === r}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>
        )}
        {!shown.length && (
          <p>{say("No selections here yet.", "هنوز انتخابی ثبت نشده.")}</p>
        )}
        {shown.map((p) => {
          const author = owner(p.owner);
          if (!author) return null;
          return (
            <article className="post stack" id={p.id} key={p.id}>
              <div className="row">
                <button className="byline" onClick={() => select(p.owner)}>
                  <PersonName p={author} />
                </button>
                <small className="push">
                  {p.kind === "story"
                    ? say("24h story · ", "استوری · ")
                    : p.kind === "daily"
                      ? say("Daily · ", "پرسش روز · ")
                      : ""}
                  {date(p.created)}
                </small>
                {p.owner === me.id && (
                  <button
                    className="icon"
                    aria-label={say("Delete post", "حذف پست")}
                    onClick={() => {
                      if (confirm(say("Delete your post?", "پست حذف شود؟")))
                        lib.run(async () => {
                          await api("/social/posts/" + p.id, "DELETE");
                          await refresh();
                        });
                    }}
                  >
                    <Trash2 />
                  </button>
                )}
              </div>
              {p.caption && <p dir="auto">{p.caption}</p>}
              {p.tracks ? (
                <div className="wall-panel">
                  <strong>
                    <bdi>{p.region}</bdi> · {say("Vinyl wall", "دیوار صفحه‌ها")}
                  </strong>
                  {p.tracks.map((k) => (
                    <SongRow key={k} track={song(k)} library={lib} />
                  ))}
                  <WallSuggestions network={network} post={p} />
                </div>
              ) : (
                <SongRow track={song(p.track)} library={lib} />
              )}
              <div className="row">
                <ReactTo
                  lib={lib}
                  topic={"pick:" + p.id}
                  initial={likes["pick:" + p.id]}
                  refresh={refresh}
                />
                {p.owner !== me.id && (
                  <>
                    {chats.some(
                      (c) => c.peer === p.owner && c.status === "accepted",
                    ) && (
                      <a href={"/inbox?person=" + p.owner + "&reply=" + p.id}>
                        {say("Send a song back", "پاسخ با آهنگ")}
                      </a>
                    )}
                    <button
                      className="link push"
                      onClick={() => select(p.owner)}
                    >
                      {say("View profile", "مشاهدهٔ پروفایل")}
                    </button>
                  </>
                )}
              </div>
            </article>
          );
        })}
      </div>
      <aside className="stack people">
        <div className="eyebrow">
          <Heart /> SoulMatch
        </div>
        <h2>{say("Meet listeners", "آشنایی با شنوندگان")}</h2>
        <select
          aria-label="SoulMatch"
          value={sort}
          onChange={(e) => order(e.target.value)}
        >
          <option value="shared">
            {say("Most shared genres", "بیشترین سبک مشترک")}
          </option>
          <option value="opposite">
            {say("Fewest shared genres", "کمترین سبک مشترک")}
          </option>
          <option value="vibe">
            {say("Same mood emoji first", "اول ایموجی حس مشترک")}
          </option>
        </select>
        <small>
          {say(
            "Based on your visible genres and mood emojis.",
            "بر اساس سبک‌ها و ایموجی‌های حس قابل نمایش.",
          )}
        </small>
        <input
          type="search"
          value={search}
          onChange={(e) => filter(e.target.value)}
          placeholder={say("Find a listener", "جست‌وجوی شنونده")}
          dir="auto"
        />
        {matches.map((p) => (
          <section key={p.id} className="stack">
            <button
              className="byline"
              onClick={() => {
                select(p.id);
                window.scrollTo(0, 0);
              }}
            >
              <PersonName p={p} />
            </button>
            {mutual(p).length ? (
              <strong>
                {num(mutual(p).length)} {say("in common", "مشترک")} ·{" "}
                {mutual(p).map(tr).join("، ")}
              </strong>
            ) : (
              <small>{p.genres.map(tr).join(" · ")}</small>
            )}
            {controls(p)}
          </section>
        ))}
        {!matches.length && (
          <small>{say("No listeners found.", "شنونده‌ای پیدا نشد.")}</small>
        )}
        <a href="/profile">
          {say("Edit my music profile", "ویرایش پروفایل موسیقی من")}
        </a>
      </aside>
    </div>
  );
}
