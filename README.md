# DevPad — Online JavaScript Code Editor

A browser-based code editor that writes, runs and stores JavaScript projects with **no backend, no database server, no build step and no npm**. Open the folder on a static host and it works.

Code executes inside a **Web Worker**, so an infinite loop can never freeze the page and user code can never reach the application's DOM. Files live in **IndexedDB** on the device, so a project survives a refresh, a browser restart, and going offline.

> Built with HTML5, CSS3 and vanilla JavaScript (ES2022 modules). The only third-party code is CodeMirror 5 and Prettier, both pulled from a CDN at runtime — nothing is installed or bundled.

---

## Features

**Editor**
- JavaScript, HTML, CSS and JSON syntax highlighting
- Line numbers, active-line highlight, bracket matching, auto-closing brackets and quotes
- Auto indentation, Tab / Shift+Tab indent control, per-file undo & redo history
- Context-aware autocomplete (keywords, browser globals, words already in the file)
- Find & replace with match count, case sensitivity and regular expressions
- Format on demand (Prettier when reachable, brace-aware re-indent as a fallback)
- Adjustable font size, indent width and word wrap

**Project**
- Multiple files with tabs, a filterable file explorer, and an unsaved-changes marker
- Create, rename, delete, open and save files; save-all in one action
- Import from disk via file picker or drag-and-drop anywhere on the window
- Export a single file, every file, or the whole project as JSON — and import that JSON back

**Execution**
- Run with `Ctrl + Enter`; JavaScript runs in a Web Worker, HTML renders in a sandboxed iframe
- Custom console with `log`, `info`, `warn`, `error`, `table`, `time`, `count` and `assert`
- Expandable object, array, `Map` and `Set` trees with circular-reference detection
- Errors reported with name, message, stack and a clickable line number
- Per-run execution time, error count, level filters, copy output, and a configurable timeout

**Interface**
- Dark and light themes, remembered between visits
- Command palette (`Ctrl + K`) covering every action and every open file
- Resizable explorer and console, collapsible panels, and a phone layout that switches views instead of shrinking the desktop one
- Toast notifications, keyboard shortcuts throughout, visible focus rings, reduced-motion support

---

## Technologies Used

| Layer | Choice | Why |
| --- | --- | --- |
| Markup | HTML5, semantic landmarks, ARIA roles | Screen-reader-navigable app shell |
| Styling | CSS3 custom properties, Grid, Flexbox | Theming without a preprocessor or a class framework |
| Language | JavaScript ES2022 modules | Native `import`/`export`, no bundler required |
| Editing | CodeMirror 5 (CDN) | Mature, dependency-free editor; a `<textarea>` fallback covers CDN failure |
| Formatting | Prettier standalone (CDN) | Real formatting, with a local re-indenter when offline |
| Execution | Web Workers, sandboxed iframes | Isolation from the application context |
| Persistence | IndexedDB, localStorage | Structured project data, plus small synchronous settings |
| Transfer | File, Blob, URL, Clipboard, Drag & Drop APIs | Import and export without a server |

---

## Project Architecture

State is the hub. Modules never call each other directly: they change state, and state emits events that interested modules react to. That keeps the editor from knowing about storage, the console from knowing about tabs, and so on.

```
      UI events                    state events
 ┌──────────────┐   command    ┌──────────────┐   emit    ┌──────────────┐
 │  menus/tabs  │ ───────────▶ │  commands.js │ ────────▶ │   state.js   │
 │  explorer    │              │  (registry)  │           │  files/prefs │
 │  shortcuts   │              └──────────────┘           └──────┬───────┘
 │  palette     │                                                │
 └──────────────┘                                                │ subscribe
                                                                 ▼
              ┌──────────────┬───────────────┬──────────────┬──────────────┐
              │  editor      │  fileManager  │  ui/tabs     │  statusbar   │
              │  (CodeMirror)│  → IndexedDB  │  ui/explorer │  console     │
              └──────────────┴───────────────┴──────────────┴──────────────┘
```

Four rules keep it honest:

