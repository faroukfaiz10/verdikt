# Open in

The Open in list orders the apps and commands a task or a file can be opened in; its first visible item answers ⌘ O. `ListOpenInQuery` merges the list the user saved, kept as a preference, with the apps this Mac has, which `DetectedAppsPort` detects by bundle identifier; `SaveOpenInCommand` stores the whole list, and `OpenInListDomainService` holds the rules of both. `OpenTaskCommand` and `OpenFileCommand` launch an item on a task's worktree or on one of its files, through `LauncherPort`, with the plan and the verdict of `OpenInLaunchDomainService`. `OpenInService.reveal` shows a file another module names selected in Finder, the same way.

## Language

**Open in list**:
The ordered apps and commands Verdikt offers to open a task or a file in, which the Open in menu follows.
_Avoid_: editor list, open with

**Detected app**:
An app of Verdikt's catalog that this Mac has, found by its bundle identifier, which the user can hide from the menu but not remove.
_Avoid_: installed editor, integration

**Custom command**:
A name and a shell command the user adds to the list, run in the user's shell on the worktree or the file being opened, which `{path}` stands for (ADR-0062).
_Avoid_: script, custom editor

**Launch**:
Opening a task's worktree or one of its files in an item of the list, which belongs to the user once open (ADR-0061).
_Avoid_: spawn, execution

**Default editor**:
The first editor or custom command of the list that is not hidden, or Finder when there is none, which opens the files Verdikt cannot show.
_Avoid_: preferred editor, main editor
