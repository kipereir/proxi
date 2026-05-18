# Mobile Remote

> **Early prototype — feedback welcome.** Core features work; rough edges remain.

Turn your phone's browser into a low-latency remote control for your PC. No app to install on the phone — scan a QR code and you're connected.

**What it does today:**
- Trackpad (mouse movement, two-finger scroll, tap to click, two-finger tap to right-click)
- Double-tap for double-click, long-press to drag
- Keyboard input with Ctrl / Alt / Shift / Win modifier keys
- Customisable shortcut buttons that run shell commands on the host

---

## Prerequisites

| Platform | Requirements |
|---|---|
| **Windows** | Node.js 18+, run in a **native terminal** (not WSL) |
| **Linux / X11** | Node.js 18+, `libXtst` (XTest extension) |
| **Linux / Wayland** | Node.js 18+, `ydotool` ≥ 1.0, `wtype` |
| **Nix / NixOS** | `nix develop` handles everything |

> **Windows note:** nut.js injects input via the Win32 API and must run in the same user session as your desktop. Avoid running the terminal as Administrator — UAC-elevated windows (Task Manager, etc.) will block synthetic input regardless.

> **Wayland note:** ydotool requires kernel-level uinput access. Run once after install:
> ```bash
> sudo usermod -aG uinput $USER   # then log out and back in
> ```
> **IMPORTANT:** ydotoold must be running, so make sure to include that in autostart or prior to launching.

---

## Install

```bash
git clone <repo-url>
cd mobile-remote
npm install
```

---

## Run

```bash
node server/index.js
```

A QR code prints in the terminal. Open your phone's camera app, scan it, and tap the notification — the browser opens and connects automatically. You should see a green dot within a second or two.

The server runs on port **3847**. Both the phone and PC must be on the same local network.

---

## Configuration

Edit `server/config.yaml` to add shortcut buttons and tune sensitivity:

```yaml
# Increase if the cursor feels sluggish (default: 1.0)
mouseSensitivity: 1.5

# Scroll speed multiplier (default: 1.0)
scrollSensitivity: 1.0

shortcuts:
  - title: Browser
    color: "#4285F4"
    target: "start chrome"          # Windows

  - title: Terminal
    color: "#4CAF50"
    target: "start wt"              # Windows Terminal

  # Linux examples:
  # - title: Browser
  #   color: "#4285F4"
  #   target: "xdg-open https://google.com"
```

`target` is passed directly to the shell (`cmd.exe` on Windows, `/bin/sh` on Linux) — use whatever you'd type in a terminal. Restart the server to pick up changes.

---

## Controls

| Gesture | Action |
|---|---|
| One finger drag | Move cursor |
| Two finger drag | Scroll |
| Tap | Left click |
| Two-finger tap | Right click |
| Double-tap | Double-click |
| Long press (~450ms) | Hold mouse button (drag mode) — trackpad turns orange |
| Tap while dragging | Release drag |
| Ctrl / Alt / Shift / Win buttons | One-shot modifier — activates for the next key only |

---

## Development

```bash
npm run dev   # node --watch server + Vite dev server with hot reload
```

Vite runs on port 5173 and proxies WebSocket connections to the Node server on 3847. The QR code still points at 3847 — the Node server serves the raw `client/` directory in dev mode, so no build step is needed to test changes.

To produce a production build:

```bash
npm run build   # outputs to dist/
node server/index.js   # serves dist/ automatically in production mode
```

---

## Known Limitations

- **No TLS** — traffic is unencrypted. Fine for a home network; add [`mkcert`](https://github.com/FiloSottile/mkcert) if you need it on a less trusted network.
- **Drag on Wayland** is not yet implemented — `ydotool` has no button-hold command. Works on Windows and Linux/X11.
- **macOS** is not supported yet (stub only).
- **iOS Safari** has some keyboard quirks (autocorrect, fullscreen). Chrome on Android is the smoothest mobile experience.
- Shortcuts reload requires a server restart.
