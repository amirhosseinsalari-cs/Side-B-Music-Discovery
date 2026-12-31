import { useEffect, useRef, useState } from "react";
import { Mail, Send, Disc3 } from "lucide-react";
import {
  gameMoods,
  type Letter,
  type Person,
  type Song,
  type DuetVote,
} from "@mood/contracts";
import { api } from "./api";
import { Plan } from "./connect";
import {
  useLive,
  useWords,
  SongRow,
  SongSelect,
  PersonName,
  Safety,
  type Network,
} from "./social-tools";

export function Messages({ network }: { network: Network }) {
  const { say, num } = useWords();
  const {
    data: { people, chats },
  } = network;
  const [selected, pick] = useState(
    new URLSearchParams(location.search).get("person") ?? "",
  );
  const current = people.find((p) => p.id === selected);
  const pending = chats.filter((c) => c.status === "pending" && c.incoming);
  return (
    <section className="social-page">
      <div className="mail-grid">
        <aside className="stack threads">
          <div className="eyebrow">
            <Mail />
            {say("Inbox", "صندوق پیام")}
          </div>
          <h3>
            {num(pending.length)} {say("new requests", "درخواست جدید")}
          </h3>
          {[...chats]
            .sort(
              (a, b) =>
                Number(pending.includes(b)) - Number(pending.includes(a)),
            )
            .map((c) => {
              const p = people.find((x) => x.id === c.peer);
              return !p ? null : (
                <button
                  key={c.id}
                  className="thread"
                  aria-current={selected === p.id ? "page" : undefined}
                  onClick={() => pick(p.id)}
                >
                  <PersonName p={p} />
                  <small>
                    {c.status === "pending"
                      ? c.incoming
                        ? say("Review request", "بررسی درخواست")
                        : say("Request sent", "درخواست ارسال شد")
                      : c.unread
                        ? num(c.unread) + " " + say("unread", "خوانده‌نشده")
                        : say("Conversation", "گفتگو")}
                  </small>
                </button>
              );
            })}
          <a href="/connect">
            {say("Find someone on Connect", "پیدا کردن شنونده در ارتباطات")}
          </a>
        </aside>
        {current ? (
          <Conversation key={current.id} network={network} peer={current} />
        ) : (
          <div className="mail-empty">
            <Disc3 />
            <h2>{say("Start with a song", "با یک آهنگ شروع کن")}</h2>
            <p>
              {say(
                "Choose a listener or review a request. Chat unlocks only after acceptance.",
                "شنونده‌ای انتخاب کن یا درخواست‌ها را ببین. گفتگو فقط بعد از پذیرش باز می‌شود.",
              )}
            </p>
          </div>
        )}
      </div>
      <Plan network={network} />
    </section>
  );
}
function Conversation({ network, peer }: { network: Network; peer: Person }) {
  const {
    data: { chats, songs, me },
    lib,
    refresh,
  } = network;
  const { say } = useWords();
  const pair = chats.find((c) => c.peer === peer.id);
  const [intro, setIntro] = useState("");
  const base = "/social/chats/" + peer.id;
  const act = (action: string) =>
    lib.run(async () => {
      if (action === "send") await api(base, "POST", { intro: intro || null });
      else await api(base, "PUT", { action });
      await refresh();
      window.dispatchEvent(new Event("sideb-read"));
    });
  return (
    <section className="conversation stack">
      <div className="row">
        <PersonName p={peer} />
        <div className="push">
          <Safety person={peer} network={network} />
        </div>
      </div>
      {!pair ? (
        me.listed && peer.requests ? (
          <div className="invitation stack">
            <h2>{say("Ask to chat", "درخواست گفتگو")}</h2>
            <p>
              {say(
                "You can attach one song. Messages stay locked until your request is accepted.",
                "یک آهنگ ضمیمه کن. ارسال پیام فقط پس از پذیرش درخواست ممکن است.",
              )}
            </p>
            <SongSelect
              songs={songs}
              label={say("Optional song", "آهنگ اختیاری")}
              value={intro}
              set={setIntro}
            />
            <SongRow track={songs.find((t) => t.id === intro)} />
            <button className="primary" onClick={() => act("send")}>
              {say("Send request", "ارسال درخواست")}
            </button>
          </div>
        ) : (
          <a href="/profile">
            {say(
              "Check your profile or this listener’s availability.",
              "پروفایل و امکان ارسال درخواست را بررسی کن.",
            )}
          </a>
        )
      ) : pair.status === "pending" ? (
        <div className="invitation stack">
          <h2>
            {pair.incoming
              ? say("Chat request", "درخواست گفتگو")
              : say("Waiting for acceptance", "در انتظار پذیرش")}
          </h2>
          <SongRow track={songs.find((t) => t.id === pair.intro)} />
          <p>
            {say(
              "No private messages can be sent before acceptance.",
              "تا پیش از پذیرش هیچ پیام خصوصی قابل ارسال نیست.",
            )}
          </p>
          <div className="row">
            {pair.incoming ? (
              <>
                <button className="primary" onClick={() => act("accept")}>
                  {say("Accept", "پذیرش")}
                </button>
                <button onClick={() => act("decline")}>
                  {say("Decline", "رد کردن")}
                </button>
              </>
            ) : (
              <button onClick={() => act("cancel")}>
                {say("Cancel request", "لغو درخواست")}
              </button>
            )}
          </div>
        </div>
      ) : (
        <>
          <ChatBox key={pair.id} peer={peer} network={network} />
          <button
            className="link danger"
            onClick={() => {
              if (
                confirm(
                  say(
                    "End this chat and delete the conversation for both listeners?",
                    "گفتگو برای هر دو نفر حذف شود؟",
                  ),
                )
              )
                act("close");
            }}
          >
            {say("End and delete chat", "پایان و حذف گفتگو")}
          </button>
        </>
      )}
    </section>
  );
}
function ChatBox({ network, peer }: { network: Network; peer: Person }) {
  const {
    lib,
    refresh,
    data: { me, songs, posts },
  } = network;
  const { say, tr, date } = useWords();
  const base = "/social/chats/" + peer.id;
  const { data: letters, error, refresh: read } = useLive<Letter[]>(base, 2600);
  const [body, write] = useState(""),
    [song, choose] = useState(""),
    [sending, busy] = useState(false);
  const [play, openGame] = useState(false);
  const [reveal, allowReveal] = useState(true);
  const voteUrl = "/social/duet/" + peer.id;
  const votes = useLive<DuetVote[]>(voteUrl, 8000);
  const weight = (id: string) =>
    votes.data?.find((v) => v.track === id)?.score ?? 0;
  const chooseVote = (track: string, value: number) =>
    lib.run(async () => {
      const selected =
        votes.data?.find((v) => v.track === track)?.mine === value;
      await api(voteUrl, "PUT", {
        track,
        vote: selected ? "clear" : value > 0 ? "up" : "down",
      });
      await votes.refresh();
    });
  const [picks, selectTracks] = useState(["", "", ""]);
  const [mood, selectMood] = useState("");
  const ready = !!mood && picks.every(Boolean) && new Set(picks).size === 3;
  const send = (payload: object, clear?: () => void) => {
    if (sending || error) return;
    const data = { clientId: crypto.randomUUID(), ...payload };
    lib.run(async () => {
      busy(true);
      try {
        await api(base + "/messages", "POST", data);
        clear?.();
        await Promise.all([read(), refresh()]);
      } finally {
        busy(false);
      }
    });
  };
  const last = letters?.at(-1);
  const wall = useRef<HTMLDivElement>(null);
  const answer = new URLSearchParams(location.search).get("reply");
  const original = posts.find((p) => p.id === answer && p.owner === peer.id);
  useEffect(() => {
    if (!last) return;
    if (wall.current) wall.current.scrollTop = wall.current.scrollHeight;
    const seen = () => {
      if (!document.hidden)
        void api(base + "/read", "PUT", { through: last.id })
          .then(() => {
            window.dispatchEvent(new Event("sideb-read"));
            return refresh();
          })
          .catch(() => {});
    };
    seen();
    document.addEventListener("visibilitychange", seen);
    return () => document.removeEventListener("visibilitychange", seen);
  }, [last?.id, base, refresh]);
  const find = (id: string | null) => songs.find((t) => t.id === id);
  const tracksOf = (m: Letter) =>
    m.song
      ? [
          m.song,
          ...(m.challenge ? [m.challenge.second, m.challenge.third] : []),
        ]
      : [];
  const shared =
    letters
      ?.flatMap(tracksOf)
      .map(find)
      .filter((t): t is Song => !!t) ?? [];
  const unique = [...new Map(shared.map((t) => [t.id, t])).values()];
  const mine =
    letters?.filter((m) => m.sender === me.id).flatMap(tracksOf) ?? [];
  const theirs =
    letters?.filter((m) => m.sender !== me.id).flatMap(tracksOf) ?? [];
  const both = unique.filter(
    (t) => mine.includes(t.id) && theirs.includes(t.id),
  );
  const side = (person: Person, sent: (string | null)[]) =>
    [
      ...new Set(
        [person.listed ? person.pin : null, ...sent].filter(
          (s): s is string => !!s,
        ),
      ),
    ].sort((a, b) => weight(b) - weight(a));
  // Both people get the same order even when opening the mix from opposite sides.
  const [first, second] =
    me.id < peer.id
      ? [side(me, mine), side(peer, theirs)]
      : [side(peer, theirs), side(me, mine)];
  const lead = first.slice(0, 4);
  const mix = [
    ...lead,
    ...second.filter((id) => !lead.includes(id)).slice(0, 4),
  ];
  const related = songs
    .filter((t) => !mix.includes(t.id))
    .sort((a, b) => {
      const score = (t: Song) =>
        mix
          .flatMap((k) => find(k)?.tags ?? [])
          .filter((s) => t.tags.includes(s)).length;
      return score(b) - score(a) + 10 * (weight(b.id) - weight(a.id));
    })
    .slice(0, 2);
  return (
    <>
      {unique.length > 0 && (
        <details className="soundtrack">
          <summary>{say("Friendship soundtrack", "موسیقی دوستی")}</summary>
          {unique.map((t) => (
            <SongRow key={t.id} track={t} library={lib} />
          ))}
          {both.length > 0 && (
            <p>
              {say("Both sent", "انتخاب مشترک")} ·{" "}
              {both.map((t) => t.title).join(" · ")}
            </p>
          )}
          {!!mine.length && !!theirs.length && (
            <>
              <h3>{say("Between Us", "بین ما")}</h3>
              <small>
                {say(
                  "Up to four shared songs per person plus two discoveries by mood.",
                  "تا چهار آهنگ از هر نفر و دو کشف تازه بر اساس حس آهنگ‌های مشترک.",
                )}
              </small>
              <p>
                {say(
                  "Both votes shape the order and the next discoveries.",
                  "رأی هر دو نفر روی ترتیب و پیشنهادهای بعدی اثر دارد.",
                )}
              </p>
              {[...mix, ...related.map((t) => t.id)].map((id) => (
                <div key={id} className="row">
                  <SongRow track={find(id)} />
                  {[1, -1].map((v) => (
                    <button
                      key={v}
                      className="compact"
                      aria-label={
                        (v > 0
                          ? say("More like ", "بیشتر شبیه ")
                          : say("Less like ", "کمتر شبیه ")) + find(id)?.title
                      }
                      aria-pressed={
                        votes.data?.find((t) => t.track === id)?.mine === v
                      }
                      onClick={() => chooseVote(id, v)}
                    >
                      {v > 0 ? "+" : "−"}
                    </button>
                  ))}
                </div>
              ))}
              {votes.data?.some((v) => v.mine !== 0) && (
                <button
                  onClick={() =>
                    lib.run(async () => {
                      for (const v of votes.data ?? [])
                        if (v.mine)
                          await api(voteUrl, "PUT", {
                            track: v.track,
                            vote: "clear",
                          });
                      await votes.refresh();
                    })
                  }
                >
                  {say("Reset my mix votes", "پاک کردن رأی‌های من")}
                </button>
              )}
            </>
          )}
        </details>
      )}
      {error ? (
        <p>{tr(error)}</p>
      ) : (
        <div
          ref={wall}
          role="log"
          className="message-log"
          aria-label={say("Chat history", "تاریخچهٔ گفتگو")}
        >
          {!letters?.length && (
            <p>
              {say(
                "You’re connected. Send a message or a song letter.",
                "حالا می‌توانید پیام یا نامهٔ موسیقی بفرستید.",
              )}
            </p>
          )}
          {letters?.map((m) => (
            <div
              className={"letter " + (m.sender === me.id ? "outgoing" : "")}
              key={m.id}
            >
              {m.challenge && (
                <strong>{say("Guess My Mood", "حسم را حدس بزن")}</strong>
              )}
              {tracksOf(m).map((id) => (
                <SongRow key={id} track={find(id)} library={lib} />
              ))}
              {m.challenge &&
                (m.challenge.mood ? (
                  <p>
                    {say("Secret mood", "حس پنهان")} {m.challenge.mood} ·{" "}
                    {m.challenge.guess ? (
                      <>
                        {say("Guess", "حدس")} {m.challenge.guess}{" "}
                        {m.challenge.guess === m.challenge.mood &&
                          say(" · A match!", " · درست بود!")}
                      </>
                    ) : (
                      say("Waiting for a guess", "در انتظار حدس")
                    )}
                  </p>
                ) : m.challenge.guess ? (
                  <small>
                    {say(
                      "Guess sent. The creator kept the mood private.",
                      "حدس ارسال شد. سازنده حس را خصوصی نگه داشت.",
                    )}
                  </small>
                ) : (
                  <>
                    <small>
                      {say(
                        "One guess · uses one message. The creator chooses whether to reveal.",
                        "یک حدس با هزینهٔ یک پیام. نمایش پاسخ با انتخاب سازنده است.",
                      )}
                    </small>
                    <div className="row">
                      {gameMoods.map((emoji) => (
                        <button
                          type="button"
                          className="emoji"
                          key={emoji}
                          disabled={sending}
                          aria-label={say("Guess ", "حدس ") + emoji}
                          onClick={() =>
                            send({ guess: { round: m.id, mood: emoji } })
                          }
                        >
                          {emoji}
                        </button>
                      ))}
                    </div>
                  </>
                ))}
              {m.body && (
                <p dir="auto">
                  {m.isGuess && say("Guess · ", "حدس · ")}
                  {m.body}
                </p>
              )}
              <small>{date(m.created)}</small>
            </div>
          ))}
        </div>
      )}
      {original && (
        <small>
          {say("Send a song back to", "پاسخ موسیقی به")}{" "}
          {find(original.track)?.title}
        </small>
      )}
      <button
        type="button"
        className="link"
        aria-expanded={play}
        disabled={sending}
        onClick={() => openGame(!play)}
      >
        {play
          ? say("Back to messages", "بازگشت به پیام‌ها")
          : say("Play Guess My Mood", "بازی حدس حس")}
      </button>
      {play ? (
        <form
          className="stack send-form"
          onSubmit={(e) => {
            e.preventDefault();
            if (!ready) return;
            send(
              {
                song: picks[0],
                challenge: { second: picks[1], third: picks[2], mood, reveal },
              },
              () => {
                selectTracks(["", "", ""]);
                selectMood("");
                openGame(false);
              },
            );
          }}
        >
          <strong>
            {say(
              "Choose three different songs and a secret mood.",
              "سه آهنگ متفاوت و یک حس پنهان انتخاب کن.",
            )}
          </strong>
          <label>
            <input
              type="checkbox"
              checked={reveal}
              onChange={(e) => allowReveal(e.target.checked)}
            />{" "}
            {say("Reveal after one guess", "نمایش پس از یک حدس")}
          </label>
          <small>
            {say("Each turn uses one message.", "هر نوبت یک پیام حساب می‌شود.")}
          </small>
          {picks.map((v, i) => (
            <SongSelect
              key={i}
              songs={songs.filter((t) => v === t.id || !picks.includes(t.id))}
              value={v}
              label={say("Clue ", "سرنخ ") + (i + 1)}
              set={(t) => selectTracks(picks.map((p, j) => (i === j ? t : p)))}
            />
          ))}
          <div className="row">
            {gameMoods.map((v) => (
              <button
                type="button"
                key={v}
                className="emoji"
                aria-pressed={mood === v}
                aria-label={say("Secret mood ", "حس پنهان ") + v}
                onClick={() => selectMood(v)}
              >
                {v}
              </button>
            ))}
            <button
              className="primary push"
              disabled={!ready || sending || !!error}
            >
              {say("Send challenge", "ارسال چالش")}
            </button>
          </div>
        </form>
      ) : (
        <form
          className="stack send-form"
          onSubmit={(e) => {
            e.preventDefault();
            if (!body.trim() && !song) return;
            send({ body, song: song || null }, () => {
              write("");
              choose("");
            });
          }}
        >
          <div className="row">
            <SongSelect
              songs={songs}
              value={song}
              set={choose}
              label={say("Attach a song", "پیوست آهنگ")}
            />
            {["❤️", "🎧", "🔥", "🥹"].map((v) => (
              <button
                className="emoji"
                key={v}
                type="button"
                onClick={() => write(body + v)}
                disabled={body.length + v.length > 600}
              >
                {v}
              </button>
            ))}
          </div>
          <div className="row">
            <input
              dir="auto"
              className="grow"
              disabled={sending}
              value={body}
              onChange={(e) => write(e.target.value)}
              maxLength={600}
              placeholder={
                song
                  ? say("Add a dedication", "متن تقدیم")
                  : say("Write a message", "پیام بنویس")
              }
            />
            <button
              className="primary"
              disabled={!!error || sending || (!body.trim() && !song)}
            >
              <Send />
              {say("Send", "ارسال")}
            </button>
          </div>
        </form>
      )}
    </>
  );
}
