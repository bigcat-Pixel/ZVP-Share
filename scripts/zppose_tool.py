#!/usr/bin/env python3
"""
ZVE10-Looks 社区人像姿势引导包（.zppose / ZPPOS01）校验、解包、合并与预览渲染核心库 / CLI 工具。

严格对齐 ZVE10-Plugin `include/zvp_pose.h` 与 `tools/pack_pose_bundle.py` 的 ZPPOS01 二进制规范：
  - Header : 32B (<8s I H H H H I I I: magic="ZPPOS01\\0", version=1, count, width=640, height=480,
             reserved0=0, flags=0, reserved1=0, header_crc32=CRC32(header[:28]))
  - Entry  : 48B (<32s B B B B I I I: name[32], category, flags, angle, reserved=0,
             data_offset, data_len, data_crc32=CRC32(rle_payload))
  - Payload: 每条目为 640x480 2-bit 掩码（76800 B）经字节级 RLE 压缩后的数据流
"""

from __future__ import annotations

import argparse
import json
import re
import struct
import zlib
from pathlib import Path
from typing import Any, Sequence

from PIL import Image

try:
    import numpy as np  # type: ignore
except ImportError:  # pragma: no cover
    np = None

ZVP_POSE_MAGIC = b"ZPPOS01\x00"
ZVP_POSE_VERSION = 1
ZVP_POSE_W = 640
ZVP_POSE_H = 480
ZVP_POSE_PIXELS = ZVP_POSE_W * ZVP_POSE_H
ZVP_POSE_MASK_BYTES = ZVP_POSE_PIXELS // 4  # 76800 B (75 KiB)
ZVP_POSE_HEADER_SIZE = 32
ZVP_POSE_ENTRY_SIZE = 48
ZVP_POSE_MAX_ITEMS = 255
ZVP_POSE_MAX_BUNDLE_BYTES = 2 * 1024 * 1024
ZVP_POSE_RAM_CACHE_BYTES = 512 * 1024

ZVP_POSE_FLAG_PORTRAIT_SRC = 1 << 0

CAT_FULL = 0
CAT_HALF = 1
CAT_SIT = 2
CAT_CLOSEUP = 3
CAT_COUPLE = 4
CAT_CUSTOM = 5

POSE_CATEGORIES: tuple[str, ...] = ("Full", "Half", "Sit", "Closeup", "Couple", "Custom")
POSE_CAT_TO_CODE: dict[str, int] = {
    "Full": CAT_FULL,
    "Half": CAT_HALF,
    "Sit": CAT_SIT,
    "Closeup": CAT_CLOSEUP,
    "Couple": CAT_COUPLE,
    "Custom": CAT_CUSTOM,
}
POSE_CODE_TO_CAT: dict[int, str] = {v: k for k, v in POSE_CAT_TO_CODE.items()}
POSE_CAT_ZH: dict[str, str] = {
    "Full": "全身",
    "Half": "半身",
    "Sit": "坐姿",
    "Closeup": "特写",
    "Couple": "双人",
    "Custom": "自定义",
}

ANGLE_NONE = 0
ANGLE_FRONT = 1
ANGLE_DIAG = 2
ANGLE_SIDE = 3
ANGLE_HIGH = 4
ANGLE_LOW = 5
ANGLE_BACK = 6

ANGLE_SLUGS: dict[int, str] = {
    ANGLE_NONE: "single",
    ANGLE_FRONT: "front",
    ANGLE_DIAG: "diag",
    ANGLE_SIDE: "side",
    ANGLE_HIGH: "high",
    ANGLE_LOW: "low",
    ANGLE_BACK: "back",
}
ANGLE_NAMES_ZH: dict[int, str] = {
    ANGLE_NONE: "单视角",
    ANGLE_FRONT: "正面",
    ANGLE_DIAG: "斜侧",
    ANGLE_SIDE: "侧面",
    ANGLE_HIGH: "俯视",
    ANGLE_LOW: "仰视",
    ANGLE_BACK: "背面",
}
ANGLE_NAMES_EN: dict[int, str] = {
    ANGLE_NONE: "Single",
    ANGLE_FRONT: "Front",
    ANGLE_DIAG: "3/4 View",
    ANGLE_SIDE: "Side",
    ANGLE_HIGH: "High Angle",
    ANGLE_LOW: "Low Angle",
    ANGLE_BACK: "Back",
}
ANGLE_SORT_RANK: dict[int, int] = {
    ANGLE_FRONT: 0,
    ANGLE_DIAG: 1,
    ANGLE_SIDE: 2,
    ANGLE_HIGH: 3,
    ANGLE_LOW: 4,
    ANGLE_BACK: 5,
    ANGLE_NONE: 6,
}

