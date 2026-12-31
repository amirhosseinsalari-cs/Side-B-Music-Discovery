import { useState } from "react";
import {
  modes,
  type Circle,
  type CircleData,
  type Secret,
  type LabData,
  type Post,
} from "@mood/contracts";
import { api } from "./api";
import {
  SongRow,
  SongSelect,
  useWords,
  useLive,
  type Network,
} from "./social-tools";
const root = "/social/clubs";
type Props = { network: Network; reload: () => Promise<void> };
export function Clubhouse({ network }: { network: Network }) {
  const {
    data: { me },
    lib,
  } = network;
  const { say, tr } = useWords();
  const { data, refresh, error } = useLive<CircleData>(
    me.listed ? root : "",
    6500,
  );
  const [mode, choose] = useState("room"),
    [name, write] = useState("");
  const [invite, code] = useState(
    new URLSearchParams(location.search).get("invite") ?? "",
  );
  const [mood, feel] = useState("calm");
  const [tab, view] = useState("clubs");
  const [active, focus] = useState("");
  const titles = {
    room: say("Mood Rooms", "اتاق‌های حس"),
    relay: say("Pass the Vinyl", "چرخش صفحه"),
    battle: say("Music Battles", "رقابت موسیقی"),
  };
  const selected =
    data?.circles.find((r) => r.id === active) ?? data?.circles[0];
  const choices = [titles.room, titles.relay, titles.battle];
  const send = (join: boolean) =>
    lib.run(async () => {
      const r = await api(
        root + (join ? "/join" : ""),
        "POST",
        join ? { invite: invite.trim() } : { mode, title: name },
      );
      write("");
      code("");
      focus(r.id ?? "");
      await refresh();
    });
  return (
    <div className="lab stack">
      <div className="row tabs">
        <a href="/connect">{say("Back to feed", "بازگشت به پست‌ها")}</a>
        <button onClick={() => view("clubs")} aria-pressed={tab === "clubs"}>
          {say("Listening clubs", "باشگاه‌های موسیقی")}
        </button>
        <button onClick={() => view("secret")} aria-pressed={tab === "secret"}>
          {say("Secret Soundtrack", "موسیقی ناشناس")}
        </button>
      </div>
      {!me.listed ? (
        <a href="/profile">
          {say("Join Connect to interact.", "برای تعامل به ارتباطات بپیوند.")}
        </a>
      ) : error ? (
        <button onClick={refresh}>{tr("Retry")}</button>
      ) : tab === "clubs" ? (
        <div className="club-grid">
          <aside className="stack">
            <div className="press stack">
              <h3>{say("Start a club", "ایجاد باشگاه")}</h3>
              <select
                aria-label={say("Club type", "نوع باشگاه")}
                value={mode}
                onChange={(e) => choose(e.target.value)}
              >
                {["room", "relay", "battle"].map((k, i) => (
                  <option key={k} value={k}>
                    {choices[i]}
                  </option>
                ))}
              </select>
              <input
                value={name}
                dir="auto"
                onChange={(e) => write(e.target.value)}
                maxLength={60}
                placeholder={say("Name or theme", "نام یا موضوع")}
              />
              <button
                className="primary"
                disabled={!name.trim()}
                onClick={() => send(false)}
              >
                {say("Create club", "ساخت باشگاه")}
              </button>
              <small>
                {say(
                  "Only Connect members with an invitation code can join. Share it privately.",
                  "فقط اعضا با کد دعوت می‌توانند بپیوندند. کد را خصوصی بفرست.",
                )}
              </small>
              <input
                dir="ltr"
                value={invite}
                onChange={(e) => code(e.target.value)}
                placeholder={say("Invitation code", "کد دعوت")}
              />
              <button
                disabled={!/^[\w-]{32}$/.test(invite.trim())}
                onClick={() => send(true)}
              >
                {say("Join club", "پیوستن به باشگاه")}
              </button>
            </div>
            {data?.circles.map((r) => (
              <button
                key={r.id}
                aria-pressed={selected?.id === r.id}
                onClick={() => focus(r.id)}
              >
                <bdi>{r.title}</bdi> · {titles[r.mode]}
              </button>
            ))}
          </aside>
          {selected ? (
            <Room
              key={selected.id}
              room={selected}
              network={network}
              reload={refresh}
              title={titles[selected.mode]}
            />
          ) : (
            <div className="panel stack">
              <h2>
                {say("What will you play together?", "با هم چه بازی می‌کنید؟")}
              </h2>
              {[
                say(
                  "Recommend a track with a note. One vote per person ranks the playlist.",
                  "یک آهنگ با یادداشت پیشنهاد بده. هر نفر یک رأی برای رتبه‌بندی آهنگ‌ها دارد.",
                ),
                say(
                  "Each member adds one song and passes the code on. The tenth song completes the record.",
                  "هر عضو یک آهنگ اضافه می‌کند و کد را می‌فرستد. آهنگ دهم صفحه را کامل می‌کند.",
                ),
                say(
                  "Two picks compete. Other members vote privately until the host closes the round.",
                  "دو آهنگ رقابت می‌کنند. بقیه تا پایان رقابت به‌صورت خصوصی رأی می‌دهند.",
                ),
              ].map((t, i) => (
                <div key={t}>
                  <h3>{choices[i]}</h3>
                  <p>{t}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <>
          <div className="press stack">
            <h2>{say("Secret Soundtrack", "موسیقی ناشناس")}</h2>
            <p>
              {say(
                "Ask members for one song. The first reply closes your prompt. Names stay hidden until both choose to reveal them. Blocking here hides future anonymous exchanges.",
                "از اعضا یک آهنگ بخواه. اولین پاسخ درخواست را می‌بندد. نام‌ها تنها با رضایت دوطرفه نشان داده می‌شوند. مسدود کردن اینجا تبادل ناشناس آینده را پنهان می‌کند.",
              )}
            </p>
            <div className="row">
              <select
                value={mood}
                aria-label={say("Mood for a song", "حس آهنگ")}
                onChange={(e) => feel(e.target.value)}
              >
                {modes.map((m) => (
                  <option key={m} value={m}>
                    {tr(m)}
                  </option>
                ))}
              </select>
              <button
                className="primary"
                onClick={() =>
                  lib.run(async () => {
                    await api("/social/secrets", "POST", { mood });
                    await refresh();
                  })
                }
              >
                {say("Ask anonymously", "درخواست ناشناس")}
              </button>
            </div>
          </div>
          <div className="press-grid">
            {data?.secrets.map((s) => (
              <Exchange
                key={s.id}
                item={s}
                network={network}
                reload={refresh}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
function Room({
  network,
  room: r,
  reload,
  title,
}: Props & { room: Circle; title: string }) {
  const { say, num } = useWords();
  const {
    lib,
    data: { songs },
  } = network;
  const [track, pick] = useState(""),
    [note, write] = useState(""),
    [credit, sign] = useState(false);
  const battle = r.mode === "battle",
    room = r.mode === "room",
    entered = r.entries.some((e) => e.mine);
  const ranked =
    room || (r.closed && battle)
      ? [...r.entries].sort((a, b) => (b.votes ?? 0) - (a.votes ?? 0))
      : r.entries;
  const [drafts, update] = useState<Record<string, string>>({});
  const act = (
    action: string,
    extra: { entry?: string; [key: string]: unknown } = {},
  ) =>
    lib.run(async () => {
      await api(root + "/" + r.id, "PUT", { action, ...extra });
      if (action === "reply" && extra.entry)
        update((old) => ({ ...old, [extra.entry!]: "" }));
      if (action === "add") {
        pick("");
        write("");
        sign(false);
      }
      await reload();
    });
  return (
    <section className="panel stack">
      <div className="eyebrow">
        {title} · {num(r.joined)} {say("members", "عضو")}
      </div>
      <h2 dir="auto">{r.title}</h2>
      {r.closed ? (
        <strong>{say("Final selection", "انتخاب نهایی")}</strong>
      ) : (
        <>
          {r.invite && (
            <details>
              <summary>{say("Invite a friend", "دعوت دوست")}</summary>
              <div className="row">
                <code dir="ltr">{r.invite}</code>
                <button
                  onClick={() =>
                    lib.run(async () => {
                      await navigator.clipboard.writeText(
                        location.origin + "/connect?invite=" + r.invite,
                      );
                      lib.toast("Link copied");
                    })
                  }
                >
                  {say("Copy invitation link", "کپی پیوند دعوت")}
                </button>
                {r.host && (
                  <button onClick={() => act("rotate")}>
                    {say("Replace code", "تعویض کد")}
                  </button>
                )}
              </div>
            </details>
          )}
          <p>
            {battle
              ? say(
                  "Two entries. The other members vote in secret. The host reveals results when voting ends.",
                  "دو انتخاب و رأی مخفی بقیهٔ اعضا. میزبان نتایج را در پایان آشکار می‌کند.",
                )
              : room
                ? say(
                    "Add a song and a note, then vote for your favorite contribution.",
                    "آهنگ و یادداشت بگذار و به پیشنهاد دلخواهت رأی بده.",
                  )
                : say(
                    "One turn per member. Add a track, then pass the invitation on.",
                    "هر عضو یک نوبت. آهنگت را اضافه کن و دعوت را بفرست.",
                  )}
          </p>
          {(room || (!entered && (!battle || r.entries.length < 2))) && (
            <>
              <SongSelect
                songs={songs.filter(
                  (t) => !r.entries.some((e) => e.track === t.id),
                )}
                value={track}
                set={pick}
                label={say("Club song", "آهنگ باشگاه")}
              />
              {room && (
                <input
                  maxLength={180}
                  placeholder={say("Note to the room", "یادداشت برای اتاق")}
                  dir="auto"
                  value={note}
                  onChange={(e) => write(e.target.value)}
                />
              )}
              <label>
                <input
                  type="checkbox"
                  checked={credit}
                  onChange={(e) => sign(e.target.checked)}
                />{" "}
                {battle
                  ? say("Credit me after voting", "نمایش نامم بعد از رأی‌گیری")
                  : say("Show my nickname", "نمایش نامم")}
              </label>
              <button
                className="primary"
                disabled={!track}
                onClick={() => act("add", { track, note, credit })}
              >
                {say("Contribute", "افزودن آهنگ")}
              </button>
            </>
          )}
        </>
      )}
      {ranked.map((e, i) => (
        <div className="stack club-pick" key={e.id}>
          <small>
            #{num(i + 1)} ·{" "}
            {e.alias ??
              (e.mine
                ? say("Your pick", "انتخاب تو")
                : say("Anonymous", "ناشناس"))}
          </small>
          <SongRow track={songs.find((t) => t.id === e.track)} />
          {e.note && <p dir="auto">{e.note}</p>}
          {room &&
            e.replies.map((reply) => (
              <div className="row" key={reply.id}>
                <span dir="auto">{reply.body}</span>
                {(reply.mine || r.host) && (
                  <button
                    className="link danger"
                    onClick={() => act("erase", { reply: reply.id })}
                  >
                    {say("Remove reply", "حذف پاسخ")}
                  </button>
                )}
              </div>
            ))}
          {room && !r.closed && (
            <div className="row">
              <input
                maxLength={180}
                dir="auto"
                placeholder={say("Reply to this pick", "پاسخ به این آهنگ")}
                value={drafts[e.id] ?? ""}
                onChange={(ev) =>
                  update({ ...drafts, [e.id]: ev.target.value })
                }
              />
              <button
                disabled={!drafts[e.id]?.trim()}
                onClick={() =>
                  act("reply", { entry: e.id, body: drafts[e.id] })
                }
              >
                {say("Reply to room", "پاسخ به اتاق")}
              </button>
            </div>
          )}
          <div className="row">
            {e.votes !== null && r.mode !== "relay" && (
              <span>
                {num(e.votes)} {say(e.votes === 1 ? "vote" : "votes", "رأی")}
              </span>
            )}
            {!r.closed &&
              !e.mine &&
              (room || (battle && !entered && r.entries.length === 2)) && (
                <button
                  aria-pressed={e.voted}
                  onClick={() => act("vote", { entry: e.id })}
                >
                  {e.voted
                    ? say("Your vote", "رأی تو")
                    : say("Vote", "رأی بده")}
                </button>
              )}
            {(e.mine || r.host) && (
              <button
                className="link danger"
                onClick={() => {
                  if (
                    confirm(
                      say(
                        "Remove this pick and its votes?",
                        "این انتخاب و رأی‌هایش حذف شوند؟",
                      ),
                    )
                  )
                    act("remove", { entry: e.id });
                }}
              >
                {say("Remove pick", "حذف انتخاب")}
              </button>
            )}
          </div>
        </div>
      ))}
      <div className="row">
        {r.host && !r.closed && (
          <button
            disabled={battle && r.entries.length !== 2}
            onClick={() => {
              if (
                confirm(
                  say(
                    "Close entries and voting?",
                    "انتخاب و رأی‌گیری بسته شود؟",
                  ),
                )
              )
                act("close");
            }}
          >
            {say("Close round", "پایان دور")}
          </button>
        )}
        <button
          className="link danger"
          onClick={() => {
            if (
              confirm(
                r.host
                  ? say(
                      "Delete this club for everyone?",
                      "باشگاه برای همه حذف شود؟",
                    )
                  : say(
                      "Leave and remove your contributions?",
                      "خروج و حذف مشارکت‌هایت؟",
                    ),
              )
            )
              act("leave");
          }}
        >
          {r.host
            ? say("Delete club", "حذف باشگاه")
            : say("Leave club", "خروج از باشگاه")}
        </button>
      </div>
    </section>
  );
}

function Exchange({ network, reload, item: s }: Props & { item: Secret }) {
  const { say, tr } = useWords();
  const [track, pick] = useState("");
  const {
    data: { songs },
    lib,
  } = network;
  const act = (action: string) =>
    lib.run(async () => {
      await api(
        "/social/secrets/" + s.id,
        "PUT",
        action === "answer" ? { action, track } : { action },
      );
      if (action === "report") lib.toast("Report sent for review");
      await reload();
    });
  return (
    <div className="panel stack">
      <small>
        {s.mine
          ? say("Your request", "درخواست تو")
          : s.track
            ? say("Your answer", "پاسخ تو")
            : say("Anonymous request", "درخواست ناشناس")}
      </small>
      <h3>{tr(s.mood)}</h3>
      {s.track ? (
        <>
          <SongRow track={songs.find((t) => t.id === s.track)} />
          {s.thanks ? (
            <strong>{say("Thanks sent", "تشکر ارسال شد")}</strong>
          ) : (
            s.mine && (
              <button onClick={() => act("thanks")}>
                {say("Send thanks", "تشکر")}
              </button>
            )
          )}
          {s.alias ? (
            <bdi>{s.alias}</bdi>
          ) : s.agreed ? (
            <small>
              {say("Waiting for mutual consent", "منتظر رضایت دوطرفه")}
            </small>
          ) : (
            <button
              onClick={() => {
                if (
                  confirm(
                    say(
                      "Reveal your nickname if they also agree?",
                      "اگر او هم موافق بود نامت نشان داده شود؟",
                    ),
                  )
                )
                  act("reveal");
              }}
            >
              {say("Agree to reveal", "رضایت برای نمایش نام")}
            </button>
          )}
        </>
      ) : (
        !s.mine && (
          <>
            <SongSelect
              songs={songs}
              value={track}
              set={pick}
              label={say("Anonymous song", "آهنگ ناشناس")}
            />
            <button disabled={!track} onClick={() => act("answer")}>
              {say("Answer with song", "پاسخ با آهنگ")}
            </button>
          </>
        )
      )}
      <div className="row">
        {(!s.mine || s.track) && (
          <>
            <button className="link" onClick={() => act("report")}>
              {say("Report", "گزارش")}
            </button>
            <button
              className="link danger"
              onClick={() => {
                if (
                  confirm(
                    say(
                      "Block future anonymous exchanges with this person?",
                      "تبادل ناشناس با این فرد مسدود شود؟",
                    ),
                  )
                )
                  act("block");
              }}
            >
              {say("Block anonymously", "مسدود کردن ناشناس")}
            </button>
          </>
        )}
        {(s.mine || s.track) && (
          <button
            className="link"
            onClick={() => {
              if (
                confirm(
                  say(
                    "Delete this exchange for both people?",
                    "تبادل برای هر دو حذف شود؟",
                  ),
                )
              )
                act("remove");
            }}
          >
            {tr("Delete")}
          </button>
        )}
      </div>
    </div>
  );
}
export function WallSuggestions({
  network,
  post,
}: {
  network: Network;
  post: Post;
}) {
  const { lib, data, refresh } = network;
  const { say } = useWords();
  const [song, pick] = useState("");
  const update = (payload: object) =>
    lib.run(async () => {
      await api("/social/wall/" + post.id, "PUT", payload);
      pick("");
      await refresh();
    });
  if (post.owner === data.me.id)
    return (
      <>
        {post.suggestions.map((s) => (
          <div key={s.id} className="row">
            <strong>
              {say("Suggested", "پیشنهاد شد")} ·{" "}
              {data.songs.find((t) => t.id === s.track)?.title}
            </strong>
            <button
              onClick={() => update({ action: "approve", suggestion: s.id })}
            >
              {say("Add to wall", "افزودن به دیوار")}
            </button>
            <button
              onClick={() => update({ action: "decline", suggestion: s.id })}
            >
              {say("Decline", "رد کردن")}
            </button>
          </div>
        ))}
      </>
    );
  if (
    !data.me.listed ||
    !post.tracks ||
    post.tracks.length >= 10 ||
    !data.chats.some((c) => c.peer === post.owner && c.status === "accepted")
  )
    return null;
  return (
    <details>
      <summary>{say("Suggest a track", "پیشنهاد آهنگ")}</summary>
      {post.suggestions.length > 0 && (
        <small>
          {say("Waiting for approval", "در انتظار تأیید")} ·{" "}
          {data.songs.find((t) => t.id === post.suggestions[0].track)?.title}
        </small>
      )}
      <div className="row">
        <SongSelect
          value={song}
          set={pick}
          songs={data.songs.filter((s) => !post.tracks!.includes(s.id))}
          label={say("Wall suggestion", "پیشنهاد دیوار")}
        />
        <button
          disabled={!song}
          onClick={() => update({ action: "suggest", track: song })}
        >
          {say("Send suggestion", "ارسال پیشنهاد")}
        </button>
      </div>
    </details>
  );
}
export function WallEditor({
  network,
  done,
}: {
  network: Network;
  done: (tab: string) => void;
}) {
  const { say } = useWords();
  const { data, refresh } = useLive<LabData>("/social/lab");
  const {
    lib,
    data: { songs },
  } = network;
  const [tracks, choose] = useState<string[]>([]),
    [region, locate] = useState(""),
    [caption, write] = useState("");
  const records = data?.records.filter((r) => !r.opens) ?? [];
  return (
    <details className="panel">
      <summary>
        {say("Build my vinyl wall & passport", "ساخت دیوار صفحه و گذرنامهٔ من")}
      </summary>
      <div className="stack">
        <p>
          {say(
            "Preview your picks, then publish to members. Choose a place to represent if you want a passport entry. No GPS. All tracks are fictional.",
            "پیش‌نمایش را ببین و برای اعضا منتشر کن. برای گذرنامه یک مکان دلخواه بنویس. موقعیت‌یابی خاموش است و آهنگ‌ها ساختگی‌اند.",
          )}
        </p>
        {records.length > 0 && (
          <select
            aria-label={say("Use private vinyl", "استفاده از صفحهٔ خصوصی")}
            value=""
            onChange={(e) =>
              choose(records.find((r) => r.id === e.target.value)?.tracks ?? [])
            }
          >
            <option value="">
              {say("Choose a saved vinyl", "انتخاب صفحهٔ ذخیره‌شده")}
            </option>
            {records.map((r) => (
              <option value={r.id} key={r.id}>
                {r.tracks
                  .map((k) => songs.find((t) => t.id === k)?.title)
                  .join(" · ")}
              </option>
            ))}
          </select>
        )}
        {tracks.length < 10 && (
          <SongSelect
            songs={songs.filter((t) => !tracks.includes(t.id))}
            label={say("Add a wall song", "افزودن آهنگ به دیوار")}
            value=""
            set={(id) => {
              if (id) choose([...tracks, id]);
            }}
          />
        )}
        <input
          dir="auto"
          placeholder={say(
            "Region or city (optional)",
            "شهر یا منطقه (اختیاری)",
          )}
          value={region}
          maxLength={50}
          onChange={(e) => locate(e.target.value)}
        />
        <input
          dir="auto"
          placeholder={say("Sleeve note", "یادداشت صفحه")}
          value={caption}
          maxLength={180}
          onChange={(e) => write(e.target.value)}
        />
        {tracks.length > 0 && (
          <div className="wall-panel">
            <strong>{region}</strong>
            <p>{caption}</p>
            {tracks.map((id) => (
              <div key={id} className="row">
                <SongRow track={songs.find((t) => t.id === id)} />
                <button
                  className="link"
                  onClick={() => choose(tracks.filter((k) => k !== id))}
                >
                  {say("Remove", "حذف")}
                </button>
              </div>
            ))}
          </div>
        )}
        <button
          disabled={!tracks.length}
          className="primary"
          onClick={() =>
            lib.run(async () => {
              await api("/social/wall", "POST", { tracks, region, caption });
              choose([]);
              locate("");
              write("");
              await Promise.all([network.refresh(), refresh()]);
              done(region.trim() ? "atlas" : "wall");
            })
          }
        >
          {say("Publish on wall", "انتشار روی دیوار")}
        </button>
      </div>
    </details>
  );
}
