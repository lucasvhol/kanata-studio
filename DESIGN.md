---
name: Kanata Studio
description: A calm Windows-style editor in which every key you changed looks like the blue key of the app icon.
colors:
  ground: "oklch(95.6% 0.011 264)"
  panel: "oklch(100% 0 0)"
  panel-2: "oklch(95.2% 0.011 264)"
  text: "oklch(25.5% 0.027 272)"
  muted: "oklch(45% 0.026 268)"
  border: "oklch(88% 0.014 264)"
  border-strong: "oklch(57% 0.024 266)"
  ink: "oklch(25.5% 0.027 272)"
  ink-text: "oklch(100% 0 0)"
  accent: "oklch(50% 0.2 262)"
  accent-text: "oklch(100% 0 0)"
  link: "oklch(48% 0.19 262)"
  ok: "oklch(48% 0.13 150)"
  error: "oklch(51% 0.2 25)"
  case: "oklch(89.5% 0.021 264)"
  key-face: "oklch(100% 0 0)"
  key-body: "oklch(80% 0.028 264)"
  key-label: "oklch(25.5% 0.027 272)"
  key-changed: "oklch(74.5% 0.131 261)"
  key-changed-body: "oklch(62% 0.19 262)"
  key-pressed: "oklch(65.7% 0.182 262)"
typography:
  headline:
    fontFamily: "'Atkinson Hyperlegible Next Variable', 'Microsoft YaHei UI', 'PingFang SC', 'Noto Sans CJK SC', 'Segoe UI', system-ui, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 600
  dialog-title:
    fontFamily: "'Atkinson Hyperlegible Next Variable', 'Microsoft YaHei UI', 'PingFang SC', 'Noto Sans CJK SC', 'Segoe UI', system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 600
  title:
    fontFamily: "'Atkinson Hyperlegible Next Variable', 'Microsoft YaHei UI', 'PingFang SC', 'Noto Sans CJK SC', 'Segoe UI', system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 600
  body:
    fontFamily: "'Atkinson Hyperlegible Next Variable', 'Microsoft YaHei UI', 'PingFang SC', 'Noto Sans CJK SC', 'Segoe UI', system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
  small:
    fontFamily: "'Atkinson Hyperlegible Next Variable', 'Microsoft YaHei UI', 'PingFang SC', 'Noto Sans CJK SC', 'Segoe UI', system-ui, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 400
  code:
    fontFamily: "'Atkinson Hyperlegible Mono Variable', 'Cascadia Code', ui-monospace, 'Microsoft YaHei UI', 'PingFang SC', monospace"
    fontSize: "0.8125rem"
    fontWeight: 400
rounded:
  control: "0.375rem"
  slot: "0.5rem"
  dialog: "0.75rem"
  pane: "0.875rem"
spacing:
  tight: "0.375rem"
  row: "0.75rem"
  window: "1.25rem"
  section: "1.75rem"
components:
  button:
    textColor: "{colors.text}"
    typography: "{typography.body}"
    rounded: "{rounded.control}"
    padding: "0.375rem 0.75rem"
    height: "2.25rem"
  button-primary:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.accent-text}"
    rounded: "{rounded.control}"
    padding: "0.375rem 0.75rem"
    height: "2.25rem"
  button-on:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.ink-text}"
    rounded: "{rounded.control}"
    padding: "0.375rem 0.75rem"
    height: "2.25rem"
  button-icon:
    textColor: "{colors.muted}"
    rounded: "{rounded.control}"
    size: "2.25rem"
  field:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.text}"
    rounded: "{rounded.control}"
    padding: "0.375rem 0.75rem"
    height: "2.25rem"
  cap:
    backgroundColor: "{colors.key-face}"
    textColor: "{colors.key-label}"
    rounded: "{rounded.slot}"
    padding: "0 0.625rem"
    height: "2.25rem"
  cap-changed:
    backgroundColor: "{colors.key-changed}"
    textColor: "{colors.key-label}"
    rounded: "{rounded.slot}"
    padding: "0 0.625rem"
    height: "2.25rem"
  slot:
    backgroundColor: "{colors.panel-2}"
    rounded: "{rounded.slot}"
    padding: "0.75rem"
---

# Design System: Kanata Studio

## Overview

**Creative North Star: "The Blue Key"**

The app icon shows one blue key. In the app, every key the user changed looks like it, so the picture of the keyboard answers "what did I change?" at a glance. Everything else steps back: the window is a quiet, blue-tinted ground with the keyboard as the one large object on it.

The craft bar is Windows 11 Settings and PowerToys. Controls are flat fills in familiar places, a setting has its name on the left and its value on the right, and the settings of a key open in a pane at the side. The app does not look for attention. The only things with depth are keys, because keys have depth.

What was turned down on purpose: a pale tint for changed keys, an outline around every group, and one blue for four different meanings.

**Key Characteristics:**

