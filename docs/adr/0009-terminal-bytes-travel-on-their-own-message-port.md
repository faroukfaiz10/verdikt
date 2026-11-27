---
status: accepted
---

# 0009 — Terminal bytes travel on their own message port

ADR-0005 puts every call between the UI and the host on oRPC over one `MessagePort`, but oRPC streams have no frame that tells the producer what the page has read, so a program that prints megabytes a second would pile its output into the page with nothing to hold it back. A terminal's commands (`terminal.open`, `terminal.resize`, `terminal.close`) therefore stay oRPC procedures, while what is typed and what is printed travel on a terminal port, one `MessagePort` per terminal that oRPC never sees: the page creates it, sends one end on the shared host port in a `verdikt:terminal-port` frame naming the terminal (a UUIDv7 the page picks, ADR-0003), then calls `terminal.open` on that same port so the terminal port always arrives first, and the host takes these frames out before oRPC reads anything. Frames are plain values: towards the program a string of at most 65,536 characters, a longer one refused without closing the terminal and nothing typed ever logged; towards the page a string is output and `{ exit: { code, signal } }` is the program's end, sent before the port closes, so a port that closes without it means the terminal was lost. We accept a second channel that can fail apart from the first, and the frames do not depend on Electron, so the same contract can later ride a WebSocket.