_ANGLE_SUFFIXES = (
    ("three_quarter", ANGLE_DIAG),
    ("profile", ANGLE_SIDE),
    ("bottom", ANGLE_LOW),
    ("front", ANGLE_FRONT),
    ("above", ANGLE_HIGH),
    ("below", ANGLE_LOW),
    ("diag", ANGLE_DIAG),
    ("side", ANGLE_SIDE),
    ("high", ANGLE_HIGH),
    ("back", ANGLE_BACK),
    ("rear", ANGLE_BACK),
    ("low", ANGLE_LOW),
    ("top", ANGLE_HIGH),
    ("3q", ANGLE_DIAG),
)

POSE_ID_RE = re.compile(r"^[a-z0-9][a-z0-9._-]{1,30}$")
ALLOWED_LICENSES = ("CC0-1.0", "MIT", "CC-BY-4.0", "GPL-3.0-or-later")


def parse_group_and_angle(stem: str) -> tuple[str, int]:
    low = stem.lower()
    for suf, ang in _ANGLE_SUFFIXES:
        for sep in ("_", "-"):
            tail = sep + suf
            if low.endswith(tail) and len(stem) > len(tail):
                return stem[: -len(tail)], ang
    return stem, ANGLE_NONE


def utf8_truncate(text: str, max_bytes: int) -> bytes:
    raw = text.encode("utf-8", errors="ignore")
    if len(raw) >= max_bytes:
        raw = raw[: max_bytes - 1]
        while raw and (raw[-1] & 0xC0) == 0x80:
            raw = raw[:-1]
    return raw.ljust(max_bytes, b"\x00")


def pack_2bit_mask(pixels: bytes) -> bytes:
    if len(pixels) != ZVP_POSE_PIXELS:
        raise ValueError(f"期望 {ZVP_POSE_PIXELS} 像素，实际 {len(pixels)}")
    if np is not None:
        arr = np.frombuffer(pixels, dtype=np.uint8)
        if arr.max() > 3:
            raise ValueError("非法像素值（仅允许 0..3）")
        q = arr.reshape(-1, 4)
        return (q[:, 0] | (q[:, 1] << 2) | (q[:, 2] << 4) | (q[:, 3] << 6)).tobytes()
    out = bytearray(ZVP_POSE_MASK_BYTES)
    for bi in range(ZVP_POSE_MASK_BYTES):
        base = bi * 4
        p0, p1, p2, p3 = pixels[base], pixels[base + 1], pixels[base + 2], pixels[base + 3]
        if (p0 | p1 | p2 | p3) > 3:
            raise ValueError("非法像素值（仅允许 0..3）")
        out[bi] = p0 | (p1 << 2) | (p2 << 4) | (p3 << 6)
    return bytes(out)


def unpack_2bit_mask(packed: bytes) -> bytes:
    if len(packed) != ZVP_POSE_MASK_BYTES:
        raise ValueError(f"掩码字节数错误: {len(packed)} != {ZVP_POSE_MASK_BYTES}")
    if np is not None:
        arr = np.frombuffer(packed, dtype=np.uint8)
        out_arr = np.empty((ZVP_POSE_MASK_BYTES, 4), dtype=np.uint8)
        out_arr[:, 0] = arr & 0x03
        out_arr[:, 1] = (arr >> 2) & 0x03
        out_arr[:, 2] = (arr >> 4) & 0x03
        out_arr[:, 3] = (arr >> 6) & 0x03
        return out_arr.reshape(-1).tobytes()
    out = bytearray(ZVP_POSE_PIXELS)
    for bi, b in enumerate(packed):
        base = bi * 4
        out[base] = b & 0x03
        out[base + 1] = (b >> 2) & 0x03
        out[base + 2] = (b >> 4) & 0x03
        out[base + 3] = (b >> 6) & 0x03
    return bytes(out)


