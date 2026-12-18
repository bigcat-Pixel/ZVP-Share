#!/usr/bin/env python3
"""
解析并校验 GitHub Issue Form 提交的社区资源投稿：
  - 滤镜投稿 (kind="look", submit_look.yml)：提取 recipe.json 或单条目 .zplook -> looks/<look_id>/{meta.json,recipe.json}
  - 姿势投稿 (kind="pose", submit_pose.yml)：提取合法 .zppose (ZPPOS01) 附件 -> poses/<pose_id>/{meta.json,bundle.zppose}
"""

from __future__ import annotations

import argparse
import json
import os
import re
import sys
import urllib.request
from pathlib import Path
from typing import Any, Callable

REPO_ROOT = Path(__file__).resolve().parent.parent
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

from scripts.zplook_tool import (  # noqa: E402
    unpack_zplook_bundle,
    validate_meta,
    validate_recipe,
)
from scripts.zppose_tool import (  # noqa: E402
    ZVP_POSE_MAGIC,
    ZVP_POSE_MAX_BUNDLE_BYTES,
    validate_pose_meta,
    verify_zppose_bundle,
)

MAX_LOOK_ATTACHMENT_BYTES = 512 * 1024
MAX_POSE_ATTACHMENT_BYTES = ZVP_POSE_MAX_BUNDLE_BYTES
URL_RE = re.compile(r"https://[^\s)\]>\"']+")
CODE_BLOCK_RE = re.compile(r"```(?:json)?\s*(\{.*?\})\s*```", re.DOTALL | re.IGNORECASE)


def parse_issue_form(body: str) -> dict[str, str]:
    """解析 GitHub Issue Form 生成的 `### Heading` 分段内容。"""
    sections: dict[str, list[str]] = {}
    current_key: str | None = None
    for line in body.splitlines():
        if line.startswith("### "):
            current_key = line[4:].strip()
            sections[current_key] = []
        elif current_key is not None:
            sections[current_key].append(line)
    return {k: "\n".join(v).strip() for k, v in sections.items()}


def _find_section(sections: dict[str, str], keyword: str) -> str:
    kw = keyword.lower()
    for k, v in sections.items():
        if kw in k.lower():
            val = v.strip()
            return "" if val == "_No response_" else val
    return ""


def _default_url_fetcher(url: str, max_bytes: int = MAX_LOOK_ATTACHMENT_BYTES) -> bytes:
    if not (
        url.startswith("https://github.com/")
        or url.startswith("https://raw.githubusercontent.com/")
        or url.startswith("https://objects.githubusercontent.com/")
    ):
        raise ValueError(f"仅允许从 GitHub 官方附件域名拉取文件: {url}")

    headers = {"User-Agent": "ZVP-Share-Bot/1.0"}
    token = os.environ.get("GITHUB_TOKEN", "").strip()
    if token and url.startswith("https://github.com/"):
        headers["Authorization"] = f"Bearer {token}"

    req = urllib.request.Request(url, headers=headers)
    with urllib.request.urlopen(req, timeout=25) as resp:
        data = resp.read(max_bytes + 1)
    if len(data) > max_bytes:
        raise ValueError(f"附件体积超出 {max_bytes // 1024} KiB 上限: {url}")
    return data


def _extract_recipe_object(
    field_text: str,
    calib_perm: list[int],
    default_license: str,
    fetcher: Callable[[str], bytes],
) -> dict[str, Any]:
    m_code = CODE_BLOCK_RE.search(field_text)
    if m_code:
        recipe = json.loads(m_code.group(1))
        validate_recipe(recipe)
        return recipe

    stripped = field_text.strip()
    if stripped.startswith("{") and stripped.endswith("}"):
        recipe = json.loads(stripped)
        validate_recipe(recipe)
        return recipe

    urls = URL_RE.findall(field_text)
    for url in urls:
        raw = fetcher(url)
        if raw.startswith(b"ZPLOOK01"):
            entries = unpack_zplook_bundle(raw, lut3d_perm=calib_perm, default_license=default_license)
            if len(entries) != 1:
                raise ValueError(f"Issue 投稿的 .zplook 必须恰好包含 1 款滤镜（当前 {len(entries)} 款）")
            return entries[0]["recipe"]
        try:
            recipe = json.loads(raw.decode("utf-8"))
        except Exception:
            continue
        if isinstance(recipe, dict) and recipe.get("format") == "zvp-color-look-v1":
            validate_recipe(recipe)
            return recipe

    raise ValueError("未在投稿正文中找到有效的 `zvp-color-look-v1` JSON 或 `.zplook` 附件")


def _extract_pose_bundle(field_text: str, fetcher: Callable[[str], bytes]) -> bytes:
    urls = URL_RE.findall(field_text)
    for url in urls:
        raw = fetcher(url)
        if raw.startswith(ZVP_POSE_MAGIC):
            verify_zppose_bundle(raw, decode_pixels=False)
            return raw
    raise ValueError("未在投稿正文中找到有效的 `.zppose` (ZPPOS01) 附件链接")


