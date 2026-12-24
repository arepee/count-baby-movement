# Kicks design system: implementation guide

This is how the app uses the "Baby movement tracker iOS design system". The principles, voice and colour rules come from that system: plum is the brand, apricot is used only by the tap buttons and the + stepper, cards are flat, there is no danger on counts, and the doctor summary is always light. This file covers how to apply them in code.

## Where things live

| What | Where |
|---|---|
| Tokens, base styles, shared component CSS | `src/app/globals.css` |
| UI primitives | `src/components/ui/*` (barrel: `@/components/ui`) |
| Floating tab bar | `src/components/TabBar.tsx` (mounted in `layout.tsx`) |
| Logging components | `src/components/LiveTaps.tsx`, `Stepper.tsx`, `EntryCounts.tsx`, `TodayTaps.tsx`, `NotificationCard.tsx` |
| Charts (CSS colours only) | `ActivityGrid`, `DailyChart`, `NormalRange`, `FastestTen`, `TodayTimeline` |

### Screen-specific CSS

Don't add screen rules to `globals.css`. Put them in a stylesheet next to the page and import it there:

```tsx
// src/app/history/page.tsx
import "./history.css";
```

Prefix the classes with the screen name (`.history-…`) and use only tokens (`var(--surface)`, `var(--space-4)`, `font: var(--type-headline)`). Next bundles global CSS imported from any page, so a short prefix keeps screens from clashing.

## Tokens (CSS custom properties)

Light is the default. Dark switches on `@media (prefers-color-scheme: dark)`. Never hard-code a hex value.

- **Grounds:** `--bg` (page), `--surface` (cards, lists, sheets), `--surface-sunken` (wells), `--material` (translucent bars; always pair it with `backdrop-filter: var(--blur)`), `--fill` (quiet control fill and pressed rows), `--scrim`.
- **Text and lines:** `--ink`, `--ink-muted`, `--line` (hairlines), `--line-strong` (control edges, chart baselines, the "not logged" outline).
- **Brand and status:** `--plum` / `--on-plum` / `--plum-tint`, `--apricot` / `--on-apricot` / `--apricot-tint`, `--sage` / `--on-sage` / `--sage-tint`, `--amber` / `--amber-tint`, `--danger` / `--on-danger` / `--danger-tint`.
- **Charts:** `--chart-kick`, `--chart-roll`, `--chart-other`, `--heat-0` … `--heat-4`, `--range-band`.
- **Type families:** `--font-rounded` (numerals, titles, card headings) and `--font-sans` (sentences). Both are system stacks. Never add web fonts.
- **Type styles** are `font` shorthands in rem, so they follow the system text size: `--type-count-hero`, `--type-large-title`, `--type-title-1`, `--type-title-2`, `--type-title-3`, `--type-headline`, `--type-body`, `--type-callout`, `--type-subhead`, `--type-footnote`, `--type-caption`, `--type-tab-label`. Use them as `font: var(--type-subhead);` and add `font-variant-numeric: tabular-nums` on counts.
- **Spacing:** `--space-1` (4px), `-2` (8), `-3` (12), `-4` (16, page margins and card padding), `-5` (20), `-6` (24), `-8` (32), `-11` (44, the minimum target).
- **Radius:** `--radius-sm` (8), `-md` (12, banners), `-lg` (20, cards, lists, tap buttons), `-xl` (28, sheets), `-full` (capsules).
- **Shadow:** `--shadow-card` is for the tab bar and the selected segment only. `--shadow-sheet` is for sheets.
- **Layout:** `--safe-top`, `--safe-bottom`, `--safe-left`, `--safe-right`, `--tabbar-h` (60px), `--tabbar-space` (viewport bottom to the top of the tab bar), `--page-max` (560px).

The root font is 17px. On iOS, `font: -apple-system-body` replaces it so Dynamic Type works. The focus ring is global: `:focus-visible` gets a 3px plum outline offset 2px. Reduce Motion and Increase Contrast are handled in `globals.css`.

`.app` (the `<main>` in the layout) already applies the safe areas, a `--space-4` margin and gap, and bottom padding that clears the tab bar. Screens without a tab bar (`.login`, `.summary`) get less bottom padding.

## Primitives (`@/components/ui`)

Everything is typed. Read the props in each file. Import from the barrel or straight from the file.

### NavBar

```tsx
<NavBar title="History"
  action={<NavBarIconButton label="Export CSV" href="/api/export.csv" download icon={<IconShare />} />} />
<NavBar title="Insights" subtitle="Week 31, day 4" />
<NavBar title="Doctor summary" back={{ href: "/insights", label: "Insights" }}
  action={<NavBarTextButton label="Print" onClick={() => window.print()} />} />
```