def rle_encode_2bit(pixels: bytes) -> bytes:
    raw = pack_2bit_mask(pixels)
    n = len(raw)
    out = bytearray()
    i = 0
    lit = bytearray()

    def flush_lit() -> None:
        pos = 0
        while pos < len(lit):
            chunk = lit[pos : pos + 64]
            out.append(0xC0 | (len(chunk) - 1))
            out.extend(chunk)
            pos += len(chunk)
        lit.clear()

    while i < n:
        b = raw[i]
        if b == 0:
            run = 1
            limit = min(n, i + 16384)
            while i + run < limit and raw[i + run] == 0:
                run += 1
            if run >= 2 or not lit:
                flush_lit()
                rm1 = run - 1
                if run <= 64:
                    out.append(rm1)
                else:
                    out.append(0x40 | (rm1 >> 8))
                    out.append(rm1 & 0xFF)
                i += run
                continue

        run = 1
        limit = min(n, i + 65)
        while i + run < limit and raw[i + run] == b:
            run += 1
        if run >= 3:
            flush_lit()
            out.append(0x80 | (run - 2))
            out.append(b)
            i += run
        else:
            lit.append(b)
            i += 1
            if len(lit) >= 64:
                flush_lit()

    flush_lit()
    return bytes(out)


def rle_decode_2bit(data: bytes, expected_pixels: int = ZVP_POSE_PIXELS) -> bytes:
    expected_bytes = expected_pixels // 4
    out = bytearray()
    pos = 0
    total = len(data)
    while pos < total:
        tag = data[pos]
        pos += 1
        op = (tag >> 6) & 0x03
        arg = tag & 0x3F
        if op == 0:
            run = arg + 1
            if len(out) + run > expected_bytes:
                raise ValueError("RLE 短零行程溢出")
            out.extend(b"\x00" * run)
        elif op == 1:
            if pos >= total:
                raise ValueError("RLE 长零行程截断")
            lo = data[pos]
            pos += 1
            run = ((arg << 8) | lo) + 1
            if len(out) + run > expected_bytes:
                raise ValueError("RLE 长零行程溢出")
            out.extend(b"\x00" * run)
        elif op == 2:
            if pos >= total:
                raise ValueError("RLE 重复行程截断")
            val = data[pos]
            pos += 1
            run = arg + 2
            if len(out) + run > expected_bytes:
                raise ValueError("RLE 重复行程溢出")
            out.extend(bytes([val]) * run)
        else:
            run = arg + 1
            if pos + run > total or len(out) + run > expected_bytes:
                raise ValueError("RLE 字面量段越界")
            out.extend(data[pos : pos + run])
            pos += run

    if len(out) != expected_bytes:
        raise ValueError(f"RLE 解码字节数不足: {len(out)} != {expected_bytes}")
    return unpack_2bit_mask(bytes(out))


