(() => {
  "use strict";

  // --- Binary Spec Constants (aligned with ZVE10-Plugin) ---
  const ZPLOOK_MAGIC = "ZPLOOK01";
  const ZPLOOK_VERSION = 1;
  const ZPLOOK_HEADER_SIZE = 24;
  const ZPLOOK_ENTRY_SIZE = 2604;
  const ZPLOOK_MAX_LOOKS = 64;

  const ZPPOSE_MAGIC = "ZPPOS01\0";
  const ZPPOSE_VERSION = 1;
  const ZPPOSE_W = 640;
  const ZPPOSE_H = 480;
  const ZPPOSE_PIXELS = ZPPOSE_W * ZPPOSE_H;
  const ZPPOSE_MASK_BYTES = ZPPOSE_PIXELS / 4;
  const ZPPOSE_HEADER_SIZE = 32;
  const ZPPOSE_ENTRY_SIZE = 48;
  const ZPPOSE_MAX_ITEMS = 255;
  const ZPPOSE_RAM_LIMIT = 512 * 1024;
  const ZPPOSE_FLAG_PORTRAIT = 1;

  const POSE_COLORS = [
    { id: "white", hex: "#FFFFFF", rgb: [255, 255, 255], zh: "纯白", en: "White" },
    { id: "cyan", hex: "#44CCFF", rgb: [68, 204, 255], zh: "青蓝", en: "Cyan" },
    { id: "green", hex: "#44DD88", rgb: [68, 221, 136], zh: "翠绿", en: "Green" },
    { id: "amber", hex: "#FFAA00", rgb: [255, 170, 0], zh: "琥珀黄", en: "Amber" },
  ];
  const POSE_ALPHAS = [25, 40, 60, 85];
  const POSE_CAT_ZH = {
    Full: "全身",
    Half: "半身",
    Sit: "坐姿",
    Closeup: "特写",
    Couple: "双人",
    Custom: "自定义",
  };
  const ANGLE_RANK = { 1: 0, 2: 1, 3: 2, 4: 3, 5: 4, 6: 5, 0: 6 };
  const ANGLE_NAMES = {
    0: { zh: "单视角", en: "Single" },
    1: { zh: "正面", en: "Front" },
    2: { zh: "斜侧", en: "3/4 View" },
    3: { zh: "侧面", en: "Side" },
    4: { zh: "俯视", en: "High" },
    5: { zh: "仰视", en: "Low" },
    6: { zh: "背面", en: "Back" },
  };

  // Auto-detect GitHub repository slug from GitHub Pages path so links stay valid before & after repo rename
  function detectRepoSlug() {
    const host = window.location.hostname || "";
    const parts = (window.location.pathname || "").split("/").filter(Boolean);
    if (host.endsWith(".github.io") && parts.length >= 1) {
      return `nolan2628/${parts[0]}`;
    }
    return "nolan2628/ZVE10-Looks";
  }
  const REPO_SLUG = detectRepoSlug();
  const ISSUE_LOOK_URL = `https://github.com/${REPO_SLUG}/issues/new?template=submit_look.yml`;
  const ISSUE_POSE_URL = `https://github.com/${REPO_SLUG}/issues/new?template=submit_pose.yml`;

  const I18N = {
    zh: {
      hub_looks: "色彩滤镜",
      hub_poses: "人像姿势",
      open_inspector: "校验 / 投稿助手",
      submit_look: "分享滤镜",
      submit_pose: "分享姿势",
      quick_packs: "一键合集包",
      search_label: "搜索",
      search_ph_looks: "搜索滤镜名称、短名、作者或标签...",
      search_ph_poses: "搜索姿势主题、分类、视角或作者...",
      upload_photo_looks: "上传照片试色",
      upload_photo_poses: "上传照片试构图",
      reset_photo: "恢复默认底图",
      scene_label: "参考场景",
      line_color: "线稿配色",
      opacity_label: "透明度",
      backdrop_label: "取景底图",
      transform_label: "取景变换",
      pose_angles: "多视角切换",
      pose_mirror: "镜像",
      pose_outline: "暗描边",
      pose_grid: "三分线",
      select_visible: "全选当前",
      clear_pack: "清空",
      export_looks: "导出 .zplook 集合包",
      export_poses: "导出 .zppose 合并包",
      tag_stock: "原厂直出",
      split_pos: "左右对比（可直接在画面上左右拖动）",
      strength_label: "实时滤镜强度",
      download_single: "单独下载 .zplook",
      download_pose_single: "单独下载 .zppose",
      inspector_title: "本地检验与社区投稿助手",
      inspector_sub: "拖入 .zplook、recipe.json 或 .zppose 文件，离线校验 CRC32、实时预览并生成投稿 meta.json",
      drop_hint: "点击选择或拖入 .zplook / recipe.json / .zppose 文件",
      meta_gen: "生成滤镜投稿 meta.json",
      pose_meta_gen: "生成姿势包投稿 meta.json",
      dl_meta: "下载 meta.json",
      dl_recipe: "下载 recipe.json",
      go_issue: "前往 GitHub 提交滤镜",
      go_pose_issue: "前往 GitHub 提交姿势包",
      empty_result: "没有匹配的条目，试试清除搜索词或切换分类。",
      all: "全部",
      orient_all: "全部画幅",
      orient_portrait: "竖拍 3:4",
      orient_landscape: "横拍 16:9",
      preview_look: "对比试色",
      preview_pose: "取景预览",
      add_pack: "+ 打包",
      in_pack: "✓ 已选",
      hero_looks_title: "Sony ZV-E10 社区色彩滤镜库",
      hero_looks_desc: "基于 ZV-E10 实机四通道标定模型实时试色，支持上传个人照片对比，自由勾选最多 64 款在浏览器端直接打包 .zplook。",
      hero_poses_title: "人像姿势线稿引导市场",
      hero_poses_desc: "紧凑 2-bit RLE 多视角构图引导，支持 1:1 模拟相机取景配色、透明度、镜像与旋转，勾选多套合并为单包 .zppose 放入 SD 卡即用。",
      hint_looks: "将导出的 .zplook 复制到 SD 卡 /ZVP/ 目录 → 相机按 C1 或左滑打开滤镜抽屉 → 顶栏 SD 导入",
      hint_poses: "将导出的 .zppose 复制到 SD 卡 /ZVP/POSES/ 目录 → 右缘向内滑动即可秒切姿势与多视角",
      bg_darkroom: "纯净深底",
      bg_scene: "人像场景",
      bg_user: "我的照片",
      ram_fast: "RAM 秒切",
      ram_stream: "流式读取",
      looks_count: (n, tot) => `显示 ${n} / ${tot} 款滤镜`,
      poses_count: (n, tot, views) => `显示 ${n} / ${tot} 套姿势 · 共 ${views} 个视角`,
      pack_looks_stat: (n) => `已选 ${n} / ${ZPLOOK_MAX_LOOKS} 款`,
      pack_poses_stat: (packs, views) => `已选 ${packs} 套 · ${views} / ${ZPPOSE_MAX_ITEMS} 视角`,
      hero_looks_stat: (n) => `${n} 款社区滤镜 · 4 通道实机标定 · 100% 本地 Canvas`,
      hero_poses_stat: (packs, views) => `${packs} 套 / ${views} 视角 · ≤512 KiB 常驻 RAM 秒切 · 零上传`,
    },
    en: {
      hub_looks: "Color Looks",
      hub_poses: "Pose Guides",
      open_inspector: "Inspector / Submit",
      submit_look: "Submit Look",
      submit_pose: "Submit Pose",
      quick_packs: "Starter Packs",
      search_label: "Search",
      search_ph_looks: "Search look name, short code, author, or tags...",
      search_ph_poses: "Search pose pack, category, angle, or author...",
      upload_photo_looks: "Test With My Photo",
      upload_photo_poses: "Load Viewfinder Photo",
      reset_photo: "Reset Backdrop",
      scene_label: "Scene",
      line_color: "Line Color",
      opacity_label: "Opacity",
      backdrop_label: "Backdrop",
      transform_label: "Transform",
      pose_angles: "Multi-Angle Views",
      pose_mirror: "Mirror",
      pose_outline: "Outline",
      pose_grid: "3×3 Grid",
      select_visible: "Select Visible",
      clear_pack: "Clear",
      export_looks: "Export .zplook Pack",
      export_poses: "Export .zppose Pack",
      tag_stock: "Stock",
      split_pos: "Before / After Split (drag directly on canvas)",
      strength_label: "Live Strength",
      download_single: "Download .zplook",
      download_pose_single: "Download .zppose",
      inspector_title: "Local Inspector & Submission Helper",
      inspector_sub: "Drop .zplook, recipe.json, or .zppose to verify CRC32, preview locally, and generate meta.json",
      drop_hint: "Click or drop a .zplook / recipe.json / .zppose file here",
      meta_gen: "Generate Look meta.json",
      pose_meta_gen: "Generate Pose meta.json",
      dl_meta: "Download meta.json",
      dl_recipe: "Download recipe.json",
      go_issue: "Submit Look on GitHub",
      go_pose_issue: "Submit Pose on GitHub",
      empty_result: "No matching items found. Try clearing filters.",
      all: "All",
      orient_all: "All Ratios",
      orient_portrait: "Portrait 3:4",
      orient_landscape: "Landscape 16:9",
      preview_look: "Compare",
      preview_pose: "Viewfinder",
      add_pack: "+ Pack",
      in_pack: "✓ Added",
      hero_looks_title: "Sony ZV-E10 Community Color Looks",
      hero_looks_desc: "Preview looks in-browser with the calibrated 4-channel ZV-E10 hardware pipeline, test on your own photos, and pack up to 64 looks into .zplook.",
      hero_poses_title: "Portrait Pose Line-Art Guides",
      hero_poses_desc: "Compact 2-bit RLE multi-angle pose overlays with 1:1 in-camera viewfinder simulation (colors, opacity, mirror, rotate). Merge multiple packs into one .zppose.",
      hint_looks: "Copy exported .zplook to SD /ZVP/ → Swipe left in camera for Looks Drawer → SD Import",
      hint_poses: "Copy exported .zppose to SD /ZVP/POSES/ → Swipe inward from right edge in camera for instant switching",
      bg_darkroom: "Studio Matte",
      bg_scene: "Portrait",
      bg_user: "My Photo",
      ram_fast: "RAM Fast",
      ram_stream: "Streaming",
      looks_count: (n, tot) => `Showing ${n} of ${tot} looks`,
      poses_count: (n, tot, views) => `Showing ${n} of ${tot} packs · ${views} views`,
      pack_looks_stat: (n) => `${n} / ${ZPLOOK_MAX_LOOKS} looks`,
      pack_poses_stat: (packs, views) => `${packs} packs · ${views} / ${ZPPOSE_MAX_ITEMS} views`,
      hero_looks_stat: (n) => `${n} community looks · 4-Ch hardware model · 100% local Canvas`,
      hero_poses_stat: (packs, views) => `${packs} packs / ${views} views · ≤512 KiB RAM cache · Zero upload`,
    },
  };

  // --- IEEE 802.3 CRC32 ---
  const CRC_TABLE = (() => {
    const t = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
      let c = i;
      for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
      t[i] = c >>> 0;
    }
    return t;
  })();

  function crc32Bytes(u8, start = 0, end = u8.length) {
    let c = 0xffffffff;
    for (let i = start; i < end; i++) c = CRC_TABLE[(c ^ u8[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  }

  function b64ToBytes(b64) {
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  function bytesToB64(u8) {
    let s = "";
    const chunk = 0x8000;
    for (let i = 0; i < u8.length; i += chunk) {
      s += String.fromCharCode(...u8.subarray(i, i + chunk));
    }
    return btoa(s);
  }

  function utf8TruncatePadded(text, maxBytes) {
    const enc = new TextEncoder().encode(text || "");
    const out = new Uint8Array(maxBytes);
    const limit = Math.min(enc.length, maxBytes - 1);
    let len = limit;
    while (len > 0 && (enc[len] & 0xc0) === 0x80) len--;
    out.set(enc.subarray(0, len), 0);
    return out;
  }

  function formatBytes(n) {
    if (n < 1024) return `${n} B`;
    return `${(n / 1024).toFixed(1)} KiB`;
  }

  function triggerDownload(filename, bytesOrText, mime = "application/octet-stream") {
    const blob = new Blob([bytesOrText], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  // --- ZPLOOK01 Client-Side Bundler ---
  function buildZplookBundleBytes(entriesBytes) {
    const count = entriesBytes.length;
    if (count < 1 || count > ZPLOOK_MAX_LOOKS) throw new Error(`Count must be 1..${ZPLOOK_MAX_LOOKS}`);
    const totalLen = ZPLOOK_HEADER_SIZE + count * ZPLOOK_ENTRY_SIZE + 4;
    const out = new Uint8Array(totalLen);
    const dv = new DataView(out.buffer);
    for (let i = 0; i < 8; i++) out[i] = ZPLOOK_MAGIC.charCodeAt(i);
    dv.setUint32(8, ZPLOOK_VERSION, true);
    dv.setUint32(12, count, true);
    dv.setUint32(16, ZPLOOK_ENTRY_SIZE, true);
    dv.setUint32(20, 0, true);
    let off = ZPLOOK_HEADER_SIZE;
    for (const eb of entriesBytes) {
      out.set(eb, off);
      off += ZPLOOK_ENTRY_SIZE;
    }
    dv.setUint32(totalLen - 4, crc32Bytes(out, 0, totalLen - 4), true);
    return out;
  }

  // --- ZPPOS01 Client-Side RLE Decoder & Bundler ---
  function decodePoseRle2Bit(rle) {
    const mask = new Uint8Array(ZPPOSE_MASK_BYTES);
    let pos = 0;
    let outPos = 0;
    while (pos < rle.length) {
      const tag = rle[pos++];
      const op = (tag >>> 6) & 3;
      const arg = tag & 0x3f;
      if (op === 0) {
        const run = arg + 1;
        if (outPos + run > ZPPOSE_MASK_BYTES) throw new Error("RLE short-zero overflow");
        outPos += run;
      } else if (op === 1) {
        if (pos >= rle.length) throw new Error("RLE long-zero truncated");
        const run = ((arg << 8) | rle[pos++]) + 1;
        if (outPos + run > ZPPOSE_MASK_BYTES) throw new Error("RLE long-zero overflow");
        outPos += run;
      } else if (op === 2) {
        if (pos >= rle.length) throw new Error("RLE repeat truncated");
        const val = rle[pos++];
        const run = arg + 2;
        if (outPos + run > ZPPOSE_MASK_BYTES) throw new Error("RLE repeat overflow");
        mask.fill(val, outPos, outPos + run);
        outPos += run;
      } else {
        const run = arg + 1;
        if (pos + run > rle.length || outPos + run > ZPPOSE_MASK_BYTES) throw new Error("RLE literal overflow");
        mask.set(rle.subarray(pos, pos + run), outPos);
        pos += run;
        outPos += run;
      }
    }
    if (outPos !== ZPPOSE_MASK_BYTES) throw new Error(`RLE length mismatch: ${outPos} != ${ZPPOSE_MASK_BYTES}`);
    const pixels = new Uint8Array(ZPPOSE_PIXELS);
    for (let i = 0; i < ZPPOSE_MASK_BYTES; i++) {
      const b = mask[i];
      const base = i * 4;
      pixels[base] = b & 3;
      pixels[base + 1] = (b >>> 2) & 3;
      pixels[base + 2] = (b >>> 4) & 3;
      pixels[base + 3] = (b >>> 6) & 3;
    }
    return pixels;
  }

  function buildZpposeBundleBytes(views) {
    if (views.length < 1 || views.length > ZPPOSE_MAX_ITEMS) {
      throw new Error(`Pose count must be 1..${ZPPOSE_MAX_ITEMS}`);
    }
    const sorted = [...views].sort((a, b) => {
      const ga = (a.group || a.name).toLowerCase();
      const gb = (b.group || b.name).toLowerCase();
      if (ga !== gb) return ga < gb ? -1 : 1;
      const ra = ANGLE_RANK[a.angle ?? 0] ?? 6;
      const rb = ANGLE_RANK[b.angle ?? 0] ?? 6;
      if (ra !== rb) return ra - rb;
      return a.name.toLowerCase() < b.name.toLowerCase() ? -1 : 1;
    });

    const payloadStart = ZPPOSE_HEADER_SIZE + sorted.length * ZPPOSE_ENTRY_SIZE;
    let payloadTotal = 0;
    const chunks = sorted.map((v) => {
      const rle = v.rleBytes || b64ToBytes(v.rle_b64);
      payloadTotal += rle.length;
      return { v, rle };
    });

    const out = new Uint8Array(payloadStart + payloadTotal);
    const dv = new DataView(out.buffer);
    for (let i = 0; i < 8; i++) out[i] = ZPPOSE_MAGIC.charCodeAt(i);
    dv.setUint32(8, ZPPOSE_VERSION, true);
    dv.setUint16(12, sorted.length, true);
    dv.setUint16(14, ZPPOSE_W, true);
    dv.setUint16(16, ZPPOSE_H, true);
    dv.setUint16(18, 0, true);
    dv.setUint32(20, 0, true);
    dv.setUint32(24, 0, true);
    dv.setUint32(28, crc32Bytes(out, 0, 28), true);

    let dataOff = payloadStart;
    for (let i = 0; i < chunks.length; i++) {
      const { v, rle } = chunks[i];
      const eOff = ZPPOSE_HEADER_SIZE + i * ZPPOSE_ENTRY_SIZE;
      out.set(utf8TruncatePadded(v.name, 32), eOff);
      out[eOff + 32] = (v.category ?? 5) & 0xff;
      out[eOff + 33] = (v.flags ?? 0) & 0xff;
      out[eOff + 34] = (v.angle ?? 0) & 0xff;
      out[eOff + 35] = 0;
      dv.setUint32(eOff + 36, dataOff, true);
      dv.setUint32(eOff + 40, rle.length, true);
      dv.setUint32(eOff + 44, crc32Bytes(rle, 0, rle.length), true);
      out.set(rle, dataOff);
      dataOff += rle.length;
    }
    return out;
  }

  function parseZpposeBundle(buf) {
    if (buf.length < ZPPOSE_HEADER_SIZE) throw new Error("文件小于 32B Header");
    const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
    const magic = String.fromCharCode(...buf.subarray(0, 8));
    if (magic !== ZPPOSE_MAGIC) throw new Error("无效 ZPPOS01 文件头");
    const ver = dv.getUint32(8, true);
    const count = dv.getUint16(12, true);
    const w = dv.getUint16(14, true);
    const h = dv.getUint16(16, true);
    const hcrc = dv.getUint32(28, true);
    if (ver !== ZPPOSE_VERSION || w !== ZPPOSE_W || h !== ZPPOSE_H || count < 1 || count > ZPPOSE_MAX_ITEMS) {
      throw new Error(`头参数非法 (ver=${ver}, ${w}x${h}, count=${count})`);
    }
    if (crc32Bytes(buf, 0, 28) !== hcrc) throw new Error("Header CRC32 校验失败");
    const tblEnd = ZPPOSE_HEADER_SIZE + count * ZPPOSE_ENTRY_SIZE;
    if (buf.length < tblEnd) throw new Error("索引表截断");
    const td = new TextDecoder("utf-8");
    const views = [];
    for (let i = 0; i < count; i++) {
      const eOff = ZPPOSE_HEADER_SIZE + i * ZPPOSE_ENTRY_SIZE;
      const ns = buf.subarray(eOff, eOff + 32);
      const nul = ns.indexOf(0);
      const name = td.decode(ns.subarray(0, nul >= 0 ? nul : 32));
      const category = buf[eOff + 32];
      const flags = buf[eOff + 33];
      const angle = buf[eOff + 34];
      const dOff = dv.getUint32(eOff + 36, true);
      const dLen = dv.getUint32(eOff + 40, true);
      const dCrc = dv.getUint32(eOff + 44, true);
      if (dOff < tblEnd || dOff + dLen > buf.length || dLen === 0) throw new Error(`条目 #${i} 越界`);
      const rleBytes = buf.slice(dOff, dOff + dLen);
      if (crc32Bytes(rleBytes, 0, rleBytes.length) !== dCrc) throw new Error(`条目 #${i} CRC32 失败`);
      decodePoseRle2Bit(rleBytes); // verify RLE stream integrity
      const angInfo = ANGLE_NAMES[angle] || ANGLE_NAMES[0];
      views.push({
        index: i,
        name,
        group: name,
        category,
        flags,
        angle,
        angle_zh: angInfo.zh,
        angle_en: angInfo.en,
        portrait_src: Boolean(flags & ZPPOSE_FLAG_PORTRAIT),
        data_len: dLen,
        rleBytes,
        rle_b64: bytesToB64(rleBytes),
      });
    }
    return views;
  }

  // --- Calibrated ZV-E10 4-Channel Forward Renderer ---
  class BrowserForwardEngine {
    constructor(calib) {
      const sr = calib.stock_reference;
      const cm = calib.channel_models;
      this.ecX1 = this.buildEcX(sr.ec_seg_start, sr.ec_seg_width, sr.ec_sub1_exps);
      this.ecY1Stock = new Float64Array([0, ...sr.ec_sub1_y96]);
      this.sub0Exps = sr.ec_sub0_exps;
      this.sub1Exps = sr.ec_sub1_exps;
      this.perm = sr.lut3d_perm;

      const t = cm.matrix_3x3.space_transform_t || [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
      this.tMat = t;
      this.tMatInv = this.inv3(t);
      const mStk = [
        [sr.matrix_q10_6500k[0] / 1024, sr.matrix_q10_6500k[1] / 1024, sr.matrix_q10_6500k[2] / 1024],
        [sr.matrix_q10_6500k[3] / 1024, sr.matrix_q10_6500k[4] / 1024, sr.matrix_q10_6500k[5] / 1024],
        [sr.matrix_q10_6500k[6] / 1024, sr.matrix_q10_6500k[7] / 1024, sr.matrix_q10_6500k[8] / 1024],
      ];
      this.stockMatInv = this.inv3(mStk);

      this.stockCoef8 = sr.coef8_6500k;
      const c8m = cm.coef_8;
      this.sCb2Cr = c8m.cross_denom_cb2cr;
      this.sCr2Cb = c8m.cross_denom_cr2cb;
      const cam = c8m.cross_axis_map || {};
      this.crPosIdx = cam.cr_pos_to_cb_idx ?? 0;
      this.cbNegIdx = cam.cb_neg_to_cr_idx ?? 1;
      this.crNegIdx = cam.cr_neg_to_cb_idx ?? 2;
      this.cbPosIdx = cam.cb_pos_to_cr_idx ?? 3;
      this.cr2cbSign = cam.cr_pos_to_cb_sign ?? 1;
      this.cb2crSign = cam.cb_pos_to_cr_sign ?? 1;

      const lm = cm.lut3d_5x9x9;
      this.gridScale = lm.grid_scale ?? 4.0;
      this.cScale = lm.c_scale ?? 0.75;
      this.yShift = lm.y_axis_shift ?? 0.0;
      this.scaleY = lm.scale_y_with_shift ?? lm.scale_y ?? 1.0;
      this.scaleCb = lm.scale_cb ?? 0.75;
      this.scaleCr = lm.scale_cr ?? 0.75;
      this.nlActive = lm.nl_mode === "nl_both" && sr.lut3d_nl_fwd_129 && sr.lut3d_nl_inv_513;
      if (this.nlActive) {
        const fwd = sr.lut3d_nl_fwd_129;
        const inv = sr.lut3d_nl_inv_513;
        this.fwdSym = new Float64Array(fwd.length * 2 - 1);
        for (let i = 1; i < fwd.length; i++) this.fwdSym[fwd.length - 1 - i] = -fwd[i];
        for (let i = 0; i < fwd.length; i++) this.fwdSym[fwd.length - 1 + i] = fwd[i];
        this.invSym = new Float64Array(inv.length * 2 - 1);
        for (let i = 1; i < inv.length; i++) this.invSym[inv.length - 1 - i] = -inv[i];
        for (let i = 0; i < inv.length; i++) this.invSym[inv.length - 1 + i] = inv[i];
      }
    }

    buildEcX(segStart, segWidth, exps) {
      const xs = [0];
      for (let s = 0; s < 9; s++) {
        const ns = 1 << exps[s];
        const step = segWidth[s] / ns;
        for (let j = 1; j <= ns; j++) xs.push(segStart[s] + j * step);
      }
      return new Float64Array(xs);
    }

    inv3(m) {
      const [[a, b, c], [d, e, f], [g, h, i]] = m;
      const A = e * i - f * h, B = -(d * i - f * g), C = d * h - e * g;
      const D = -(b * i - c * h), E = a * i - c * g, F = -(a * h - b * g);
      const G = b * f - c * e, H = -(a * f - c * d), I = a * e - b * d;
      const det = a * A + b * B + c * C || 1;
      return [[A / det, D / det, G / det], [B / det, E / det, H / det], [C / det, F / det, I / det]];
    }

    mul3(A, B) {
      const out = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 3; c++) out[r][c] = A[r][0] * B[0][c] + A[r][1] * B[1][c] + A[r][2] * B[2][c];
      }
      return out;
    }

    interpMono(v, xs, ys) {
      const n = xs.length;
      if (v <= ys[0]) return xs[0];
      if (v >= ys[n - 1]) return xs[n - 1];
      let lo = 0, hi = n - 2;
      while (lo <= hi) {
        const mid = (lo + hi) >> 1;
        if (ys[mid] <= v && v <= ys[mid + 1]) {
          const den = ys[mid + 1] - ys[mid] || 1e-6;
          return xs[mid] + ((v - ys[mid]) / den) * (xs[mid + 1] - xs[mid]);
        }
        if (v < ys[mid]) hi = mid - 1;
        else lo = mid + 1;
      }
      return xs[n - 1];
    }

    interpSym(val, tbl, half) {
      const idxF = Math.max(0, Math.min(2 * half, val + half));
      const i0 = Math.max(0, Math.min(2 * half - 1, Math.floor(idxF)));
      return tbl[i0] + (idxF - i0) * (tbl[i0 + 1] - tbl[i0]);
    }

    precomputePreEc(imageData) {
      const src = imageData.data;
      const n = imageData.width * imageData.height;
      const pre = new Float32Array(n * 3);
      const c = this.stockCoef8;
      const invQuad = [];
      for (const scb of [1, -1]) {
        for (const scr of [1, -1]) {
          const kCb2Cr = this.cb2crSign * c[scb > 0 ? this.cbPosIdx : this.cbNegIdx] / this.sCb2Cr;
          const kCr2Cb = this.cr2cbSign * c[scr > 0 ? this.crPosIdx : this.crNegIdx] / this.sCr2Cb;
          const det = 1 - kCr2Cb * kCb2Cr || 1;
          invQuad.push({ scb, scr, m00: 1 / det, m01: -kCr2Cb / det, m10: -kCb2Cr / det, m11: 1 / det });
        }
      }
      for (let p = 0; p < n; p++) {
        const r = src[p * 4], g = src[p * 4 + 1], b = src[p * 4 + 2];
        const y = 0.299 * r + 0.587 * g + 0.114 * b;
        const cbO = -0.168736 * r - 0.331264 * g + 0.5 * b;
        const crO = 0.5 * r - 0.418688 * g - 0.081312 * b;
        const gCrO = crO >= 0 ? c[4] / 64 : c[6] / 64;
        const gCbO = cbO < 0 ? c[5] / 64 : c[7] / 64;
        const cbM = cbO / Math.max(gCbO, 1e-6);
        const crM = crO / Math.max(gCrO, 1e-6);
        let cbI = 0, crI = 0;
        for (const q of invQuad) {
          const s0 = q.m00 * cbM + q.m01 * crM;
          const s1 = q.m10 * cbM + q.m11 * crM;
          if ((q.scb > 0 ? s0 >= -1e-5 : s0 < 1e-5) && (q.scr > 0 ? s1 >= -1e-5 : s1 < 1e-5)) {
            cbI = s0; crI = s1; break;
          }
        }
        const rr = Math.max(0, Math.min(255, y + 1.402 * crI));
        const gg = Math.max(0, Math.min(255, y - 0.344136 * cbI - 0.714136 * crI));
        const bb = Math.max(0, Math.min(255, y + 1.772 * cbI));
        pre[p * 3] = this.interpMono((rr / 255) * 65500, this.ecX1, this.ecY1Stock);
        pre[p * 3 + 1] = this.interpMono((gg / 255) * 65500, this.ecX1, this.ecY1Stock);
        pre[p * 3 + 2] = this.interpMono((bb / 255) * 65500, this.ecX1, this.ecY1Stock);
      }
      return pre;
    }

    renderImageData(srcImageData, preEcLin, pp, strengthPct = 100) {
      const out = new ImageData(srcImageData.width, srcImageData.height);
      const dst = out.data;
      const src = srcImageData.data;
      const n = srcImageData.width * srcImageData.height;
      const mCmd = [
        [pp.photo_mat[0] / 1024, pp.photo_mat[1] / 1024, pp.photo_mat[2] / 1024],
        [pp.photo_mat[3] / 1024, pp.photo_mat[4] / 1024, pp.photo_mat[5] / 1024],
        [pp.photo_mat[6] / 1024, pp.photo_mat[7] / 1024, pp.photo_mat[8] / 1024],
      ];
      const mRel = pp.matrix_mul ? mCmd : this.mul3(mCmd, this.stockMatInv);
      const mEff = this.mul3(this.mul3(this.tMat, mRel), this.tMatInv);
      const y1Nodes = new Float64Array([0, ...pp.sub1_y96]);
      const maxX = this.ecX1[this.ecX1.length - 1];
      const c = pp.photo_coef;
      const lut = pp.lut_grid;
      const blend = strengthPct / 100.0;

      for (let p = 0; p < n; p++) {
        const x0 = preEcLin[p * 3], x1 = preEcLin[p * 3 + 1], x2 = preEcLin[p * 3 + 2];
        const xm0 = Math.max(0, Math.min(maxX, mEff[0][0] * x0 + mEff[0][1] * x1 + mEff[0][2] * x2));
        const xm1 = Math.max(0, Math.min(maxX, mEff[1][0] * x0 + mEff[1][1] * x1 + mEff[1][2] * x2));
        const xm2 = Math.max(0, Math.min(maxX, mEff[2][0] * x0 + mEff[2][1] * x1 + mEff[2][2] * x2));

        const rE = (this.interpMono(xm0, y1Nodes, this.ecX1) / 65500) * 255;
        const gE = (this.interpMono(xm1, y1Nodes, this.ecX1) / 65500) * 255;
        const bE = (this.interpMono(xm2, y1Nodes, this.ecX1) / 65500) * 255;

        let y = 0.299 * rE + 0.587 * gE + 0.114 * bE;
        let cb = -0.168736 * rE - 0.331264 * gE + 0.5 * bE;
        let cr = 0.5 * rE - 0.418688 * gE - 0.081312 * bE;

        if (pp.ch_coef8) {
          const cCb2Cr = this.cb2crSign * c[cb >= 0 ? this.cbPosIdx : this.cbNegIdx] / this.sCb2Cr;
          const cCr2Cb = this.cr2cbSign * c[cr >= 0 ? this.crPosIdx : this.crNegIdx] / this.sCr2Cb;
          const crM = cr + cCb2Cr * cb;
          const cbM = cb + cCr2Cb * cr;
          cb = (cbM < 0 ? c[5] / 64 : c[7] / 64) * cbM;
          cr = (crM >= 0 ? c[4] / 64 : c[6] / 64) * crM;
        }

        if (pp.ch_lut3d) {
          const ys = y + this.yShift;
          const cbC = this.nlActive ? this.interpSym(cb * this.gridScale, this.invSym, 512) : cb;
          const crC = this.nlActive ? this.interpSym(cr * this.gridScale, this.invSym, 512) : cr;
          const fy = Math.max(0, Math.min(1, ys / 256)) * 4;
          const fcb = Math.max(0, Math.min(1, (cbC + 128) / 256)) * 8;
          const fcr = Math.max(0, Math.min(1, (crC + 128) / 256)) * 8;
          const iy0 = Math.min(3, Math.floor(fy));
          const icb0 = Math.min(7, Math.floor(fcb));
          const icr0 = Math.min(7, Math.floor(fcr));
          const wy = fy - iy0, wcb = fcb - icb0, wcr = fcr - icr0;
          const idx = (yI, cbI, crI) => (yI * 81 + cbI * 9 + crI) * 3;
          const i000 = idx(iy0, icb0, icr0), i001 = idx(iy0, icb0, icr0 + 1);
          const i010 = idx(iy0, icb0 + 1, icr0), i011 = idx(iy0, icb0 + 1, icr0 + 1);
          const i100 = idx(iy0 + 1, icb0, icr0), i101 = idx(iy0 + 1, icb0, icr0 + 1);
          const i110 = idx(iy0 + 1, icb0 + 1, icr0), i111 = idx(iy0 + 1, icb0 + 1, icr0 + 1);
          const dlt = [0, 0, 0];
          for (let k = 0; k < 3; k++) {
            const c00 = lut[i000 + k] * (1 - wcr) + lut[i001 + k] * wcr;
            const c01 = lut[i010 + k] * (1 - wcr) + lut[i011 + k] * wcr;
            const c10 = lut[i100 + k] * (1 - wcr) + lut[i101 + k] * wcr;
            const c11 = lut[i110 + k] * (1 - wcr) + lut[i111 + k] * wcr;
            dlt[k] = (c00 * (1 - wcb) + c01 * wcb) * (1 - wy) + (c10 * (1 - wcb) + c11 * wcb) * wy;
          }
          if (this.nlActive) {
            y = Math.max(0, Math.min(255, ys + dlt[0]));
            cb = this.interpSym(cbC + dlt[1] * this.cScale, this.fwdSym, 128) / this.gridScale;
            cr = this.interpSym(crC + dlt[2] * this.cScale, this.fwdSym, 128) / this.gridScale;
          } else {
            y += dlt[0] * this.scaleY;
            cb += dlt[1] * this.scaleCb;
            cr += dlt[2] * this.scaleCr;
          }
        }

        const rOut = Math.max(0, Math.min(255, y + 1.402 * cr));
        const gOut = Math.max(0, Math.min(255, y - 0.344136 * cb - 0.714136 * cr));
        const bOut = Math.max(0, Math.min(255, y + 1.772 * cb));
        dst[p * 4] = Math.max(0, Math.min(255, Math.round(src[p * 4] + (rOut - src[p * 4]) * blend)));
        dst[p * 4 + 1] = Math.max(0, Math.min(255, Math.round(src[p * 4 + 1] + (gOut - src[p * 4 + 1]) * blend)));
        dst[p * 4 + 2] = Math.max(0, Math.min(255, Math.round(src[p * 4 + 2] + (bOut - src[p * 4 + 2]) * blend)));
        dst[p * 4 + 3] = 255;
      }
      return out;
    }
  }

  // --- Pose Mask Canvas Renderer (1:1 matches ZVE10-Plugin dual-layer rendering) ---
  const posePixelCache = new Map();

  function getDecodedPosePixels(view) {
    const key = view.rle_b64 || `${view.name}:${view.data_len}`;
    if (posePixelCache.has(key)) return posePixelCache.get(key);
    const rle = view.rleBytes || b64ToBytes(view.rle_b64);
    const pix = decodePoseRle2Bit(rle);
    posePixelCache.set(key, pix);
    return pix;
  }

  function renderPoseMaskToCanvas(canvas, view, opts) {
    const pixels = getDecodedPosePixels(view);
    const rotSteps = ((opts.rotSteps ?? (view.portrait_src ? 3 : 0)) % 4 + 4) % 4;
    const swapWH = rotSteps % 2 === 1;
    const cw = swapWH ? ZPPOSE_H : ZPPOSE_W;
    const ch = swapWH ? ZPPOSE_W : ZPPOSE_H;
    canvas.width = cw;
    canvas.height = ch;

    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, cw, ch);

    // 1. Optional backdrop image
    if (opts.backdropImg) {
      const im = opts.backdropImg;
      const scale = Math.max(cw / im.width, ch / im.height);
      const dw = im.width * scale;
      const dh = im.height * scale;
      ctx.save();
      ctx.globalAlpha = opts.backdropAlpha ?? 0.78;
      ctx.drawImage(im, (cw - dw) / 2, (ch - dh) / 2, dw, dh);
      ctx.restore();
    } else {
      const grad = ctx.createRadialGradient(cw * 0.5, ch * 0.42, 20, cw * 0.5, ch * 0.5, Math.max(cw, ch) * 0.72);
      grad.addColorStop(0, "#1e2636");
      grad.addColorStop(1, "#11151d");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, cw, ch);
    }

    // 2. Optional Rule-of-Thirds viewfinder grid
    if (opts.showGrid) {
      ctx.save();
      ctx.strokeStyle = "rgba(255, 255, 255, 0.10)";
      ctx.lineWidth = 1;
      for (let i = 1; i <= 2; i++) {
        ctx.beginPath();
        ctx.moveTo(Math.round((cw * i) / 3) + 0.5, 0);
        ctx.lineTo(Math.round((cw * i) / 3) + 0.5, ch);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, Math.round((ch * i) / 3) + 0.5);
        ctx.lineTo(cw, Math.round((ch * i) / 3) + 0.5);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 3. Build 640x480 RGBA overlay offscreen
    const off = document.createElement("canvas");
    off.width = ZPPOSE_W;
    off.height = ZPPOSE_H;
    const octx = off.getContext("2d");
    const imgData = octx.createImageData(ZPPOSE_W, ZPPOSE_H);
    const d = imgData.data;

    const col = POSE_COLORS.find((c) => c.id === opts.colorId) || POSE_COLORS[0];
    const [r, g, b] = col.rgb;
    const aFactor = (opts.alphaPct ?? 85) / 100;
    const aCore = Math.round(255 * aFactor);
    const aDetail = Math.round(148 * aFactor);
    const aOutline = opts.outline === false ? 0 : Math.round(165 * aFactor);

    for (let i = 0; i < ZPPOSE_PIXELS; i++) {
      const v = pixels[i];
      if (v === 0) continue;
      const o = i * 4;
      if (v === 2) {
        d[o] = r; d[o + 1] = g; d[o + 2] = b; d[o + 3] = aCore;
      } else if (v === 3) {
        d[o] = r; d[o + 1] = g; d[o + 2] = b; d[o + 3] = aDetail;
      } else if (aOutline > 0) {
        d[o] = 0; d[o + 1] = 0; d[o + 2] = 0; d[o + 3] = aOutline;
      }
    }
    octx.putImageData(imgData, 0, 0);

    // 4. Apply rotation & horizontal mirror
    ctx.save();
    ctx.translate(cw / 2, ch / 2);
    if (opts.mirror) ctx.scale(-1, 1);
    if (rotSteps !== 0) ctx.rotate((rotSteps * Math.PI) / 2);
    ctx.drawImage(off, -ZPPOSE_W / 2, -ZPPOSE_H / 2);
    ctx.restore();
  }

  // --- App State ---
  const state = {
    lang: "zh",
    theme: "light",
    activeHub: "looks", // "looks" | "poses"
    catalog: null,
    posesCatalog: null,
    engine: null,

    // Filters
    search: "",
    activeLookCategory: "ALL",
    activePoseCategory: "ALL",
    activePoseOrient: "ALL",
    activeScene: "landscape",
    cardPoseColor: "white",

    // Packager selections
    selectedLookIds: [],
    selectedPoseIds: [],

    // Media / Preview caches
    userPhoto: null, // { width, height, imageData, preEcLin, imgEl }
    sampleCache: {},
    sampleImgCache: {},

    // Active dialogs
    activeLook: null,
    activePose: null,
    activePoseViewIdx: 0,
    poseSim: {
      colorId: "white",
      alphaPct: 85,
      backdrop: "darkroom", // "darkroom" | "scene" | "user"
      mirror: false,
      rotSteps: 0,
      outline: true,
      showGrid: true,
    },

    // Inspector
    inspectorRecipe: null,
    inspectorPoseViews: null,
  };

  function setupLightDismissFallback(dialog) {
    if (!("closedBy" in HTMLDialogElement.prototype)) {
      dialog.addEventListener("click", (event) => {
        if (event.target !== dialog) return;
        const rect = dialog.getBoundingClientRect();
        const inside =
          rect.top <= event.clientY &&
          event.clientY <= rect.top + rect.height &&
          rect.left <= event.clientX &&
          event.clientX <= rect.left + rect.width;
        if (!inside) dialog.close();
      });
    }
  }

  function applyTheme(theme) {
    state.theme = theme;
    document.documentElement.setAttribute("data-theme", theme);
    document.getElementById("iconSun").hidden = theme === "light";
    document.getElementById("iconMoon").hidden = theme === "dark";
    try { localStorage.setItem("zvp_share_theme_v2", theme); } catch {}
  }

  function dict() {
    return I18N[state.lang];
  }

  function applyI18n() {
    const d = dict();
    document.querySelectorAll("[data-i18n]").forEach((el) => {
      const k = el.dataset.i18n;
      if (typeof d[k] === "string") el.textContent = d[k];
    });
    document.getElementById("btnLangToggle").textContent = state.lang === "zh" ? "EN" : "中文";
    renderAll();
  }

  function switchHub(hub, updateHash = true) {
    state.activeHub = hub === "poses" ? "poses" : "looks";
    state.search = "";
    document.getElementById("searchInput").value = "";
    if (updateHash) {
      history.replaceState(null, "", `#${state.activeHub}`);
    }
    document.getElementById("tabLooks").classList.toggle("active", state.activeHub === "looks");
    document.getElementById("tabLooks").setAttribute("aria-selected", String(state.activeHub === "looks"));
    document.getElementById("tabPoses").classList.toggle("active", state.activeHub === "poses");
    document.getElementById("tabPoses").setAttribute("aria-selected", String(state.activeHub === "poses"));
    renderAll();
  }

  // --- Filtering ---
  function getFilteredLooks() {
    if (!state.catalog) return [];
    const q = state.search.trim().toLowerCase();
    return state.catalog.looks.filter((lk) => {
      if (state.activeLookCategory !== "ALL" && lk.category !== state.activeLookCategory) return false;
      if (!q) return true;
      const hay = `${lk.id} ${lk.name} ${lk.short} ${lk.author} ${lk.category} ${lk.description || ""} ${(lk.tags || []).join(" ")}`.toLowerCase();
      return hay.includes(q);
    });
  }

  function getFilteredPoses() {
    if (!state.posesCatalog) return [];
    const q = state.search.trim().toLowerCase();
    return state.posesCatalog.poses.filter((pk) => {
      if (state.activePoseCategory !== "ALL" && pk.category !== state.activePoseCategory) return false;
      if (state.activePoseOrient !== "ALL" && pk.orientation !== state.activePoseOrient) return false;
      if (!q) return true;
      const viewsTxt = (pk.views || []).map((v) => `${v.name} ${v.angle_zh} ${v.angle_en}`).join(" ");
      const hay = `${pk.id} ${pk.name} ${pk.name_en} ${pk.category} ${pk.category_zh} ${pk.author} ${pk.description} ${viewsTxt} ${(pk.tags || []).join(" ")}`.toLowerCase();
      return hay.includes(q);
    });
  }

  // --- Hero & Controls Rendering ---
  function renderHeroAndToolbar() {
    const d = dict();
    const isLooks = state.activeHub === "looks";

    document.getElementById("hubLooksCount").textContent = String(state.catalog?.count ?? 0);
    document.getElementById("hubPosesCount").textContent = String(state.posesCatalog?.count ?? 0);

    document.getElementById("heroFormatChip").textContent = isLooks ? "ZPLOOK01" : "ZPPOS01";
    document.getElementById("heroTitle").textContent = isLooks ? d.hero_looks_title : d.hero_poses_title;
    document.getElementById("heroSubtitle").textContent = isLooks ? d.hero_looks_desc : d.hero_poses_desc;
    document.getElementById("heroTelemetry").textContent = isLooks
      ? d.hero_looks_stat(state.catalog?.count ?? 0)
      : d.hero_poses_stat(state.posesCatalog?.count ?? 0, state.posesCatalog?.total_views ?? 0);

    document.getElementById("btnSubmitTop").href = isLooks ? ISSUE_LOOK_URL : ISSUE_POSE_URL;
    document.getElementById("submitTopText").textContent = isLooks ? d.submit_look : d.submit_pose;
    document.getElementById("searchInput").placeholder = isLooks ? d.search_ph_looks : d.search_ph_poses;
    document.getElementById("uploadPhotoLabel").textContent = isLooks ? d.upload_photo_looks : d.upload_photo_poses;
    document.getElementById("catalogHint").textContent = isLooks ? d.hint_looks : d.hint_poses;

    document.getElementById("looksSceneBar").hidden = !isLooks;
    document.getElementById("posesControlBar").hidden = isLooks;

    // Starter Bundles
    const bWrap = document.getElementById("starterBundles");
    bWrap.replaceChildren();
    const bundles = isLooks ? (state.catalog?.bundles || []) : (state.posesCatalog?.bundles || []);
    for (const b of bundles) {
      const a = document.createElement("a");
      a.className = "pill pill-dl";
      a.href = b.file;
      a.download = b.file.split("/").pop();
      const label = state.lang === "zh" ? b.name : b.name_en;
      const meta = isLooks ? `${b.count}` : `${b.count} · ${formatBytes(b.bytes)}`;
      a.textContent = `↓ ${label} (${meta})`;
      bWrap.appendChild(a);
    }

    // Categories
    const catWrap = document.getElementById("categoryPills");
    catWrap.replaceChildren();
    if (isLooks && state.catalog) {
      const cats = ["ALL", ...new Set(state.catalog.looks.map((l) => l.category))];
      for (const c of cats) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "pill" + (state.activeLookCategory === c ? " active" : "");
        btn.textContent = c === "ALL" ? d.all : c;
        btn.onclick = () => {
          state.activeLookCategory = c;
          renderHeroAndToolbar();
          renderGrid();
        };
        catWrap.appendChild(btn);
      }
      renderScenePills(document.getElementById("scenePills"), false);
    } else if (!isLooks && state.posesCatalog) {
      const cats = ["ALL", ...new Set(state.posesCatalog.poses.map((p) => p.category))];
      for (const c of cats) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "pill" + (state.activePoseCategory === c ? " active" : "");
        btn.textContent = c === "ALL" ? d.all : (state.lang === "zh" ? (POSE_CAT_ZH[c] || c) : c);
        btn.onclick = () => {
          state.activePoseCategory = c;
          renderHeroAndToolbar();
          renderGrid();
        };
        catWrap.appendChild(btn);
      }
      renderPoseToolbarControls();
    }
  }

  function renderPoseToolbarControls() {
    const d = dict();
    const oWrap = document.getElementById("orientPills");
    oWrap.replaceChildren();
    for (const [val, lbl] of [["ALL", d.orient_all], ["portrait", d.orient_portrait], ["landscape", d.orient_landscape]]) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "pill" + (state.activePoseOrient === val ? " active" : "");
      btn.textContent = lbl;
      btn.onclick = () => {
        state.activePoseOrient = val;
        renderPoseToolbarControls();
        renderGrid();
      };
      oWrap.appendChild(btn);
    }

    const sWrap = document.getElementById("cardColorSwatches");
    sWrap.replaceChildren();
    for (const c of POSE_COLORS) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "swatch-btn" + (state.cardPoseColor === c.id ? " active" : "");
      btn.style.background = c.hex;
      btn.title = state.lang === "zh" ? c.zh : c.en;
      btn.setAttribute("aria-label", btn.title);
      btn.onclick = () => {
        state.cardPoseColor = c.id;
        renderPoseToolbarControls();
        renderGrid();
      };
      sWrap.appendChild(btn);
    }
  }

  function renderScenePills(container, inDialog) {
    if (!container || !state.catalog) return;
    container.replaceChildren();
    for (const sc of state.catalog.samples || []) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "pill" + (!state.userPhoto && state.activeScene === sc.id ? " active" : "");
      btn.textContent = state.lang === "zh" ? sc.name : sc.name_en;
      btn.onclick = async () => {
        state.userPhoto = null;
        document.getElementById("userPhotoInput").value = "";
        document.getElementById("btnResetPhoto").hidden = true;
        state.activeScene = sc.id;
        renderScenePills(document.getElementById("scenePills"), false);
        renderScenePills(document.getElementById("dialogScenePills"), true);
        renderGrid();
        if (inDialog) {
          await ensureSampleLoaded(sc.id);
          drawPreviewCanvases();
        }
      };
      container.appendChild(btn);
    }
  }

  // --- Packager Selection Logic ---
  function toggleSelectLook(lookId) {
    const idx = state.selectedLookIds.indexOf(lookId);
    if (idx >= 0) state.selectedLookIds.splice(idx, 1);
    else if (state.selectedLookIds.length < ZPLOOK_MAX_LOOKS) state.selectedLookIds.push(lookId);
    else alert(`单包上限 ${ZPLOOK_MAX_LOOKS} 款`);
    renderPackBar();
    renderGrid();
  }

  function getSelectedPoseViews() {
    if (!state.posesCatalog) return [];
    const views = [];
    for (const id of state.selectedPoseIds) {
      const pk = state.posesCatalog.poses.find((p) => p.id === id);
      if (pk) views.push(...pk.views);
    }
    return views;
  }

  function estimatePoseBundleBytes(views) {
    if (!views.length) return 0;
    let sum = ZPPOSE_HEADER_SIZE + views.length * ZPPOSE_ENTRY_SIZE;
    for (const v of views) sum += v.data_len || 0;
    return sum;
  }

  function toggleSelectPose(poseId) {
    const idx = state.selectedPoseIds.indexOf(poseId);
    if (idx >= 0) {
      state.selectedPoseIds.splice(idx, 1);
    } else {
      const pk = state.posesCatalog?.poses.find((p) => p.id === poseId);
      if (!pk) return;
      const curViews = getSelectedPoseViews().length;
      if (curViews + pk.view_count > ZPPOSE_MAX_ITEMS) {
        alert(`单包视角上限 ${ZPPOSE_MAX_ITEMS}（当前 ${curViews}）`);
        return;
      }
      state.selectedPoseIds.push(poseId);
    }
    renderPackBar();
    renderGrid();
  }

  function renderPackBar() {
    const d = dict();
    const isLooks = state.activeHub === "looks";
    const counter = document.getElementById("packCounter");
    const sizeBadge = document.getElementById("packSizeBadge");
    const chips = document.getElementById("packChips");
    const btnExport = document.getElementById("btnExportPack");
    const btnExportLabel = document.getElementById("btnExportLabel");
    chips.replaceChildren();

    if (isLooks) {
      counter.textContent = d.pack_looks_stat(state.selectedLookIds.length);
      sizeBadge.hidden = true;
      btnExportLabel.textContent = d.export_looks;
      btnExport.disabled = state.selectedLookIds.length === 0;
      for (const id of state.selectedLookIds) {
        const lk = state.catalog?.looks.find((x) => x.id === id);
        if (!lk) continue;
        const ch = document.createElement("button");
        ch.type = "button";
        ch.className = "chip";
        ch.textContent = `${lk.name} ×`;
        ch.onclick = () => toggleSelectLook(id);
        chips.appendChild(ch);
      }
    } else {
      const views = getSelectedPoseViews();
      const estBytes = estimatePoseBundleBytes(views);
      counter.textContent = d.pack_poses_stat(state.selectedPoseIds.length, views.length);
      btnExportLabel.textContent = d.export_poses;
      btnExport.disabled = state.selectedPoseIds.length === 0;
      if (estBytes > 0) {
        sizeBadge.hidden = false;
        const fast = estBytes <= ZPPOSE_RAM_LIMIT;
        sizeBadge.className = "pack-size-badge mono" + (fast ? "" : " is-warn");
        sizeBadge.textContent = `${formatBytes(estBytes)} / 512 KiB · ${fast ? d.ram_fast : d.ram_stream}`;
      } else {
        sizeBadge.hidden = true;
      }
      for (const id of state.selectedPoseIds) {
        const pk = state.posesCatalog?.poses.find((x) => x.id === id);
        if (!pk) continue;
        const ch = document.createElement("button");
        ch.type = "button";
        ch.className = "chip";
        ch.textContent = `${state.lang === "zh" ? pk.name : pk.name_en} ×`;
        ch.onclick = () => toggleSelectPose(id);
        chips.appendChild(ch);
      }
    }
  }

  // --- Card Grid Rendering ---
  function renderGrid() {
    const grid = document.getElementById("catalogGrid");
    const emptyEl = document.getElementById("emptyState");
    grid.replaceChildren();
    if (state.activeHub === "looks") renderLooksGrid(grid, emptyEl);
    else renderPosesGrid(grid, emptyEl);
  }

  function renderLooksGrid(grid, emptyEl) {
    if (!state.catalog) return;
    const d = dict();
    const list = getFilteredLooks();
    document.getElementById("catalogCount").textContent = d.looks_count(list.length, state.catalog.looks.length);
    emptyEl.hidden = list.length > 0;

    for (const lk of list) {
      const selected = state.selectedLookIds.includes(lk.id);
      const card = document.createElement("article");
      card.className = "media-card" + (selected ? " is-selected" : "");

      const thumbWrap = document.createElement("div");
      thumbWrap.className = "thumb-wrap";
      thumbWrap.onclick = () => openLookPreview(lk);

      if (state.userPhoto && state.engine) {
        const cvs = document.createElement("canvas");
        cvs.width = state.userPhoto.width;
        cvs.height = state.userPhoto.height;
        cvs.getContext("2d").putImageData(
          state.engine.renderImageData(state.userPhoto.imageData, state.userPhoto.preEcLin, lk.preview_params, 100),
          0,
          0
        );
        thumbWrap.appendChild(cvs);
      } else {
        const img = document.createElement("img");
        img.src = (lk.previews && lk.previews[state.activeScene]) || lk.preview;
        img.alt = lk.name;
        img.loading = "lazy";
        thumbWrap.appendChild(img);
      }

      const shortB = document.createElement("span");
      shortB.className = "badge-overlay badge-tl mono";
      shortB.textContent = lk.short;

      const catB = document.createElement("span");
      catB.className = "badge-overlay badge-tr";
      catB.textContent = lk.category;

      thumbWrap.append(shortB, catB);

      const body = document.createElement("div");
      body.className = "card-body";

      const titleRow = document.createElement("div");
      titleRow.className = "card-title-row";
      const h3 = document.createElement("h3");
      h3.textContent = lk.name;
      const author = document.createElement("span");
      author.className = "card-author";
      author.textContent = `@${lk.author}`;
      titleRow.append(h3, author);

      const desc = document.createElement("p");
      desc.className = "card-desc";
      desc.textContent = lk.description || lk.id;

      const actions = document.createElement("div");
      actions.className = "card-actions";

      const btnPrev = document.createElement("button");
      btnPrev.type = "button";
      btnPrev.className = "btn btn-secondary";
      btnPrev.textContent = d.preview_look;
      btnPrev.onclick = () => openLookPreview(lk);

      const btnAdd = document.createElement("button");
      btnAdd.type = "button";
      btnAdd.className = "btn " + (selected ? "btn-selected" : "btn-ghost");
      btnAdd.textContent = selected ? d.in_pack : d.add_pack;
      btnAdd.onclick = () => toggleSelectLook(lk.id);

      const btnDl = document.createElement("button");
      btnDl.type = "button";
      btnDl.className = "btn btn-ghost btn-dl-icon";
      btnDl.title = d.download_single;
      btnDl.textContent = "↓";
      btnDl.onclick = () => {
        if (!lk.entry_b64) return;
        triggerDownload(`${lk.id}.zplook`, buildZplookBundleBytes([b64ToBytes(lk.entry_b64)]));
      };

      actions.append(btnPrev, btnAdd, btnDl);
      body.append(titleRow, desc, actions);
      card.append(thumbWrap, body);
      grid.appendChild(card);
    }
  }

  function renderPosesGrid(grid, emptyEl) {
    if (!state.posesCatalog) return;
    const d = dict();
    const list = getFilteredPoses();
    const totalShownViews = list.reduce((acc, p) => acc + p.view_count, 0);
    document.getElementById("catalogCount").textContent = d.poses_count(
      list.length,
      state.posesCatalog.poses.length,
      totalShownViews
    );
    emptyEl.hidden = list.length > 0;

    for (const pk of list) {
      const selected = state.selectedPoseIds.includes(pk.id);
      const card = document.createElement("article");
      card.className = "media-card" + (selected ? " is-selected" : "");

      const thumbWrap = document.createElement("div");
      thumbWrap.className = "pose-thumb-wrap";
      thumbWrap.onclick = () => openPosePreview(pk, 0);

      for (const cls of ["vf-tl", "vf-tr", "vf-bl", "vf-br"]) {
        const c = document.createElement("span");
        c.className = `vf-corner ${cls}`;
        thumbWrap.appendChild(c);
      }

      if (pk.views && pk.views[0]) {
        const cvs = document.createElement("canvas");
        cvs.className = "pose-card-canvas";
        const firstView = pk.views[0];
        renderPoseMaskToCanvas(cvs, firstView, {
          colorId: state.cardPoseColor,
          alphaPct: 90,
          outline: true,
          showGrid: false,
          rotSteps: firstView.portrait_src ? 3 : 0,
          backdropImg: state.userPhoto ? state.userPhoto.imgEl : null,
          backdropAlpha: 0.48,
        });
        thumbWrap.appendChild(cvs);
      }

      const orientTxt = pk.orientation === "portrait" ? d.orient_portrait : d.orient_landscape;
      const bTL = document.createElement("span");
      bTL.className = "badge-overlay badge-tl mono";
      bTL.textContent = orientTxt;

      const bTR = document.createElement("span");
      bTR.className = "badge-overlay badge-tr";
      bTR.textContent = state.lang === "zh" ? pk.category_zh : pk.category;

      const bBR = document.createElement("span");
      bBR.className = "badge-overlay badge-br mono";
      bBR.textContent = `${pk.view_count}v · ${formatBytes(pk.bytes)}`;

      thumbWrap.append(bTL, bTR, bBR);

      const body = document.createElement("div");
      body.className = "card-body";

      const titleRow = document.createElement("div");
      titleRow.className = "card-title-row";
      const h3 = document.createElement("h3");
      h3.textContent = state.lang === "zh" ? pk.name : pk.name_en;
      const author = document.createElement("span");
      author.className = "card-author";
      author.textContent = `@${pk.author}`;
      titleRow.append(h3, author);

      const desc = document.createElement("p");
      desc.className = "card-desc";
      desc.textContent = state.lang === "zh" ? pk.description : (pk.description_en || pk.description);

      const angleTags = document.createElement("div");
      angleTags.className = "card-tags";
      for (const v of pk.views || []) {
        const t = document.createElement("span");
        t.className = "micro-tag";
        t.textContent = state.lang === "zh" ? v.angle_zh : v.angle_en;
        angleTags.appendChild(t);
      }

      const actions = document.createElement("div");
      actions.className = "card-actions";

      const btnPrev = document.createElement("button");
      btnPrev.type = "button";
      btnPrev.className = "btn btn-secondary";
      btnPrev.textContent = d.preview_pose;
      btnPrev.onclick = () => openPosePreview(pk, 0);

      const btnAdd = document.createElement("button");
      btnAdd.type = "button";
      btnAdd.className = "btn " + (selected ? "btn-selected" : "btn-ghost");
      btnAdd.textContent = selected ? d.in_pack : d.add_pack;
      btnAdd.onclick = () => toggleSelectPose(pk.id);

      const btnDl = document.createElement("button");
      btnDl.type = "button";
      btnDl.className = "btn btn-ghost btn-dl-icon";
      btnDl.title = d.download_pose_single;
      btnDl.textContent = "↓";
      btnDl.onclick = () => triggerDownload(`${pk.id}.zppose`, buildZpposeBundleBytes(pk.views));

      actions.append(btnPrev, btnAdd, btnDl);
      body.append(titleRow, desc, angleTags, actions);
      card.append(thumbWrap, body);
      grid.appendChild(card);
    }
  }

  // --- Image Loading Helpers ---
  async function loadHtmlImage(url) {
    const img = new Image();
    img.crossOrigin = "anonymous";
    await new Promise((resolve, reject) => {
      img.onload = resolve;
      img.onerror = reject;
      img.src = url;
    });
    return img;
  }

  async function loadImageIntoState(fileOrUrl) {
    const url = typeof fileOrUrl === "string" ? fileOrUrl : URL.createObjectURL(fileOrUrl);
    const img = await loadHtmlImage(url);
    if (typeof fileOrUrl !== "string") URL.revokeObjectURL(url);

    const maxW = 640;
    const scale = Math.min(1, maxW / img.naturalWidth);
    const w = Math.max(1, Math.round(img.naturalWidth * scale));
    const h = Math.max(1, Math.round(img.naturalHeight * scale));
    const cvs = document.createElement("canvas");
    cvs.width = w;
    cvs.height = h;
    const ctx = cvs.getContext("2d");
    ctx.drawImage(img, 0, 0, w, h);
    const imageData = ctx.getImageData(0, 0, w, h);
    const preEcLin = state.engine ? state.engine.precomputePreEc(imageData) : null;
    return { width: w, height: h, imageData, preEcLin, imgEl: cvs };
  }

  async function ensureSampleLoaded(sceneId) {
    if (state.sampleCache[sceneId]) return state.sampleCache[sceneId];
    const sc = (state.catalog?.samples || []).find((s) => s.id === sceneId);
    if (!sc) return null;
    const loaded = await loadImageIntoState(sc.image);
    state.sampleCache[sceneId] = loaded;
    state.sampleImgCache[sceneId] = loaded.imgEl;
    return loaded;
  }

  // --- Dialog 1: Look Compare Studio ---
  function updateSplitVisual(pct) {
    const clamped = Math.max(0, Math.min(100, Math.round(pct)));
    document.getElementById("splitRange").value = String(clamped);
    document.getElementById("splitVal").textContent = `${clamped}%`;
    document.getElementById("afterLayer").style.clipPath = `inset(0 0 0 ${clamped}%)`;
    document.getElementById("splitLine").style.left = `${clamped}%`;
  }

  async function drawPreviewCanvases() {
    const lk = state.activeLook;
    if (!lk || !state.engine) return;
    const strength = Number(document.getElementById("strengthRange").value);
    document.getElementById("strengthVal").textContent = `${strength}%`;
    const srcObj = state.userPhoto || (await ensureSampleLoaded(state.activeScene));
    if (!srcObj) return;

    const beforeCvs = document.getElementById("beforeCanvas");
    const afterCvs = document.getElementById("afterCanvas");
    beforeCvs.width = afterCvs.width = srcObj.width;
    beforeCvs.height = afterCvs.height = srcObj.height;
    beforeCvs.getContext("2d").putImageData(srcObj.imageData, 0, 0);
    const rendered = state.engine.renderImageData(srcObj.imageData, srcObj.preEcLin, lk.preview_params, strength);
    afterCvs.getContext("2d").putImageData(rendered, 0, 0);
  }

  async function openLookPreview(lk) {
    state.activeLook = lk;
    document.getElementById("previewTitle").textContent = `${lk.name} (${lk.short})`;
    document.getElementById("previewSubtitle").textContent = `${lk.id} · @${lk.author} · ${lk.license}`;
    document.getElementById("tagLookName").textContent = lk.name;
    document.getElementById("previewDesc").textContent = lk.description || "";
    document.getElementById("strengthRange").value = String((lk.adjust?.[5] ?? 10) * 10);

    const badges = document.getElementById("previewBadges");
    badges.replaceChildren();
    for (const txt of [lk.category, lk.input_space, ...(lk.tags || [])]) {
      const sp = document.createElement("span");
      sp.className = "chip mono";
      sp.textContent = txt;
      badges.appendChild(sp);
    }

    const syncBtn = () => {
      const sel = state.selectedLookIds.includes(lk.id);
      const btn = document.getElementById("btnDialogTogglePack");
      btn.hidden = !lk.entry_b64;
      btn.textContent = sel ? dict().in_pack : dict().add_pack;
      btn.className = "btn " + (sel ? "btn-selected" : "btn-secondary");
      btn.onclick = () => { toggleSelectLook(lk.id); syncBtn(); };
    };
    syncBtn();
    document.getElementById("btnDialogDownloadSingle").hidden = !lk.entry_b64;
    renderScenePills(document.getElementById("dialogScenePills"), true);

    await drawPreviewCanvases();
    updateSplitVisual(Number(document.getElementById("splitRange").value));
    document.getElementById("previewDialog").showModal();
  }

  // --- Dialog 2: Pose Viewfinder Simulator ---
  async function drawPoseSimulator() {
    const pk = state.activePose;
    if (!pk || !pk.views?.length) return;
    const view = pk.views[state.activePoseViewIdx] || pk.views[0];
    const sim = state.poseSim;
    const stage = document.getElementById("poseViewfinder");
    const cvs = document.getElementById("poseCanvas");

    let backdropImg = null;
    if (sim.backdrop === "user" && state.userPhoto) {
      backdropImg = state.userPhoto.imgEl;
    } else if (sim.backdrop === "scene") {
      const sc = await ensureSampleLoaded("portrait");
      backdropImg = sc?.imgEl || null;
    }

    const swapWH = ((sim.rotSteps % 4) + 4) % 4 % 2 === 1;
    stage.classList.toggle("is-portrait", swapWH);

    renderPoseMaskToCanvas(cvs, view, {
      colorId: sim.colorId,
      alphaPct: sim.alphaPct,
      mirror: sim.mirror,
      rotSteps: sim.rotSteps,
      outline: sim.outline,
      showGrid: sim.showGrid,
      backdropImg,
      backdropAlpha: 0.72,
    });

    document.getElementById("poseStageInfo").textContent =
      `${view.name} · ${formatBytes(view.data_len || (view.rleBytes?.length ?? 0))} · ${sim.alphaPct}%`;
    document.getElementById("poseAngleTag").textContent =
      state.lang === "zh" ? view.angle_zh : view.angle_en;
    document.getElementById("btnPoseRotate").textContent = `${(sim.rotSteps * 90) % 360}°`;
    document.getElementById("btnPoseMirror").classList.toggle("active", sim.mirror);
    document.getElementById("btnPoseOutline").classList.toggle("active", sim.outline);
    document.getElementById("btnPoseGrid").classList.toggle("active", sim.showGrid);
  }

  function renderPoseModalControls() {
    const pk = state.activePose;
    if (!pk) return;
    const d = dict();

    // Angle pills
    const aWrap = document.getElementById("poseAnglePills");
    aWrap.replaceChildren();
    (pk.views || []).forEach((v, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "pill" + (idx === state.activePoseViewIdx ? " active" : "");
      btn.textContent = `${state.lang === "zh" ? v.angle_zh : v.angle_en}`;
      btn.onclick = () => {
        state.activePoseViewIdx = idx;
        state.poseSim.rotSteps = v.portrait_src ? 3 : 0;
        renderPoseModalControls();
        drawPoseSimulator();
      };
      aWrap.appendChild(btn);
    });

    // Color swatches
    const cWrap = document.getElementById("poseModalColors");
    cWrap.replaceChildren();
    for (const c of POSE_COLORS) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "swatch-btn" + (state.poseSim.colorId === c.id ? " active" : "");
      btn.style.background = c.hex;
      btn.title = state.lang === "zh" ? c.zh : c.en;
      btn.onclick = () => {
        state.poseSim.colorId = c.id;
        renderPoseModalControls();
        drawPoseSimulator();
      };
      cWrap.appendChild(btn);
    }

    // Opacity pills
    const opWrap = document.getElementById("poseModalAlphas");
    opWrap.replaceChildren();
    for (const pct of POSE_ALPHAS) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "pill mono" + (state.poseSim.alphaPct === pct ? " active" : "");
      btn.textContent = `${pct}%`;
      btn.onclick = () => {
        state.poseSim.alphaPct = pct;
        renderPoseModalControls();
        drawPoseSimulator();
      };
      opWrap.appendChild(btn);
    }

    // Backdrop pills
    const bgWrap = document.getElementById("poseModalBackdrops");
    bgWrap.replaceChildren();
    const bgs = [
      ["darkroom", d.bg_darkroom],
      ["scene", d.bg_scene],
    ];
    if (state.userPhoto) bgs.push(["user", d.bg_user]);
    for (const [id, lbl] of bgs) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "pill" + (state.poseSim.backdrop === id ? " active" : "");
      btn.textContent = lbl;
      btn.onclick = () => {
        state.poseSim.backdrop = id;
        renderPoseModalControls();
        drawPoseSimulator();
      };
      bgWrap.appendChild(btn);
    }
  }

  async function openPosePreview(pk, viewIdx = 0) {
    state.activePose = pk;
    state.activePoseViewIdx = viewIdx;
    const v0 = pk.views[viewIdx] || pk.views[0];
    state.poseSim.colorId = state.cardPoseColor;
    state.poseSim.rotSteps = v0?.portrait_src ? 3 : 0;
    state.poseSim.mirror = false;
    state.poseSim.backdrop = state.userPhoto ? "user" : "darkroom";

    document.getElementById("poseTitle").textContent = state.lang === "zh" ? pk.name : pk.name_en;
    document.getElementById("poseSubtitle").textContent =
      `${pk.id} · @${pk.author} · ${pk.view_count} views · ${formatBytes(pk.bytes)} · ${pk.license}`;
    document.getElementById("poseDesc").textContent =
      state.lang === "zh" ? pk.description : (pk.description_en || pk.description);

    const badges = document.getElementById("poseBadges");
    badges.replaceChildren();
    const chips = [pk.category, pk.orientation, ...(pk.tags || [])].filter(Boolean);
    for (const txt of chips) {
      const sp = document.createElement("span");
      sp.className = "chip mono";
      sp.textContent = txt;
      badges.appendChild(sp);
    }

    const inCatalog = Boolean(state.posesCatalog?.poses.some((x) => x.id === pk.id));
    const syncPackBtn = () => {
      const btn = document.getElementById("btnPoseTogglePack");
      btn.hidden = !inCatalog;
      const sel = state.selectedPoseIds.includes(pk.id);
      btn.textContent = sel ? dict().in_pack : dict().add_pack;
      btn.className = "btn " + (sel ? "btn-selected" : "btn-secondary");
      btn.onclick = () => { toggleSelectPose(pk.id); syncPackBtn(); };
    };
    syncPackBtn();

    document.getElementById("btnPoseDownloadSingle").onclick = () => {
      triggerDownload(`${pk.id}.zppose`, buildZpposeBundleBytes(pk.views));
    };

    renderPoseModalControls();
    await drawPoseSimulator();
    document.getElementById("poseDialog").showModal();
  }

  // --- Dialog 3: Unified Local Inspector (.zplook / recipe.json / .zppose) ---
  function decodeLutGridFromWords(words, perm) {
    const grid = new Array(405 * 3);
    const s7 = (v) => { const x = v & 0x7f; return x >= 64 ? x - 128 : x; };
    for (let idx = 0; idx < 405; idx++) {
      const w = words[perm[idx]];
      grid[idx * 3] = s7((w >>> 16) & 0x7f);
      grid[idx * 3 + 1] = s7((w >>> 8) & 0x7f);
      grid[idx * 3 + 2] = s7(w & 0x7f);
    }
    return grid;
  }

  async function handleInspectorFile(file) {
    const status = document.getElementById("inspectorStatus");
    const entriesWrap = document.getElementById("inspectorEntries");
    const lookForm = document.getElementById("inspectorLookForm");
    const poseForm = document.getElementById("inspectorPoseForm");
    entriesWrap.replaceChildren();
    lookForm.hidden = true;
    poseForm.hidden = true;
    status.className = "inspector-status mono";

    try {
      const lower = file.name.toLowerCase();

      // 1. .zppose bundle
      if (lower.endsWith(".zppose")) {
        const buf = new Uint8Array(await file.arrayBuffer());
        const views = parseZpposeBundle(buf);
        state.inspectorPoseViews = views;
        status.className = "inspector-status mono is-ok";
        status.textContent = `✓ ZPPOS01 CRC32 校验通过 · ${views.length} 个视角 · ${formatBytes(buf.length)} (${buf.length <= ZPPOSE_RAM_LIMIT ? "≤512 KiB RAM 秒切" : "流式读取"})`;

        const baseStem = file.name.replace(/\.zppose$/i, "");
        document.getElementById("poseMetaId").value = baseStem.toLowerCase().replace(/[^a-z0-9._-]+/g, "-");
        document.getElementById("poseMetaName").value = baseStem;
        document.getElementById("poseMetaNameEn").value = baseStem;
        poseForm.hidden = false;

        const portraitCnt = views.filter((v) => v.portrait_src).length;
        const localPack = {
          id: document.getElementById("poseMetaId").value || "local-pose",
          name: baseStem,
          name_en: baseStem,
          category: "Custom",
          orientation: portraitCnt === views.length ? "portrait" : portraitCnt === 0 ? "landscape" : "mixed",
          author: "local",
          license: "CC0-1.0",
          description: `Loaded from ${file.name}`,
          description_en: `Loaded from ${file.name}`,
          tags: ["local", "zppose"],
          view_count: views.length,
          bytes: buf.length,
          views,
        };

        views.forEach((v, idx) => {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "btn btn-secondary btn-sm mono";
          btn.textContent = `${v.name} (${v.angle_zh})`;
          btn.onclick = () => openPosePreview(localPack, idx);
          entriesWrap.appendChild(btn);
        });
        return;
      }

      // 2. recipe.json
      if (lower.endsWith(".json")) {
        const recipe = JSON.parse(await file.text());
        if (recipe.format !== "zvp-color-look-v1") throw new Error("Not a zvp-color-look-v1 recipe JSON");
        state.inspectorRecipe = recipe;
        status.className = "inspector-status mono is-ok";
        status.textContent = `✓ 已识别 zvp-color-look-v1 配方：${recipe.name || file.name}`;
        document.getElementById("metaName").value = recipe.name || "";
        document.getElementById("metaId").value = (recipe.name || "custom-look").toLowerCase().replace(/[^a-z0-9._-]+/g, "-");
        document.getElementById("metaShort").value = (recipe.name || "LOOK").slice(0, 6).toUpperCase();
        lookForm.hidden = false;

        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "btn btn-secondary btn-sm";
        btn.textContent = `预览 ${recipe.name || "Recipe"}`;
        btn.onclick = () => {
          const grid = recipe.lut3d.grid_deltas ? recipe.lut3d.grid_deltas.flat() : decodeLutGridFromWords(recipe.lut3d.hw_words_permuted, state.engine.perm);
          openLookPreview({
            id: document.getElementById("metaId").value || "local-preview",
            name: recipe.name || "Local Recipe",
            short: document.getElementById("metaShort").value || "LOCAL",
            category: "Other",
            input_space: "srgb",
            author: "local",
            license: recipe.license || "CC0-1.0",
            description: "Local recipe preview",
            tags: ["local"],
            adjust: [0, 0, 0, 0, 0, 10],
            entry_b64: "",
            preview_params: {
              matrix_mul: recipe.flags?.matrix_mul ?? true,
              ch_coef8: recipe.channels?.coef8 ?? true,
              ch_lut3d: recipe.channels?.lut3d ?? true,
              photo_mat: recipe.photo.mat3x3,
              photo_coef: recipe.photo.coef8,
              sub1_y96: recipe.ec_gamma.sub1_y96,
              lut_grid: grid,
            },
          });
        };
        entriesWrap.appendChild(btn);
        return;
      }

      // 3. .zplook bundle
      const buf = new Uint8Array(await file.arrayBuffer());
      if (buf.length < ZPLOOK_HEADER_SIZE + ZPLOOK_ENTRY_SIZE + 4) throw new Error("文件长度过短");
      const dv = new DataView(buf.buffer);
      const magic = String.fromCharCode(...buf.subarray(0, 8));
      const count = dv.getUint32(12, true);
      const esz = dv.getUint32(16, true);
      if (magic !== ZPLOOK_MAGIC || esz !== ZPLOOK_ENTRY_SIZE) throw new Error("无效 ZPLOOK01 文件头");
      if (crc32Bytes(buf, 0, buf.length - 4) !== dv.getUint32(buf.length - 4, true)) throw new Error("整包 CRC32 校验失败");

      status.className = "inspector-status mono is-ok";
      status.textContent = `✓ ZPLOOK01 CRC32 校验通过 · 共 ${count} 款滤镜（点击试色或导出配方）：`;
      const td = new TextDecoder("utf-8");
      for (let i = 0; i < count; i++) {
        const off = ZPLOOK_HEADER_SIZE + i * ZPLOOK_ENTRY_SIZE;
        const eb = buf.slice(off, off + ZPLOOK_ENTRY_SIZE);
        const lid = td.decode(eb.subarray(0, eb.indexOf(0) >= 0 ? eb.indexOf(0) : 32));
        const ns = eb.subarray(32, 96);
        const name = td.decode(ns.subarray(0, ns.indexOf(0) >= 0 ? ns.indexOf(0) : 64));
        const ss = eb.subarray(96, 104);
        const short = td.decode(ss.subarray(0, ss.indexOf(0) >= 0 ? ss.indexOf(0) : 8));

        const edv = new DataView(eb.buffer);
        const chMask = edv.getUint32(112, true);
        const flags = edv.getUint32(116, true);
        const pMat = Array.from({ length: 9 }, (_, k) => edv.getInt16(120 + k * 2, true));
        const lMat = Array.from({ length: 9 }, (_, k) => edv.getInt16(138 + k * 2, true));
        const pCoef = Array.from({ length: 8 }, (_, k) => edv.getInt16(156 + k * 2, true));
        const lCoef = Array.from({ length: 8 }, (_, k) => edv.getInt16(172 + k * 2, true));
        const words = Array.from({ length: 405 }, (_, k) => edv.getUint32(192 + k * 4, true));
        const sub0 = Array.from({ length: 96 }, (_, k) => edv.getUint32(1812 + k * 4, true));
        const sub1 = Array.from({ length: 96 }, (_, k) => edv.getUint32(2196 + k * 4, true));

        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "btn btn-secondary btn-sm";
        btn.textContent = `${name} (${short})`;
        btn.onclick = () => {
          const recipe = {
            schema_version: 1,
            format: "zvp-color-look-v1",
            license: "CC0-1.0",
            name,
            channels: { matrix: Boolean(chMask & 1), coef8: Boolean(chMask & 2), gamma96: Boolean(chMask & 4), lut3d: Boolean(chMask & 8) },
            flags: { matrix_mul: Boolean(flags & 2), force_lut_write: Boolean(flags & 1) },
            photo: { mat3x3: pMat, coef8: pCoef },
            live: { mat3x3: lMat, coef8: lCoef },
            ec_gamma: { active_subtable: "sub1", sub0_y96: sub0, sub1_y96: sub1, sub0_exps: state.engine.sub0Exps, sub1_exps: state.engine.sub1Exps },
            lut3d: { dims: [5, 9, 9], blend_y: eb[188], blend_c: eb[189], mode_flag: eb[190], bypass_hi: eb[191], hw_words_permuted: words },
          };
          state.inspectorRecipe = recipe;
          document.getElementById("metaId").value = lid;
          document.getElementById("metaName").value = name;
          document.getElementById("metaShort").value = short;
          lookForm.hidden = false;

          openLookPreview({
            id: lid, name, short, category: "Other", input_space: "srgb", author: "local", license: "CC0-1.0",
            description: `Unpacked from ${file.name}`, tags: ["zplook"], adjust: [0, 0, 0, 0, 0, 10],
            entry_b64: bytesToB64(eb),
            preview_params: {
              matrix_mul: recipe.flags.matrix_mul, ch_coef8: recipe.channels.coef8, ch_lut3d: recipe.channels.lut3d,
              photo_mat: pMat, photo_coef: pCoef, sub1_y96: sub1, lut_grid: decodeLutGridFromWords(words, state.engine.perm),
            },
          });
        };
        entriesWrap.appendChild(btn);
      }
    } catch (err) {
      status.className = "inspector-status mono is-err";
      status.textContent = `✗ 解析失败: ${err.message}`;
    }
  }

  function renderAll() {
    renderHeroAndToolbar();
    renderPackBar();
    renderGrid();
  }

  // --- Bootstrap ---
  async function init() {
    // Theme initialization: Minimalist Gallery White default
    let savedTheme = null;
    try { savedTheme = localStorage.getItem("zvp_share_theme_v2"); } catch {}
    applyTheme(savedTheme === "dark" ? "dark" : "light");

    document.getElementById("btnGoLookIssue").href = ISSUE_LOOK_URL;
    document.getElementById("btnGoPoseIssue").href = ISSUE_POSE_URL;

    const previewDlg = document.getElementById("previewDialog");
    const poseDlg = document.getElementById("poseDialog");
    const inspectorDlg = document.getElementById("inspectorDialog");
    [previewDlg, poseDlg, inspectorDlg].forEach(setupLightDismissFallback);

    document.getElementById("btnClosePreview").onclick = () => previewDlg.close();
    document.getElementById("btnClosePose").onclick = () => poseDlg.close();
    document.getElementById("btnCloseInspector").onclick = () => inspectorDlg.close();
    document.getElementById("btnInspector").onclick = () => inspectorDlg.showModal();

    document.getElementById("btnThemeToggle").onclick = () => applyTheme(state.theme === "dark" ? "light" : "dark");
    document.getElementById("btnLangToggle").onclick = () => {
      state.lang = state.lang === "zh" ? "en" : "zh";
      applyI18n();
    };

    document.getElementById("tabLooks").onclick = () => switchHub("looks");
    document.getElementById("tabPoses").onclick = () => switchHub("poses");
    document.getElementById("brandHome").onclick = (e) => { e.preventDefault(); switchHub("looks"); };

    document.getElementById("searchInput").addEventListener("input", (e) => {
      state.search = e.target.value;
      renderGrid();
    });

    // Direct drag-on-canvas Before/After split
    const compareStage = document.getElementById("compareStage");
    let draggingSplit = false;
    const setSplitFromPointer = (clientX) => {
      const rect = compareStage.getBoundingClientRect();
      if (rect.width <= 0) return;
      updateSplitVisual(((clientX - rect.left) / rect.width) * 100);
    };
    compareStage.addEventListener("pointerdown", (e) => {
      draggingSplit = true;
      compareStage.setPointerCapture(e.pointerId);
      setSplitFromPointer(e.clientX);
    });
    compareStage.addEventListener("pointermove", (e) => {
      if (draggingSplit) setSplitFromPointer(e.clientX);
    });
    compareStage.addEventListener("pointerup", () => { draggingSplit = false; });
    compareStage.addEventListener("pointercancel", () => { draggingSplit = false; });

    document.getElementById("splitRange").addEventListener("input", (e) => updateSplitVisual(Number(e.target.value)));
    document.getElementById("strengthRange").addEventListener("input", drawPreviewCanvases);

    document.getElementById("btnDialogDownloadSingle").onclick = () => {
      const lk = state.activeLook;
      if (!lk || !lk.entry_b64) return;
      triggerDownload(`${lk.id}.zplook`, buildZplookBundleBytes([b64ToBytes(lk.entry_b64)]));
    };

    // Pose simulator transform controls
    document.getElementById("btnPoseMirror").onclick = () => {
      state.poseSim.mirror = !state.poseSim.mirror;
      drawPoseSimulator();
    };
    document.getElementById("btnPoseRotate").onclick = () => {
      state.poseSim.rotSteps = (state.poseSim.rotSteps + 1) % 4;
      drawPoseSimulator();
    };
    document.getElementById("btnPoseOutline").onclick = () => {
      state.poseSim.outline = !state.poseSim.outline;
      drawPoseSimulator();
    };
    document.getElementById("btnPoseGrid").onclick = () => {
      state.poseSim.showGrid = !state.poseSim.showGrid;
      drawPoseSimulator();
    };

    // Packager Dock Actions
    document.getElementById("btnSelectVisible").onclick = () => {
      if (state.activeHub === "looks") {
        for (const lk of getFilteredLooks()) {
          if (!state.selectedLookIds.includes(lk.id) && state.selectedLookIds.length < ZPLOOK_MAX_LOOKS) {
            state.selectedLookIds.push(lk.id);
          }
        }
      } else {
        let curViews = getSelectedPoseViews().length;
        for (const pk of getFilteredPoses()) {
          if (!state.selectedPoseIds.includes(pk.id) && curViews + pk.view_count <= ZPPOSE_MAX_ITEMS) {
            state.selectedPoseIds.push(pk.id);
            curViews += pk.view_count;
          }
        }
      }
      renderPackBar();
      renderGrid();
    };

    document.getElementById("btnClearPack").onclick = () => {
      if (state.activeHub === "looks") state.selectedLookIds = [];
      else state.selectedPoseIds = [];
      renderPackBar();
      renderGrid();
    };

    document.getElementById("btnExportPack").onclick = () => {
      if (state.activeHub === "looks") {
        const entries = state.selectedLookIds
          .map((id) => state.catalog.looks.find((l) => l.id === id))
          .filter(Boolean)
          .map((lk) => b64ToBytes(lk.entry_b64));
        if (!entries.length) return;
        triggerDownload(`zvp_looks_custom_${entries.length}.zplook`, buildZplookBundleBytes(entries));
      } else {
        const views = getSelectedPoseViews();
        if (!views.length) return;
        triggerDownload(`zvp_poses_custom_${views.length}.zppose`, buildZpposeBundleBytes(views));
      }
    };

    // User photo upload (shared across Looks & Poses)
    document.getElementById("userPhotoInput").addEventListener("change", async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      state.userPhoto = await loadImageIntoState(file);
      document.getElementById("btnResetPhoto").hidden = false;
      renderScenePills(document.getElementById("scenePills"), false);
      renderScenePills(document.getElementById("dialogScenePills"), true);
      renderGrid();
    });

    document.getElementById("btnResetPhoto").onclick = () => {
      state.userPhoto = null;
      document.getElementById("userPhotoInput").value = "";
      document.getElementById("btnResetPhoto").hidden = true;
      renderScenePills(document.getElementById("scenePills"), false);
      renderScenePills(document.getElementById("dialogScenePills"), true);
      renderGrid();
    };

    // Inspector drag & drop
    const dz = document.getElementById("inspectorDropzone");
    const fi = document.getElementById("inspectorFileInput");
    fi.addEventListener("change", (e) => { if (e.target.files?.[0]) handleInspectorFile(e.target.files[0]); });
    dz.addEventListener("dragover", (e) => { e.preventDefault(); dz.classList.add("is-dragover"); });
    dz.addEventListener("dragleave", () => dz.classList.remove("is-dragover"));
    dz.addEventListener("drop", (e) => {
      e.preventDefault();
      dz.classList.remove("is-dragover");
      if (e.dataTransfer.files?.[0]) handleInspectorFile(e.dataTransfer.files[0]);
    });

    document.getElementById("btnDownloadMeta").onclick = () => {
      const meta = {
        id: document.getElementById("metaId").value.trim(),
        name: document.getElementById("metaName").value.trim(),
        short: document.getElementById("metaShort").value.trim(),
        category: document.getElementById("metaCategory").value,
        input_space: "srgb",
        author: document.getElementById("metaAuthor").value.trim() || "community",
        license: document.getElementById("metaLicense").value,
        description: document.getElementById("metaDesc").value.trim(),
        tags: [document.getElementById("metaCategory").value.toLowerCase()],
        adjust: [0, 0, 0, 0, 0, 10],
      };
      triggerDownload("meta.json", JSON.stringify(meta, null, 2) + "\n", "application/json");
    };

    document.getElementById("btnDownloadRecipe").onclick = () => {
      if (!state.inspectorRecipe) return;
      triggerDownload("recipe.json", JSON.stringify(state.inspectorRecipe, null, 2) + "\n", "application/json");
    };

    document.getElementById("btnDownloadPoseMeta").onclick = () => {
      const name = document.getElementById("poseMetaName").value.trim();
      const desc = document.getElementById("poseMetaDesc").value.trim();
      const cat = document.getElementById("poseMetaCategory").value;
      const meta = {
        id: document.getElementById("poseMetaId").value.trim(),
        name,
        name_en: document.getElementById("poseMetaNameEn").value.trim() || name,
        category: cat,
        author: document.getElementById("poseMetaAuthor").value.trim() || "community",
        license: document.getElementById("poseMetaLicense").value,
        description: desc,
        description_en: desc,
        tags: [cat.toLowerCase()],
      };
      triggerDownload("meta.json", JSON.stringify(meta, null, 2) + "\n", "application/json");
    };

    // Fetch catalogs in parallel
    const [catRes, calRes, poseRes] = await Promise.all([
      fetch("data/catalog.json"),
      fetch("data/calibration.json"),
      fetch("data/poses_catalog.json").catch(() => null),
    ]);
    state.catalog = await catRes.json();
    const calib = await calRes.json();
    state.engine = new BrowserForwardEngine(calib);
    if (poseRes && poseRes.ok) {
      state.posesCatalog = await poseRes.json();
    } else {
      state.posesCatalog = { count: 0, total_views: 0, bundles: [], poses: [] };
    }
    if (state.catalog.samples?.length) {
      state.activeScene = state.catalog.samples[0].id;
    }

    const initialHash = (window.location.hash || "").replace(/^#/, "");
    switchHub(initialHash === "poses" ? "poses" : "looks", false);
    window.addEventListener("hashchange", () => {
      const h = (window.location.hash || "").replace(/^#/, "");
      if (h === "looks" || h === "poses") switchHub(h, false);
    });
  }

  init().catch((err) => {
    document.getElementById("catalogCount").textContent = `Failed to load catalog: ${err.message}`;
  });
})();