1. **`state.js` owns the data.** It touches no DOM and no storage.
2. **`commands.js` owns the actions.** Menus, shortcuts and the palette all call `commands.run(id)`, so each behaviour is written once.
3. **`app.js` is the only wiring.** It creates modules and registers commands; it contains no feature logic.
4. **UI modules render and delegate.** They read state, listen for events, and hand user intent back as commands.

---

## Folder Structure

```
devpad-online-code-editor/
├── index.html              # app shell: top bar, explorer, tabs, editor, console, status bar
├── README.md
├── LICENSE
├── .gitignore
├── assets/
│   ├── icons/favicon.svg
│   └── images/
├── css/
│   ├── reset.css           # normalisation, focus rings, scrollbars
│   ├── variables.css       # design tokens; both themes live here
│   ├── layout.css          # app shell, top bar, sidebar, tabs, status bar
│   ├── editor.css          # CodeMirror host + the "devpad" syntax theme
│   ├── panels.css          # output panel, preview, toasts
│   ├── console.css         # log rows, value trees, tables
│   ├── modal.css           # dialogs, preferences, command palette
│   └── responsive.css      # laptop, tablet and phone layouts
├── js/
│   ├── app.js              # composition root: builds modules, registers commands
│   ├── state.js            # single source of truth + event bus
│   ├── commands.js         # command registry shared by menus, keys and palette
│   ├── templates.js        # starter project and the 16 examples
│   ├── editor/
│   │   ├── editor.js       # CodeMirror controller (+ textarea fallback)
│   │   ├── syntax.js       # file type → mode mapping
│   │   ├── autocomplete.js # completion sources
│   │   ├── format.js       # Prettier, or a brace-aware re-indenter
│   │   └── shortcuts.js    # key bindings → command ids
│   ├── execution/
│   │   ├── runner.js       # picks a strategy, reports results
│   │   ├── sandbox.js      # Web Worker and sandboxed-iframe wrappers
│   │   └── worker.js       # the isolated environment user code runs in
│   ├── console/
│   │   ├── console.js      # log rows, filters, execution summaries
│   │   └── formatter.js    # serialised values → DOM (never innerHTML)
│   ├── storage/
│   │   ├── localStorage.js # preferences
│   │   └── indexedDB.js    # project files
│   ├── files/
│   │   ├── fileManager.js  # file operations + debounced write-behind
│   │   ├── import.js       # File API and drag-and-drop
│   │   └── export.js       # Blob downloads and JSON export
│   ├── ui/
│   │   ├── toolbar.js      ├── tabs.js       ├── explorer.js
│   │   ├── statusbar.js    ├── layout.js     ├── findReplace.js
│   │   ├── commandPalette.js ├── modal.js    ├── dialogs.js
│   │   ├── notifications.js └── theme.js
│   └── utils/
│       ├── debounce.js  ├── throttle.js  ├── validators.js  └── helpers.js
└── examples/               # the same snippets as standalone files
```

---

## How It Works

1. **Boot.** `app.js` loads preferences from localStorage, restores the project from IndexedDB (or seeds starter files on a first visit), applies the theme, and creates the editor.
2. **Type.** Every keystroke updates state and schedules a debounced IndexedDB write, so nothing is lost even if you never press Save. The dirty marker tracks the difference between the working copy and the last explicit save.
3. **Run.** The active file goes to a freshly spawned Web Worker. The worker's `console` is replaced with a bridge that serialises arguments and posts them back.
4. **Report.** The console panel turns each message into DOM nodes, and closes with the execution time and error count.
5. **Persist.** Preferences write through to localStorage; files and the active tab write through to IndexedDB, plus an immediate flush when the tab is hidden.

---

## Code Execution Architecture

```
 ┌────────────── main thread ──────────────┐        ┌───── Web Worker ─────┐
 │  runner.js                              │        │  worker.js           │
 │    ├─ picks strategy by file type       │ code   │   console → bridge   │
 │    ├─ WorkerSandbox ────────────────────┼───────▶│   new Function(...)  │
 │    │     └─ timeout → terminate()       │        │   error + rejection  │
 │    └─ IframeSandbox (HTML files)        │◀───────┤   capture            │
 │         sandbox="allow-scripts"         │ logs   └──────────────────────┘
 │  console.js → formatter.js → DOM        │
 └─────────────────────────────────────────┘
```

