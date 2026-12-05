#!/usr/bin/env python3
"""Genera un AndroidManifest.xml en formato binario (AXML) sin necesitar aapt2.

Uso: axml.py salida.xml
El manifiesto se describe abajo como estructura Python.
"""
import struct
import sys

ANDROID_NS = "http://schemas.android.com/apk/res/android"

# IDs públicos de atributos del framework (android.R.attr)
ATTR_IDS = {
    "theme": 0x01010000, "label": 0x01010001, "icon": 0x01010002, "name": 0x01010003,
    "exported": 0x01010010, "screenOrientation": 0x0101001E, "configChanges": 0x0101001F,
    "minSdkVersion": 0x0101020C, "versionCode": 0x0101021B, "versionName": 0x0101021C,
    "targetSdkVersion": 0x01010270, "hardwareAccelerated": 0x010102D3,
}

T_REF, T_STRING, T_INT_DEC, T_INT_HEX, T_BOOL = 0x01, 0x03, 0x10, 0x11, 0x12

PKG = "com.zoidan.cantaconmigo"

# (tag, [(ns?, nombre, tipo, valor)], [hijos])
MANIFEST = ("manifest", [
    (False, "package", T_STRING, PKG),
    (True, "versionCode", T_INT_DEC, 2),
    (True, "versionName", T_STRING, "1.1"),
], [
    ("uses-sdk", [(True, "minSdkVersion", T_INT_DEC, 24), (True, "targetSdkVersion", T_INT_DEC, 34)], []),
    ("uses-permission", [(True, "name", T_STRING, "android.permission.RECORD_AUDIO")], []),
    ("uses-feature", [(True, "name", T_STRING, "android.hardware.microphone")], []),
    ("application", [
        (True, "theme", T_REF, 0x0103022E),        # @android:style/Theme.Material.NoActionBar
        (True, "label", T_STRING, "Canta Conmigo"),
        (True, "icon", T_REF, 0x010800A4),         # @android:drawable/ic_btn_speak_now
        (True, "hardwareAccelerated", T_BOOL, True),
    ], [
        ("activity", [
            (True, "name", T_STRING, PKG + ".MainActivity"),
            (True, "exported", T_BOOL, True),
            (True, "screenOrientation", T_INT_DEC, 1),  # portrait
            (True, "configChanges", T_INT_HEX, 0x0080 | 0x0020 | 0x0400 | 0x0100),  # orientation|keyboardHidden|screenSize|screenLayout
        ], [
            ("intent-filter", [], [
                ("action", [(True, "name", T_STRING, "android.intent.action.MAIN")], []),
                ("category", [(True, "name", T_STRING, "android.intent.category.LAUNCHER")], []),
            ]),
        ]),
    ]),
])


def build(tree):
    # El pool empieza por los nombres de atributos con ID (en el mismo orden que el resource map).
    attr_names = []

    def collect(node):
        tag, attrs, kids = node
        for ns, name, _, _ in attrs:
            if ns and name not in attr_names:
                attr_names.append(name)
        for k in kids:
            collect(k)

    collect(tree)
    strings = list(attr_names)

    def s(x):
        if x not in strings:
            strings.append(x)
        return strings.index(x)

    s(ANDROID_NS)
    s("android")
    body = []

    def u32(*v):
        return struct.pack("<" + "I" * len(v), *v)

    NONE = 0xFFFFFFFF
    body.append(struct.pack("<HHI", 0x0100, 16, 24) + u32(1, NONE, s("android"), s(ANDROID_NS)))

    def emit(node):
        tag, attrs, kids = node
        def key(a):
            ns, name, _, _ = a
            return ATTR_IDS[name] if ns else -1
        attrs = sorted(attrs, key=key)
        ab = b""
        for ns, name, typ, val in attrs:
            ns_i = s(ANDROID_NS) if ns else NONE
            name_i = s(name)
            if typ == T_STRING:
                raw = s(val)
                data = raw
            else:
                raw = NONE
                data = (0xFFFFFFFF if val else 0) if typ == T_BOOL else val
            ab += u32(ns_i, name_i, raw) + struct.pack("<HBBI", 8, 0, typ, data)
        ext = u32(NONE, s(tag)) + struct.pack("<HHHHHH", 20, 20, len(attrs), 0, 0, 0)
        chunk = ext + ab
        body.append(struct.pack("<HHI", 0x0102, 16, 16 + len(chunk)) + u32(1, NONE) + chunk)
        for k in kids:
            emit(k)
        body.append(struct.pack("<HHI", 0x0103, 16, 24) + u32(1, NONE, NONE, s(tag)))

    emit(tree)
    body.append(struct.pack("<HHI", 0x0101, 16, 24) + u32(1, NONE, s("android"), s(ANDROID_NS)))

    # String pool UTF-16
    offsets, data = [], b""
    for st in strings:
        offsets.append(len(data))
        enc = st.encode("utf-16-le")
        data += struct.pack("<H", len(st)) + enc + b"\x00\x00"
    while len(data) % 4:
        data += b"\x00"
    hdr = 28
    strings_start = hdr + 4 * len(strings)
    pool_size = strings_start + len(data)
    pool = struct.pack("<HHIIIIII", 0x0001, hdr, pool_size, len(strings), 0, 0, strings_start, 0)
    pool += b"".join(struct.pack("<I", o) for o in offsets) + data

    resmap = struct.pack("<HHI", 0x0180, 8, 8 + 4 * len(attr_names))
    resmap += b"".join(struct.pack("<I", ATTR_IDS[n]) for n in attr_names)

    content = pool + resmap + b"".join(body)
    return struct.pack("<HHI", 0x0003, 8, 8 + len(content)) + content


if __name__ == "__main__":
    with open(sys.argv[1], "wb") as f:
        f.write(build(MANIFEST))
