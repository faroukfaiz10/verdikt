---
status: accepted
---

# 0069 — A file crosses the contract as content, named by its task and a path relative to the worktree

The reader shows the documents of a task's folder whole, and the files of the task's worktree that a document links to or the file search finds. [ADR-0041](0041-the-host-asks-the-main-process-for-a-folder.md) and the technology choices say the contract between the page and the host carries no command and no free path. The page still has to name the file it wants, and the paths it holds come from the text an agent wrote.

This ADR replaces one part of ADR-0041, its rule that no path crosses the contract: a path relative to a task's worktree, which the host resolves itself, now crosses it, while an absolute path or a free path still does not; the rest of ADR-0041 stands.

**The page names a file, the host finds it.** `document.read` takes a task and the name of a document of its task folder; `document.readFile` and `document.checkPaths` take a task and paths relative to the task's worktree; `openIn.openFile` takes a task and one such path. The host looks up the ready worktree of the task itself and answers with the content, its file kind, its size, when it was last written and the SHA-256 of its bytes, or with the kind of each path for `checkPaths`. No absolute path and no command crosses the contract, in either direction; the absolute place a file opens at stays in the core.

**One rule says which paths stay inside, written once.** `WorktreePathDomainService` refuses on the text: an empty path, an absolute one, a `..` at any place, a NUL, and a document name with a slash. The worktree disk adapter refuses on the disk: it takes the `realpath` of the worktree and of the file, and refuses a file whose real place is not under the worktree's, so a link that stays inside is followed and one that leads out is not; it then opens the file with `O_NOFOLLOW | O_NONBLOCK`, so a FIFO does not block, and refuses what `fstat` does not call a file. Reading, checking and opening all go through that rule.

**A refused path reads as a missing file.** Reads answer `null` and checks answer no kind, never an error, so the page treats a link to `../x` like a link to a file that is gone, and the host gives no hint of what exists outside the worktree. Only `openIn.openFile` throws, `OPEN_IN.FILE_NOT_FOUND`, since the page has to tell the user nothing opened.

**A file is read whole up to 5 MiB.** Above it, the answer carries the size and `tooLarge`, without content. The file kind is told by the extension, `.md` and `.html` first and a list of binary extensions next, then by the first 8 KiB: no NUL and valid UTF-8, a character cut at the end allowed. Content that is not UTF-8 throughout is not sent.

Accepted: a window between the `realpath` check and the `open`, in which something that replaces a folder of the path with a link could have a file outside the worktree read. `O_NOFOLLOW` only guards the last part of the path. Whatever can make that swap is a program of the user, with the user's rights on that disk already.

Rejected: one procedure taking either a name or a path, which goes against the one query per procedure of [ADR-0015](0015-the-contract-is-a-projection-of-core-mapped-in-the-host.md); an error for a refused path, which turns every link of a document into a case to handle and tells the page what lies outside; and the page sending absolute paths it got from the host, which brings back the free path ADR-0041 ruled out.

[ADR-0111](0111-member-documents-are-kept-as-files-on-this-mac.md) replaces the words "in either direction": an absolute path may go from the host to the page, only as text to show or copy, as `team.documentPath` gives the path of a colleague's document; the page still never sends one back.
