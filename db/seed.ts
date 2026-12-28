import { connect, migrate, main, type Store } from "./index";
import { fixtures, saveTracks } from "../apps/api/catalog";
import { config } from "../apps/api/config";
import { rules } from "../apps/api/ai";
import argon2 from "argon2";
import { randomUUID } from "node:crypto";
export const demoPassword = "listen-local";
export async function seed(db: Store) {
  if (process.env.APP_ENV === "production") throw Error("Demo disabled");
  await saveTracks(db, fixtures);
  for (const name of ["Listener", "Curator", "Admin"]) {
    const email = name.toLowerCase() + "@demo.test";
    const password = await argon2.hash(demoPassword, { type: argon2.argon2id });
    await db.tx(async (q) => {
      const [user] = await q(
        "insert into users(email,password,name,curator,admin) values($1,$2,$3,$4,$5) on conflict do nothing returning id",
        [email, password, name, name === "Curator", name === "Admin"],
      );
      if (name === "Admin") return;
      // Only the two synthetic demo identities start with opted-in examples.
      const demo =
        user ??
        (
          await q("select id,password from users where email=$1 and name=$2", [
            email,
            name,
          ])
        )[0];
      if (
        demo &&
        (user || (await argon2.verify(demo.password, demoPassword)))
      ) {
        const listener = name === "Listener";
        const added = await q(
          "insert into social_profiles(owner,alias,listed,bio,genres,vibe,accent,pin) values($1,$2,true,$3,$4,$5,$6,$7) on conflict do nothing returning owner",
          [
            demo.id,
            listener ? "Aria" : "Nika",
            listener
              ? "Long drives and slow mornings."
              : "Collecting sounds for the last train home.",
            JSON.stringify(
              listener
                ? ["Indie", "Persian pop", "Jazz"]
                : ["Persian pop", "Electronic", "Soul"],
            ),
            listener ? "🌧️" : "🌙",
            listener ? "mango" : "lagoon",
            listener ? fixtures[0].id : fixtures[7].id,
          ],
        );
        if (added.length)
          await q(
            "insert into social_posts(owner,track,kind,caption) values($1,$2,'pick',$3)",
            [
              demo.id,
              listener ? fixtures[1].id : fixtures[4].id,
              listener
                ? "One for the walk back from class."
                : "برای غروب‌های شیراز ☀️",
            ],
          );
      }
      if (!user) return;
      const id = randomUUID(),
        p = rules({ tags: ["calm"], keywords: [] });
      const items = fixtures.slice(0, 3).map((t) => ({
        ...t,
        score: 0.5,
        source: "Template",
        reason: "Sample catalog pick.",
      }));
      await q(
        "insert into moods(id,owner,request_key,input,original) values($1,$2,$3,$4,$5)",
        [
          id,
          user.id,
          randomUUID(),
          JSON.stringify({
            text: "A quiet morning",
            tags: ["calm"],
            emoji: [],
          }),
          JSON.stringify(p),
        ],
      );
      await q("insert into discoveries(id,result) values($1,$2)", [
        id,
        JSON.stringify({
          id,
          revision: 0,
          items,
          source: "Sample",
          profile: p,
          notice: "",
          fallback: false,
        }),
      ]);
      const [c] = await q(
        "insert into collections(owner,name,tags,source) values($1,$2,$3,$4) returning id",
        [user.id, "Morning light", '["calm"]', id],
      );
      for (const [i, t] of items.entries())
        await q("insert into collection_tracks values($1,$2,$3)", [
          c.id,
          t.id,
          i,
        ]);
    });
  }
}
if (main(import.meta.url)) {
  const c = config();
  if (c.SEED_DEMO !== "true") throw Error("Demo disabled");
  const db = await connect(c.DATABASE_URL, ".data");
  try {
    await migrate(db);
    await seed(db);
    console.log(
      "Seed ready",
      await db.q(
        "select (select count(*) from users) as users,(select count(*) from moods) as moods,(select count(*) from collections) as collections",
      ),
    );
  } finally {
    await db.close();
  }
}