- One large object, the keyboard. Mouse and key combos sit below it without boxes.
- Three colours with a fixed meaning: changed, selected, action.
- Keys are drawn with a face and a body, everywhere they appear.
- Groups come from space and fill, not from outlines.
- Light and dark themes with the same roles, plus Windows contrast themes.

## Colors

Navy and two blues from the app icon, on greys that lean slightly towards the same blue. The values above are the light theme. `src/app.css` holds both themes, and the dark values are listed here where they differ.

### Primary

- **Icon Blue** (`key-changed`, oklch(74.5% 0.131 261), the same in both themes): something the user changed. The face of a changed key, a changed mouse button, the result of a combo.
- **Icon Blue, body** (`key-changed-body`, oklch(62% 0.19 262)): the body around a changed key. A key that opens a layer uses the colour of that layer instead.
- **Pressed Blue** (`key-pressed`, oklch(65.7% 0.182 262)): a key that is held down right now. It is also drawn pushed down.

### Secondary

- **Ink** (`ink`, oklch(25.5% 0.027 272); dark: oklch(96% 0.008 265)): what is selected or switched on. The ring around the selected key, the chosen kind of action, the current layer, focus outlines.

### Tertiary

- **Action Blue** (`accent`, oklch(50% 0.2 262); dark: oklch(53% 0.2 262)): the one button that moves things forward. Links use a slightly darker version (`link`; dark: oklch(78% 0.11 261)).

### Neutral

- **Ground** (`ground`; dark: oklch(19.5% 0.02 268)): the window, with the top bar and the status bar on it.
- **Pane** (`panel`; dark: oklch(24.5% 0.024 268)): the settings pane, dialogs and the current layer tab.
- **Inset** (`panel-2`; dark: oklch(29.5% 0.026 268)): a slot in the pane, the footer of a dialog.
- **Case** (`case`; dark: oklch(14.5% 0.018 268)): the body of the keyboard and the mouse behind the keys.
- **Text** and **Muted text** (`text`, `muted`; dark: oklch(95% 0.008 265), oklch(77% 0.02 266)).
- **Fill** (`--fill`): a dark blue at 9 % over whatever is below, 16 % when pointed at. It works on the ground, the pane and a slot alike, so there is only one grey button.

Green (`ok`) and red (`error`) only report a state and always come with an icon or a word. Layers have colours from the Okabe–Ito palette, always next to their name.

### Named Rules

**The Three Jobs Rule.** Icon blue means changed, ink means selected, action blue means "this does something". No other element may use them. If a new element needs one of the three colours to look good, it needs a different idea.

**The One Solid Button Rule.** Each area (top bar, notice, pane, dialog) has at most one solid blue button, and only while that step is what comes next. **Save & apply** is solid only while something is unsaved, **Press a key** only while its slot is empty.

## Typography

**Body Font:** Atkinson Hyperlegible Next, bundled with the app. Chinese comes from the system fonts.
**Mono Font:** Atkinson Hyperlegible Mono, only for kanata code, file paths and the log.

The font keeps `I l 1` and `O 0` apart, which matters in an app about the names of keys. One family does everything. Order comes from weight and a few sizes.

### Hierarchy

- **Headline** (600, 1.25rem): the name of the selected key.
- **Dialog title** (600, 1.125rem): the title of a dialog or of the overview pane, and the levels in Explore.
- **Title** (600, 1rem): Mouse, Key combos, sections of a dialog.
- **Body** (400, 0.875rem): texts and controls. Labels use 500, names in a list 600.
- **Small** (400, 0.8125rem): examples, hints and the status bar. Nothing in the interface is smaller, because Chinese characters need this size.

Names on the drawn keys follow their own scale, because they grow with the keyboard: letters and signs are larger (18), words are one step smaller (13.5), the old name in the corner of a changed key and the hold action are smaller again (10 to 11.5), measured on a grid of 54 per key. A long name first breaks into two lines and only then gets smaller.

### Named Rules

**The Text Size Rule.** All sizes are in rem, because the user can enlarge text to 150 %. A pixel size for text or for a control that holds text is a bug.

## Layout

The window is a column: top bar, optional notice, workspace, status bar. The side margin is 1.25rem.

- **Top bar:** the user's own work on the left (undo, redo, **Save & apply**), kanata in the middle (state, Start or Stop), and quiet ways to other windows on the right (Explore, Settings, Help). Important buttons never sit in the far corner.
- **Workspace:** layer tabs, one line of explanation, the keyboard, a legend, then mouse and combos next to each other. The keyboard grows with the window up to a largest key size and always leaves room for its legend.
- **Pane:** 23.5rem at the right from 66rem of window width. Below that, the settings of a key dock at the bottom, at most about half of the height, while the keyboard scrolls behind them.
- **Status bar:** problems, saved or not, advanced options, language.

Layout reacts to the size of its container (`@container`), in rem, so enlarged text and a narrow window lead to the same arrangement. The top bar keeps its words down to 48rem and then shows only the icons. The smallest window is 960 × 600.

