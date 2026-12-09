# FlipHQ

The sidekick for thrift flippers: snap a find, get a buy-or-pass call with the most to pay, and track it until it sells.

## What FlipHQ Does

- **Log a find**: photo or description → Claude identifies it → live eBay comps → value by condition
- **Worth it?**: profit after the chosen platform's fees and shipping, the most to pay, as-is vs fix-first
- **Inventory**: Found → Ready → Listed → Sold, real profit once sold, CSV export
- **Find**: thrift and resale shops within about 12 miles (Google Places)
- **FlipBot**: Claude-backed chat, aware of the item you opened it from

Inventory, photos (thumbnails), chat and settings live on the device in AsyncStorage. No accounts, no in-app purchases.

## Architecture

- App: Expo SDK 55, React Native 0.83, React Navigation native stack, plain JavaScript
- Logic (pure, tested): `utils/valuation.js`, `utils/money.js`, `utils/items.js`
- Backend: Supabase Edge Functions (`supabase/functions/`) hold every third-party key
  - `smart-log-proxy`: Claude item identification (text or photo) + eBay Browse comps
  - `flipbot-proxy`: Claude chat
  - `places-proxy`: Google Places nearby search
  - Every call is authenticated with `x-app-secret` and rate-limited per device and globally through the `increment_api_usage` RPC (table `FHQ_api_usage`)

## Development

```bash
npm install
npm start
npm test
```

Use `npm start`, not bare `npx expo start`: the Edge Function `.ts` files make Expo try to set up TypeScript, and the script disables that. `npm start` opens in Expo Go; press `i` for the iOS Simulator.

### Environment

`.env` in the project root (never commit it):

```bash
SUPABASE_FUNCTIONS_URL=https://<project-ref>.supabase.co/functions/v1
APP_SHARED_SECRET=<shared secret, must match the Edge Function secret>
```

API keys for Anthropic, eBay and Google are Supabase Edge Function secrets, not app secrets.

## Build (iOS)

```bash
eas build --platform ios --profile production
```

## App Configuration

- iOS bundle ID: `com.flipworthy.app`
- Android package: `com.fliphq.app`
- Version: `1.3.0` (build 23)
- Privacy Policy: https://ftr-labs.github.io/FlipHQ/privacy-policy.html
- Support: https://ftr-labs.github.io/FlipHQ/support.html

Made by JN at studioFTR | FTR Labs
