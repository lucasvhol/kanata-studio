# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

A desktop app: a Svelte 5 interface in a Tauri 2 window (WebView2 on Windows). Released for 64-bit Windows 10 and 11. Linux and macOS build from source.

## Users

**Primary: beginners.** People who have never remapped a key and want their keyboard or mouse to do something different, without writing a configuration file. They set it up occasionally, then leave it running in the background.

**Secondary: kanata power users.** They know layers, tap-hold and `.kbd` files. Their options stay available but out of the way, behind **Show advanced options**.

When the two groups' needs conflict, beginners win.

## Product Purpose

Kanata Studio gives [kanata](https://github.com/jtroo/kanata), a powerful keyboard remapper that is normally set up through a text file, a window: you see your keyboard, click a key, choose what it does and save. The app writes the file, checks it with kanata's own parser and runs kanata in the background.

Success is a first-time user making a change that works on their real keyboard, without fear of breaking anything.

## Positioning

A free, open-source window for kanata. It covers simple swaps through layers, combos, special actions and raw kanata code, and every change is checked by kanata's own parser before it can reach the keyboard.

It is an independent project and does not include kanata itself. The setup helps download it.

## Operating Context

- Main loop: select a key or mouse button, press or choose what it should do, **Save & apply**.
- Other surfaces: first-start setup, guided tour, Explore, key picker, combos, different keys per app (Windows), Settings, Help, updates, and the tray icon.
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

Built. The result is described in `DESIGN.md`. The interface was a solid blueprint to be reworked **without changing functionality**. Everything that worked before keeps working. Two additions were confirmed:

1. **Choose a key by pressing it.** In a key's settings, the user can press the key or shortcut they want instead of clicking it. Before, this took three clicks first: select the key, **Choose a key**, **Press the key instead**. The settings themselves should also be clearer to look at.
2. **Hide the right sidebar.** A button shows or hides the sidebar with the instructions and ready-made changes.

Decided with the owner on 2026-12-31:

- **Pressing needs one click to start.** The key's settings show a **Press a key** button in every slot. Click it, or press Enter on it, then press the key or shortcut. Listening never starts by itself, so nobody who uses the app with the keyboard gets trapped, and no stray key press changes anything.
- **A hidden sidebar opens for a key and hides again.** Selecting a key brings it in with that key's settings, and **Done** hides it again.

Constraints on both:

- Escape is one of the most popular keys to choose, so it has to be possible to press it. Cancelling needs another visible way.
- Windows keeps some shortcuts for itself, such as Win+L and Ctrl+Alt+Del, so choosing from a list has to stay possible.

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