def build_zppose_bundle_from_rle(entries: Sequence[dict[str, Any]]) -> bytes:
    """
    从已压缩 RLE 条目列表构造标准 ZPPOS01 二进制流。
    每条目需包含: name (str), category (int), flags (int), angle (int), rle_bytes (bytes)。
    """
    if not (1 <= len(entries) <= ZVP_POSE_MAX_ITEMS):
        raise ValueError(f"条目数必须在 1..{ZVP_POSE_MAX_ITEMS} 之间，当前 {len(entries)}")

    norm: list[tuple[str, str, int, int, int, bytes]] = []
    for e in entries:
        name = str(e["name"])
        cat = int(e["category"]) & 0xFF
        flg = int(e.get("flags", 0)) & 0xFF
        gname, parsed_ang = parse_group_and_angle(name)
        ang = int(e.get("angle", 0)) or parsed_ang
        rle = bytes(e["rle_bytes"])
        if not rle:
            raise ValueError(f"条目 {name!r} RLE 数据为空")
        norm.append((gname, name, cat, flg, ang & 0xFF, rle))

    norm.sort(key=lambda x: (x[0].lower(), ANGLE_SORT_RANK.get(x[4], 6), x[1].lower()))

    count = len(norm)
    payload_start = ZVP_POSE_HEADER_SIZE + count * ZVP_POSE_ENTRY_SIZE
    index_buf = bytearray()
    payload_buf = bytearray()
    cur_off = payload_start

    for _gname, name, cat, flg, ang, rle in norm:
        dcrc = zlib.crc32(rle) & 0xFFFFFFFF
        eb = struct.pack(
            "<32sBBBBIII",
            utf8_truncate(name, 32),
            cat,
            flg,
            ang,
            0,
            cur_off,
            len(rle),
            dcrc,
        )
        assert len(eb) == ZVP_POSE_ENTRY_SIZE
        index_buf.extend(eb)
        payload_buf.extend(rle)
        cur_off += len(rle)

    hdr_no_crc = struct.pack(
        "<8sIHHHHII",
        ZVP_POSE_MAGIC,
        ZVP_POSE_VERSION,
        count,
        ZVP_POSE_W,
        ZVP_POSE_H,
        0,
        0,
        0,
    )
    hcrc = zlib.crc32(hdr_no_crc) & 0xFFFFFFFF
    hdr = hdr_no_crc + struct.pack("<I", hcrc)
    assert len(hdr) == ZVP_POSE_HEADER_SIZE
    blob = hdr + bytes(index_buf) + bytes(payload_buf)
    if len(blob) > ZVP_POSE_MAX_BUNDLE_BYTES:
        raise ValueError(f".zppose 体积超出 2 MiB 上限: {len(blob)}B")
    return blob


def build_zppose_bundle(entries: Sequence[tuple[str, int, int, bytes, int]]) -> bytes:
    """从 [(name, category, flags, pixels_0_3, angle), ...] 压缩并打包为 ZPPOS01。"""
    rle_entries: list[dict[str, Any]] = []
    for name, cat, flg, pix, ang in entries:
        comp = rle_encode_2bit(pix)
        if rle_decode_2bit(comp) != pix:
            raise AssertionError(f"条目 {name} RLE 往返不一致")
        rle_entries.append(
            {
                "name": name,
                "category": cat,
                "flags": flg,
                "angle": ang,
                "rle_bytes": comp,
            }
        )
    return build_zppose_bundle_from_rle(rle_entries)


