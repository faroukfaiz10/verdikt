---
status: accepted
---

# 0110 — ⌘K reads a document link pasted without its scheme, by its host

[ADR-0107](0107-a-document-link-names-its-server-task-and-path-and-the-app-decides-who-opens-it.md) made ⌘K read only a pasted https link (`parseDocUrl` "does not take the scheme form") and compare its origin strictly with `connection.server.origin`. A link copied from a chat or a browser's address bar often arrives without `https://`, such as `verdikt.example.dev/d/<task>/plan.md`, and ⌘K then searched it as text. This ADR replaces, in ADR-0107, the sentence on what ⌘K reads in "Three writings, one reader each, one resolver", and adds one case to the strict origin compare of "The `/d/` page checks nothing and says nothing; the app controls access". The rest of ADR-0107 stays as it is.

**`/d/` first, then the URL.** `parseDocUrl` returns at once when the text holds no `/d/`, so a keystroke in ⌘K parses nothing; a text with `/d/` and another scheme (`ftp://`, the app's own `doc` form) is refused before any parsing too. A text with `/d/` and no scheme is read as if it started with `https://`, under the same rules as an https link: the whole trimmed text must be the link, its task an uuid, its path one the server accepts. The `DocLink` it gives carries `schemeless: true`.

**A link pasted without its scheme is mine when its host is my server's host.** `refusalOf` compares such a link's host, port included, with `connection.server.host`, so it opens whether my server is reached over https or over http, as on a local server. A link pasted with its scheme keeps the strict origin compare of ADR-0107: `http://` against an https server is another server.

Set aside: guessing the scheme from my server's origin, which gives the same answer with one more step; reading a scheme-less link from a followed deep link, which always arrives through `AppLinkCodec` with its server's origin.
