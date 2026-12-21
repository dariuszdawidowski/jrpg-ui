# JRPG User Interface widgets

## Project Overview

**JRPG-UI** is a 2D user interface library for JRPG-like browser games.

## Dialogue avatar

Pass an optional image URL to display a portrait to the left of the speaker and text:

```ts
await showBubble('Hello!', {
  speaker: 'Jordan',
  avatar: '/portraits/jordan.png',
})
hideBubble()
```

Without `avatar`, the existing layout is preserved. Failed images are removed while the dialogue remains usable. Portraits use a square crop; override `--jrpg-avatar-size` on `.jrpg-layer` to change the default 64px size. The portrait is decorative for screen readers because the speaker is already announced with the text.

## Tech Stack

- The codebase is written in **TypeScript**.
- This project uses **Vite** (`vite.config.ts`) as the build tool and dev server.
- Use Vite conventions: `import.meta.env` for environment variables (prefixed with `VITE_`), native ES modules, and standard Vite static asset imports.
- Do not introduce Webpack-, CommonJS-, or Node-specific bundler workarounds (e.g., `require()`, `process.env`).
- The runtime environment is the **browser** (not Node.js or SSR unless explicitly stated).
- Target **modern browsers only** — do not write legacy workarounds, IE/old-Safari polyfills, or downlevel patterns for outdated JavaScript engines.
- Rely on modern ECMAScript and Web Platform APIs (e.g., ES2022+, native `fetch`, modern DOM APIs) and respect `tsconfig.json` (`target` / `lib`) and bundler/Browserslist settings.
## Development Guidelines

- Prefer small, playable vertical slices and incremental changes.
- Keep systems modular and data-driven, especially NPCs, schedules, dialogue, quests, items, locations, relationships, events, and music content.
- Use minimal dependencies.
- Design responsive UI for desktop and mobile safe areas.
- Keep performance suitable for modest mobile hardware.
- Favor readable, testable code over speculative abstractions.
- Do not implement unrelated features or rewrite working systems without a clear requirement.
## TypeScript Guidelines

-  Use **2 spaces** for indentation, **single quotes** for strings.
- Do **not** use **semicolons**.
- Use trailing commas in multi-line objects/arrays but don't force fixed line length - long lines are fine for a single line instruction.
- Use `import type` for type-only imports and prefer `interface` over `type` for object shapes.
- Prefer explicit types over `any` and ensure `tsc --noEmit` passes before finishing tasks.
- Document TypeScript code in English using TSDoc-compatible `/** ... */` comments on exported classes, interfaces, functions, public methods, and properties whose contracts are not obvious. Describe purpose, behaviour, side effects, units, defaults, and important constraints.
- Use `@param name - description`, `@returns`, `@throws`, `@typeParam`, and `@remarks` where useful. Do not repeat TypeScript types with JSDoc `{Type}` annotations. Keep comments accurate when changing code.
- Explain non-obvious algorithms, lifecycle requirements, and design decisions with concise comments. Avoid comments that merely restate straightforward code.

## Touch answer selection (0.4.0)

`showChoices()` uses `PointerEvent.pointerType`, not device detection. Touch down highlights an enabled answer; moving the finger updates the highlight. Releasing over an enabled answer confirms it. Release outside, pointer cancellation and native list scrolling do not confirm. Mouse clicks and keyboard/gamepad input keep their immediate behavior.

```ts
const answer = await showChoices(choices, {
  position: 'bottom-center',
  touchConfirmDelayMs: 500,
  signal: controller.signal,
})
```

`touchConfirmDelayMs` defaults to 0. It keeps the confirmed touch answer highlighted before resolving the promise and removing the panel. During this interval other input is consumed; abort or replacement still removes the panel immediately and rejects with AbortError. The opening `inputDelay` remains separate. Scrollable lists use native vertical panning, which can cancel touch tracking; a scroll gesture must end before a new selection gesture.

