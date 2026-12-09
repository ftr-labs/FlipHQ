# FlipHQ handoff (written 2026-12-03)

## Where
- Project: `/Users/ftr/Downloads/Projects/Create/Mobile/FHQ/FlipHQ`
- Repo: `github.com/ftr-labs/FlipHQ`, branch `main`, last commit `399a955f`
- Stray folder `Create/Mobile/FlipHQ` (one generated Pods file, no git). Not the project. Safe to delete, but Joe hasn't said to.

## The app
iOS-first workflow app for resale flippers: find spots, log items, estimate value and profit, get fix guidance, plan the sale, track inventory, chat with FlipBot. By StudioFTR / FTR Labs (Joe). No tokens, no IAP (both removed earlier). No users yet, no revenue.

- Name FlipHQ; Expo slug `flipworthy`, bundle `com.flipworthy.app`
- Expo SDK 55, RN 0.83, React 19, React Navigation native stack, plain JS
- User data is local only (AsyncStorage: `loggedItems`, `savedSpots`, `searchCache`, plus a device id)
- Screens: Home, Find, Log, Estimate, Fix, Flip, MyFinds, FlipBot, HowItWorks (`screens/`)
- Shared UI: `components/Screen.js` (`Screen`, `ScreenHeader`, `GUTTER`), `utils/responsive.js`
- Fonts: only Poppins Regular and SemiBold are loaded. Large text needs lineHeight about 1.45x or glyphs clip.
- Design: navy gradient background (not the old `bg-gradient.jpg` picture), gold `#FFD700` accent, bento Home with a ledger (total profit, in progress), a shimmering "Log Item" hero tile, Find/FlipBot, Fix/Flip/My Finds, How It Works ribbon, settings modal with Wipe All Data.

## Valuation (`utils/valuation.js`)
- Manual path: `calculateValuation` (category tables in `constants/valuationMetadata.js`, blended with eBay median x 0.82)
- Smart Log (free text): `calculateGenericValuation` (eBay only; Excellent 1.15, Good 1.0, Fair 0.75, Poor 0.45; no repair-cost model; needs 3+ comps)
- Saved items recompute through `valuationForItem`

## Backend
Supabase project "FTR Introverts", ref `mjzmiiewkkxkedccuoxm`, **Free plan** (auto-pauses after about 7 idle days).
- Edge Functions: `flipbot-proxy` (v12), `smart-log-proxy` (v7), `places-proxy` (v11). **Source is not in the repo**; fetch it with the Supabase connector.
- FlipBot and Smart Log now use Claude (switched from OpenAI, live-tested). eBay data is never sent to the AI.
- App calls them with `SUPABASE_FUNCTIONS_URL` and `APP_SHARED_SECRET` from `.env` via `@env`. AI/Google/eBay keys live in Supabase secrets.
- Daily usage caps: `increment_api_usage` RPC, table `FHQ_api_usage`

## Done in the last session
- Rebuilt Home from the approved mockup; unified layout, safe areas and spacing across screens
- Removed the old picture background and the "Secure" step in How It Works; fixed settings alignment and clipped numbers
- Reworked the estimate logic and Estimate screen
- Removed stale AI/Maps secrets from EAS
- Switched the AI backend to Claude
- Built version 1.2.1, build 22 (`eas build --platform ios --profile production`)
- Added a keepalive cron

## Open items
1. **Keepalive unproven.** pg_cron job `fliphq-keepalive`, daily 12:00 UTC, GETs `/rest/v1/`. It runs, but gets HTTP 401. Unknown whether that counts as activity. Check the project is still awake around 2026-12-10. Fallback: a request that returns 200, or an external ping (GitHub Actions).
2. **Uncommitted:** `README.md` and `privacy-policy.html` (OpenAI to Anthropic wording), `.DS_Store`, this `claude/` folder. Commit only on Joe's say-so.
3. Hosted privacy policy (GitHub Pages) and App Store privacy answers need the Anthropic update.
4. README is stale: says SDK 53, version 1.0.0, and old API-key env vars.
5. Joe's side: delete the old OpenAI key; get build 22 into App Store Connect (`eas submit --platform ios --latest`) if not done; retest, especially Smart Log, FlipBot and estimates on a real device.
6. Offered, not accepted yet: put Edge Function source in `supabase/functions/`; make FlipBot's tone more casual.
7. No project `CLAUDE.md` exists yet (global rules say to create one in `claude/`).

## Goal
A polished, working app in the App Store: good mobile design and estimates that can be trusted. Next step is Joe's retest of build 22; fix what that turns up.

## Working with Joe
Global `~/.claude/CLAUDE.md` applies (no git, deletes, installs or servers without a yes; no AI attribution in commits).
- Keep replies short. Long summaries get ignored.
- Joe expects real design judgment and visual testing before "done"; has been frustrated by both being weak.
- Ask before running the Simulator.

## Testing notes
- The local `ios/` build crashes (`-[RCTView setColor:]`), probably a stale prebuild. Expo Go in the Simulator worked for UI checks.
- Several files use CRLF line endings (Find, Fix, Flip, HowItWorks, MyFinds screens, `valuationMetadata`, `logManager`). Preserve them.
- No test suite in the repo.
