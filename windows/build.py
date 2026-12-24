"""Build the x64 desktop client with Zig 0.13 and a pinned WebView2 SDK."""
from pathlib import Path
import hashlib
import shutil
import subprocess
import sys
import tempfile
import urllib.request
import zipfile

here = Path(__file__).resolve().parent
root = here.parent
out = root / "downloads"
out.mkdir(exist_ok=True)
version = "1.0.2903.40"
url = f"https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/{version}/microsoft.web.webview2.{version}.nupkg"
digest = "ef128016dd1e51c59178c827ed5b8aa3322c57afa8675d930f8109505542ad74"

subprocess.run([sys.executable, str(here / "pack.py")], check=True)
with tempfile.TemporaryDirectory() as folder:
    work = Path(folder)
    sdk = work / "sdk.zip"
    if len(sys.argv) > 1:
        sdk = Path(sys.argv[1])
    else:
        urllib.request.urlretrieve(url, sdk)
    if hashlib.sha256(sdk.read_bytes()).hexdigest() != digest:
        raise ValueError("Unexpected WebView2 SDK checksum")
    with zipfile.ZipFile(sdk) as archive:
        header = archive.read("build/native/include/WebView2.h")
        (work / "WebView2.h").write_bytes(header.replace(b'"EventToken.h"', b'"eventtoken.h"'))
        (work / "WebView2Loader.dll").write_bytes(archive.read("build/native/x64/WebView2Loader.dll"))
    notices = [here / "LICENSE.txt", here / "NOTICE.txt", root / "vendor/LICENSE-fflate.txt",
               root / "vendor/LICENSE-flag-icons.txt", root / "vendor/LICENSE-clipper.txt"]
    (work / "ThirdParty.txt").write_bytes(b"".join(p.read_bytes() for p in notices))
    for name in ["main.c", "app.rc", "Vexillum.ico", "Vexillum.html"]:
        shutil.copyfile(here / name, work / name)
    subprocess.run([sys.executable, "-m", "ziglang", "cc", "-target", "x86_64-windows-gnu",
                    "-I.", "-Os", "-s", "main.c", "app.rc", "-o", str(out / "Vexillum.exe"),
                    "-luser32", "-lole32", "-luuid", "-lshell32", "-lshlwapi",
                    "-Wl,--subsystem,windows"], cwd=work, check=True)
