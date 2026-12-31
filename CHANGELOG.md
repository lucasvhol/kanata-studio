# Changelog

What is new in each version of Kanata Studio. The release page and the update window in the app show these texts.

## Next version

Kanata Studio has a new look. The window shows your keyboard and little else, you see at a glance which keys you changed, and you can choose a key by pressing it.

### Setting up a key

- **Two values for each key.** Select a key and a row below the keyboard shows what it does when you **tap** it and when you **hold** it. Click one of the two to change it.
- **Press the key you want.** The window that opens listens, so you can just press the key or shortcut. You can also search for it, for example with `volume` or `win+l`. Layers and special actions are in the same window.
- **One button applies your changes.** **Save & apply** appears at the bottom with the number of changes as soon as there is something to save. If you set a key back to what it was, it no longer counts.

### A calmer window

- **Keyboard, mouse and combos have a view each.** Switch between them at the top right of the keyboard. The mouse is larger, every button has its label right at its place, and its settings say **Click** and **Scroll** instead of Tap. The wheel has no **Hold** any more, because kanata cannot hold it.
- **On and off in one button.** It shows whether kanata is running, and a click starts or stops it.
- **Everything else is in the menu** next to it: ready-made changes, finding a key by pressing it, Settings, Advanced and Help. The advanced options no longer have to be turned on.
- **Ready-made changes tell you what they replace.** If you already set one of the keys, you see which one before you click. What keys can do is on a tab of its own, **Learn**.
- **Advanced asks before your code is lost.** Closing it with text you have not added yet no longer throws that text away, and neither does **Quit** in the tray.
- **Problems tell you where they are.** The key turns red, and a message above the keyboard says in one sentence what is wrong and leads you there.

### Easier to read

- **Changed keys stand out.** They look like the blue key of the app icon. A dot shows that a key opens a layer, in the colour of that layer.
- **Larger text on keys**, and symbols for sound and playback. Point at a key to read everything it does.
- **Small windows work better.** Even in the smallest one, the whole keyboard and the settings of a key are in view, and nothing moves when you select a key.

### Fixed

- **Your first mouse change works right away.** Kanata used to ignore the mouse until you turned it off and on again, although the app said that the change works. If you start kanata yourself, the app now tells you to restart it.

## 0.2.0

Your keyboard can now work differently in some programs, for example with extra shortcuts in Word and completely normal in games. Kanata Studio can also update itself now, so this is the last version that you have to download by hand.

### Different keys per app

- **You choose the programs and what happens there.** Use other keys, or turn kanata off. It switches by itself when you change windows. Turn it on in **Settings** or start it from **Explore**.
- **Easy to choose.** Open programs are listed with their icon and window title, games first, and you can search the list.
- **Only what you change is different.** All other keys work as usual in these programs, and you decide whether key combos work there too.
- **Careful with games.** For games, the app suggests turning kanata off, because some online games do not allow changed keys. Kanata stops while the game is in front and starts again afterwards.

### Updates in the app

- **One click to update.** Choose **Check for updates** in Settings. You see what is new, and one click installs it and opens Kanata Studio again. Your keys and settings stay as they are. This works for the installed and the portable version.
- **Hear about new versions.** If you turn it on, the app looks for a new version once a day. It is off at first, and nothing is installed until you say so.

## 0.1.1

Setting up Kanata Studio is now easier: it downloads kanata for you, knows many more keyboards and also comes as a portable version.

### New

- **Download kanata with one click.** The setup gets the newest version from the official kanata page, checks that the file arrived intact and starts using it. You choose the folder, and **Settings** can get newer versions later.
- **Layout and size are separate choices.** Pick American (ANSI), European (ISO) or Brazilian (ABNT2), then one of six sizes. All 18 combinations are there. Before, ABNT2 was only available in full size.
- **Portable version.** Extract the zip and start `kanata-studio.exe`. Your keys, your settings and kanata stay in that folder, so you can take them with you on a USB stick.

## 0.1.0

The first stable release: click a key, choose what it does, save.

### New

- **Languages:** Simplified Chinese, Brazilian Portuguese and Spanish. The translations are experimental.
- **Keyboards:** choose between full size (ANSI, ISO, ABNT2), 96%, no number pad (ANSI, ISO), 75%, 65% and 60%.
- **Guided setup** on the first start, ready-made changes and a Help window.
- **Undo and redo** for every edit. Unsaved edits survive a restart.
- **Explore:** everything your keys can do, with examples.
- **14 special actions:** type a text, count taps, record and play keys, move the mouse and more.
- **Key combos** and **your own kanata code**, with the line of any mistake.
- Clearer wording and an easier to read font. Text can be enlarged to 150%.

### Fixed

- Saving while kanata was still starting showed an error.
- Deleting a layer that a sticky key used broke the config.
