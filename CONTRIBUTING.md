# Contributing to Puzzle Atlas

Small, focused changes are welcome. Start with the [local setup](README.md#run-locally) and try the game in both portrait and landscape.

## Report a bug

[Open an issue](https://github.com/paysondong/puzzle-atlas/issues/new) with the browser, device, scene, piece count and the steps that led to the problem. Describe what you expected and what happened. Use a built-in scene when sharing screenshots so personal photos stay private.

## Add a destination

1. Choose a square WebP image that you can share under the project license. Give it a short, unique filename, for example `harbor.webp`.
2. In the `trips` array in [game.js](game.js), add an object with a matching ID. Keep existing IDs stable because players' saves depend on them.

   ```js
   {
     id: "harbor",
     name: "Harbor",
     place: "Sydney, Australia",
     country: "Australia",
     find: "Can you find the smallest sailboat?"
   }
   ```

3. In the SVG definitions in [index.html](index.html), add a group with the ID `harborStamp`. Follow the other stamps and center the drawing near (55, 55).
4. Check that the scene loads in the Gallery, in Preview and in the offline edition. Update the scene list, screenshot or credits where relevant.

## Test a change

For an automated check, start the local server in the README. Open a second terminal at the repository root. The optional test needs Node.js 20 or newer, Google Chrome and Playwright Core.

```sh
npm install --prefix . --no-save --package-lock=false playwright-core
node smoke-test.cjs
```

The test uses a temporary browser profile. It never changes the saves in your regular browser.

Before submitting interface changes, also check the following.

- Drag and tap pieces in both orientations. Check a wrong placement, then try a hint.
- Switch to 64 pieces, flip through the tray, and return to a partially completed puzzle.
- Toggle sound and the guide. Verify keyboard selection, placement and cancellation.
- Choose a test image, complete a puzzle, and check replay and the next destination.
- Run `python3 build_offline.py` and open the result with networking disabled.

## Submit a pull request

Work on a branch in your fork. Describe the change, the reason for it and the tests you ran. Include a screenshot for visual changes. Leave generated bundles, dependencies, secrets and local files out of the commit. Keep the game playable without a backend or third-party runtime requests.
