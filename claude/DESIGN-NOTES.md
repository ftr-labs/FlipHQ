# FlipHQ design notes

Register: an app you operate. Scanning beats expression. This is a refine, not a redesign: keep navy plus gold, Poppins, the Home bento and every screen's structure.

## Who uses it and for what
A thrift flipper standing in an aisle with one hand free, deciding in seconds whether to buy, then tracking the item until it sells.

## Reference points
- Benchmark against award-level apps, never against store competitors. Things, Linear, Flighty, Arc and Apple's own sheets: one verdict up front, motion that settles without bouncing, and overlays that feel like part of the app rather than system chrome.
- The decision is two numbers and a word. Everything else is supporting detail.
- **NN/g on bottom sheets**: a sheet is progressive disclosure for a brief decision about the object already on screen. That fits platform, shipping and your own price on Estimate.
- **The app's own Home**: a ledger card (a hero number on the left, a side stat on the right, a hairline, then a stage strip) and tinted-border tiles. Other screens should borrow this, not invent new patterns.

## Signature: the receipt
The money math always appears as a receipt. Compact rows with tabular figures, deductions in a muted tone, a dashed perforation line, and then the total. It is the one detail that belongs to this subject: thrift tags, receipts and sticker prices. It is used on Estimate, Item and the Sold sheet.

## System rules
- Gold is reserved for the primary action, the selected state and "Pay up to". Green and red are reserved for money outcomes.
- Field labels are sentence case, 13pt SemiBold, secondary color. Uppercase tracked labels stay only for stat labels, matching Home's "PROFIT MADE".
- Choices between two or three options use one `Segmented` control: fix or as-is, and the tabs.
- A disabled primary button is a muted surface, not dimmed gold. Dimmed gold reads as olive mud on navy.
- Destructive actions are quiet text buttons at the bottom, never big red slabs.
- Pull secondary content behind tabs or sheets instead of stacking cards.

## Screen plans
**Estimate**: one screen for the decision.
```
[<]            Worth it?
[thumb] Name  (edit)                       <- left aligned
        notes / re-check link
(Excellent)(Good)(Fair)(Poor)              <- chips, no label
+------------------------------------------+
| (!) Thin margin        21 eBay listings  |  <- verdict tinted card
| YOU CLEAR        PAY UP TO               |
| $32              $73                     |
| likely $16-$49                           |
| one sentence verdict                     |
| ---------------------------------------- |
| Price tag                    [$  90   ]  |  <- inline input row
+------------------------------------------+
[ Sell as-is  $8 | Fix first  $22 Best ]   <- only when fixable
[ eBay - $14 shipping            Adjust > ]  <- opens sheet: platform, shipping, own price
[ The math | Listings ]                      <- one card, two tabs
  receipt / range bar + listings
small disclaimer
[Pass]  [ + Save to inventory          ]   <- one footer row
```
**Item**: a head, the stepper, a ledger card (profit, plus side stats for sells-for and paid), a "Next step" card holding the stage's controls and one primary button, then tabs (The math | Listings | Notes), and finally quiet FlipBot and delete links.

**Settings**: grouped lists for Selling, Data and About. "Delete all my data" becomes a quiet destructive row.

**FlipBot**: bot replies run full width with no bubble. The first short line is the verdict, set larger (the server prompt asks for "**Grab it.** Easy $40 flip." first). User bubbles are a quiet navy. An empty chat shows "What did you find?" and four prompt rows instead of a greeting message. Thinking is three gold dots plus a status line ("Looking at your photo"). The composer is one pill: photo thumb, camera, input and gold send. A failed message keeps a "Try again" button. Pink is FlipBot's identity colour.

**Find**: refresh is a plain gold icon, not a gold slab. "Open now" is green so open spots scan.

## Overlays
- There are no system alerts or action sheets. `useDialog()` in `components/ui.js` gives a floating card: a handle, an optional icon (red for danger), a centered title and message, then either stacked buttons or a choice list with icon tiles, plus a ghost cancel.
- `Sheet` and `Dialog` share `ModalShell`. The scrim fades in while the panel springs up (no overshoot), and exit is a 190ms ease-in. Drag down past 110pt, or flick, to dismiss. Android back closes.
- A dialog's action runs only after the overlay has fully hidden (iOS `onDismiss`). This lets a native picker or permission prompt present cleanly.
- Log's loading state is a checklist card ("Sizing it up", "Checking eBay listings", "Running the numbers"), not a spinner.

## Rejected directions
- A full-bleed photo header on Item: most items have no photo, or a 240px thumbnail that would look soft blown up.
- A collapsing accordion for each Estimate section: it still stacks everything and adds taps without reducing reading.
- A light theme or a new accent color: that would break the identity Joe already likes on Home.
