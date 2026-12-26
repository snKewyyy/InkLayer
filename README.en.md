# InkLayer

[简体中文](README.md) · [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md)

A local illustration lettering editor. Place captions, switch dialogue or artwork, and export editable variants. The interface supports Simplified Chinese, English and Japanese.

![InkLayer desktop layout with a lighthouse illustration](docs/screenshots/editor-v001.png)

## Get started

Extract the entire Windows x64 package and run `InkLayer.exe`. The desktop app requires .NET Framework 4.6.2 or newer and Microsoft Edge WebView2 Runtime. Alternatively, open the offline `InkLayer.html` in a recent Chrome or Edge browser.

1. Drop a PNG, JPEG or still WebP onto the canvas. Open Settings to change the interface language.
2. Add text and replace the sample dialogue below the canvas. Drag to move, use the square to resize or the circle to rotate. Hold Shift for 15° increments or Alt to disable snapping.
3. Import a TTF or OTF font, adjust spacing, sample a color and add an outline or gradient. Local shading and blur can help text stand out.
4. Export a full-resolution PNG, transparent lettering PNG or white-backed JPEG. Save snapshots before editing the next variant. Export the ZIP before closing to keep the PNGs and project files.

## Keep your originals

Project JSON contains filenames, text and styles. Reopen it with the matching image and fonts. Relinking checks dimensions only. Pictures and dialogue are processed locally. Optional recovery stores the latest project and its image in this browser profile. Clearing site data can erase it. The variant queue lasts for one session.

The editor accepts up to 67,108,864 pixels, 32,767 pixels per side, 256 layers and 10,000 UTF-16 code units per layer. Batch PNGs are limited to 256 MiB in total. Available memory may impose lower limits.

## Development

Use Node 22.23.1 and the pinned pnpm 12.30.1 via Corepack.

```sh
corepack pnpm install --frozen-lockfile
corepack pnpm dev
```

Run `pnpm build` for the relative-path static site and `pnpm offline` for the local HTML. To build the Windows host after the web build, run `powershell -File desktop/build.ps1` on Windows x64. The first build downloads a hash-pinned WebView2 SDK from NuGet.

Code is licensed under [MIT](LICENSE). See [NOTICE](NOTICE.md) for branding and dependencies.