- Make it the first child of the page fragment, so it is a direct child of `.app`. The bar is `position: sticky` and bleeds into the top safe area.
- A tab root gets a large title that collapses into an inline title on a `material` bar on scroll. `back` makes a pushed screen with a compact centred `<h1>` and a chevron.
- Use at most one trailing action. `NavBarIconButton` renders an `<a>` for `/api/*` or `download` links, a `Link` for app routes, and otherwise a button.
- It is already wired on Log, History, Insights and Settings.

### Button

```tsx
<Button onClick={save} block>Save hour</Button>   // primary (plum), 50px
<Button variant="gray" block>Didn't track this hour</Button>
<Button variant="secondary" | "plain" | "destructive" small block />
<Link className={buttonClass({ variant: "gray" })} href="/insights/summary">Doctor summary</Link>
```

- Use one filled button per screen. Destructive buttons always lead to a ConfirmationDialog.
- `small` is 34px tall inside a 44px target.
- Classes: `lk-button`, `--secondary`, `--gray`, `--plain`, `--destructive`, `--small`, `--block`.

### Card

```tsx
<Card title="Recent" headerRight={<Link className="head-link" href="/history">See all</Link>}>…</Card>
<Card variant="today">…</Card>   // apricot-tint (Right now)
<Card variant="done">…</Card>    // sage-tint (All caught up)
```

- Props: `as` (`section` by default, or `div`, `form`, `article`) plus any HTML attributes.
- Classes: `lk-card`, `--today`, `--done`, `--hint`, `lk-card__head`, `lk-card__title`, `lk-card__heading`, `lk-card__eyebrow`, `lk-badge`.
- Don't nest cards.

### Banner

```tsx
<Banner variant="backlog" strong>3 hours to log</Banner>
<Banner variant="info">{existingFewerMovementsSentence}</Banner>
<Banner variant="success" title="Saved">…</Banner>
```

- Text is always `ink` and only the icon takes the hue.
- There is no danger banner. Show errors as `<p className="error">` under the thing that failed.

### ListGroup, ListRow, FieldRow, SelectRow, ToggleRow

```tsx
<ListGroup header="Sleep window" footer="The whole sleep window is logged as one entry.">
  <FieldRow label="Goes to sleep" type="time" value={v} onChange={(e) => setV(e.target.value)} />
  <FieldRow label="Due date" type="date" value={d} onChange={…} accessory={<Button variant="plain" small>Clear</Button>} />
  <ToggleRow title="Hourly reminders" checked={on} onChange={setOn} />
  <ListRow title="Timezone" value="Asia/Kolkata" href="/settings/timezone" />
  <ListRow title="Send a test notification" onClick={sendTest} />
</ListGroup>
<ListGroup><ListRow title="Restart tracking from now" destructive onClick={restart} /></ListGroup>
```

- `FieldRow` takes every `<input>` prop (`type`, `list`, `required`, `disabled`, …) plus `error`. With `error`, also pass `footerError` and the message as the group's `footer`.
- `SelectRow` takes `options={[{ value, label }]}`.
- Rows are at least 44px, wrap instead of truncating, and use inset `line` separators.
- Classes: `lk-listgroup`, `lk-list`, `lk-list__header`, `lk-list__footer`, `--error`, `lk-listrow`, `__title`, `__subtitle`, `__value`, `__chev`, `--destructive`, `lk-formrow`, `__label`, `__input`.

### Toggle

`<Toggle checked onChange={(on) => …} aria-label="…" />` is a 51×31 switch, sage when on, with `role="switch"`. Inside a list, use `ToggleRow` instead.

### SegmentedControl

```tsx
<SegmentedControl aria-label="Chart range" value={range} onChange={setRange}
  options={[{ value: "7", label: "7 days" }, { value: "30", label: "30 days" }, { value: "all", label: "All" }]} />
```

### Sheet

```tsx
<Sheet open={open} onClose={() => setOpen(false)} title="Edit 2:30 – 3:30 pm"
  description="Optional sentence."
  actions={<><Button block onClick={save}>Save hour</Button><Button variant="gray" block onClick={close}>Cancel</Button></>}>
  <CountSteppers counts={c} onChange={setC} />
</Sheet>
```

- Renders in a portal with `role="dialog"` and `aria-modal`.
- Escape or a tap on the scrim calls `onClose`.
- Tab focus is trapped. The first control (or one marked `data-autofocus`) gets focus, and focus returns to the trigger on close.
- Locks page scroll. Slides up in 320ms and fades under Reduce Motion.
- Swipe-to-dismiss is not implemented.