Spacing is tight inside a group (0.375rem between buttons, 0.75rem between a name and its controls) and wide between groups (1.25rem to 1.75rem).

## Elevation & Depth

Flat, with tones for layers: the case is darker than the ground, the pane is lighter. Only things that float over the window have a shadow.

### Shadow Vocabulary

- **Lift** (`--lift`: `0 0.75rem 2.5rem -0.75rem rgb(12 16 34 / 0.45), 0 0.125rem 0.375rem rgb(12 16 34 / 0.12)`): dialogs, messages and the tour.
- **Dock** (`0 -0.75rem 2rem -1rem rgb(12 16 34 / 0.45)`): the key settings when they are docked at the bottom.

### Named Rules

**The Keys Have Depth Rule.** The thicker lower edge belongs to keys. A button, a card or a tab never gets one, or it looks like something you can remap.

## Shapes

Corners grow with the object: controls 0.375rem, slots and caps 0.5rem, dialogs 0.75rem, the pane and the case of the keyboard 0.875rem. The pane is only rounded at the corner that faces the window.

Outlines mean focus or selection. Thin lines (1px, `border`) separate rows of a list and the status bar. A dashed line means "nothing here yet" or "same as on the layer below".

Icons are one set in `Icon.svelte`: 16 × 16, a line of 1.5 with round ends. The same thing always has the same icon, so the stack that marks **Open a layer** is also drawn on a key that opens one.

## Components

### Buttons

Flat and quiet, 2.25rem high, with a semibold label only on the solid one.

- **Shape:** gently rounded (0.375rem), padding 0.375rem × 0.75rem, icon and label 0.375rem apart.
- **Normal** (`.btn`): Fill, darker when pointed at.
- **Primary** (`.btn-primary`): Action Blue with white text, 12 % darker when pointed at.
- **On** (`.btn-on`): Ink. A choice that is switched on, always together with `aria-pressed`, `aria-selected` or `aria-current`.
- **Quiet** (`.btn-quiet`) and **icon** (`.btn-icon`): no fill until pointed at. An icon button has its name in `aria-label` and `title`.
- **Focus:** a 2px ink outline, 2px away. **Disabled:** half opacity.

### Keys

The signature of the app. `Keycap.svelte` draws them in the picture, `.cap` anywhere else.

- **Normal:** white face, grey-blue body, thicker at the bottom. In the dark theme the face is grey.
- **Changed:** Icon Blue face with dark text and the old name in the corner, so the cue does not depend on colour.
- **Selected:** an ink ring around the key. **Focus:** the same ring, dashed.
- **Pressed:** Pressed Blue, moved down into its body.
- **Empty** (`.cap-empty`): a dashed outline with **Choose…**

### Slot

What a key should do (`PressField.svelte`). An inset area with its name on the left, the value as a key on the right, and two buttons below: **Press a key** and **Choose from a list**. While it listens, held keys appear as caps, and the first button turns into **Cancel**. Escape is a key like any other here, so it never cancels. The slot to fill in next has the solid button.

### Layer tabs

Current layer: Pane background, semibold name and a 3px line below in the colour of the layer. The others are only text with a coloured dot.

### Inputs

`.field`: Pane background, 1px `border-strong`, 0.375rem corners, 2.25rem high. Focus is the same ink outline as everywhere.

### Lists of offers

Ready-made changes and Explore are rows: name, one line of explanation, button at the right, thin line below. No cards.

### Dialogs

Pane background, 0.75rem corners, Lift, at most 94 % of the window height. The title and the buttons stay while the content scrolls. Buttons sit at the bottom right on an inset strip.

### Motion

Short and only where something moves: the pane and the docked settings slide in over 180ms, a message rises in 160ms, a key goes down in 70ms, hover takes 90ms to 120ms. Everything stops with "reduce motion".

## Do's and Don'ts

### Do:

- **Do** draw every changed thing in Icon Blue (`key-changed`), and nothing else.
- **Do** use the classes in `src/app.css` (`.btn`, `.btn-on`, `.btn-primary`, `.btn-quiet`, `.btn-icon`, `.field`, `.choice`, `.cap`) before writing new styles.
- **Do** use tokens in components, never raw colours, and add a new pair of colours to `src/lib/contrast.test.ts`.
- **Do** check a new view in both themes, at 150 % text, in a 960 × 600 window and in all four languages.
- **Do** give colour a companion: a word, an icon or a shape.

### Don't:

- **Don't** put an outline around a group. Use space, or Fill.
- **Don't** give anything but keys a thick lower edge.
- **Don't** use a second solid blue button in the same area.
- **Don't** use characters such as ▸ or ✓ as icons. Add the icon to `Icon.svelte`.
- **Don't** start listening for keys without a click, and don't let Escape cancel it.
- **Don't** place the most important button in the corner of the window.