def verify_zppose_bundle(raw: bytes, decode_pixels: bool = True) -> list[dict[str, Any]]:
    """严格解析并校验 ZPPOS01 文件，返回包含 rle_bytes（及可选 pixels）的条目列表。"""
    if len(raw) < ZVP_POSE_HEADER_SIZE:
        raise ValueError("文件小于 32B Header")
    if len(raw) > ZVP_POSE_MAX_BUNDLE_BYTES:
        raise ValueError(f"文件体积超出 2 MiB 上限: {len(raw)}B")

    magic, ver, count, w, h, _res0, _flags, _res1, hcrc = struct.unpack(
        "<8sIHHHHIII", raw[:ZVP_POSE_HEADER_SIZE]
    )
    if magic != ZVP_POSE_MAGIC:
        raise ValueError(f"Magic 不匹配: {magic!r}")
    if ver != ZVP_POSE_VERSION:
        raise ValueError(f"版本不支持: {ver}")
    if w != ZVP_POSE_W or h != ZVP_POSE_H:
        raise ValueError(f"尺寸不支持: {w}x{h}（必须为 640x480）")
    if not (1 <= count <= ZVP_POSE_MAX_ITEMS):
        raise ValueError(f"条目数非法: {count}")
    calc_hcrc = zlib.crc32(raw[:28]) & 0xFFFFFFFF
    if calc_hcrc != hcrc:
        raise ValueError(f"Header CRC32 错误: 0x{calc_hcrc:08X} != 0x{hcrc:08X}")

    tbl_end = ZVP_POSE_HEADER_SIZE + count * ZVP_POSE_ENTRY_SIZE
    if len(raw) < tbl_end:
        raise ValueError("索引表截断")

    results: list[dict[str, Any]] = []
    for i in range(count):
        off = ZVP_POSE_HEADER_SIZE + i * ZVP_POSE_ENTRY_SIZE
        name_b, cat, eflags, eangle, _r1, d_off, d_len, d_crc = struct.unpack(
            "<32sBBBBIII", raw[off : off + ZVP_POSE_ENTRY_SIZE]
        )
        if cat not in POSE_CODE_TO_CAT:
            raise ValueError(f"条目 #{i} 分类值非法: {cat}")
        if d_off < tbl_end or d_off + d_len > len(raw) or d_len == 0:
            raise ValueError(f"条目 #{i} 数据范围越界: off={d_off} len={d_len}")
        chunk = raw[d_off : d_off + d_len]
        calc_dcrc = zlib.crc32(chunk) & 0xFFFFFFFF
        if calc_dcrc != d_crc:
            raise ValueError(f"条目 #{i} Data CRC32 错误: 0x{calc_dcrc:08X} != 0x{d_crc:08X}")
        dec = rle_decode_2bit(chunk) if decode_pixels else b""
        if not decode_pixels:
            # 即使不返回 pixels，仍需验证 RLE 可完整解码
            rle_decode_2bit(chunk)
        name = name_b.split(b"\x00", 1)[0].decode("utf-8", errors="strict")
        if not name:
            raise ValueError(f"条目 #{i} 名称为空")
        gname, parsed_ang = parse_group_and_angle(name)
        eff_ang = eangle if eangle else parsed_ang
        results.append(
            {
                "index": i,
                "name": name,
                "group": gname,
                "angle": eff_ang,
                "angle_slug": ANGLE_SLUGS.get(eff_ang, "single"),
                "category": cat,
                "category_name": POSE_CODE_TO_CAT[cat],
                "flags": eflags,
                "portrait_src": bool(eflags & ZVP_POSE_FLAG_PORTRAIT_SRC),
                "data_len": d_len,
                "data_crc32": d_crc,
                "rle_bytes": chunk,
                "pixels": dec,
            }
        )
    return results


def render_pose_preview_rgba(
    pixels: bytes,
    color: tuple[int, int, int] = (255, 178, 36),
    rotate_upright: bool = False,
) -> Image.Image:
    """将 640x480 2-bit 掩码转为透明底 RGBA 预览图（匹配机内双层渲染层次）。"""
    r, g, b = color
    if np is not None:
        lut_arr = np.array(
            [[0, 0, 0, 0], [0, 0, 0, 150], [r, g, b, 245], [r, g, b, 138]],
            dtype=np.uint8,
        )
        idx = np.frombuffer(pixels, dtype=np.uint8) & 0x03
        rgba_arr = lut_arr[idx].reshape(ZVP_POSE_H, ZVP_POSE_W, 4)
        im = Image.fromarray(rgba_arr, mode="RGBA")
    else:
        lut = (
            bytes((0, 0, 0, 0)),
            bytes((0, 0, 0, 150)),
            bytes((r, g, b, 245)),
            bytes((r, g, b, 138)),
        )
        rgba = bytearray(ZVP_POSE_PIXELS * 4)
        for i, v in enumerate(pixels):
            off = i * 4
            rgba[off : off + 4] = lut[v & 0x03]
        im = Image.frombytes("RGBA", (ZVP_POSE_W, ZVP_POSE_H), bytes(rgba))
    if rotate_upright:
        im = im.rotate(90, expand=True)
    return im