**Why a worker.** A worker has no `window`, no `document` and no access to this page. User code cannot read the project, rewrite the UI or reach storage. It can also be killed mid-loop: if `done` does not arrive before the configured timeout, `terminate()` stops it and the console explains what happened. A new worker per run also means globals never leak between runs.

**Top-level await.** The source is wrapped in an async IIFE, so `await` works at the top level of a snippet. The wrapper shifts reported line numbers by a fixed amount, which the worker subtracts before reporting, so the line in the console matches the line in the editor.

**Values crossing the boundary.** Worker messages are structured-cloned, and functions, DOM nodes and cyclic graphs do not survive that. The worker therefore walks each logged value into a plain description — with depth limits, a 100-item cap and circular detection — and the formatter rebuilds it as an expandable tree.

**HTML files.** These need a document, so they run in an iframe with `sandbox="allow-scripts"` and no `allow-same-origin`, giving it an opaque origin: it cannot read the page, its cookies or its storage. A small bridge script forwards its console output to the DevPad console.

---

## Local Storage

`localStorage` holds one JSON record under `devpad:preferences:v1` — theme, font size, indent width, word wrap, autocomplete, line numbers, clear-on-run, execution timeout, and panel sizes. It is used here because settings are small, need to be read synchronously during boot before the first paint, and would not benefit from a transactional store. Every access is wrapped, so private-browsing modes that throw on write degrade to in-memory defaults instead of breaking the app.

## IndexedDB

The project itself lives in the `devpad` database (version 1):

| Store | Key | Record |
| --- | --- | --- |
| `files` | `id` | `{ id, name, content, savedContent, createdAt, updatedAt }` (indexed on `name`) |
| `meta` | `key` | `{ key, value }` — currently the active file id |

IndexedDB is the right tool here because a project is structured data that can exceed the ~5 MB string quota, and because its asynchronous writes never block typing. Writes are queued per file and flushed 400 ms after the last change, with an immediate flush on `visibilitychange` so mobile browsers cannot discard the tab mid-edit.

---

## Browser APIs Used

`Web Workers` · `IndexedDB` · `localStorage` · `File` & `FileReader` · `Blob` & `URL.createObjectURL` · `Drag and Drop` · `Clipboard` · `postMessage` · `iframe sandbox` · `Fetch` (inside user code) · `performance.now` · `requestAnimationFrame` · `matchMedia` · `structuredClone` (via worker messaging) · `Navigator.storage.estimate`

---

## Security Considerations

- **No `eval` in the app context.** User code is only ever compiled inside the worker, which has no access to this page.
- **User code is never injected into the app's DOM.** Console output is built with `createElement` and `textContent`; the only `innerHTML` calls take strings the app itself authored, and file names are escaped before they reach a template.
- **The iframe is origin-isolated.** `allow-scripts` without `allow-same-origin` means the preview cannot read cookies, storage or the parent document.
- **Runaway code is terminated.** A configurable timeout kills the worker rather than hanging the tab.
- **Messages are validated.** The iframe bridge only accepts messages from its own `contentWindow` carrying the expected marker.
- **Imports are constrained.** Extension allow-list and a 2 MB per-file cap; names are validated against a strict pattern before they enter the project.
- **Nothing leaves the device.** There is no network call in the application itself besides the CDN assets.

---

## Performance Considerations

- **Event delegation** — one listener per list (files, tabs, menus, palette, console filters) instead of one per row.
- **Debouncing** — IndexedDB writes (400 ms), file filtering (140 ms), find-as-you-type (160 ms), autocomplete triggers (140 ms), preference persistence (300 ms).
- **Throttling** — cursor and status updates (60 ms), file-size recalculation (250 ms); splitter drags and window resizes are `requestAnimationFrame`-bound.
- **Targeted DOM updates** — tabs and the explorer re-render only on structural change; active and dirty states are class toggles. Console rows are appended, and level filtering flips a `hidden` attribute rather than rebuilding the list.
- **Scroll discipline** — the console only auto-scrolls when the user is already at the bottom.
- **Worker offloading** — execution never touches the main thread, so the UI stays responsive while user code runs.
- **Capped serialisation** — depth, item and string limits keep a huge logged object from stalling the renderer.

