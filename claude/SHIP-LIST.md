# FlipHQ 1.3.0 ship list

Last updated Dec 9. **PAUSED**: Joe is moving to organization store accounts, an LLC and a business email first. See `claude/CLAUDE.md`.

## Where it stands

- iOS: `com.flipworthy.app`, 1.3.0 (25). In TestFlight (VALID), not submitted. The never-released "1.0" version was cancelled (Developer Rejected): rename it to 1.3.0 and attach build 25 when submitting.
- Android: `com.fliphq.app`, 1.3.0 (versionCode 1), at `~/Downloads/FlipHQ-UPLOAD-THIS.aab`. First upload to Play is by hand. The package name is permanent once that upload is accepted.
- `com.flipworthy.app` is already taken on Google Play, which is why Android differs.
- Privacy and support pages are live and match the repo.
- Signing: `com.fliphq.app` uses the original FlipWorthy upload key (SHA1 `0F:8D:3E:C8…`), which the Play draft expects. EAS build 87a8e882 is signed with it. Do not switch it back.
- AI reporting: Settings → Report an AI answer. `report-proxy` is deployed, table `FHQ_reports`.
- Play listing text, answers and graphics: `store-assets/play-listing.md`.

## Google Play, in order

1. Upload the new .aab to the closed testing draft release.
2. Fill the store listing and App content from `store-assets/play-listing.md`.
3. Closed test: 12 testers opted in for 14 days in a row, then apply for production.
4. Complete the trader status declaration (due February 2027).
5. Bump `android.versionCode` on every later upload, and `ios.buildNumber` for Apple.

## Apple, before submitting

- Real-device test from TestFlight: camera and library pick, location prompt, Log → Sold, Delete all my data.
- App Privacy answers must match the live policy: coarse location, photos, other user content (item text, chat, reports), random device ID. No tracking, no ads.
- New screenshots (6.9" and 6.5") and "What's New" copy: snap-to-price, buy/pass with max price, inventory stages, profit tracking, CSV export.

## Money and accounts

- Monthly spend cap in the Anthropic console, daily quota or budget alert on the Google Places key.
- Delete the old OpenAI key.
- Supabase free projects pause when idle, which breaks every AI and Find call. Go Pro or accept it.
- Confirm the eBay keyset is production and showing listing titles and prices is within its licence.
- Confirm "Places data powered by Google" satisfies the Places terms for a list view.

## Repo

- Most of 1.3.0 is not committed.
- `android/` and `ios/` are tracked but generated: `git rm -r --cached android ios`.
- Local `ios/` and `android/` folders are stale. EAS ignores them.

## Later

- Shipping defaults are per category, so heavy items look too profitable. Have the AI return a size class.
- Per-user rate limiting (Supabase anonymous sign-in). Today the device ID and shared secret can be faked.
- Clean up old `FHQ_api_usage` rows and state the retention in the privacy policy.
- Server: align edge-function retries and timeouts, sanitise places-proxy logs, cache the eBay token, check base64 in smart-log-proxy.
- Expo: nine packages are a patch behind (`npx expo install --check`). Android dark system UI needs `expo-system-ui`.
- Barcode scanning: server is ready, app needs `expo-camera`.
- Re-check platform fees in `utils/money.js` before each release.
