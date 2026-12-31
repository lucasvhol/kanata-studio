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
typography:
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
  dot: "999px"
spacing:
  tight: "0.5rem"
  group: "1rem"
  edge: "1.5rem"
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
  value:
    backgroundColor: "{colors.key-changed}"
    textColor: "{colors.key-label}"
    rounded: "{rounded.slot}"
    padding: "0 0.625rem"
    height: "2.5rem"
---

# Design System: Kanata Studio

## Overview

**Creative North Star: "The Blue Key"**

The app icon shows one blue key. In the app, every key the user changed looks like it, so the picture of the keyboard answers "what did I change?" at a glance. Everything else steps back, and most of it is not there until it is needed: at rest, the window is a keyboard, its layers and two buttons.

The craft bar is Windows 11 Settings and PowerToys: flat fills in familiar places, a name on the left and its value on the right. The only things with depth are keys, because keys have depth.

**Key Characteristics:**

- One view at a time: the keyboard, the mouse or the key combos.
- Silence means everything is fine. Only problems and unsaved changes are mentioned. If something cannot be saved, the reason is next to **Save & apply**, not only in its tooltip.
- One place for each thing. There are no two ways to do the same step in the same window.
- Three colours with a fixed meaning: changed, selected, action.
- Light and dark themes with the same roles, plus Windows contrast themes.

## Colors

Navy and two blues from the app icon, on greys that lean slightly towards the same blue. The values above are the light theme. `src/app.css` holds both themes, and the dark values are listed here where they differ.

### Primary

- **Icon Blue** (`key-changed`, the same in both themes): something the user changed. The face of a changed key or mouse button, the result of a combo, the number of changes in the view switch.
- **Icon Blue, body** (`key-changed-body`): the body around a changed key.

### Secondary

- **Ink** (`ink`; dark: oklch(96% 0.008 265)): what is selected or switched on. The ring around the selected key, the current view and tab, focus outlines.

### Tertiary

- **Action Blue** (`accent`; dark: oklch(53% 0.2 262)): the one button that moves things forward. Links use a slightly darker version (`link`; dark: oklch(78% 0.11 261)).

### Neutral

- **Ground** (`ground`; dark: oklch(19.5% 0.02 268)): the window with its top bar.
- **Pane** (`panel`; dark: oklch(24.5% 0.024 268)): the editor row, dialogs, the bar for unsaved changes and the current layer tab.
- **Inset** (`panel-2`; dark: oklch(29.5% 0.026 268)): an area inside a pane, the footer of a dialog.
- **Case** (`case`; dark: oklch(14.5% 0.018 268)): the body of the keyboard and the mouse behind the keys.
- **Text** and **Muted text** (`text`, `muted`; dark: oklch(95% 0.008 265), oklch(77% 0.02 266)).
- **Fill** (`--fill`): a dark blue at 9 % over whatever is below, 16 % when pointed at, so there is only one grey button.

Green (`ok`) and red (`error`) only report a state and always come with an icon, a word or an accessible name. Layers have colours from the Okabe–Ito palette, shown as a dot. In the layer tabs, a dot only ever means the colour of a layer. States are words there.

### Named Rules

**The Three Jobs Rule.** Icon blue means changed, ink means selected, action blue means "this does something". No other element may use them. If a new element needs one of the three colours to look good, it needs a different idea.

**The One Solid Button Rule.** Each area (top bar, problem message, bar for unsaved changes, dialog) has at most one solid blue button, and only while that step is what comes next: **Set up kanata** while there is none, **Save & apply** while something is unsaved.

## Typography

**Body Font:** Atkinson Hyperlegible Next, bundled with the app. Chinese comes from the system fonts.
**Mono Font:** Atkinson Hyperlegible Mono, only for kanata code, file paths and the log.

The font keeps `I l 1` and `O 0` apart, which matters in an app about the names of keys. One family does everything. Order comes from weight and a few sizes.

### Hierarchy

- **Dialog title** (600, 1.125rem): the name of the selected key, the title of a dialog.
- **Title** (600, 1rem): sections of a dialog.
- **Body** (400, 0.875rem): texts and controls. Labels use 500, names in a list 600.
- **Small** (400, 0.8125rem): examples and the old name on a mouse button. Nothing outside the drawn keys is smaller, because Chinese characters need this size.

### Named Rules