def build_submission_payload(
    body: str,
    looks_dir: Path,
    calib_path: Path,
    issue_author: str,
    fetcher: Callable[[str], bytes] | None = None,
) -> tuple[Path, dict[str, Any], dict[str, Any]]:
    sections = parse_issue_form(body)
    look_id = _find_section(sections, "look_id")
    name = _find_section(sections, "Name")
    short_name = _find_section(sections, "Short Name")
    category = _find_section(sections, "Category")
    input_space = _find_section(sections, "Input Space") or "srgb"
    lic = _find_section(sections, "License") or "CC0-1.0"
    desc = _find_section(sections, "风格特点")
    recipe_field = _find_section(sections, "配方文件")

    author = re.sub(r"[^A-Za-z0-9_.-]+", "", issue_author.strip()) or "community"
    meta: dict[str, Any] = {
        "id": look_id,
        "name": name,
        "short": short_name,
        "category": category,
        "input_space": input_space,
        "author": author,
        "license": lic,
        "description": desc,
        "tags": [category.lower(), input_space.lower()],
        "adjust": [0, 0, 0, 0, 0, 10],
    }
    validate_meta(meta)

    target_dir = looks_dir / look_id
    if target_dir.exists():
        raise ValueError(f"look_id={look_id!r} 已存在，请更换唯一 ID")

    calib = json.loads(calib_path.read_text(encoding="utf-8"))
    perm = list(calib["stock_reference"]["lut3d_perm"])
    recipe = _extract_recipe_object(
        recipe_field,
        calib_perm=perm,
        default_license=lic,
        fetcher=fetcher or (lambda u: _default_url_fetcher(u, MAX_LOOK_ATTACHMENT_BYTES)),
    )
    recipe["name"] = name
    recipe["license"] = lic
    validate_recipe(recipe)
    return target_dir, meta, recipe


def build_pose_submission_payload(
    body: str,
    poses_dir: Path,
    issue_author: str,
    fetcher: Callable[[str], bytes] | None = None,
) -> tuple[Path, dict[str, Any], bytes]:
    sections = parse_issue_form(body)
    pose_id = _find_section(sections, "pose_id")
    name = _find_section(sections, "中文显示名称") or _find_section(sections, "Name")
    name_en = _find_section(sections, "English Name") or name
    category = _find_section(sections, "Category")
    lic = _find_section(sections, "License") or "CC0-1.0"
    desc = _find_section(sections, "拍摄构图说明")
    bundle_field = _find_section(sections, "姿势包文件")

    author = re.sub(r"[^A-Za-z0-9_.-]+", "", issue_author.strip()) or "community"
    meta: dict[str, Any] = {
        "id": pose_id,
        "name": name,
        "name_en": name_en,
        "category": category,
        "author": author,
        "license": lic,
        "description": desc,
        "description_en": desc,
        "tags": [category.lower()],
    }
    validate_pose_meta(meta)

    target_dir = poses_dir / pose_id
    if target_dir.exists():
        raise ValueError(f"pose_id={pose_id!r} 已存在，请更换唯一 ID")

    bundle_bytes = _extract_pose_bundle(
        bundle_field,
        fetcher=fetcher or (lambda u: _default_url_fetcher(u, MAX_POSE_ATTACHMENT_BYTES)),
    )
    return target_dir, meta, bundle_bytes


def main() -> int:
    parser = argparse.ArgumentParser(description="解析并校验 ZVP-Share GitHub Issue 投稿（滤镜 / 姿势）")
    parser.add_argument("--kind", choices=("look", "pose"), default="look")
    parser.add_argument("--body-file", type=Path, required=True)
    parser.add_argument("--author", type=str, required=True)
    parser.add_argument("--looks-dir", type=Path, default=Path("looks"))
    parser.add_argument("--poses-dir", type=Path, default=Path("poses"))
    parser.add_argument("--calib", type=Path, default=Path("calibration/zve10_calibrated_response.json"))
    parser.add_argument("--write", action="store_true", help="将校验通过的投稿文件写入 looks/<id>/ 或 poses/<id>/")
    parser.add_argument("--out-id-file", type=Path, default=None, help="写入解析出的 item id")
    args = parser.parse_args()

    body = args.body_file.read_text(encoding="utf-8")

    if args.kind == "pose":
        target_dir, meta, bundle_bytes = build_pose_submission_payload(
            body=body,
            poses_dir=args.poses_dir,
            issue_author=args.author,
        )
        entries = verify_zppose_bundle(bundle_bytes, decode_pixels=False)
        if args.write:
            target_dir.mkdir(parents=True, exist_ok=False)
            (target_dir / "meta.json").write_text(
                json.dumps(meta, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
            )
            (target_dir / "bundle.zppose").write_bytes(bundle_bytes)
        if args.out_id_file:
            args.out_id_file.write_text(str(meta["id"]), encoding="utf-8")
        print(
            f"OK validated pose submission: {meta['id']} ({meta['name']}, {meta['category']}, "
            f"{len(entries)} views, {len(bundle_bytes)} B, {meta['license']})"
        )
        return 0

    target_dir, meta, recipe = build_submission_payload(
        body=body,
        looks_dir=args.looks_dir,
        calib_path=args.calib,
        issue_author=args.author,
    )
    if args.write:
        target_dir.mkdir(parents=True, exist_ok=False)
        (target_dir / "meta.json").write_text(
            json.dumps(meta, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
        )
        (target_dir / "recipe.json").write_text(
            json.dumps(recipe, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
        )
    if args.out_id_file:
        args.out_id_file.write_text(str(meta["id"]), encoding="utf-8")

    print(f"OK validated submission: {meta['id']} ({meta['name']}, {meta['category']}, {meta['license']})")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
