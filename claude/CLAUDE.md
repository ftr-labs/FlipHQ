# FlipHQ project rules

Global rules in `~/.claude/CLAUDE.md` apply. This file adds what is specific to FlipHQ.

## STATUS: PAUSED (Dec 9, 2026)

Joe paused FlipHQ on purpose. He plans to switch the store accounts to organization accounts, form an LLC and get a business email before shipping. Nothing is broken and nothing is mid-flight.

- Code: finished and committed. 47/47 tests pass, lint has 0 errors. iOS 1.3.0 (25) is in TestFlight, NOT submitted for review. Android 1.3.0 (versionCode 1) is built and signed with the original upload key, but not yet accepted by Google Play.
- Android file: `~/Downloads/FlipHQ-UPLOAD-THIS.aab` (EAS build 87a8e882). Joe was about to upload it to the Play closed-testing draft when we paused.
- Expect to redo on resume: the developer account owner, trader status declaration, privacy/support contact email, and possibly the Play package name and app ownership (an org account may need the app transferred or re-created; the com.fliphq.app name only becomes permanent once Google accepts an upload).
- Resume by reading `claude/SHIP-LIST.md` first. Ask Joe before any store submission or release.
- Open items for Joe: delete test rows in Supabase `FHQ_reports` (needs his yes), spend caps, Supabase plan, `git rm -r --cached android ios` (android/ and ios/ are tracked despite .gitignore), nine Expo packages behind patch versions.


## Stack
- Expo SDK 55, React Native 0.83, React 19, React Navigation native stack, plain JavaScript.
- Local data only: AsyncStorage through `utils/logManager.js` (items, spots, cache) and `utils/settings.js`.
- `@env` (react-native-dotenv) supplies `SUPABASE_FUNCTIONS_URL` and `APP_SHARED_SECRET`. Never print `.env`.
- Fonts: Poppins Regular and SemiBold only. Large text needs lineHeight about 1.45x.
- Native deps added in v1.3 (image picker, image manipulator, constants) need a new EAS build; Expo Go works for dev.

## Logic lives in pure files
- `utils/money.js`: platform fees, shipping defaults, net proceeds, deal evaluation, item profit, portfolio summary, money parsing and formatting.
- `utils/valuation.js`: value estimates (category tables blended with eBay comps, or comps only for Smart Log).
- `utils/items.js`: item schema, statuses and migration of old items.
- These files use explicit `.js` import extensions and no React Native imports, so Node can test them.
- Tests: `npm test` (runs `node --test tests/`). Write a test before changing any money rule.
- Fee figures are approximate and dated in `money.js`. Re-check them before each release.

## Backend (Supabase "FTR Introverts", ref `mjzmiiewkkxkedccuoxm`)
- Edge Functions `smart-log-proxy`, `flipbot-proxy`, `places-proxy`, `report-proxy`; source mirrored in `supabase/functions/`.
- Deploy with the Supabase MCP `deploy_edge_function` (`verify_jwt: false`, the functions check `x-app-secret`).
- Usage caps: RPC `increment_api_usage` (service role only). Per-device caps plus a global per-service cap under device id `__global__`.
- Current versions: `flipbot-proxy` v16 (optional `image` per message, photo cap checked first, verdict-first reply style), `smart-log-proxy` v9 (adds `gtin` barcode mode).
- Live build 22 (v1.2.1) still calls these. Keep responses backward compatible: smart-log returns `itemName`, `condition`, `marketPrice`, `marketSampleSize`, `capped`, `error`; places returns `status`, `results[].place_id/name/vicinity/geometry.location`.

## Files
- Overlays: use `useDialog()` / `Sheet` from `components/ui.js`, never `Alert.alert` or a raw `Modal`.
- Keep CRLF line endings in: `screens/FindScreen.js`, `screens/HowItWorksScreen.js`, `screens/MyFindsScreen.js`, `constants/valuationMetadata.js`, `utils/logManager.js`.

## Verify
- `npm test` for logic, `npx expo export --platform ios` for a bundle check, then the iOS Simulator through Expo Go (`exp://localhost:8081`).
- Start Metro with `npm start`, not bare `npx expo start`: the `supabase/functions/*.ts` files make Expo try to install TypeScript, and the script sets `EXPO_NO_TYPESCRIPT_SETUP=1` to stop that. It also passes `--go`, since `expo-dev-client` would otherwise target an installed native build.
