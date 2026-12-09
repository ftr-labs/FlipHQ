# FlipHQ review (2026-12-03)

## Verdict

A good-looking, coherent prototype with a solid backend instinct (keys server-side, daily caps, eBay data kept away from the AI). **Not ready to ship.** The money numbers, which are the product, are wrong or inconsistent in several places, and there are App Store compliance gaps.

Tags: **[seen]** observed in the Simulator or by running code, **[code]** read from source, not reproduced, **[check]** my knowledge of an outside rule, verify before acting.

## 1. Fix first: wrong numbers and lost data

1. **Manual estimates never use eBay.** [code] `LogScreen` passes no `marketPrice` to Estimate, so the blend in `valuation.js` is dead code. Every phone is "$180", whatever the brand or model.
2. **"Doesn't Need Fixing" still charges the repair.** [code] The estimated `fixCost` is saved at log time and that button never zeroes it, so profit stays reduced, even after selling.
3. **Home and My Finds can disagree.** [code] Tap the status badge to reach "Flipped" without a sale price: Home counts `0 - cost - fix` (a loss), My Finds counts the estimate. The badge also cycles Flipped back to Found with one tap.
4. **Collectibles save hidden numbers.** [code] The screen says there is no quick estimate, but "Save to Inventory" stores the table-based value and profit anyway.
5. **Item 101 silently deletes the oldest**, including sold history, so total profit shrinks. [code] (`MAX_ENTRIES`)
6. **Failed saves look successful.** [code] `saveLoggedItem` returns null and Estimate ignores it.
7. **"$40" or "40,00" as cost becomes $0** with no warning. [code]
8. **Profit ignores fees and shipping everywhere**, including actual sales. The one caveat saying so sits below the fold on the estimate screen. [seen]
9. **Smart Log misread condition.** [seen] "works, scuffed" came back **Fair** (defined server-side as a real functional flaw). Should be Good; Fair cuts value 25%. The user can't change it. One sample.
10. **Repair maths assumes success.** [code] Profit is always "fully working value minus a generic repair cost". There is no sell-as-is comparison.

## 2. Before App Store submission

- **No privacy policy or support link inside the app.** [seen] Apple requires the policy link. [check]
- **No consent before sending text to Anthropic.** Apple's 5.1.2(i) asks for disclosure and permission for third-party AI. [check] Add a one-time sheet.
- **Privacy claims are inaccurate.** [code] The policy says there are no backend servers; Supabase stores a device ID and usage counts, and location goes through it to Google. Settings says "we never store it or link it to you"; reword.
- **Support page is stale** [code]: trash icon, 3-step wizard, "No servers", version 1.0.0.
- **App Privacy answers** need location, user content and device ID. [check]
- **Google Places terms**: attribution is missing and saved spots keep Places data indefinitely. [check]
- **eBay API licence**: confirm that deriving price estimates from listings is allowed. I have not read the current terms, and it affects the core feature.
- **Store screenshots** in `../Pics` are old and 1200x1200, not iPhone sizes.
- **Supabase Free plan pausing** would break all AI and Find for real users. The project was awake today; the keepalive is still unproven. Budget for Pro at launch.

## 3. Security and cost

- The app secret ships inside the app and the device ID is chosen by the client. Anyone who extracts the secret can rotate IDs and bypass every cap, spending your Anthropic and Google money. [code] Add a global daily cap per service, a spend limit in both consoles, and later App Attest.
- `flipbot-proxy` accepts message and history of any length. [code] Cap both server-side.
- Proxies return raw error text to the client. [code]
- `increment_api_usage` is callable by `anon` (Supabase advisor). Revoke execute.
- Edge Function source is not in the repo. Add `supabase/`.
- The GitHub repo is **public**. My pattern scan of history found no keys of yours (one Google key is inside an old committed `node_modules` file from React Native).

## 4. Features and logic, screen by screen

- **Find**: blank until you tap the small refresh icon, with no prompt [code]. Messages such as the daily limit are hidden when cached results exist [code]. Not run today.
- **FlipBot**: works and the advice reads well [seen]. But replies are very long, it scrolls to the end so the verdict is off screen [seen], the chat is lost on leaving [code], and its prices come from model memory, so they can contradict the app's estimates.
- **Fix**: a YouTube search, a static tool list and a score derived from the condition multiplier. The weakest screen. "New feature" warning should go.
- **Flip**: static fees and platforms (some look dated, e.g. Depop's fee [check]). Checklist is not saved. With one item in "Found" it says "Nothing in inventory" [seen].
- **My Finds**: no edit, no detail view, no search, no photos. Delete is a hidden long-press.
- **Structure**: Find, Log, Fix, Flip and My Finds are five places for one item's life. Make one item detail screen with its status, fix notes, listing plan and sale. Home then needs three things: Log, Inventory, Find (plus FlipBot).

## 5. Visual design

**Good** [seen]: Home is genuinely nice. Navy and gold is consistent, the estimate hero is clear, loading and empty states exist.

**Weak** [seen]:
- Secondary text is too faint (hints, disclosure, "Or log it manually" looks disabled).
- Home tiles are mostly empty space, and the ledger says little at $0.
- Inner screens are plainer than Home: same card everywhere, little hierarchy.
- The loading overlay stops short of the status bar.
- **Icon**: visible bars along the top and bottom edges, small lettering, and the magnifier-as-Q can read as "H" plus a magnifier. Redo it.
- **Splash**: a third visual style, with letterbox bands because the image navy differs from the background colour.
- Emoji (💪 💰 ⚠️) clash with the icon set.
- No accessibility labels in the code. Large text sizes untested.

## 6. Code health

- Production JS bundle exports cleanly [seen]. No tests, no crash reporting.
- Lint: 2 real errors (duplicate keys in `valuationMetadata.js`, same values) and 112 warnings, many false because the JSX-uses-vars rule is off.
- Screens are 400 to 700 lines with duplicated modals, headers and profit maths. Profit is calculated differently in Home, My Finds and `valuation.js`; put it in one tested function.
- Apparently unused dependencies: `expo-blur`, `picker`, `reanimated`, `gesture-handler`, `react-native-vector-icons` (some may be peer needs; check before removing).
- Expo and RN are behind on patch versions.
- Version differs across `app.json` (1.2.1), settings (1.2), `package.json` (1.0.0) and the stale local `ios/` (1.2.0), which probably explains its crash.
- README is stale.

## 7. What would make it worth downloading

My opinion: typing a description is not enough in 2026. In rough order:

1. **Snap a photo, get identification, condition and price.** The headline feature.
2. **Buy or pass, with a max price to pay**, net of fees and shipping per platform. This is the moment of use: standing in a thrift store.
3. **Show the comps** (links, price spread, confidence) and let the user correct name and condition, then reprice.
4. **Listing writer**: title, description and price per platform, from the photos.
5. **Real profit tracking**: actual fees, shipping, dates, days to sell, CSV export.
6. **Backup** (iCloud or file). Today a lost phone loses everything.
7. FlipBot that knows the item you are looking at.

Cut or demote: static fixability score, the toolkit list, How It Works as a main-screen element.

## Suggested order

1. Fix section 1, with tests on the money maths.
2. Compliance and cost caps (sections 2 and 3).
3. Merge the item flow and add photos.
4. Icon, splash, contrast, screenshots, then TestFlight with a few real flippers.

## Not tested

Find scan and Leads, manual wizard on screen, saving, Fix/Flip actions (to leave your data alone), real device, build 22, other screen sizes, the live hosted privacy page.