**The Text Size Rule.** All sizes are in rem, because the user can enlarge text to 150 %. A pixel size for text or for a control that holds text is a bug.

**The Eleven Pixel Rule.** Text on the drawn keys grows with the keyboard, but never gets smaller than 11 pixels at 100 % zoom. `captext.ts` measures names with the real widths of the font. A name that does not fit first uses its fixed short name in that language, such as **Bksp**, then breaks into two lines, then gets smaller, then is cut with "…". The name of a hold action can become a sign, such as ⇧ for Shift. Texts on a key never touch each other: the main label keeps its place, and what is in a corner gets shorter first. The whole text is always in the tooltip and the accessible name.

## Layout

The window is one column at every size: top bar, layer row, picture, editor row and, only while something is unsaved, a bar at the bottom.

- **Top bar:** the logo and name on the left, the kanata button and the menu on the right. At rest these are the only two controls, and nothing gets added. New ways to other windows go into the menu.
- **Layer row:** the layers on the left, the switch for keyboard, mouse and combos on the right. Combos work on every layer, so that view has no layers.
- **Problem message:** flat, between the layer row and the picture, in one plain sentence. What it is about, such as **the A key**, is the link to what has to be changed, and the text of kanata is behind **Details**. Two hints take the place of the editor row, so that they move nothing: to press the key to find, and that no key opens the layer in the picture.
- **Editor row:** a single row directly below the picture, empty until something is selected. It is the same for keys, counted taps, mouse buttons and combos.
- **Unsaved changes:** the bar has a row of its own at the bottom center, so it never covers the keyboard or the editor row.
- **Notice:** short, and it floats at the bottom center. It says what just happened, sometimes with a next step.

### Named Rules

**The Two Edges Rule.** Everything in the window shares one left and one right edge (`.frame` in `App.svelte`), 1.5rem from the window, or 1rem in a narrow one. The logo, the layers, the picture and the editor row start on the left edge. The menu, the view switch, the picture and the editor row end on the right one.

**The Still Keyboard Rule.** Selecting something never moves or resizes the picture. The space for the editor row and for the bar with unsaved changes is taken off before the picture gets its size, whether they are there or not. If the picture has to get smaller, its keys get lower before they get narrower.

Spaces between things are multiples of 0.5rem: 0.5rem inside a group, 1rem between groups. Sizes are in rem, so enlarged text and a small window lead to the same arrangement. In the smallest window, 960 × 600, everything is visible without scrolling. With enlarged text the editor row may wrap and the page may scroll, but nothing ever covers the keyboard.

## Elevation & Depth

Flat, with tones for layers: the case is darker than the ground, the pane is lighter. The editor row lies in the window, so it has no shadow. Only things that float over the window have one.

### Shadow Vocabulary

- **Lift** (`--lift`: `0 0.75rem 2.5rem -0.75rem rgb(12 16 34 / 0.45), 0 0.125rem 0.375rem rgb(12 16 34 / 0.12)`): dialogs, notices, the menu, the tour and the bar for unsaved changes.

### Named Rules

**The Keys Have Depth Rule.** The thicker lower edge belongs to keys, and to values that are set to one. A button, a card or a tab never gets one.

## Shapes

Corners grow with the object: controls 0.375rem, caps 0.5rem, dialogs 0.75rem, the editor row and the case of the keyboard 0.875rem. Dots and counts are round.

Outlines mean focus or selection. A dashed line only means "nothing here yet".

Icons are one set in `Icon.svelte`: 16 × 16, a line of 1.5 with round ends. The same thing always has the same icon.

## Components

### Buttons

Flat and quiet, 2.25rem high, 0.375rem corners, with a semibold label only on the solid one.

- **Normal** (`.btn`): Fill. **Primary** (`.btn-primary`): Action Blue with white text. **On** (`.btn-on`): Ink, always together with `aria-pressed`, `aria-selected` or `aria-current`.
- **Quiet** (`.btn-quiet`) and **icon** (`.btn-icon`): no fill until pointed at. An icon button has its name in `aria-label` and `title`.
- **Focus:** a 2px ink outline, 2px away. **Disabled:** half opacity.

The **kanata button** says what is the case, **On** with a green dot, **Off** or **Set up kanata**, and a click changes it.

### Keys

