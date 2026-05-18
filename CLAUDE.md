# Proxi

A locally-hosted web app that turns a mobile browser into a low-latency remote control for a desktop PC. No mobile app install required — scan a QR code, browser opens, connected.

## Architecture

```
Mobile Browser (PWA)
    │  WebSocket ws://{LAN IP}:3847/ws?token={token}
    ▼
Node.js Host (Express + ws)
    ├── serves client files (raw in dev, dist/ in production)
    ├── validates token
    └── routes messages → platform input handler
            ├── windows.js     → nut.js (SendInput)
            ├── linux-x11.js   → nut.js (XTest/X11)
            ├── linux-wayland.js → ydotool only
            └── darwin.js      → stub
```

**Transport**: plain HTTP + WebSocket on port 3847. No TLS for now (LAN only). Token is a random 32-char hex string generated fresh each run, embedded in the QR code URL.

**Client**: vanilla JS ES modules served directly (no build step needed in dev). Vite is configured for production builds.

## File Map

```
electron-builder.yml    packaging config — win (NSIS), linux (AppImage); asarUnpack for dist/
server/
  index.js              entry point — starts HTTP + WS server, opens Electron QR window (--no-gui to skip)
  electron.cjs          CJS shim — Electron entry point; dynamic-imports index.js to bypass "type":"module"
  pairing.js            LAN IP detection, token generation, QR terminal output
  connection.js         WebSocket server, token validation, message routing + logging, sensitivity
  config.js             resolveConfigDir (OS config paths) + loadConfig (seeds on first run, live-reloadable)
  config.yaml           bundled default config — seeded to OS config dir on first run
  platform/
    index.js            detects OS + $WAYLAND_DISPLAY, dynamically imports backend
    windows.js          nut.js implementation (Windows + Linux/X11 shared)
    linux-x11.js        re-exports from windows.js (nut.js handles X11 automatically)
    linux-wayland.js    ydotool only — mouse, scroll, drag, keyboard (KEY_* codes for named/modified keys, type for plain chars)
    darwin.js           stub

client/
  index.html            app shell — connection overlay, trackpad, keyboard bar, shortcut bar
  manifest.json         PWA manifest (standalone, dark theme)
  src/
    main.js             WebSocket connection, reconnect logic, initialises all modules
    trackpad.js         Pointer Events trackpad — mouse, scroll, tap, double-tap, long-press drag
    keyboard.js         text input — keydown for specials, input event for chars (iOS-safe)
    modifiers.js        Ctrl/Alt/Shift/Win toggle buttons — one-shot, consumed on next key
    shortcuts.js        renders shortcut buttons from server-sent list
```

## WebSocket Message Protocol

**Client → Server**

| type | fields | meaning |
|---|---|---|
| `mousemove` | `dx, dy` | relative mouse delta (integers, px) |
| `scroll` | `dx, dy` | two-finger scroll delta |
| `click` | `button: 'left'\|'right'` | tap / 2-finger tap |
| `key` | `key: string`, `modifiers: string[]` | character or key name; modifiers: `ctrl`,`alt`,`shift`,`win` |
| `dblclick` | `button` | double-click |
| `mousedown` | `button` | begin drag (holds button) |
| `mouseup` | `button` | end drag (releases button) |
| `shortcut` | `index: number` | execute shortcuts[index].target |

**Server → Client**

| type | fields | meaning |
|---|---|---|
| `hello` | `shortcuts: Shortcut[]` | sent on connect; bootstraps shortcut bar |

## Shortcuts Format (`server/shortcuts.yaml`)

```yaml
shortcuts:
  - title: Browser      # button label
    color: "#4285F4"    # CSS colour string
    target: "start chrome"  # shell command (cmd.exe on Windows, /bin/sh on Linux)
```

Commands are executed as-is with `child_process.exec` — no validation, user-trusted.

## Platform Notes

**Windows**: run `node server/index.js` in a native terminal (not WSL). nut.js requires the same user session as the desktop — UAC-elevated windows will block synthetic input.

**Linux/X11**: same as Windows. Requires `libXtst` (XTest extension) at runtime.

**Linux/Wayland**: requires `ydotool` ≥ 1.0 (user must be in the `uinput` group: `sudo usermod -aG uinput $USER`) and `ydotoold` running. No `wtype` dependency. Mouse, scroll, drag, and keyboard all handled via `ydotool`. Tested on wlroots compositors (Sway, Hyprland); GNOME/KDE Wayland support is partial.

**WSL**: not viable for running the host — nut.js injects into the Linux/WSLg environment, not native Windows. Use a native Windows terminal.

## Dev Workflow

```bash
nix develop                   # enter dev shell (Node 22, ydotool, X11 libs)
npm install
node server/index.js          # start server — Electron QR window opens automatically
node server/index.js --no-gui # headless mode — QR code printed to terminal only
npm run dev                   # hot reload: node --watch (headless) + vite dev server
```

Vite proxies `/ws` → `ws://localhost:3847` in dev, so the client connects correctly. The QR URL still points to port 3847 (the Node server serves raw client/ in dev mode). `dev:server` passes `--no-gui` to avoid spawning a new Electron window on every `--watch` restart.

## Build & Package

```bash
npm run pack:win     # vite build + electron-builder → release/Proxi Setup x.x.x.exe  (Windows only)
npm run pack:linux   # vite build + electron-builder → release/Proxi-x.x.x.AppImage   (Linux)
nix build            # Nix package — first run: replace hash in flake.nix with value from error output
nix run              # run Nix package — opens Electron QR window
nix run . -- --no-gui  # run headless (QR printed to terminal)
```

Config is seeded from `server/config.yaml` to the OS config dir (`~/.config/proxi/` on Linux, `%APPDATA%\Roaming\proxi\` on Windows) on first run. Live-reloads on save; "Edit Config" button in Electron window opens it in the default editor.

## Known Limitations / Next Steps

- No TLS — fine for trusted LAN, add `mkcert` if needed over less trusted networks
- darwin.js is a stub
- Shortcuts are static (loaded at startup) — server restart required to pick up changes
