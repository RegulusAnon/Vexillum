# Vexillum for Windows x64

**[Open Vexillum online](https://regulusanon.github.io/Vexillum/en/)** · GitHub Pages

Open **Symbols** and search 41 designs in seven categories. Select one to add a layer and edit its color, size and rotation. Projects with symbols require Vexillum 1.1 or later. Projects with curves or cloth shapes require 1.2.

Download [Vexillum.exe](https://github.com/RegulusAnon/Vexillum/raw/refs/heads/main/downloads/Vexillum.exe) and open it on Windows 10 or 11 x64. The executable is unsigned. No installer or administrator privileges are needed.

The editor and catalog run offline. The native window uses Microsoft Edge WebView2. If initialization fails, the launcher opens the embedded HTML in your default browser. The app stores its files, notices and WebView2 profile in `%LOCALAPPDATA%\Vexillum`. Browser history and desktop projects use separate storage. Save JSON copies before moving between them or deleting this folder.

## Build from the repository root

Use Python 3.10+ and a virtual environment.

```sh
python -m pip install ziglang==0.13.0
python windows/build.py
```

The script verifies the Microsoft WebView2 SDK from NuGet and outputs `downloads/Vexillum.exe`. For an offline build with Zig already installed, pass the local Microsoft.Web.WebView2.1.0.2903.40.nupkg path as the first argument. LICENSE.txt and NOTICE.txt here cover the Microsoft component. See the main README for catalog credits.

## Update only the web files

`python windows/repack.py` replaces the page, the notices and the version number inside the existing `downloads/Vexillum.exe`. It needs no compiler and keeps the native code unchanged. Version 1.2 was produced this way. Use `build.py` after any change to `main.c`.

## Web packaging

Run `python windows/pack.py` to generate `windows/Vexillum.html` without a compiler. To edit the bundled data, run `python windows/pack.py --unpack`, edit `catalog.json`, then run `python windows/pack.py --pack`. Rebuild the desktop app after changes.