---

## Technical Concepts Demonstrated

DOM manipulation · Event handling · Event delegation · ES6+ modules · Classes with private fields · Async/await · Promises · Fetch API · Web Workers · `postMessage` messaging · localStorage · IndexedDB · File API · Blob API · Clipboard API · Drag and Drop API · Structured cloning · Custom event bus / pub-sub · Command pattern · Debouncing · Throttling · `requestAnimationFrame` · Error handling and custom errors · Browser security and sandboxing · Optional chaining and nullish coalescing · Destructuring, spread and rest · `Map` and `Set` · Template literals · Responsive design · Accessibility (ARIA roles, keyboard navigation, focus management, reduced motion)

---

## How to Run

The app uses native ES modules and a Web Worker, and browsers block both on the `file://` protocol. Any static server works:

```bash
# Python (already installed on macOS and most Linux distributions)
python3 -m http.server 8080

# or Node, without installing anything permanently
npx serve .
```

Then open <http://localhost:8080>. VS Code's Live Server extension works too.

Opening `index.html` directly will show a message explaining this, because that is the one thing the file protocol cannot do.

**Browser support:** current Chrome, Edge, Firefox and Safari. Requires Web Workers, IndexedDB and ES modules.

## GitHub Pages Deployment

```bash
git init
git add .
git commit -m "DevPad — browser-based JavaScript editor"
git branch -M main
git remote add origin https://github.com/<your-username>/devpad-online-code-editor.git
git push -u origin main
```

Then in the repository: **Settings → Pages → Source: Deploy from a branch → `main` / `root` → Save**. The site appears at `https://<your-username>.github.io/devpad-online-code-editor/` within a minute. No build step and no configuration file — every path in the project is relative.

---

## Screenshots

Add your own once it is deployed:

| | |
| --- | --- |
| `assets/images/dark-theme.png` | Editor and console, dark theme |
| `assets/images/light-theme.png` | Light theme |
| `assets/images/console.png` | Expandable objects and `console.table` |
| `assets/images/mobile.png` | Phone layout |

```markdown
![DevPad dark theme](assets/images/dark-theme.png)
```

---

## Keyboard Shortcuts

| Action | Windows / Linux | macOS |
| --- | --- | --- |
| Run code | `Ctrl + Enter` | `⌘ + Enter` |
| Save file | `Ctrl + S` | `⌘ + S` |
| Save all files | `Ctrl + Shift + S` | `⌘ + ⇧ + S` |
| Find | `Ctrl + F` | `⌘ + F` |
| Find and replace | `Ctrl + H` | `⌘ + H` |
| Command palette | `Ctrl + K` | `⌘ + K` |
| New file | `Alt + N` | `⌥ + N` |
| Format code | `Shift + Alt + F` | `⇧ + ⌥ + F` |
| Toggle comment | `Ctrl + /` | `⌘ + /` |
| Toggle file explorer | `Ctrl + B` | `⌘ + B` |
| Toggle console | `Ctrl + J` | `⌘ + J` |
| Clear console | `Ctrl + Shift + K` | `⌘ + ⇧ + K` |
| Suggestions | `Ctrl + Space` | `⌘ + Space` |

---

## Future Improvements

- Multi-file execution: resolve `import` statements between project files by rewriting them to Blob URLs before running
- Split view for editing two files side by side
- Persistent undo history across sessions, stored per file in IndexedDB
- A ZIP export path once a compression library can be added without a build step
- Optional `File System Access API` support for editing real files on disk in Chromium
- Shareable snippets by encoding a file into the URL hash
- Type hints from JSDoc comments in the completion popup

---