The signature of the app. `Keycap.svelte` draws them in the picture, `KeyButton.svelte` beside it, `.cap` anywhere else. Each cue has one meaning:

| Cue | Meaning |
| --- | --- |
| Icon Blue face | changed |
| Thick ink ring around the key | selected |
| Thin solid ink outline with a gap | keyboard focus |
| The key moves down | held down right now |
| Dot in the colour of a layer | holding it opens that layer |
| Flat, faded face without an outline | same as on the first layer |
| Error Red face and a sign in the top right corner | kanata cannot use what it does |

- **Text:** a changed key has its old name small in the top left corner and the new action in the center. If a tap still does what is printed on the key, only that name is shown, in the center.
- **Hold:** the dot of the layer or a short name, such as **Ctrl**, in the bottom right corner. The label in the center stays there, whatever is in the corners.
- **Layers:** a key that only opens a layer shows the name of the layer, without a dot.
- **Icons** stand for mute, volume and playback.
- **Selected and in focus:** a key that is both shows both, the ring and the outline outside of it. The two are easy to tell apart in both themes and in Windows contrast themes.
- **Problem:** the old name leaves room for the sign. Without room for all of its text, the key shows only its name and the sign. A mouse button and the action of a combo have the same cue.

### Editor row

What the selected key, mouse button or combo does, from left to right: its name, its values, **Reset key** or **Delete combo**, and an X. A value is a name and one button, drawn as a key and at most 15rem wide: **Tap** and **Hold**, or **One tap**, **Two taps** and **Three taps**, or the keys of a combo and its action. A dashed **Nothing** is an empty value. A mouse button says **Click** and **Reset button**, and the wheel says **Scroll** and has no **Hold**, because it cannot be held. **Reset key** is only there when the key is changed. There is no button to confirm, because **Save & apply** is the only one that applies anything.

### Picker

One dialog for everything a value can be, with the tabs **Key**, **Layer** and **Special**. It opens on the tab of the current value, with that value selected and in view. The Key tab listens for a key press while its box has the focus, and has a searchable list that starts with Ctrl, Shift, Alt and Win. Below the box is one short line of help. Choosing closes it, and **Clear** at the bottom leaves the value empty. Values inside a special action open a second level with a way back.

### Layer tabs and view switch

Current layer: Pane background, semibold name, a 3px line below in the colour of the layer and a chevron that opens its menu. If kanata is using another layer than the one that is shown, the tab of that layer says **in use**. The view switch is a group of buttons on one fill, with the current one in Ink and the number of changes on the others.

### Inputs

`.field`: Pane background, 1px `border-strong`, 0.375rem corners, 2.25rem high.

### Dialogs

Pane background, 0.75rem corners, Lift, at most 94 % of the window height. The title and the buttons stay while the content scrolls. A dialog whose changes apply at once has only an X and no footer. A dialog has a solid button only when that button applies something. If closing one would lose text, it asks first, and the answer that keeps the text has the focus. **Quit** in the tray asks in the same way, and only if something would be lost: unsaved changes are kept for the next start. Offers inside, such as ready-made changes, are rows with a thin line below, not cards.

### Motion

Short and only where something moves: the editor row, the bar and a notice rise in 160ms, each in its own space, a key goes down in 70ms, hover takes 90ms to 120ms. Everything stops with "reduce motion".

## Do's and Don'ts

### Do:

- **Do** ask what can go before adding a control to the main window. It belongs in the editor row, the picker or the menu.
- **Do** draw every changed thing in Icon Blue (`key-changed`), and nothing else.
- **Do** use the classes and tokens in `src/app.css` before writing new styles, and add a new pair of colours to `src/lib/contrast.test.ts`.
- **Do** check a new view in both themes, at 150 % text, in a 960 × 600 window and in all four languages.
- **Do** give colour a companion: a word, an icon, a shape or a tooltip.

### Don't:

- **Don't** give a cue on a key a second meaning, or a meaning a second cue.
- **Don't** say that everything is fine, and don't repeat in a sentence what a value already shows.
- **Don't** put an outline around a group. Use space, or Fill.
- **Don't** give anything but keys a thick lower edge.
- **Don't** use characters such as ▸ or ✓ as icons. Add the icon to `Icon.svelte`.
- **Don't** let anything lie on top of the keyboard or the editor row, except dialogs, open menus and notices.
- **Don't** let the picture move or change its size because something was selected.
