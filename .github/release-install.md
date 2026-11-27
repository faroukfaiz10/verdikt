## Install

1. Download `Verdikt-<version>-arm64.dmg` for an Apple Silicon Mac, or `Verdikt-<version>-x64.dmg` for an Intel Mac, from the [Releases](https://github.com/verdikt-sh/verdikt/releases) page, open it and drag Verdikt into Applications.
2. Verdikt is not notarized by Apple yet, so macOS refuses to open it the first time. Open **System Settings → Privacy & Security** and click **Open Anyway**, or run:

   ```sh
   xattr -dr com.apple.quarantine /Applications/Verdikt.app
   ```

`SHA256SUMS.txt` lists the SHA-256 sum of each download. Verdikt does not update itself yet: install a newer release the same way.
