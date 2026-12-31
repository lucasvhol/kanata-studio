<p align="center">
  <img src="src-tauri/icons/icon.png" width="112" alt="Kanata Studio logo">
</p>

<h1 align="center">Kanata Studio</h1>

<p align="center">
  <strong>Make your keyboard and mouse do what you want.</strong><br>
  A free, open-source app for <a href="https://github.com/jtroo/kanata">kanata</a>: click a key, choose what it does, save.
</p>

<p align="center">
  <a href="https://github.com/lucasvhol/kanata-studio/releases/latest"><img src="https://img.shields.io/github/v/release/lucasvhol/kanata-studio?label=release" alt="Latest release"></a>
  <a href="https://github.com/lucasvhol/kanata-studio/actions/workflows/ci.yml"><img src="https://github.com/lucasvhol/kanata-studio/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI status"></a>
  <a href="#installation"><img src="https://img.shields.io/badge/Windows-10%20%2F%2011-0078D4" alt="Windows 10 and 11"></a>
  <a href="#license"><img src="https://img.shields.io/badge/license-LGPL--3.0--only-blue" alt="LGPL-3.0-only license"></a>
</p>

<p align="center">
  <a href="https://github.com/lucasvhol/kanata-studio/releases/latest"><strong>Download for Windows</strong></a>
</p>

<p align="center">
  <a href="#features">Features</a> ·
  <a href="#screenshots">Screenshots</a> ·
  <a href="#installation">Installation</a> ·
  <a href="#languages">Languages</a> ·
  <a href="#faq">FAQ</a> ·
  <a href="#build-from-source">Build from source</a> ·
  <a href="CONTRIBUTING.md">Contributing</a>
</p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/editor-dark.png">
    <img src="docs/screenshots/editor-light.png" width="850" alt="Kanata Studio showing a keyboard. Caps Lock is selected. Its settings show Esc for a tap and a layer with arrow keys for holding it.">
  </picture>
</p>

## About

