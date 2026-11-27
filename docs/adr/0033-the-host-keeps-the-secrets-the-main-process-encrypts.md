---
status: accepted
---

# 0033 — The host keeps the secrets the main process encrypts, and a silent keychain means signed out

The session that connects the app to its organisation's server must survive a relaunch without ever sitting in clear on the disk. Electron's `safeStorage` encrypts with the macOS keychain, but it exists only in the main process, while the host owns every piece of data the page reads and starts before nothing in the main process could hand it a secret.

**The host asks, the main process encrypts.** The host sends its parent `HOST_SECRET_REQUEST` (an id, `encrypt` or `decrypt`, the text), and the main process answers `HOST_SECRET_ANSWER` with the same id and the result, or `null`. `transport/secret-channel.ts` correlates answers by id, gives each request a deadline and answers `null` to every request when the parent is lost. The main process uses only the asynchronous API of `safeStorage`, which never blocks its thread; neither message is logged with its content.

**The host keeps the encrypted text.** `secrets.json` sits beside `app.db`, readable by its owner only (`0600`), written through a temporary file and a rename, and set aside as `.unreadable` when it cannot be read. One secret, `server-session`, holds the token, the server's origin, the organisation, the email, the role and the incompatibility the last compatibility answer found; no SQLite table or migration is involved.

**A silent keychain means signed out.** An unavailable keychain, a refused encryption or decryption, the plain-text `basic_text` backend on Linux, a parent that does not answer in time: each reads as no secret, so the app runs solo. Nothing is ever written in clear as a fallback, and a secret the keychain refuses to decrypt stays in the file, since only a revoked session or a failed Connect forgets it. A read gives up after 2 s and hands its late answer to the next read, so a keychain prompt the user accepts still signs them in at the next look; a write gives up after 10 s, and Connect then signs out the session it just opened.

**Nothing runs at boot.** The secret is read the first time the page asks for the server or the sync mode, after `HOST_READY`, and a Mac with no `secrets.json` never asks the main process anything: the boot budget of the host and a solo user never meet the keychain.

Set aside: the main process keeping the file and the host asking it for values, since the host owns the data; a row of the `preference` table, since a session is no choice of the user and the catalogue is open to the page; a dedicated `MessagePort`, for two rare messages; the main process decrypting at launch and passing the token in the host's environment, which puts the keychain on the boot path and a secret in a process's environment.