## Long speech and scrolling

The scroll hint appears during typing as soon as the revealed text reaches the lower edge and more content exists below. Hidden characters reserve layout space but do not trigger the hint on their own. Confirm pages down by 80% of the text area's height before it can acknowledge the speech. Once the current page catches up with typing, confirm reveals the remaining text; subsequent confirmations page to the bottom before ending the line. Up/down can scroll during typing too. Resizing re-evaluates the hint without restarting the line.

Clicks and stationary taps anywhere inside a speech bubble use the same confirmation/page-down behavior as the keyboard, on pointer release. Dragging, native scrolling, releasing outside, and pointer cancellation do not confirm.

Since 0.5.2, touchConfirmDelayMs applies only to quick taps. Holding for at least that duration already provides visual feedback, so release confirms immediately.

## Character markers

`createMarker()` adds a passive DOM bubble above a character. The built-in
symbols are `…` for `talk`, `!` for `quest-available`, and `?` for
`quest-turn-in`. Import `jrpg-ui/style.css` as usual.

```ts
const marker = createMarker('quest-available', {
  anchor: { x: 120, y: 80 },
  label: 'Ela has a quest',
})

marker.setAnchor({ x: 140, y: 80 })
marker.setKind('quest-turn-in', 'Turn in a quest to Ela')
marker.setAnchor(null)
marker.remove()
```

Create one marker per character and pass either an element or the character's
head position in CSS pixels relative to the UI layer. Call `setAnchor()` after
the character, camera, or viewport moves. For canvas games, project using the
current camera and convert to CSS pixels before updating the marker. Pass
`null` to hide it temporarily, for example during dialogue or when the
character leaves view. Call `remove()` during scene cleanup.

The host chooses the kind from game state. If several interactions are available
for one character, a useful priority is quest turn-in, then new quest, then talk.
Markers let pointer input pass through and leave dialogue input routing intact.
Provide localized, character-specific accessible labels where available.

Set `--jrpg-marker-size`, `--jrpg-marker-gap`, `--jrpg-marker-font-size`,
`--jrpg-marker-bg`, `--jrpg-marker-border`, `--jrpg-marker-text`, or
`--jrpg-marker-quest` on the UI layer to customize their appearance.

## Modal windows

`showWindow()` opens a centered JRPG-style menu with a pixel-art nine-slice
frame. Supply an HTML element and the initial outer dimensions in CSS pixels.
The window fits within the viewport and its safe areas, and overflowing content
scrolls inside the frame.

```ts
import { showWindow } from 'jrpg-ui'
import 'jrpg-ui/style.css'

const inventory = document.createElement('p')
inventory.textContent = 'House key'
const menu = showWindow(inventory, { title: 'Items', width: 320, height: 240 })
await menu.closed
```

The window takes ownership of the supplied element. Close it with the built-in
button, Escape, `sendInput('cancel')`, or the returned `close()` method. Opening
another window closes the previous one. The native modal isolates focus and
pointer input from the rest of the page. Game loops should use
`isDialogVisible()` to pause gameplay controls.

Override `--jrpg-window-backdrop` to change the dimming color or
`--jrpg-window-frame` to supply another 9-slice image with 7-pixel slices.

## 9-slice buttons

Add `jrpg-button` to a native button after importing `jrpg-ui/style.css`.
The frame scales to the label or an explicit CSS size. Standard button
interaction, keyboard focus, form behavior and the `disabled` attribute
are handled by the browser.

```html
<button type="button" class="jrpg-button">Items</button>
<button type="button" class="jrpg-button" disabled>Equipment</button>
```

Set `--jrpg-button-bg`, `--jrpg-button-hover-bg`, `--jrpg-button-active-bg`,
`--jrpg-button-text`, or `--jrpg-button-focus` to theme the button. Override
`--jrpg-button-frame` to supply another image with 4-pixel slices and a
transparent center.
