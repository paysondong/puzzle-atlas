# Puzzle Atlas

[**Play in your browser**](https://paysondong.github.io/puzzle-atlas/) · [Run locally](#run-locally) · [Build an offline copy](#build-an-offline-copy) · [Contribute](CONTRIBUTING.md)

Reassemble four illustrated destinations, from the cherry blossoms around Mount Fuji to the canals of Venice. Choose **16, 25, 36 or 64 pieces**, or turn a photo on your device into a jigsaw. Play at your own pace on a phone, tablet or computer.

[![A 25-piece Mount Fuji puzzle with nine pieces in place and sixteen in the tray](preview.jpg)](https://paysondong.github.io/puzzle-atlas/)

## How to play

1. Pick **Mount Fuji**, **Great Wall**, **Eiffel Tower** or **Venice** in the Gallery.
2. Tap the grid icon to choose the number of pieces. Try 16 with the guide on for your first puzzle.
3. Drag a piece onto the board, or tap the piece and then its destination. A correct piece snaps into place. Use **Prev** and **Next** to browse the tray on smaller screens.
4. Finish the picture to reveal a detail to look for. Play again or move on to the next stop.

| Control | What it does |
| --- | --- |
| Preview | Opens the finished picture. Tap the image to return. |
| Guide | Toggles the faint reference picture beneath the pieces. |
| Hint | Highlights the matching spot for a selected piece, or chooses one for you. |
| Shuffle | Rearranges the loose pieces and keeps the placed ones in position. |
| Restart | Starts the current puzzle over. Other sizes and scenes keep their progress. |
| Sound | Turns the placement and completion chimes on or off. |

**Keyboard** — Tab to a piece and press Enter or Space. Move the highlight with the arrow keys, press Enter to place the piece, or press Escape to cancel.

## Your photos and progress

Choose **Gallery → Use your own photo**. The browser crops the center of the photo to a square and holds it in memory. The game never uploads that photo. Reloading the page clears it.

Built-in puzzles save their remaining pieces separately for each scene and size in browser local storage. Switching devices, browsers or websites starts a separate set of saves. Clearing site data removes them. If storage is disabled, you can still play during the current session.

## Run locally

The game uses HTML, CSS, JavaScript and Canvas 2D. All artwork, fonts and sounds are bundled or generated locally. There is no account, build step, application server or API key to set up.

With Git and Python 3 installed, run the following commands.

```sh
git clone https://github.com/paysondong/puzzle-atlas.git
cd puzzle-atlas
python3 -m http.server 8000 --bind 127.0.0.1
```

Open [localhost on port 8000](http://127.0.0.1:8000/) in a modern browser. Stop the server with Ctrl+C. On Windows, use `py -3` in place of `python3`.

## Build an offline copy

Run the included Python script from the repository root. It uses only the standard library.

```sh
python3 build_offline.py
```

Open `dist/Puzzle-Atlas.html` in a browser that allows local HTML files to run JavaScript. You can copy this one file to another device. For reliable saved progress, use the hosted game or the local server.

## Project files

| File | Purpose |
| --- | --- |
| [index.html](index.html) | Game board, controls, dialogs and SVG passport stamps |
| [game.js](game.js) | Scene list, interlocking piece shapes, input, drawing, sound and saves |
| [style.css](style.css) | Responsive layout, typography, motion and touch targets |
| `*.webp`, `grain.png`, `contours.svg` | Puzzle illustrations, paper texture and map lines |
| [build_offline.py](build_offline.py) | Packages one self-contained HTML file |
| [smoke-test.cjs](smoke-test.cjs) | Optional browser test for input, saves, gallery and completion |

## Hosting

To publish a fork on GitHub Pages, open **Settings → Pages**, choose **Deploy from a branch**, select **main** and **/ (root)**, then save. Update the play links in this README to point to your fork.

For other static hosts, serve `index.html` alongside `game.js`, `style.css`, the four WebP files, both WOFF2 files, `grain.png` and `contours.svg`. Keep the license notices with the files.

## Credits and license

Puzzle Atlas is available under the [MIT License](LICENSE). The four travel illustrations were generated with OpenAI ImageGen for this project. The scenes are artistic interpretations.

The bundled Newsreader and DM Sans fonts come from Fontsource. They retain their [SIL Open Font License 1.1 notices](font-licenses.txt).
