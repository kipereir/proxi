# Proxi

![App Icon](build/icon.png)

> **Early prototype — feedback welcome.** Core features work; rough edges remain.

Turn your phone's browser into a low-latency remote control for your PC. No app to install on the phone — scan a QR code and you're connected.

**What it does today:**
- Trackpad (mouse movement, two-finger scroll, tap to click, two-finger tap to right-click)
- Double-tap for double-click, long-press to drag
- Keyboard input with Ctrl / Alt / Shift / Win modifier keys
- Customisable shortcut buttons that run shell commands on the host

---

## Screenshots

Host Window:

<img src="host_window.png" alt="Host Window" width=500>

Client PWA:

<img src="client_pwa.png" alt="Client PWA" width=500>

---

## Prerequisites

| Platform | Requirements |
|---|---|
| **Windows** | Node.js 18+, run in a **native terminal** (not WSL) |
| **Linux / X11** | Node.js 18+, `libXtst` (XTest extension) |
| **Linux / Wayland** | Node.js 18+, `ydotool` ≥ 1.0 |
| **Nix / NixOS** | `nix develop` handles everything |

> **Windows note:** nut.js injects input via the Win32 API and must run in the same user session as your desktop. Avoid running the terminal as Administrator — UAC-elevated windows (Task Manager, etc.) will block synthetic input regardless.

> **Wayland note:** ydotool requires kernel-level uinput access. Run once after install:
> ```bash
> sudo usermod -aG uinput $USER   # then log out and back in
> ```

---

## Install

```bash
git clone https://github.com/kipereir/proxi
cd proxi
npm install
```

---

## Run

```bash
node server/index.js
```

A QR code window opens automatically. Open your phone's camera app, scan it, and tap the notification — the browser opens and connects, and the window minimizes. You should see a green dot within a second or two.

To skip the window and print the QR code in the terminal instead:

```bash
node server/index.js --no-gui
```

The server runs on port **3847**. Both the phone and PC must be on the same local network.

---

## Configuration

On first run, Proxi creates a config file in your OS config directory:

| Platform | Path |
|---|---|
| **Windows** | `%APPDATA%\Roaming\proxi\config.yaml` |
| **Linux** | `~/.config/proxi/config.yaml` |

Click **Edit Config** in the QR window to open it directly in your default editor. Changes are picked up live — no restart needed.

```yaml
# Increase if the cursor feels sluggish (default: 1.0)
mouseSensitivity: 1.5

# Scroll speed multiplier (default: 1.0)
scrollSensitivity: 1.0

# If you need to manually set target address
# ip: "192.168.1.1"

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

`target` is passed directly to the shell (`cmd.exe` on Windows, `/bin/sh` on Linux).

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
npm run dev   # node --watch server (headless) + Vite dev server with hot reload
```

Vite runs on port 5173 and proxies WebSocket connections to the Node server on 3847. The QR code still points at 3847 — the Node server serves the raw `client/` directory in dev mode, so no build step is needed to test changes.

---

## Packaging

### Windows / Linux standalone executable

```bash
npm install          # installs electron-builder
npm run pack:win     # → release/Proxi Setup x.x.x.exe  (run on Windows)
npm run pack:linux   # → release/Proxi-x.x.x.AppImage   (run on Linux)
```

> **Cross-compilation:** Windows installers must be built on a Windows machine (or `windows-latest` in GitHub Actions). Linux AppImages build on any Linux host.

> **Icons:** Place `build/icon.ico` (Windows) and `build/icon.png` (Linux/macOS, 512×512) before packaging to replace the default Electron icon.

### Nix (`nix run`)

Opens the Electron QR window (same experience as the packaged app):

```bash
nix run
```

To skip the window and print the QR code in the terminal instead:

```bash
nix run . -- --no-gui
```

**One-time setup — compute the npm deps hash:**

```bash
nix build 2>&1 | grep 'got:'
```

Copy the `sha256-...` value and replace the existing hash in `flake.nix`, then re-run `nix build`. The hash only needs updating when `package-lock.json` changes.

---

## Known Limitations

- **No TLS** — traffic is unencrypted. Fine for a home network; add [`mkcert`](https://github.com/FiloSottile/mkcert) if you need it on a less trusted network.
- **macOS** is not supported yet (stub only).
- **iOS Safari** has some keyboard quirks (autocorrect, fullscreen). Chrome on Android is the smoothest mobile experience.

---

## Contributing

Bug reports and pull requests are welcome. For larger changes, open an issue first to discuss the direction.

A few areas that would be good to improve:
- macOS support (`server/platform/darwin.js` is currently a stub)
- TLS support for use on less-trusted networks

---

## License

MIT — see [LICENSE.txt](LICENSE.txt).

---

## Attributions

This project was built in collaboration with [Claude Sonnet 4.6](https://claude.ai) (Anthropic), which authored the code, architecture, and even the name. The initial planning document (`mobile remote.txt`) was drafted with ChatGPT. App icon and commit messages are by the author.
