---
status: accepted
---

# 0026 — The main process sets the theme the host announces, and mirrors it for the next launch

The theme the user picks must reach the page, the window's native parts (traffic lights, menus, background) and the terminal at once, and the window must open in it with no flash. The preference lives in `app.db`, which only the host reads, and the host starts after the window would.

**The main process sets `nativeTheme.themeSource`.** Electron then makes `prefers-color-scheme` match in every page and draws what macOS renders in that appearance, so `apps/web/public/color-scheme.js` stays the page's only source of the `dark` class and nothing in React holds the theme. The page writes the preference through the contract and never tells the main process anything about the theme.

**The host announces the theme.** After `HOST_READY`, and after every `PreferenceChangedEvent`, the host sends its parent `HOST_THEME` with the stored theme. A lost or wrong mirror therefore heals at the next boot of the host.

**The main process mirrors it in `userData/boot-config.json`.** Electron forgets `themeSource` between launches, so the main process reads that file asynchronously, beside `app.whenReady()` and with a deadline of 250 ms, sets the theme it holds before it creates the window, and follows the system when the file is absent, unreadable or slow. It alone writes the file, through a temporary file and a rename, and only when the announced theme differs from what the file is known to hold: a file it could not read, or read too late, is rewritten at the first announcement. A synchronous read was set aside, since the main process never blocks; a copy in the page's `localStorage` was set aside, since it would be a second writer of a value `app.db` owns and the window's native parts would still not know it; waiting for the host before opening the window was set aside, since every launch would wait for the host's boot.
