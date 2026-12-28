# Side B Connect

This local prototype adds social features to the English and Persian interfaces. Use fictional details and a sample image, especially with the shared demo accounts. Messages are stored locally in ordinary database rows, with access checked by the application. Anyone using the same demo login can see its conversations.

## Try two listeners

Run `npm.cmd run build` then `npm.cmd start`. Use separate browser profiles or one regular and one private window. Two ordinary tabs share login cookies.

1. Open [Connect](http://localhost:3000/connect) as `listener@demo.test` (Aria). Use `curator@demo.test` (Nika) in the other window. Both demo passwords are `listen-local`.
2. In [Profile](http://localhost:3000/profile), try a sample photo, nickname, emoji, color, genres and pinned track. New members start hidden. To participate, choose **Show this profile and my posts to members in Connect** and save. The two demo profiles already participate.
3. Share a song in Connect. As Nika, use the bookmark to save it privately or the heart to react. The arrow offers more reactions. As Aria, check the bell and [notification settings](http://localhost:3000/alerts). Select a notice to open the selection.
4. As Nika, request a chat with Aria, optionally attaching one catalog song. As Aria, open [Messages](http://localhost:3000/inbox) to accept. Exchange tracks and notes, open **Friendship soundtrack**, then try **Play Guess My Mood**. Pick three different songs and one secret emoji. The other listener gets one guess before the answer appears.
5. Try **فارسی** in either window. Switch the demo plan in Profile or Messages, send a message and switch back. The counter follows the account. No money changes hands.

## What the prototype does

| Area | Behavior |
|---|---|
| Profile and Music DNA (D07) | The server saves visibility and the re-encoded 192-pixel WebP thumbnail together. The browser accepts JPEG, PNG and WebP up to 8 MB. The private portrait summarizes frequent favorite tags. Signup, Curator mode and Connect visibility are independent. |
| SoulMatch (S01) | Members are sorted by overlap in self-selected genres. The display explains the shared genres. Following a profile and following a public collection are separate actions. |
| Daily Question (S07) | One current answer per member per UTC day. The daily feed puts the most reactions first. Standard picks and 24-hour stories share the same composer. |
| Reactions | One reaction per participant and target. A new reaction replaces the old one. Removing a reaction also withdraws the alert. Targets include picks, pinned songs, shared mood cards and public collections, including individual tracks. Expired or revoked targets drop out of visible alerts. Guests cannot react. |
| Notification center | The bell shows reactions, follows, requests, acceptance, messages and song letters. Each type can be muted. Do not disturb hides both header badges. The app polls while visible. Repeated events from the same sender and topic share an entry. Reading a bell item and reading a conversation are separate actions. |
| Requests and safety | No free text before acceptance. Only the recipient can accept or decline. After a decline only that recipient can reopen contact. Turning requests off clears incoming invitations. Hiding a profile clears pending invitations, follows and sent reactions. Existing chats stay open. A member can end a chat or block someone, deleting the conversation for both. The report queue shows the reported nickname and reporter's note. It excludes chat history. |
| Song Letters and Friendship Soundtrack (S03, S04) | Send one song and an optional dedication, or a plain message. The chat shows the latest 100 messages and builds a list of distinct shared songs, including game clues. Songs sent by both listeners are highlighted. |
| Between Us (S02) | Once both people share a track, the same ordered mix appears for both. It draws up to four tracks per side from visible pins and shared songs and adds two catalog suggestions by tag overlap. |
| Guess My Mood (S10) | Only accepted chat participants can play. The server withholds the sender's answer from the recipient until the first valid guess. Each turn counts as one message. |

## Demo limits

| Plan | Sent messages per UTC day | New requests per UTC day |
|---|---:|---:|
| Free | 50 | 3 |
| Pro simulation | No daily cap | 15 |

These are trial defaults for team feedback. Daily counts are stored in the database and reset at 00:00 UTC. The API checks the quota inside the write transaction. Repeating a successful send with the same client ID is counted once. A per-process limit of 90 non-GET social calls per user per minute applies on both plans. The server restricts self-service plan changes to demo and test modes. Payment processing, ongoing subscriptions, external delivery, background push alerts and real audio are outside this prototype.

## Review before expanding

- Social features are additions to the original backlog. They do not change its estimates, priorities or approval state. Review privacy, moderation, retention and abuse handling before any external rollout. The demo hides expired stories from readers and keeps the rows until deletion. It retrieves up to 100 recent posts or notifications and fetches member thumbnails with the directory. Large communities will need pagination, thumbnail delivery and retention work.
- The team review ideas remain proposals beyond the behavior listed here. Examples include collaborative vinyl, rooms, anonymous exchanges, battles, a musical passport, a full vinyl wall, private time capsules and a mood map. The daily feed is a ranked list of picks. Separate voting on the next joint mix and automatic friendship recaps are still open.
- The $0 offline setup uses fictional titles and a silent preview clock. Persian UI support and genre labels provide no proof of actual Persian catalog coverage. See the [provider decision](provider-decision.md) and [verification record](verification.md).
