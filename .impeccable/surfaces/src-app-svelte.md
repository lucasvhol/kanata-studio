---
version: 1
slug: "src-app-svelte"
primary_target: "src/App.svelte"
related_targets: ["src/app.css"]
---

# Kanata Studio: the whole app window

- **Mode:** Operate. Every screen of the app, starting with the editor.
- **Audience and job:** a first-time user changes one key and trusts the result. Often with the window at half a screen, next to the program the keys are for.
- **Must stay:** every function, the icon, light and dark themes, four languages, all accessibility rules in CONTRIBUTING.md. `I l 1` and `O 0` stay easy to tell apart, so Atkinson Hyperlegible stays: the Windows system font fails exactly that.
- **Craft bar:** Windows 11 Settings and PowerToys (named by the owner).
- **Method:** the owner asked to combine Impeccable with Design with Intent (github.com/ghaida/intent): evaluate, change what has a reason, evaluate again.

## Findings that drive the changes

| Severity | What happens | Breaks | Change |
|---|---|---|---|
| Major | Pressing a key to choose it is three clicks deep. | Efficiency of use | A press button in every slot of the key settings. |
| Major | In a window below 1056 px the key settings open under the mouse and combos, out of sight. | Visibility of status | They dock below the keyboard and scroll on their own. |
| Major | Changed keys are almost as pale as normal ones. | Visibility of status | Changed keys are drawn like the app icon. |
| Major | The keyboard grows without limit and key names use four or more sizes. | Consistency | A largest key size, and fixed letter sizes. |
| Minor | More than 25 outlined boxes of equal weight; "normal" is written seven times. | Minimalist design | Fill and space group things. Outlines only for focus and selection. |
| Minor | Save & apply looks the same with and without changes. | Visibility of status | Solid only while something is unsaved. |
| Major (owner, during the build) | The top bar offers too much at once, and its main button sits in the far corner. | Recognition, familiar places | Own work on the left, kanata in the middle, quiet ways to other windows on the right. Language moved to the status bar. |

Evaluated again after the build: all seven are solved. Selecting a key and pressing the new one takes one click after the selection instead of two. At 1280 × 800 the whole editor and the longest common settings, tap or hold with layers, fit without scrolling. Two things came up in the second round and are fixed as well: the symbol for "opens a layer" was a hardly visible text character, and the chosen layer was cut off below the fold.

## Direction contract

- **THESIS:** The app icon is a changed key. Every key the user changed looks like it, so the picture answers "what did I change?" at a glance. Refuses the category default of a pale tint and an outline on everything.
- **OWN-WORLD:** Icon navy and its two blues on a blue-tinted ground. Three colour jobs and no more: icon blue is changed, ink is selected, strong blue is an action. Keycaps have a face and a lip, as in the icon. Controls are flat fills with 6 px corners.
- **STORY:** I see my keyboard. I click a key, press what it should be, see Caps Lock → Esc drawn, and save.
- **FIRST VIEWPORT:** Quiet top bar: undo, redo and Save & apply on the left, solid only when something is unsaved, kanata in the middle, icons on the right. Layer tabs, then the keyboard as the only large object, then mouse and combos without boxes. White settings pane on the right, which a button hides. All of it fits 1280 × 800 without scrolling.
- **FORM:** The category standard, chosen by the owner on the decision page round (the standing exit), improved by the owner's four points. seed:0989d8050a928dc0
- **FINISH:** "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"

Signature interaction: the slot. Press a key, the held keys appear as caps while you hold them, and the result lands as an icon-blue cap.
