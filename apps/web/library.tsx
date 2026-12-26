import { useEffect, useState } from "react";
import { ArrowDown, ArrowUp, Trash2 } from "lucide-react";
import {
  choices,
  reasons,
  type Entry,
  type Collection,
  type Card,
} from "@mood/contracts";
import { api } from "./api";
import { Tracks, type Library } from "./tracks";
import { Tags, Share, Notice } from "./discover";

function Edit({ lib, c }: { lib: Library; c?: Collection }) {
  const [name, setName] = useState(c?.name || ""),
    [description, setDesc] = useState(c?.description || ""),
    [tags, setTags] = useState(c?.tags || []),
    [label, setLabel] = useState("");
  const base = "/collections" + (c ? "/" + c.id : "");
  const { run, reload } = lib;
  function mutate(path: string, method: string, body?: unknown) {
    run(async () => {
      await api(base + path, method, body);
      await reload();
      lib.toast("Collection updated");
      if (!c) {
        setName("");
        setDesc("");
        setTags([]);
      }
    });
  }
  function move(i: number, d: number) {
    if (!c) return;
    const tracks = c.items.map((t) => t.id);
    tracks.splice(i + d, 0, ...tracks.splice(i, 1));
    mutate("/order", "PUT", { tracks });
  }
  return (
    <section className="panel stack">
      <h2>{c ? c.name : "New collection"}</h2>
      {c && (
        <small>
          {c.moderation !== "active"
            ? c.moderation + " by an Admin"
            : c.token
              ? "Public"
              : "Private"}{" "}
          · {c.followers} followers · {c.items.length} tracks{" "}
          {c.provenance.title || c.provenance.summary}
        </small>
      )}
      {c?.moderation !== "deleted" && (
        <>
          <input
            placeholder="Collection name"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <input
            placeholder="Optional description"
            value={description}
            onChange={(e) => setDesc(e.target.value)}
          />
          <Tags tags={tags} change={setTags} />
          {label && <p>{label} suggestion · Edit or save below.</p>}
          {label === "Template" && <Notice />}
          <div className="row">
            <button
              className="primary"
              disabled={!tags.length || !name.trim()}
              onClick={() =>
                mutate("", c ? "PATCH" : "POST", { name, tags, description })
              }
            >
              {c ? "Save changes" : "Create collection"}
            </button>
            {c && !!c.items.length && (
              <button
                onClick={() =>
                  run(async () => {
                    const data = await api(base + "/suggest-name", "POST");
                    setName(data.title);
                    setDesc(data.summary);
                    setLabel(data.source);
                  })
                }
              >
                Suggest name
              </button>
            )}
            {c?.token ? (
              <>
                <Share path={"/c/" + c.token} lib={lib} />
                <button onClick={() => mutate("/publication", "DELETE")}>
                  Unpublish
                </button>
              </>
            ) : (
              c &&
              c.moderation === "active" &&
              (lib.me?.curator ? (
                <button
                  disabled={!c.items.length}
                  onClick={() => {
                    if (
                      confirm(
                        "Make the saved name, description, tags, curator name and tracks public?",
                      )
                    )
                      mutate("/publication", "POST", { confirm: true });
                  }}
                >
                  Publish
                </button>
              ) : (
                <a href="/profile">Enable Curator mode to publish</a>
              ))
            )}
          </div>
          {c && !c.items.length && <a href="/discover">Find music to add</a>}
          {c && (
            <Tracks
              items={c.items}
              lib={lib}
              extra={(t, i) => (
                <div className="row">
                  <button
                    aria-label="Move up"
                    disabled={!i}
                    onClick={() => move(i, -1)}
                  >
                    <ArrowUp />
                  </button>
                  <button
                    aria-label="Move down"
                    disabled={i === c.items.length - 1}
                    onClick={() => move(i, 1)}
                  >
                    <ArrowDown />
                  </button>
                  <button
                    aria-label="Remove track"
                    onClick={() => mutate("/tracks/" + t.id, "DELETE")}
                  >
                    <Trash2 />
                  </button>
                </div>
              )}
            />
          )}
        </>
      )}
      {c && (
        <button
          className="danger"
          onClick={() => {
            if (confirm("Delete the collection and revoke its link?"))
              mutate("", "DELETE", { confirm: true });
          }}
        >
          Delete collection
        </button>
      )}
    </section>
  );
}
export function Collections({ lib }: { lib: Library }) {
  const [filter, set] = useState("");
  return (
    <>
      <Edit lib={lib} />
      <label>
        Filter by mood{" "}
        <select value={filter} onChange={(e) => set(e.target.value)}>
          <option value="">All moods</option>
          {choices.map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
      </label>
      {lib.collections
        .filter((c) => !filter || c.tags.includes(filter))
        .map((c) => (
          <Edit key={c.id} lib={lib} c={c} />
        ))}
    </>
  );
}
export function History({ lib }: { lib: Library }) {
  const [insights, chart] = useState<
    { week: string; tag: string; total: number }[]
  >([]);
  const [list, setList] = useState<Entry[]>([]),
    [page, setPage] = useState(0),
    [tag, setTag] = useState(""),
    [from, setFrom] = useState(""),
    [to, setTo] = useState("");
  const load = (page: number) =>
    lib.run(async () => {
      const query = new URLSearchParams({ page: String(page) });
      if (tag) query.set("tag", tag);
      if (from) query.set("from", from);
      if (to) query.set("to", to);
      setList(await api("/history?" + query));
      setPage(page);
      chart(await api("/history/insights"));
    });
  useEffect(() => load(0), []);
  const remove = (id = "") => {
    if (
      confirm(
        "Permanently delete " +
          (id ? "this mood" : "all history") +
          " and related activity?",
      )
    )
      lib.run(async () => {
        await api("/history" + (id ? "/" + id : ""), "DELETE", {
          confirm: true,
        });
        load(0);
      });
  };
  return (
    <>
      <div className="row">
        <select
          aria-label="Mood filter"
          value={tag}
          onChange={(e) => setTag(e.target.value)}
        >
          <option value="">All tags</option>
          {choices.map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
        <label>
          From{" "}
          <input
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
          />
        </label>
        <label>
          To{" "}
          <input
            type="date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
          />
        </label>
        <button onClick={() => load(0)}>Filter</button>
        <button className="danger push" onClick={() => remove()}>
          Delete all history
        </button>
      </div>
      {insights.length > 0 && (
        <details>
          <summary>Weekly mood tags</summary>
          {insights.map((r) => (
            <div className="row" key={r.week + r.tag}>
              <span>
                {r.week} · {r.tag}
              </span>
              <meter
                value={r.total}
                max={Math.max(...insights.map((x) => x.total))}
              />
              {r.total}
            </div>
          ))}
        </details>
      )}
      {!list.length && (
        <p>
          No moods here. <a href="/discover">Describe a mood</a> or change your
          filters.
        </p>
      )}
      {list.map((e) => (
        <section key={e.id} className="panel stack">
          <small>{new Date(e.created).toLocaleString()}</small>
          <h2>
            {e.input.text} {e.input.emoji.join(" ")} ·{" "}
            {e.result.profile.tags.join(", ")}
          </h2>
          <small>
            {e.result.source} · {e.result.revision} refinements
          </small>
          {e.result.fallback && <Notice />}
          {e.events.length > 0 && (
            <p>
              {e.events
                .map(
                  (x) =>
                    x.kind +
                    " · " +
                    (e.result.items.find((t) => t.id === x.track)?.title ||
                      x.track),
                )
                .join(" / ")}
            </p>
          )}
          <Tracks items={e.result.items} lib={lib} result={e.result} />
          <a href={"/discover?replay=" + e.id}>Use this mood again</a>
          <button onClick={() => remove(e.id)}>Delete entry</button>
        </section>
      ))}
      <div className="row">
        <button disabled={!page} onClick={() => load(page - 1)}>
          Previous
        </button>
        <button disabled={list.length < 10} onClick={() => load(page + 1)}>
          Next
        </button>
      </div>
    </>
  );
}
export function Profile({ lib }: { lib: Library }) {
  const [name, rename] = useState(lib.me?.name || ""),
    [password, change] = useState(""),
    [currentPassword, check] = useState("");
  const [cards, set] = useState<Card[]>([]);
  const load = () => lib.run(async () => set(await api("/cards")));
  useEffect(load, []);
  return (
    <div className="stack">
      <p>
        {lib.me?.name} · {lib.me?.counts.up} upvotes · {lib.me?.counts.down}{" "}
        downvotes
      </p>
      <label>
        <input
          type="checkbox"
          checked={lib.me?.curator || false}
          onChange={(e) => {
            const curator = e.target.checked;
            if (
              !curator &&
              !confirm("Unpublish all your collections and revoke their links?")
            )
              return;
            lib.run(async () => {
              await api("/me", "PATCH", { curator });
              await lib.reload();
            });
          }}
        />{" "}
        Curator mode
      </label>
      <details>
        <summary>Edit public name or password</summary>
        <form
          className="panel stack"
          onSubmit={(e) => {
            e.preventDefault();
            lib.run(async () => {
              await api("/me", "PATCH", {
                name,
                currentPassword,
                password: password || undefined,
              });
              change("");
              check("");
              await lib.reload();
              lib.toast("Profile updated");
            });
          }}
        >
          <label>
            Public display name{" "}
            <input
              value={name}
              onChange={(e) => rename(e.target.value)}
              required
              maxLength={50}
            />
          </label>
          <label>
            Current password{" "}
            <input
              type="password"
              required
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => check(e.target.value)}
            />
          </label>
          <label>
            New password (optional){" "}
            <input
              type="password"
              minLength={8}
              autoComplete="new-password"
              value={password}
              onChange={(e) => change(e.target.value)}
            />
          </label>
          <button>Update profile</button>
        </form>
      </details>
      <h2>Your Mood Cards</h2>
      {!cards.length && (
        <a href="/discover">Select tracks from discovery to create a card.</a>
      )}
      {cards.map((c) => (
        <div key={c.id} className="panel stack">
          <p>
            {c.provenance} · {c.caption}
          </p>
          <Share path={"/m/" + c.token} lib={lib} />
          <button
            onClick={() => {
              if (confirm("Delete this public card?"))
                lib.run(async () => {
                  await api("/cards/" + c.id, "DELETE", { confirm: true });
                  load();
                });
            }}
          >
            Delete card
          </button>
        </div>
      ))}
      <button
        className="danger"
        onClick={() => {
          if (
            confirm(
              "Permanently delete your account, private data and all shared links?",
            )
          )
            lib.run(async () => {
              await api("/me", "DELETE", { confirm: true });
              location.assign("/");
            });
        }}
      >
        Delete account
      </button>
    </div>
  );
}
export function PublicCollection({
  lib,
  c,
  following,
}: {
  lib: Library;
  c: Collection & { unavailable?: boolean };
  following: boolean;
}) {
  const [reason, set] = useState<string>(reasons[0]),
    [note, setNote] = useState("");
  return (
    <section className="panel stack">
      {c.unavailable ? (
        <h2>Collection unavailable</h2>
      ) : (
        <>
          <div className="eyebrow">
            Public collection · {c.curator} · {c.items.length} tracks
          </div>
          <h2>{c.name}</h2>
          <small>{c.provenance.title}</small>
          <p>
            {c.description} {c.provenance.summary}
          </p>
          <Tracks lib={lib} items={c.items} guest />
        </>
      )}
      {lib.me ? (
        <div className="row">
          <button
            className="primary"
            onClick={() =>
              lib.run(async () => {
                await api("/following/" + c.id, following ? "DELETE" : "PUT");
                await lib.reload();
                lib.toast(following ? "Unfollowed" : "Following collection");
              })
            }
          >
            {following ? "Unfollow" : "Follow"}
          </button>
          {!c.unavailable && (
            <details>
              <summary>Report collection</summary>
              <div className="row">
                <select value={reason} onChange={(e) => set(e.target.value)}>
                  {reasons.map((k) => (
                    <option key={k}>{k}</option>
                  ))}
                </select>
                <input
                  placeholder="Optional note"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
                <button
                  onClick={() =>
                    lib.run(async () => {
                      await api("/collections/" + c.id + "/reports", "POST", {
                        reason,
                        note,
                      });
                      lib.toast("Report sent for review");
                    })
                  }
                >
                  Submit report
                </button>
              </div>
            </details>
          )}
        </div>
      ) : (
        <a href="/">Sign in to follow or report</a>
      )}
    </section>
  );
}
export function Admin({ lib }: { lib: Library }) {
  const [reports, set] = useState<any[]>([]),
    [status, filter] = useState("open"),
    [stats, usage] = useState<any>();
  const load = (value: string) =>
    lib.run(async () => {
      set(await api("/admin/reports" + (value ? "?status=" + value : "")));
      usage(await api("/admin/usage"));
    });
  useEffect(() => load(status), []);
  return (
    <div className="stack">
      <h2>Reports</h2>
      <select
        value={status}
        onChange={(e) => {
          filter(e.target.value);
          load(e.target.value);
        }}
      >
        <option value="">All statuses</option>
        <option>open</option>
        <option>resolved</option>
        <option>dismissed</option>
      </select>
      {!reports.length && <p>No reports in this queue. Try another status.</p>}
      {reports.map((r) => (
        <section className="panel stack" key={r.id}>
          <small>
            {r.status} · {new Date(r.created).toLocaleString()}
          </small>
          <h3>
            {r.reason} · {r.note}
          </h3>
          {r.content ? (
            <>
              <h2>{r.content.name}</h2>
              <p>{r.content.description}</p>
              <Tracks items={r.content.items} lib={lib} guest />
            </>
          ) : (
            <p>Public content unavailable</p>
          )}
          {r.status === "open" && (
            <div className="row">
              {["dismiss", "hide", "delete"].map((action) => (
                <button
                  key={action}
                  disabled={!r.content && action !== "dismiss"}
                  onClick={() => {
                    if (confirm("Confirm " + action + "?"))
                      lib.run(async () => {
                        await api(
                          "/admin/reports/" + r.id + "/decision",
                          "POST",
                          { action },
                        );
                        load(status);
                      });
                  }}
                >
                  {action}
                </button>
              ))}
            </div>
          )}
        </section>
      ))}
      <h2>API usage · 30 days</h2>
      <p>Active days in UTC. Latency in ms. Missing values are unavailable.</p>
      {stats && (
        <div className="table">
          <table>
            <thead>
              <tr>
                <th>Day</th>
                {Object.keys(stats.totals).map((k) => (
                  <th key={k}>{k}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[{ day: "Total", ...stats.totals }, ...stats.days].map((row) => (
                <tr key={row.day}>
                  {Object.entries(row).map(([k, v]) => (
                    <td key={k}>
                      {v == null
                        ? "—"
                        : k === "hitRatio"
                          ? Math.round(Number(v) * 100) + "%"
                          : String(v)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