[Kanata](https://github.com/jtroo/kanata) is a powerful program that changes what your keys do, but you normally set it up by writing a configuration file. Kanata Studio gives it a window: you see your keyboard, click a key and press what it should do. The app writes the file, checks it with kanata's own parser and runs kanata in the background.

> [!NOTE]
> Kanata Studio is an independent project and does not include kanata itself. The setup on the first start helps you download it.

## Features

### Easy to start

- **Guided setup** — choose your language and keyboard, download kanata with one click and make your first change.
- **Press the key you want** — click a key, click **Tap** or **Hold**, then press the key or shortcut it should send. You can also search for it.
- **Ready-made changes** — add arrow keys under your fingers, Caps Lock as Esc and more with one click. You see first which of your own changes they would replace.
- **Safe to try** — a new project changes nothing, every edit can be undone, and your keyboard only changes when you choose **Save & apply**. Changes you have not saved are still there the next time you open the app.
- **18 keyboards** — American (ANSI), European (ISO) and Brazilian (ABNT2) layouts, each in six sizes from full size to 60%.

### Easy to see

- **Your changes stand out** — changed keys are blue, and a coloured dot shows that a key opens a layer.
- **One thing at a time** — the keyboard, the mouse and the key combos have a view each.
- **Find a key by pressing it** — useful when you do not know what a key is called.
- **Problems explained** — the key turns red, and a message says what is wrong and takes you there.

### As far as you want to go

- **Tap and hold** — give one key two jobs.
- **Layers** — a second set of keys on the same keyboard, used while you hold a key.
- **Key combos** — press two or more keys together to get something new.
- **14 special actions** — type a text, count taps, record and play keys, move the mouse and more.
- **Mouse too** — change the side buttons, middle click and wheel on a drawing of a mouse.
- **Different keys per app** — for example, extra shortcuts in Word and a normal keyboard in games. Optional, and it switches by itself.
- **Your own kanata code** — for everything else. Mistakes are explained, with the line they are on.

**Ready-made changes**, in the menu at the top right, shows all of this on its **Learn** tab with examples, from first steps to power tools.

### Runs in the background

- Starts kanata without a console window, and restarts it if it crashes. One button turns it on and off.
- Applies changes as soon as you save.
- Shows the active layer and lets you switch it from the app or the tray icon.
- Can open when you sign in and keep running in the tray.
- Updates itself with one click when you want, in the installed and the portable version.

### Accessible

- Works fully with the keyboard and describes every key to screen readers.
- Text and indicator colours meet WCAG AA contrast in the light and dark themes. Windows contrast themes are supported.
- Text can be enlarged to 150%, in a font designed for easy reading.

## Screenshots

| Ready-made changes | Special actions |
| :---: | :---: |
| <img src="docs/screenshots/explore.png" width="420" alt="The window with ready-made changes. It says which of your own changes each of them would replace"> | <img src="docs/screenshots/special.png" width="420" alt="The special actions a key can have, such as typing a text or counting taps"> |

| Mouse | 简体中文, dark theme |
| :---: | :---: |
| <img src="docs/screenshots/mouse.png" width="420" alt="A drawing of a mouse with a label for each button. The two side buttons are changed to Ctrl+C and Ctrl+V"> | <img src="docs/screenshots/chinese.png" width="420" alt="Kanata Studio in Simplified Chinese and the dark theme"> |

## Installation

Kanata Studio runs on **64-bit Windows 10 and Windows 11**. On Linux and macOS, [build from source](#build-from-source).

1. Get it from the [latest release](https://github.com/lucasvhol/kanata-studio/releases/latest):
   - **Installer** (recommended): download the `.exe` or `.msi` file and run it.
   - **Portable**: download the `portable.zip` file, extract it and start `kanata-studio.exe`.
2. Open Kanata Studio and follow the setup. It can download kanata for you.
3. Click a key, click **Tap** and press what it should send. Then choose **Save & apply**.

The downloads are not signed yet, so Windows SmartScreen may show a warning. Choose **More info**, then **Run anyway**.

> [!TIP]
> If your keys ever act strangely, press **Left Ctrl + Space + Esc** at the same time. Kanata stops and your keyboard is back to normal.

## Languages

| Language | Status |
| --- | --- |
| English | Complete |
| 简体中文 (Simplified Chinese) | Experimental |
| Português (Brasil) | Experimental |
| Español | Experimental |

The experimental translations cover the whole app, but native speakers have not reviewed them yet. If something sounds wrong or unclear, please [open an issue](https://github.com/lucasvhol/kanata-studio/issues) or [send a correction](CONTRIBUTING.md#improving-a-translation). Small fixes are welcome too.

## FAQ

<details>
<summary><strong>How do I get kanata?</strong></summary>

Choose **Download kanata** in the setup or in Settings. If you already have it, Settings shows **Get the newest version** instead. Kanata Studio gets the newest version from the [kanata releases](https://github.com/jtroo/kanata/releases), checks that the file arrived intact and saves it in a `kanata` folder next to the app. You can choose another folder.

To do it yourself on most Windows PCs, download `windows-binaries-x64.zip` from the [kanata releases](https://github.com/jtroo/kanata/releases), extract it and pick `kanata_windows_tty_winIOv2_x64.exe`. Do not use a `kanata_gui` build, because Kanata Studio already provides the tray icon.

</details>

<details>
<summary><strong>How do I update Kanata Studio?</strong></summary>

Choose **Check for updates** in Settings. You see what is new and can install it with one click. Kanata Studio closes for a moment and opens again, and your keys and settings stay as they are. Every update is signed, and the app refuses files that do not come from this project.

The app only goes online when you ask it to. If you turn on **Tell me about new versions**, it also looks on GitHub once a day, but still installs nothing by itself.

Version 0.1.1 and older cannot do this yet. Download the [latest release](https://github.com/lucasvhol/kanata-studio/releases/latest) once and install it over the old version.

</details>

<details>
<summary><strong>How does the portable version work?</strong></summary>

It keeps your keys and settings in a `data` folder next to the program, so you can move everything together, for example on a USB stick. The setup downloads kanata into the same folder, so it moves too.

It updates itself like the installed version. You can also quit Kanata Studio and extract a new zip over the old folder. Your `data` folder is kept either way. Windows 10 may also need Microsoft's [WebView2 Runtime](https://developer.microsoft.com/microsoft-edge/webview2/), which the installers add for you.

</details>

<details>
<summary><strong>Can my keys be different in some programs or games?</strong></summary>

Yes, on Windows. Turn on **Different keys per app** in Settings, then choose **Add programs** there. For each entry you pick one or more programs and what happens in them:

- **Use other keys** — you choose which keys are different, and all others work as usual.
- **Turn kanata off** — kanata stops while the program is in front and starts again afterwards.

Some online games do not allow changed keys or automatic key presses, so check their rules first. Turning kanata off is the safest choice, but Kanata Studio cannot promise what a game accepts.

To switch, Kanata Studio only looks at the file name of the program in front. It cannot tell websites in a browser apart.

</details>

<details>
<summary><strong>Can I use my existing <code>.kbd</code> file?</strong></summary>

Not directly yet: importing files is planned. You can paste parts of it under **Your own code**, which is in **Advanced** in the menu at the top right.

</details>

<details>
<summary><strong>Can I use a kanata that I start myself?</strong></summary>

Yes. Under **How kanata runs** in Settings you can choose between:

| Mode | What it does |
| --- | --- |
| Run kanata from this app (default) | Runs hidden and stops when you quit Kanata Studio. |
| systemd user service (Linux) | Keeps running after you quit and starts when you sign in. |
| Connect to a kanata I start myself | Only connects to its TCP port. Start kanata with `--port`. |

</details>

<details>
<summary><strong>What is not possible yet?</strong></summary>

- Importing existing `.kbd` files.
- Highlighting keys you press while another window is in front.
- Running kanata as a launchd service on macOS.

</details>

## Build from source

You need [Rust](https://rustup.rs) 1.80 or later, [Node.js](https://nodejs.org) 22 or later and the [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/) for your system.

```bash
git clone https://github.com/lucasvhol/kanata-studio.git
cd kanata-studio
npm install
npm run tauri dev      # run the app with hot reload
npm run tauri build    # build the app and its installers
```

See [CONTRIBUTING.md](CONTRIBUTING.md) for the tests, the code structure and how to add a keyboard or a language.

## Contributing

Contributions are welcome, including translations, keyboards, bug fixes and documentation.

- [Report a bug or request a feature](https://github.com/lucasvhol/kanata-studio/issues).
- [Submit a pull request](https://github.com/lucasvhol/kanata-studio/pulls).

## Acknowledgments

- [kanata](https://github.com/jtroo/kanata) — the keyboard remapper that does the actual work.
- [Tauri](https://tauri.app) and [Svelte](https://svelte.dev) — the app and its interface.
- [Atkinson Hyperlegible Next and Mono](https://www.brailleinstitute.org/freefont/) — fonts by the Braille Institute, under the SIL Open Font License 1.1.

## License

Kanata Studio is licensed under the [GNU Lesser General Public License v3.0 only](https://www.gnu.org/licenses/lgpl-3.0.html), matching `kanata-parser`, which is linked into the app.
