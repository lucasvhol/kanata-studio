# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

A desktop app: a Svelte 5 interface in a Tauri 2 window (WebView2 on Windows). Released for 64-bit Windows 10 and 11. Linux and macOS build from source.

## Users

**Primary: beginners.** People who have never remapped a key and want their keyboard or mouse to do something different, without writing a configuration file. They set it up occasionally, then leave it running in the background.

**Secondary: kanata power users.** They know layers, tap-hold and `.kbd` files. Their options stay available but out of the way, in the **Advanced** window and in the **Special** tab of the picker.

When the two groups' needs conflict, beginners win.

## Product Purpose

Kanata Studio gives [kanata](https://github.com/jtroo/kanata), a powerful keyboard remapper that is normally set up through a text file, a window: you see your keyboard, click a key, choose what it does and save. The app writes the file, checks it with kanata's own parser and runs kanata in the background.

Success is a first-time user making a change that works on their real keyboard, without fear of breaking anything.

## Positioning

A free, open-source window for kanata. It covers simple swaps through layers, combos, special actions and raw kanata code, and every change is checked by kanata's own parser before it can reach the keyboard.

It is an independent project and does not include kanata itself. The setup helps download it.

## Operating Context

- Main loop: select a key, mouse button or combo, click **Tap** or **Hold**, press or choose what it should do, **Save & apply**.
- Other surfaces: first-start setup, guided tour, ready-made changes, the picker, different keys per app (Windows), Settings, Advanced, Help, updates, and the tray icon.
- Kanata may be running while the user edits. A key that was already changed then reaches the window as what it sends now, not as the physical key.
- People often have the app open next to the program they are changing keys for.

## Capabilities and Constraints

- Features are listed in `README.md`. How the code works and its design rules are in `CONTRIBUTING.md`.
- The app never handles key events itself. Kanata is the engine and runs as a separate process.
- Rust owns the data. The interface sends `Intent`s and shows the `Snapshot` it gets back.
- Saving is refused while kanata's parser reports a problem.
- 18 keyboards: ANSI, ISO and ABNT2, each in six sizes from full size to 60%.
- Four languages: English, Simplified Chinese, Brazilian Portuguese and Spanish. The last three are experimental. Every new text needs all four, and layouts must cope with longer or shorter ones.
- `npm run dev` shows the interface in a browser, without Rust and without validation.

### Confirmed scope of the redesign (2026-12-31)

Built in three passes, **without changing functionality**. The result is described in `DESIGN.md`.

The first pass gave the app its look and added choosing a key by pressing it. The second pass removed and merged controls, because the window was still too full. The third pass put the settings of a key in one row below the picture and fixed the details. Decided with the owner:

- **At rest, the top bar has two controls**: the kanata button, which says what is the case and changes it, and a menu with everything else.
- **Silence means everything is fine.** Problems and unsaved changes appear when there are some.
- **The keyboard, the mouse and the combos are separate views**, because they are separate tasks.
- **The settings of a key are two values, Tap and Hold**, in one row directly below the picture, and one picker for everything a value can be. The row has no button to confirm. Only **Save & apply** applies anything.
- **The keyboard stays still.** Selecting something never moves or resizes the picture.
- **The number of changes is what differs from the saved keys**, not the number of edits. An edit that is set back does not count.
- **There is no simple or advanced mode.** Everything is in the place where it belongs, for everybody.
- **Every cue on a key has one meaning.**

Constraints on pressing a key to choose it:

- Listening starts only when the user opens the picker, and stops when the focus leaves its box. Nobody who uses the app with the keyboard gets trapped, and no stray key press changes anything.
- Escape is one of the most popular keys to choose, so pressing it chooses it. The picker closes with its X.
- Tab moves on, and Windows keeps some shortcuts for itself, such as Win+L and Ctrl+Alt+Del. These come from the list, where they can also be typed.

## Brand Commitments

Existing: the name Kanata Studio, the icon in `src-tauri/icons/`, the Atkinson Hyperlegible Next and Mono fonts, and light and dark themes.

Decided on 2026-12-31: the icon and the light and dark themes stay. The fonts may be replaced, as long as similar characters such as `I l 1` and `O 0` stay easy to tell apart.

Voice: plain words for someone who has never remapped a key. Texts say what happens to the keyboard and avoid kanata's own terms (see the top of `src/lib/i18n/en.ts`).

## Evidence on Hand

- Screenshots of the current interface: `docs/screenshots/`.
- Release notes: `CHANGELOG.md`.
- There are no testimonials, user numbers or usage data. Do not invent any.

## Product Principles

1. **Safe to try.** Nothing reaches the real keyboard before **Save & apply**, and every edit can be undone.
2. **Beginners first, no ceiling.** The first change is obvious, and the powerful options are there when wanted.
3. **Say what happens.** Describe the effect on the keyboard, not the mechanism.
4. **Kanata stays the engine.** The app explains and configures it, and never replaces it.

## Accessibility & Inclusion

Required by `CONTRIBUTING.md`, which has the full table:

- Text and indicator colours meet WCAG AA in both themes, enforced by `src/lib/contrast.test.ts`. Windows contrast themes are supported.
- Everything works with the keyboard alone, and every key describes itself to screen readers.
- Text can be enlarged to 150% without being cut off.
- Colour is never the only cue. Layer colours use the Okabe–Ito palette.
- The system's "reduce motion" setting is respected.
