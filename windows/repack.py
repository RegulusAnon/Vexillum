"""Update downloads/Vexillum.exe without a compiler.

Use this when only the web files changed. The native code, the WebView2 loader and
the icons stay byte for byte the same. The embedded page, the notices and the
version numbers are replaced. Use build.py after any change to main.c.
"""
from pathlib import Path
import re
import struct
import subprocess
import sys

here = Path(__file__).resolve().parent
root = here.parent
target = root / "downloads" / "Vexillum.exe"


def headers(data):
    pe = struct.unpack_from("<I", data, 0x3C)[0]
    assert data[pe:pe + 4] == b"PE\0\0"
    count, optional = struct.unpack_from("<H", data, pe + 6)[0], struct.unpack_from("<H", data, pe + 20)[0]
    opt = pe + 24
    assert struct.unpack_from("<H", data, opt)[0] == 0x20B, "x64 only"
    table = opt + optional
    sections = []
    for i in range(count):
        at = table + 40 * i
        size, rva, raw, offset = struct.unpack_from("<IIII", data, at + 8)
        sections.append({"at": at, "name": data[at:at + 8].rstrip(b"\0"), "size": size, "rva": rva, "raw": raw, "offset": offset})
    return opt, sections


def read_resources(data, section):
    base, found = section["offset"], []

    def walk(offset, path):
        named, ids = struct.unpack_from("<HH", data, base + offset + 12)
        assert not named
        for i in range(ids):
            key, value = struct.unpack_from("<II", data, base + offset + 16 + 8 * i)
            if value >> 31:
                walk(value & 0x7FFFFFFF, path + [key])
            else:
                rva, size = struct.unpack_from("<II", data, base + value)
                start = base + rva - section["rva"]
                found.append((*path, key, bytes(data[start:start + size])))

    walk(0, [])
    return found


def write_resources(items, rva):
    tree = {}
    for kind, name, lang, blob in sorted(items, key=lambda i: i[:3]):
        tree.setdefault(kind, {}).setdefault(name, {})[lang] = blob
    folders = [tree] + list(tree.values()) + [n for t in tree.values() for n in t.values()]
    place, offset = {}, 0
    for f in folders:
        place[id(f)] = offset
        offset += 16 + 8 * len(f)
    entries, blobs = offset, [n[k] for t in tree.values() for n in t.values() for k in n]
    cursor, where = entries + 16 * len(blobs), []
    for blob in blobs:
        cursor = (cursor + 7) & ~7
        where.append(cursor)
        cursor += len(blob)
    out, leaf = bytearray(cursor), 0
    for f in folders:
        at = place[id(f)]
        struct.pack_into("<IIHHHH", out, at, 0, 0, 0, 0, 0, len(f))
        for i, (key, value) in enumerate(f.items()):
            if isinstance(value, dict):
                pointer = place[id(value)] | 0x80000000
            else:
                pointer = entries + 16 * leaf
                struct.pack_into("<IIII", out, pointer, rva + where[leaf], len(value), 0, 0)
                out[where[leaf]:where[leaf] + len(value)] = value
                leaf += 1
            struct.pack_into("<II", out, at + 16 + 8 * i, key, pointer)
    return bytes(out)


def set_version(blob, version):
    numbers = [int(n) for n in version.split(".")] + [0] * (4 - len(version.split(".")))
    out, at = bytearray(blob), blob.index(struct.pack("<I", 0xFEEF04BD))
    for offset in (8, 16):
        struct.pack_into("<HHHH", out, at + offset, numbers[1], numbers[0], numbers[3], numbers[2])
    old = re.search(r"(\d+\.\d+\.\d+)\0", blob.decode("utf-16le")).group(1)
    assert len(old) == len(version), "Use build.py for this version number"
    return bytes(out).replace(old.encode("utf-16le"), version.encode("utf-16le"))


def repack(data, replace):
    data = bytearray(data)
    opt, sections = headers(data)
    align, file_align = struct.unpack_from("<II", data, opt + 32)
    up = lambda v, a: (v + a - 1) // a * a
    res, reloc = sections[-2:]
    assert res["name"] == b".rsrc" and reloc["name"] == b".reloc"
    items = [(k, n, l, replace.get((k, n), lambda b: b)(b)) for k, n, l, b in read_resources(data, res)]
    body = write_resources(items, res["rva"])
    tail = bytes(data[reloc["offset"]:reloc["offset"] + reloc["raw"]])
    raw = up(len(body), file_align)
    rva = up(res["rva"] + len(body), align)
    struct.pack_into("<IIII", data, res["at"] + 8, len(body), res["rva"], raw, res["offset"])
    struct.pack_into("<IIII", data, reloc["at"] + 8, reloc["size"], rva, reloc["raw"], res["offset"] + raw)
    struct.pack_into("<I", data, opt + 112 + 8 * 2 + 4, len(body))
    struct.pack_into("<I", data, opt + 112 + 8 * 5, rva)
    struct.pack_into("<I", data, opt + 56, up(rva + reloc["size"], align))
    initialized = struct.unpack_from("<I", data, opt + 8)[0]
    struct.pack_into("<I", data, opt + 8, initialized - res["raw"] + raw)
    return bytes(data[:res["offset"]]) + body.ljust(raw, b"\0") + tail


if __name__ == "__main__":
    subprocess.run([sys.executable, str(here / "pack.py")], check=True)
    version = re.search(r'"ProductVersion", "([\d.]+)"', (here / "app.rc").read_text()).group(1)
    page = (here / "Vexillum.html").read_bytes()
    notices = b"".join(p.read_bytes() for p in [
        here / "LICENSE.txt", here / "NOTICE.txt", root / "vendor/LICENSE-fflate.txt",
        root / "vendor/LICENSE-flag-icons.txt", root / "vendor/LICENSE-clipper.txt"])
    target.write_bytes(repack(target.read_bytes(), {
        (10, 101): lambda _: page,
        (10, 103): lambda _: notices,
        (16, 1): lambda old: set_version(old, version),
    }))
    print(target, version, target.stat().st_size)