### ConfirmationDialog

`ConfirmProvider` is already mounted in `layout.tsx`.

```tsx
const confirm = useConfirm();
if (await confirm({ message: "This removes the 2:30 – 3:30 pm entry. The hour will ask to be logged again.",
                    confirmLabel: "Delete entry" })) { await del(); }
```

- Options: `title?`, `message`, `confirmLabel`, `cancelLabel` (default "Cancel"), `destructive` (default true).
- The promise resolves `false` on Cancel, a scrim tap, or Escape.
- A controlled `<ConfirmationDialog open … onConfirm onCancel />` is also exported.

### Totals

`<Totals counts={{ kicks, rolls, other }} label="Today" />` gives `lk-totals` with `__num` and `__label`. For the hero total use `lk-hero` and `lk-hero__num`.

### Icons (`@/components/ui/icons`)

- Available: `IconLog`, `IconHistory`, `IconInsights`, `IconSettings`, `IconChevronLeft`, `IconChevronRight`, `IconShare`, `IconInfo`, `IconBell`, `IconCheck`.
- All take `size` and `strokeWidth`.
- They are app-drawn stroke glyphs. Use icons only in the tab bar, the nav bar and banners. Never use SF Symbols.

### cx

`cx(...classes)` joins class names and skips falsy values.

## Shared logging components (already restyled)

- **LiveTaps:** `lk-card--today` with `lk-taprow` and `lk-tap` (`is-pressed`, `__kind`, `__count`), `lk-livefoot`, and a small gray Undo. The optimistic tap logic is unchanged.
- **Stepper / CountSteppers:** `lk-steppers`, `lk-stepper`, `lk-step`, `lk-step--plus`, `lk-stepper__value`, `lk-stepper__input`.
- **EntryCounts:** `lk-entry__counts` ("6 K · 1 R · 0 O", with a screen-reader sentence) or `lk-tag`.
- **Entry rows:** `<ul className="lk-entries">` with `<li>` (or `<button className="lk-entry">`), `lk-entry__time`, `lk-entry--compact`.
- **TodayTaps:** collapsible `lk-collapse` with a rotating chevron.
- **Charts:** recoloured to the chart, heat and range tokens. The print rules keep the doctor summary readable in grayscale.

## Legacy classes still in `globals.css`

These are restyled onto the tokens so the current screens look right. Each screen should move to the primitives, after which the matching block in the "LEGACY" section of `globals.css` can be deleted:

| Legacy | Replace with |
|---|---|
| `.card`, `.card.hint` | `Card` (`lk-card`, `lk-card--hint`) |
| `.banner` (backlog), `.notice` (Insights note) | `Banner variant="backlog"` / `variant="info"` |
| `.btn`, `.primary`, `.danger`, `.confirm`, `.block`, `.btn-row`, `.btn-col` | `Button` / `buttonClass` (+ `useConfirm` instead of two-tap delete) |
| `.list`, `.entry-row`, `.entry-time`, `.entry-counts`, `.tag` | `lk-entries`, `lk-entry`, `lk-entry__time` (EntryCounts already uses the new classes) |
| `.field`, `.input`, `.row-2`, `.date-row` | `ListGroup` + `FieldRow` |
| `.day-head`, `.card-head`, `.head-link`, `.day-totals`, `.edit-panel` | `Card title/headerRight`, `NavBar`; the edit panel becomes a `Sheet` |
| `.slot-label`, `.big-status`, `.sub-head`, `.totals`, `.today-total` | `font: var(--type-title-2)`, `Totals`, `lk-hero` |
| `.preg-week` | `NavBar subtitle` (Insights now does this; the class is unused there) |
| `.code-input` | `lk-code` (same style) |

No old CSS variable names remain (`--fg`, `--muted`, `--accent*`, `--border`, `--cell-*`, `--radius` and `--nav-h` have all been removed), so use only the token names above. `BottomNav.tsx` has been deleted and replaced by `TabBar.tsx`.

## Rules worth repeating

- Order on every screen: the NavBar, then the one thing to do, then status, then detail.
- Cards and lists are flat: no borders or shadows.
- Tints are grounds, and text on them is `ink`.
- Every target is at least 44px. Use a press that dims, not one that bounces.
- Never colour a count to say it is high or low. Don't edit the care sentences on Insights.
- The doctor summary stays light (`:root:has(.summary)` forces the light tokens) and must print in grayscale.
