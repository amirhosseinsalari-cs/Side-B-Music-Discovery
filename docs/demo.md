# Local demonstration

Use the [setup guide](../README.md) and fresh browser profiles for Listener, second user, guest and Admin. Sign in to each role separately. Everything here uses the synthetic catalog, simulated model and silent player. Avoid personal details.

1. Sign in as Listener. Choose Discover, type “Rainy Sunday, a bit nostalgic” and select calm. Expect a labeled interpretation with energy 30%.
2. Inspect the ten catalog matches, art, reason provenance and distinct save and feedback buttons. Downvote one and repeat the same search to observe changed ranking.
3. Click More upbeat. Check 50% energy. Type “less vocals and older songs”. Check reduced vocals and pre-2000 preference. Send “maybe?” to request clarification. Reset restores the original profile.
4. Click preview, pause, then start a different track. Only one silent clock advances. Save a track, reload Favorites and verify persistence. In refinement, New excludes saved and previewed items.
5. Use + to create a collection and add two tracks. Suggest a name, edit the summary, save, reorder and reload. Verify the collection starts private.
6. Review History, filter by tag and date, check the activity and use a past mood again. A second account has a separate timeline. Do not use a shared login to demonstrate privacy.
7. From a search select 1–5 Mood Card boxes. Keep private fields unchecked, review and confirm. Open the copied link as guest. Confirm no identity or mood text. Delete from Profile and revisit the link for a 404.
8. Enable Curator mode in Profile. Publish the collection, confirm and copy the link. Open as guest and then as a signed-in second listener. Follow it, check Following and submit a report. Duplicate reports fail.
9. Sign in as Admin. Inspect open reports and hide the collection. Revisit the link and the owner's collection status. Check unavailable following entries, then review daily API aggregates. Token totals and costs are unavailable in the simulator.
10. Open Home twice and verify the same daily mix. Vote on it. Stop the app, launch the failure rehearsal below and run a new search. Expect “Simplified matching is active”, grounded template reasons, working saves and private history.

```powershell
$env:MOCK_FAILURE="malformed"
npm.cmd start
# After Ctrl+C
Remove-Item Env:MOCK_FAILURE
```

The automated browser rehearsal starts an isolated database and restores normal configuration on exit. Full team walkthrough, authorized preview playback and real provider checks remain pending.