def validate_pose_meta(meta: dict[str, Any]) -> None:
    pid = str(meta.get("id", ""))
    if not POSE_ID_RE.match(pid):
        raise ValueError(f"非法 pose id: {pid!r}（仅允许小写字母/数字/._-，长度 2..31）")

    name = str(meta.get("name", "")).strip()
    if not name or len(name.encode("utf-8")) >= 64:
        raise ValueError(f"非法 pose name: {name!r}（非空且 UTF-8 < 64B）")

    cat = str(meta.get("category", ""))
    if cat not in POSE_CATEGORIES:
        raise ValueError(f"非法 pose category: {cat!r}，可选: {POSE_CATEGORIES}")

    author = str(meta.get("author", "")).strip()
    if not author or len(author) > 48:
        raise ValueError(f"非法 author: {author!r}")

    lic = str(meta.get("license", ""))
    if lic not in ALLOWED_LICENSES:
        raise ValueError(f"非法 license: {lic!r}，可选: {ALLOWED_LICENSES}")

    desc = str(meta.get("description", ""))
    if len(desc) > 280:
        raise ValueError("meta.description 长度不能超过 280 字符")

    tags = meta.get("tags", [])
    if not isinstance(tags, list) or len(tags) > 10:
        raise ValueError("meta.tags 必须是最多 10 项的数组")


def validate_poses_tree(poses_dir: Path) -> list[dict[str, Any]]:
    """校验 poses/ 下所有姿势包并返回 [{meta, bundle_path, bundle_bytes, entries}]。"""
    if not poses_dir.is_dir():
        return []

    items: list[dict[str, Any]] = []
    seen_ids: set[str] = set()
    for d in sorted(p for p in poses_dir.iterdir() if p.is_dir()):
        meta_path = d / "meta.json"
        bundle_path = d / "bundle.zppose"
        if not meta_path.is_file():
            raise FileNotFoundError(f"缺少 {meta_path}")
        if not bundle_path.is_file():
            raise FileNotFoundError(f"缺少 {bundle_path}")

        meta = json.loads(meta_path.read_text(encoding="utf-8"))
        validate_pose_meta(meta)
        if meta["id"] != d.name:
            raise ValueError(f"目录名 {d.name!r} 必须与 meta.id {meta['id']!r} 一致")
        if meta["id"] in seen_ids:
            raise ValueError(f"重复 pose id: {meta['id']!r}")
        seen_ids.add(meta["id"])

        raw = bundle_path.read_bytes()
        entries = verify_zppose_bundle(raw, decode_pixels=True)
        items.append(
            {
                "dir": d,
                "meta": meta,
                "bundle_path": bundle_path,
                "bundle_bytes": raw,
                "entries": entries,
            }
        )
    return items


def main() -> int:
    parser = argparse.ArgumentParser(description="ZVE10-Looks .zppose 校验与检视工具")
    sub = parser.add_subparsers(dest="cmd", required=True)

    p_val = sub.add_parser("validate", help="校验 poses/ 目录全部姿势包与元数据")
    p_val.add_argument("--poses-dir", type=Path, default=Path("poses"))

    p_ver = sub.add_parser("verify", help="校验单个 .zppose 文件")
    p_ver.add_argument("bundle", type=Path)

    args = parser.parse_args()
    if args.cmd == "validate":
        items = validate_poses_tree(args.poses_dir)
        total_views = sum(len(it["entries"]) for it in items)
        print(f"OK validated {len(items)} pose packs ({total_views} views) in {args.poses_dir}")
        return 0

    if args.cmd == "verify":
        raw = args.bundle.read_bytes()
        entries = verify_zppose_bundle(raw, decode_pixels=False)
        print(f"OK {args.bundle}: {len(entries)} entries, {len(raw)} bytes")
        for e in entries:
            print(
                f"  [{e['index']:02d}] {e['name']} cat={e['category_name']} "
                f"angle={e['angle_slug']} portrait={int(e['portrait_src'])} rle={e['data_len']}B"
            )
        return 0

    return 1


if __name__ == "__main__":
    raise SystemExit(main())
