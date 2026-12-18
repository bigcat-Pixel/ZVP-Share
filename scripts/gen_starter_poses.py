#!/usr/bin/env python3
"""
生成 ZVE10-Looks 首发原创人像构图引导姿势包（CC0-1.0），写入 poses/<id>/{meta.json,bundle.zppose}。

所有线稿采用 2x 超采样光滑贝塞尔曲线绘制：
  - 主轮廓层（val=2 + 1px 柔和暗描边 val=1）：清晰界定头肩、躯干、肢体与衣摆外轮廓。
  - 内部细结构层（val=3，无暗描边）：面部视向中轴、肩线/锁骨、关节与构图辅助参考线。
  - 竖拍构图按 ZVE10-Plugin 规范在 480x640 正立绘制后顺时针旋转 90° 存入 640x480 并置位 PORTRAIT_SRC。
"""

from __future__ import annotations

import json
import math
import sys
from pathlib import Path
from typing import Iterable, Sequence

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

REPO_ROOT = Path(__file__).resolve().parent.parent
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

from scripts.zppose_tool import (  # noqa: E402
    ANGLE_DIAG,
    ANGLE_FRONT,
    ANGLE_HIGH,
    ANGLE_LOW,
    ANGLE_SIDE,
    CAT_CLOSEUP,
    CAT_COUPLE,
    CAT_FULL,
    CAT_HALF,
    CAT_SIT,
    ZVP_POSE_FLAG_PORTRAIT_SRC,
    ZVP_POSE_H,
    ZVP_POSE_W,
    build_zppose_bundle,
    validate_poses_tree,
)

Point = tuple[float, float]


def cubic_bezier(p0: Point, p1: Point, p2: Point, p3: Point, steps: int = 36) -> list[Point]:
    pts: list[Point] = []
    for i in range(steps + 1):
        t = i / steps
        mt = 1.0 - t
        x = (mt**3) * p0[0] + 3 * (mt**2) * t * p1[0] + 3 * mt * (t**2) * p2[0] + (t**3) * p3[0]
        y = (mt**3) * p0[1] + 3 * (mt**2) * t * p1[1] + 3 * mt * (t**2) * p2[1] + (t**3) * p3[1]
        pts.append((x, y))
    return pts


def quad_bezier(p0: Point, p1: Point, p2: Point, steps: int = 28) -> list[Point]:
    pts: list[Point] = []
    for i in range(steps + 1):
        t = i / steps
        mt = 1.0 - t
        x = (mt**2) * p0[0] + 2 * mt * t * p1[0] + (t**2) * p2[0]
        y = (mt**2) * p0[1] + 2 * mt * t * p1[1] + (t**2) * p2[1]
        pts.append((x, y))
    return pts


def ellipse_pts(cx: float, cy: float, rx: float, ry: float, rot_deg: float = 0.0, steps: int = 48) -> list[Point]:
    rad = math.radians(rot_deg)
    ca, sa = math.cos(rad), math.sin(rad)
    pts: list[Point] = []
    for i in range(steps + 1):
        a = 2.0 * math.pi * i / steps
        lx = rx * math.cos(a)
        ly = ry * math.sin(a)
        pts.append((cx + lx * ca - ly * sa, cy + lx * sa + ly * ca))
    return pts


class PoseCanvas:
    """2x 超采样双层矢量人像线稿画布。"""

    def __init__(self, portrait: bool = True):
        self.portrait = portrait
        self.w = 480 if portrait else ZVP_POSE_W
        self.h = 640 if portrait else ZVP_POSE_H
        self.ss = 2
        self.core_img = Image.new("L", (self.w * self.ss, self.h * self.ss), 0)
        self.detail_img = Image.new("L", (self.w * self.ss, self.h * self.ss), 0)
        self.dc = ImageDraw.Draw(self.core_img)
        self.dd = ImageDraw.Draw(self.detail_img)

    def _s(self, pts: Sequence[Point]) -> list[tuple[float, float]]:
        return [(x * self.ss, y * self.ss) for x, y in pts]

    def core(self, pts: Sequence[Point], width: float = 2.6) -> None:
        spts = self._s(pts)
        w = max(2, int(round(width * self.ss)))
        self.dc.line(spts, fill=255, width=w, joint="curve")
        # 圆端头让线条转折更柔顺
        r = w * 0.45
        for px, py in (spts[0], spts[-1]):
            self.dc.ellipse((px - r, py - r, px + r, py + r), fill=255)

    def detail(self, pts: Sequence[Point], width: float = 1.6) -> None:
        spts = self._s(pts)
        w = max(1, int(round(width * self.ss)))
        self.dd.line(spts, fill=220, width=w, joint="curve")

    def dashed_detail(self, p0: Point, p1: Point, dash: float = 9.0, gap: float = 7.0, width: float = 1.3) -> None:
        dx, dy = p1[0] - p0[0], p1[1] - p0[1]
        dist = math.hypot(dx, dy)
        if dist < 1e-3:
            return
        ux, uy = dx / dist, dy / dist
        pos = 0.0
        while pos < dist:
            end = min(dist, pos + dash)
            self.detail([(p0[0] + ux * pos, p0[1] + uy * pos), (p0[0] + ux * end, p0[1] + uy * end)], width=width)
            pos += dash + gap

    def head(
        self,
        cx: float,
        cy: float,
        rx: float,
        ry: float,
        tilt: float = 0.0,
        yaw: float = 0.0,
        pitch: float = 0.0,
        hair_flow: float = 1.0,
    ) -> None:
        """绘制自然头颈轮廓 + 视线中轴十字引导线 + 发丝飘逸轮廓。"""
        # 脸型卵圆轮廓
        self.core(ellipse_pts(cx, cy, rx, ry, rot_deg=tilt), width=2.7)

        # 面部视线辅助细线（中轴 + 眉眼线）
        rad = math.radians(tilt)
        ca, sa = math.cos(rad), math.sin(rad)

        def rot(lx: float, ly: float) -> Point:
            return (cx + lx * ca - ly * sa, cy + lx * sa + ly * ca)

        # 竖向面部中轴线（随 yaw 偏移）
        top_p = rot(0, -ry * 0.92)
        mid_p = rot(rx * yaw * 0.72, ry * pitch * 0.15)
        chin_p = rot(rx * yaw * 0.30, ry * 0.95)
        self.detail(quad_bezier(top_p, mid_p, chin_p), width=1.4)

        # 水平眉眼线（随 pitch 上下偏移）
        eye_y = ry * (-0.06 + pitch * 0.36)
        ey_span = rx * 0.94
        self.detail(
            quad_bezier(
                rot(-ey_span, eye_y - ry * pitch * 0.08),
                rot(rx * yaw * 0.45, eye_y + ry * pitch * 0.14),
                rot(ey_span, eye_y - ry * pitch * 0.08),
            ),
            width=1.4,
        )

        # 柔顺发际/长发外框线（仅作轻盈轮廓引导）
        if hair_flow > 0:
            self.detail(
                cubic_bezier(
                    rot(-rx * 0.92, -ry * 0.35),
                    rot(-rx * 1.22, -ry * 0.95),
                    rot(rx * 1.18, -ry * 0.92),
                    rot(rx * 0.94, -ry * 0.25),
                ),
                width=1.8,
            )
            self.detail(
                cubic_bezier(
                    rot(-rx * 0.94, -ry * 0.2),
                    rot(-rx * 1.25, ry * 0.65),
                    rot(-rx * (1.05 + 0.18 * hair_flow), ry * 1.35),
                    rot(-rx * 0.72, ry * (1.55 + 0.2 * hair_flow)),
                ),
                width=1.7,
            )
            self.detail(
                cubic_bezier(
                    rot(rx * 0.94, -ry * 0.15),
                    rot(rx * 1.22, ry * 0.65),
                    rot(rx * (1.02 + 0.15 * hair_flow), ry * 1.28),
                    rot(rx * 0.68, ry * (1.45 + 0.2 * hair_flow)),
                ),
                width=1.7,
            )

    def to_pixels_and_flags(self) -> tuple[bytes, int]:
        core_small = self.core_img.resize((self.w, self.h), Image.Resampling.LANCZOS)
        det_small = self.detail_img.resize((self.w, self.h), Image.Resampling.LANCZOS)

        flags = 0
        if self.portrait:
            # 顺时针旋转 90° 存入 640x480
            core_small = core_small.rotate(-90, expand=True)
            det_small = det_small.rotate(-90, expand=True)
            flags = ZVP_POSE_FLAG_PORTRAIT_SRC

        assert core_small.size == (ZVP_POSE_W, ZVP_POSE_H)
        c = np.asarray(core_small, dtype=np.uint8)
        d = np.asarray(det_small, dtype=np.uint8)

        is_core = c >= 105
        dil4 = is_core.copy()
        dil4[1:, :] |= is_core[:-1, :]
        dil4[:-1, :] |= is_core[1:, :]
        dil4[:, 1:] |= is_core[:, :-1]
        dil4[:, :-1] |= is_core[:, 1:]

        out = np.zeros((ZVP_POSE_H, ZVP_POSE_W), dtype=np.uint8)
        out[d >= 52] = 3
        out[dil4 & ~is_core] = 1
        out[is_core] = 2
        return out.reshape(-1).tobytes(), flags


# ============================================================================
# 1. 半身柔光人像 (Half · 3 视角: 正面 / 45°斜侧 / 侧面回眸)
# ============================================================================
def build_half_portrait() -> list[tuple[str, int, int, bytes, int]]:
    out = []

    # Front 正面微侧头半身
    c = PoseCanvas(portrait=True)
    c.head(242, 168, 52, 66, tilt=-4, yaw=0.06, pitch=0.02, hair_flow=1.0)
    # 颈与锁骨
    c.core(quad_bezier((220, 228), (218, 258), (206, 274)))
    c.core(quad_bezier((266, 228), (268, 258), (282, 274)))
    c.detail(quad_bezier((198, 290), (244, 304), (292, 290)), width=1.6)
    # 双肩与优雅半身躯干
    c.core(cubic_bezier((206, 274), (156, 282), (128, 302), (114, 366)))
    c.core(cubic_bezier((282, 274), (334, 284), (362, 308), (376, 382)))
    # 左臂轻搭腰际，右臂自然微抬轻触颈侧
    c.core(cubic_bezier((114, 366), (102, 430), (112, 494), (138, 548)))
    c.core(cubic_bezier((152, 368), (154, 434), (156, 510), (150, 610)))
    c.core(cubic_bezier((376, 382), (386, 446), (354, 480), (312, 424)))
    c.core(cubic_bezier((332, 370), (334, 438), (332, 515), (344, 610)))
    # 抬起的手掌轻抚锁骨/下颌边缘
    c.core(quad_bezier((312, 424), (296, 362), (284, 316)))
    c.detail(quad_bezier((284, 316), (274, 296), (264, 286)), width=1.7)
    # 服装领口与腰线参考
    c.detail(cubic_bezier((196, 284), (222, 338), (266, 338), (292, 284)), width=1.6)
    c.dashed_detail((148, 520), (342, 520))
    pix, flg = c.to_pixels_and_flags()
    out.append(("half_grace_front", CAT_HALF, flg, pix, ANGLE_FRONT))

    # Diag 45度斜侧回眸
    c = PoseCanvas(portrait=True)
    c.head(216, 166, 50, 65, tilt=6, yaw=0.45, pitch=-0.04, hair_flow=1.15)
    c.core(quad_bezier((196, 224), (192, 256), (178, 274)))
    c.core(quad_bezier((238, 228), (242, 258), (256, 278)))
    # 前肩靠右，后肩靠左形成错落景深
    c.core(cubic_bezier((178, 274), (138, 288), (118, 326), (112, 420)))
    c.core(cubic_bezier((112, 420), (114, 500), (124, 560), (132, 612)))
    c.core(cubic_bezier((256, 278), (316, 296), (348, 336), (344, 442)))
    c.core(cubic_bezier((344, 442), (336, 514), (318, 566), (308, 612)))
    # 前臂抱臂/轻放腰侧
    c.core(cubic_bezier((308, 362), (292, 434), (246, 466), (186, 456)))
    c.core(cubic_bezier((152, 358), (160, 444), (156, 530), (154, 612)))
    c.detail(quad_bezier((184, 296), (236, 316), (296, 304)), width=1.6)
    c.detail(cubic_bezier((196, 328), (218, 412), (222, 506), (214, 610)), width=1.5)
    pix, flg = c.to_pixels_and_flags()
    out.append(("half_grace_diag", CAT_HALF, flg, pix, ANGLE_DIAG))

    # Side 侧颜剪影半身
    c = PoseCanvas(portrait=True)
    c.head(252, 162, 48, 64, tilt=-5, yaw=-0.78, pitch=0.06, hair_flow=1.25)
    # 柔和鼻梁与下颌侧颜线
    c.core(cubic_bezier((206, 152), (192, 174), (198, 192), (214, 212)))
    c.core(quad_bezier((228, 224), (230, 260), (218, 282)))
    c.core(quad_bezier((274, 218), (282, 258), (296, 282)))
    # 侧面胸背与垂落手臂
    c.core(cubic_bezier((218, 282), (182, 318), (176, 390), (196, 482)))
    c.core(cubic_bezier((196, 482), (198, 540), (192, 582), (188, 614)))
    c.core(cubic_bezier((296, 282), (332, 312), (344, 386), (332, 476)))
    c.core(cubic_bezier((332, 476), (326, 538), (336, 582), (342, 614)))
    c.core(cubic_bezier((274, 324), (292, 404), (284, 488), (254, 546)))
    c.detail(cubic_bezier((250, 324), (256, 408), (242, 484), (228, 534)), width=1.6)
    pix, flg = c.to_pixels_and_flags()
    out.append(("half_grace_side", CAT_HALF, flg, pix, ANGLE_SIDE))

    return out


# ============================================================================
# 2. 全身氛围站姿 (Full · 3 视角: 正面三分线 / 斜侧步态 / 低机位仰拍)
# ============================================================================
def build_full_standing() -> list[tuple[str, int, int, bytes, int]]:
    out = []

    # Front 自然 S 曲线全身站姿
    c = PoseCanvas(portrait=True)
    c.head(242, 108, 30, 38, tilt=-5, yaw=0.08, pitch=0.0, hair_flow=0.8)
    c.core(quad_bezier((230, 144), (228, 162), (218, 172)))
    c.core(quad_bezier((254, 144), (256, 162), (266, 172)))
    # 肩与腰臀曲线
    c.core(cubic_bezier((218, 172), (188, 176), (172, 192), (168, 250)))
    c.core(cubic_bezier((266, 172), (296, 176), (312, 192), (316, 254)))
    # 躯干（左腰内收、右胯微顶）
    c.core(cubic_bezier((194, 206), (202, 256), (206, 286), (192, 344)))
    c.core(cubic_bezier((290, 206), (282, 254), (284, 288), (304, 346)))
    # 左侧自然垂手 + 右手叉腰/插袋
    c.core(cubic_bezier((168, 250), (156, 302), (152, 354), (166, 392)))
    c.core(cubic_bezier((316, 254), (336, 294), (324, 326), (294, 336)))
    # 长腿交叉站姿（重心右腿，左脚前点显腿长）
    c.core(cubic_bezier((192, 344), (186, 434), (176, 514), (168, 588)))
    c.core(cubic_bezier((242, 376), (236, 448), (226, 518), (212, 588)))
    c.core(cubic_bezier((242, 376), (256, 448), (262, 518), (256, 588)))
    c.core(cubic_bezier((304, 346), (308, 434), (302, 512), (292, 588)))
    # 腰线与地平线参考
    c.detail(quad_bezier((198, 292), (246, 300), (292, 294)), width=1.6)
    c.dashed_detail((76, 594), (404, 594))
    pix, flg = c.to_pixels_and_flags()
    out.append(("full_stride_front", CAT_FULL, flg, pix, ANGLE_FRONT))

    # Diag 街拍行走动态（偏左三分线，预留右侧前进空间）
    c = PoseCanvas(portrait=True)
    c.head(208, 114, 29, 37, tilt=4, yaw=0.38, pitch=0.0, hair_flow=0.9)
    c.core(quad_bezier((198, 150), (196, 166), (186, 176)))
    c.core(quad_bezier((220, 150), (224, 166), (236, 178)))
    # 迈步躯干微前倾
    c.core(cubic_bezier((186, 176), (156, 188), (152, 232), (166, 298)))
    c.core(cubic_bezier((236, 178), (266, 192), (274, 240), (262, 304)))
    # 摆臂
    c.core(cubic_bezier((162, 212), (138, 272), (124, 326), (132, 368)))
    c.core(cubic_bezier((266, 216), (288, 274), (308, 322), (324, 356)))
    # 前迈腿 + 后蹬腿（生动三角步幅）
    c.core(cubic_bezier((166, 298), (156, 400), (144, 492), (124, 584)))
    c.core(cubic_bezier((208, 362), (192, 444), (174, 518), (156, 584)))
    c.core(cubic_bezier((262, 304), (276, 404), (296, 496), (322, 586)))
    c.core(cubic_bezier((216, 362), (242, 442), (264, 514), (286, 586)))
    c.detail(quad_bezier((166, 298), (214, 310), (262, 304)), width=1.6)
    c.dashed_detail((64, 592), (416, 592))
    pix, flg = c.to_pixels_and_flags()
    out.append(("full_stride_diag", CAT_FULL, flg, pix, ANGLE_DIAG))

    # Low 低机位仰拍显高（头近上三分线，腿部纵深拉长）
    c = PoseCanvas(portrait=True)
    c.head(240, 96, 26, 33, tilt=-2, yaw=0.0, pitch=-0.28, hair_flow=0.7)
    c.core(quad_bezier((228, 128), (226, 144), (216, 152)))
    c.core(quad_bezier((252, 128), (254, 144), (264, 152)))
    # 透视上窄下宽
    c.core(cubic_bezier((216, 152), (184, 160), (174, 184), (172, 250)))
    c.core(cubic_bezier((264, 152), (296, 160), (306, 184), (308, 250)))
    c.core(cubic_bezier((196, 188), (200, 236), (196, 270), (180, 326)))
    c.core(cubic_bezier((284, 188), (280, 236), (284, 270), (300, 326)))
    # 双腿强烈仰拍延长线直抵画幅底部
    c.core(cubic_bezier((180, 326), (164, 440), (144, 530), (126, 616)))
    c.core(cubic_bezier((238, 362), (222, 456), (204, 540), (188, 616)))
    c.core(cubic_bezier((242, 362), (258, 456), (276, 540), (292, 616)))
    c.core(cubic_bezier((300, 326), (316, 440), (336, 530), (354, 616)))
    c.detail(quad_bezier((196, 270), (240, 264), (284, 270)), width=1.6)
    c.dashed_detail((80, 560), (400, 560))
    pix, flg = c.to_pixels_and_flags()
    out.append(("full_stride_low", CAT_FULL, flg, pix, ANGLE_LOW))

    return out


# ============================================================================
# 3. 咖啡馆松弛坐姿 (Sit · 3 视角: 正面托腮 / 斜侧长腿坐姿 / 俯拍桌面视角)
# ============================================================================
def build_cafe_sitting() -> list[tuple[str, int, int, bytes, int]]:
    out = []

    # Front 桌面托腮正拍
    c = PoseCanvas(portrait=True)
    c.head(242, 186, 48, 60, tilt=8, yaw=0.05, pitch=0.05, hair_flow=1.0)
    c.core(quad_bezier((220, 240), (218, 268), (206, 282)))
    c.core(quad_bezier((264, 240), (266, 268), (278, 282)))
    # 微前倾双肩 + 双肘撑桌面
    c.core(cubic_bezier((206, 282), (148, 294), (120, 336), (124, 446)))
    c.core(cubic_bezier((278, 282), (336, 294), (364, 336), (360, 446)))
    # 左臂撑桌托腮，右臂平放桌面
    c.core(cubic_bezier((124, 446), (156, 434), (186, 344), (212, 248)))
    c.core(cubic_bezier((360, 446), (318, 466), (254, 464), (196, 452)))
    c.detail(cubic_bezier((176, 336), (182, 404), (188, 436), (196, 452)), width=1.6)
    c.detail(cubic_bezier((312, 336), (306, 404), (298, 436), (288, 452)), width=1.6)
    # 咖啡桌面水平引导线与前景咖啡杯
    c.dashed_detail((32, 476), (448, 476), width=1.8)
    c.detail(ellipse_pts(354, 524, 34, 16), width=1.6)
    c.detail(quad_bezier((322, 526), (330, 566), (354, 568)), width=1.5)
    c.detail(quad_bezier((386, 526), (378, 566), (354, 568)), width=1.5)
    pix, flg = c.to_pixels_and_flags()
    out.append(("sit_cafe_front", CAT_SIT, flg, pix, ANGLE_FRONT))

    # Diag 斜侧椅子全身坐姿（双腿向右下斜伸拉长视觉）
    c = PoseCanvas(portrait=True)
    c.head(176, 152, 34, 43, tilt=5, yaw=0.35, pitch=0.0, hair_flow=0.9)
    c.core(quad_bezier((166, 192), (164, 210), (154, 220)))
    c.core(quad_bezier((188, 194), (190, 210), (202, 222)))
    # 躯干轻靠椅背
    c.core(cubic_bezier((154, 220), (126, 244), (118, 304), (132, 368)))
    c.core(cubic_bezier((202, 222), (234, 248), (236, 304), (222, 358)))
    # 大腿前伸 + 小腿斜向右下延伸
    c.core(cubic_bezier((132, 368), (184, 396), (258, 398), (306, 424)))
    c.core(cubic_bezier((222, 358), (274, 362), (324, 376), (344, 418)))
    c.core(cubic_bezier((306, 424), (294, 492), (288, 548), (300, 594)))
    c.core(cubic_bezier((344, 418), (354, 488), (366, 546), (386, 592)))
    # 座椅结构辅助线
    c.dashed_detail((94, 250), (106, 412))
    c.dashed_detail((106, 412), (260, 412))
    c.dashed_detail((120, 412), (116, 592))
    c.dashed_detail((244, 412), (248, 592))
    pix, flg = c.to_pixels_and_flags()
    out.append(("sit_cafe_diag", CAT_SIT, flg, pix, ANGLE_DIAG))

    # High 45° 高机位俯拍坐姿（大头小身可爱透视）
    c = PoseCanvas(portrait=True)
    c.head(244, 196, 56, 68, tilt=-6, yaw=-0.10, pitch=0.35, hair_flow=1.1)
    c.core(quad_bezier((222, 258), (220, 276), (206, 288)))
    c.core(quad_bezier((266, 258), (268, 276), (282, 288)))
    c.core(cubic_bezier((206, 288), (154, 304), (144, 354), (168, 434)))
    c.core(cubic_bezier((282, 288), (334, 304), (344, 354), (320, 434)))
    # 俯拍缩小的盘腿/裙摆轮廓
    c.core(cubic_bezier((168, 434), (142, 488), (166, 544), (242, 558)))
    c.core(cubic_bezier((320, 434), (346, 488), (322, 544), (242, 558)))
    c.detail(quad_bezier((176, 434), (244, 456), (312, 434)), width=1.6)
    pix, flg = c.to_pixels_and_flags()
    out.append(("sit_cafe_high", CAT_SIT, flg, pix, ANGLE_HIGH))

    return out


# ============================================================================
# 4. 情绪头肩特写 (Closeup · 3 视角: 正面近景 / 斜侧微仰 / 侧面轮廓)
# ============================================================================
def build_closeup_mood() -> list[tuple[str, int, int, bytes, int]]:
    out = []

    # Front 正面情绪大特写
    c = PoseCanvas(portrait=True)
    c.head(242, 244, 86, 112, tilt=-5, yaw=0.05, pitch=0.02, hair_flow=1.0)
    c.core(quad_bezier((202, 342), (200, 396), (178, 428)))
    c.core(quad_bezier((284, 342), (286, 396), (308, 428)))
    c.core(cubic_bezier((178, 428), (104, 444), (58, 486), (38, 608)))
    c.core(cubic_bezier((308, 428), (382, 444), (428, 486), (448, 608)))
    # 锁骨与前景虚化引导框
    c.detail(quad_bezier((152, 466), (242, 492), (334, 466)), width=1.8)
    c.detail(quad_bezier((196, 476), (242, 530), (288, 476)), width=1.5)
    pix, flg = c.to_pixels_and_flags()
    out.append(("close_mood_front", CAT_CLOSEUP, flg, pix, ANGLE_FRONT))

    # Diag 3/4 斜侧近景（手轻遮下巴/托颊）
    c = PoseCanvas(portrait=True)
    c.head(230, 236, 82, 108, tilt=9, yaw=0.38, pitch=-0.05, hair_flow=1.1)
    c.core(quad_bezier((198, 336), (192, 392), (170, 424)))
    c.core(quad_bezier((270, 336), (274, 390), (298, 424)))
    c.core(cubic_bezier((170, 424), (102, 444), (60, 498), (44, 610)))
    c.core(cubic_bezier((298, 424), (368, 450), (408, 508), (418, 610)))
    # 一只优雅手指斜掠下颌线
    c.core(cubic_bezier((322, 606), (314, 512), (296, 428), (270, 348)))
    c.detail(cubic_bezier((294, 606), (286, 514), (272, 434), (254, 356)), width=1.6)
    pix, flg = c.to_pixels_and_flags()
    out.append(("close_mood_diag", CAT_CLOSEUP, flg, pix, ANGLE_DIAG))

    # Side 侧颜逆光特写
    c = PoseCanvas(portrait=True)
    c.head(266, 236, 80, 106, tilt=-6, yaw=-0.82, pitch=0.05, hair_flow=1.3)
    c.core(cubic_bezier((188, 224), (168, 256), (178, 286), (206, 320)))
    c.core(quad_bezier((236, 336), (234, 394), (212, 432)))
    c.core(quad_bezier((308, 326), (322, 392), (344, 432)))
    c.core(cubic_bezier((212, 432), (156, 472), (144, 540), (156, 612)))
    c.core(cubic_bezier((344, 432), (398, 466), (424, 536), (430, 612)))
    c.detail(quad_bezier((220, 464), (282, 488), (350, 468)), width=1.7)
    pix, flg = c.to_pixels_and_flags()
    out.append(("close_mood_side", CAT_CLOSEUP, flg, pix, ANGLE_SIDE))

    return out


# ============================================================================
# 5. 双人电影感横拍互动 (Couple · 2 视角: 横构图对视 / 依偎肩并肩)
# ============================================================================
def build_couple_cinema() -> list[tuple[str, int, int, bytes, int]]:
    out = []

    # Front 横拍 16:9 电影感依偎并肩
    c = PoseCanvas(portrait=False)
    # 左侧人物（较高）
    c.head(244, 146, 36, 46, tilt=5, yaw=0.22, pitch=0.04, hair_flow=0.0)
    c.core(quad_bezier((228, 190), (226, 210), (216, 222)))
    c.core(quad_bezier((260, 190), (262, 210), (272, 222)))
    c.core(cubic_bezier((216, 222), (168, 232), (144, 266), (138, 356)))
    c.core(cubic_bezier((138, 356), (136, 404), (140, 436), (144, 462)))
    c.core(cubic_bezier((272, 222), (312, 234), (328, 264), (334, 336)))
    c.detail(quad_bezier((176, 286), (180, 368), (182, 460)), width=1.6)

    # 右侧人物（轻靠左肩）
    c.head(354, 174, 34, 44, tilt=-11, yaw=-0.20, pitch=0.0, hair_flow=1.0)
    c.core(quad_bezier((340, 216), (338, 236), (328, 248)))
    c.core(quad_bezier((368, 216), (372, 236), (384, 248)))
    c.core(cubic_bezier((328, 248), (296, 262), (288, 312), (294, 462)))
    c.core(cubic_bezier((384, 248), (434, 262), (458, 304), (464, 462)))
    # 挽手臂交叠结构线
    c.core(cubic_bezier((316, 314), (284, 356), (254, 364), (226, 344)))
    c.detail(quad_bezier((332, 264), (366, 276), (400, 264)), width=1.5)
    # 16:9 电影上下安全参考线
    c.dashed_detail((24, 56), (616, 56))
    c.dashed_detail((24, 424), (616, 424))
    pix, flg = c.to_pixels_and_flags()
    out.append(("couple_cine_front", CAT_COUPLE, flg, pix, ANGLE_FRONT))

    # Side 横拍面对面温柔对视
    c = PoseCanvas(portrait=False)
    # 左侧侧颜向右看
    c.head(206, 158, 36, 46, tilt=4, yaw=0.78, pitch=0.05, hair_flow=0.0)
    c.core(quad_bezier((192, 202), (190, 224), (178, 238)))
    c.core(quad_bezier((220, 202), (222, 224), (236, 238)))
    c.core(cubic_bezier((178, 238), (144, 262), (138, 344), (146, 462)))
    c.core(cubic_bezier((236, 238), (264, 268), (268, 346), (258, 462)))
    c.core(cubic_bezier((216, 286), (262, 326), (298, 336), (336, 318)))

    # 右侧侧颜向左看
    c.head(430, 174, 34, 44, tilt=-6, yaw=-0.78, pitch=-0.04, hair_flow=1.1)
    c.core(quad_bezier((416, 216), (414, 236), (402, 250)))
    c.core(quad_bezier((444, 216), (446, 236), (460, 250)))
    c.core(cubic_bezier((402, 250), (376, 282), (372, 354), (382, 462)))
    c.core(cubic_bezier((460, 250), (496, 276), (504, 352), (496, 462)))
    c.core(cubic_bezier((424, 294), (384, 338), (350, 348), (318, 328)))
    # 两人视线连接细参考线
    c.dashed_detail((246, 162), (392, 172), dash=7, gap=7, width=1.2)
    c.dashed_detail((24, 56), (616, 56))
    c.dashed_detail((24, 424), (616, 424))
    pix, flg = c.to_pixels_and_flags()
    out.append(("couple_cine_side", CAT_COUPLE, flg, pix, ANGLE_SIDE))

    return out


# ============================================================================
# 6. 横幅街拍半身三分构图 (Half · 2 视角: 横构图左三分 / 俯拍窗边)
# ============================================================================
def build_landscape_street() -> list[tuple[str, int, int, bytes, int]]:
    out = []

    # Diag 横拍三分线街拍半身（人物居右三分线，左侧留出城市景深呼吸感）
    c = PoseCanvas(portrait=False)
    c.head(422, 146, 40, 52, tilt=-5, yaw=-0.42, pitch=0.0, hair_flow=1.0)
    c.core(quad_bezier((404, 196), (402, 218), (390, 232)))
    c.core(quad_bezier((442, 196), (444, 218), (456, 232)))
    c.core(cubic_bezier((390, 232), (336, 246), (308, 286), (306, 386)))
    c.core(cubic_bezier((306, 386), (308, 424), (314, 448), (320, 464)))
    c.core(cubic_bezier((456, 232), (512, 248), (538, 294), (536, 464)))
    c.core(cubic_bezier((348, 316), (344, 388), (340, 434), (342, 464)))
    c.core(cubic_bezier((494, 316), (496, 388), (492, 434), (488, 464)))
    # 左侧街道透视消失线引导（辅助横拍纵深构图）
    c.dashed_detail((24, 112), (240, 246), width=1.4)
    c.dashed_detail((24, 382), (240, 246), width=1.4)
    c.dashed_detail((24, 246), (272, 246), width=1.2)
    pix, flg = c.to_pixels_and_flags()
    out.append(("street_rule3_diag", CAT_HALF, flg, pix, ANGLE_DIAG))

    # Front 横拍窗边半身对称构图
    c = PoseCanvas(portrait=False)
    c.head(320, 150, 42, 54, tilt=4, yaw=0.08, pitch=0.02, hair_flow=1.0)
    c.core(quad_bezier((302, 200), (300, 222), (288, 236)))
    c.core(quad_bezier((338, 200), (340, 222), (352, 236)))
    c.core(cubic_bezier((288, 236), (228, 250), (202, 294), (204, 408)))
    c.core(cubic_bezier((352, 236), (412, 250), (438, 294), (436, 408)))
    c.core(cubic_bezier((204, 408), (242, 428), (294, 422), (348, 412)))
    c.core(cubic_bezier((436, 408), (398, 428), (346, 422), (292, 412)))
    # 窗框几何参考线
    c.dashed_detail((96, 36), (96, 444), width=1.5)
    c.dashed_detail((544, 36), (544, 444), width=1.5)
    c.dashed_detail((96, 422), (544, 422), width=1.6)
    pix, flg = c.to_pixels_and_flags()
    out.append(("street_rule3_front", CAT_HALF, flg, pix, ANGLE_FRONT))

    return out


PACKS = [
    (
        {
            "id": "starter-half-grace",
            "name": "半身柔光人像",
            "name_en": "Graceful Half-Body",
            "category": "Half",
            "author": "nolan2628",
            "license": "CC0-1.0",
            "description": "竖拍 3 视角半身基础套组（正面轻抚、45° 斜侧回眸、侧颜剪影），适合 50mm/85mm 户外自然光人像。",
            "description_en": "3-angle vertical half-body set (Front, 3/4 Look-back, Side Profile), ideal for 50mm/85mm natural-light portraits.",
            "tags": ["portrait", "half", "vertical", "multi-angle"],
        },
        build_half_portrait,
    ),
    (
        {
            "id": "starter-full-stride",
            "name": "全身氛围站姿",
            "name_en": "Full-Body Stride & Low Angle",
            "category": "Full",
            "author": "nolan2628",
            "license": "CC0-1.0",
            "description": "竖拍全身 3 视角（自然交叉站姿、街拍迈步、低机位仰拍显腿长），附地平线参考基准。",
            "description_en": "3-angle vertical full-body pack (Natural Stand, Street Stride, Low-Angle Elongation) with horizon cues.",
            "tags": ["full", "street", "low-angle", "vertical"],
        },
        build_full_standing,
    ),
    (
        {
            "id": "starter-sit-cafe",
            "name": "咖啡馆松弛坐姿",
            "name_en": "Cafe Relaxed Sitting",
            "category": "Sit",
            "author": "nolan2628",
            "license": "CC0-1.0",
            "description": "探店与窗边常用坐姿 3 视角（桌面托腮、斜侧长腿延伸、高机位俯拍），附桌面与椅背空间线。",
            "description_en": "3-angle cafe sitting guide (Table Chin-rest, Diagonal Seat, High-Angle) with table & chair alignment cues.",
            "tags": ["sit", "cafe", "indoor", "vertical"],
        },
        build_cafe_sitting,
    ),
    (
        {
            "id": "starter-closeup-mood",
            "name": "情绪头肩特写",
            "name_en": "Moody Headshot Closeup",
            "category": "Closeup",
            "author": "nolan2628",
            "license": "CC0-1.0",
            "description": "大光圈特写 3 视角（正面大特写、3/4 手部遮颌、逆光侧颜轮廓），精准锁定眉眼上三分线。",
            "description_en": "3-angle closeup guide (Front, 3/4 Hand-on-Chin, Side Rim-Light) placing eyes cleanly on the upper third.",
            "tags": ["closeup", "headshot", "eyes", "vertical"],
        },
        build_closeup_mood,
    ),
    (
        {
            "id": "starter-couple-cinema",
            "name": "双人电影感互动",
            "name_en": "Cinema Couple Framing",
            "category": "Couple",
            "author": "nolan2628",
            "license": "CC0-1.0",
            "description": "横拍 16:9 电影宽画幅双人 2 视角（肩并肩依偎、面对面温柔对视），带宽银幕安全构图框。",
            "description_en": "2-angle horizontal 16:9 cinema couple frames (Shoulder Lean, Face-to-Face Gaze) with widescreen guides.",
            "tags": ["couple", "cinema", "horizontal", "16:9"],
        },
        build_couple_cinema,
    ),
    (
        {
            "id": "starter-street-rule3",
            "name": "横幅街拍三分构图",
            "name_en": "Horizontal Street Rule-of-Thirds",
            "category": "Half",
            "author": "nolan2628",
            "license": "CC0-1.0",
            "description": "横构图街拍与窗框 2 视角（右三分线留白透视 + 对称窗框半身），兼顾照片与 Vlog 人像机位。",
            "description_en": "2-angle horizontal street & window framing (Right-Third Perspective, Window Symmetry) for photo & vlog.",
            "tags": ["street", "horizontal", "vlog", "thirds"],
        },
        build_landscape_street,
    ),
]


def main() -> int:
    poses_dir = REPO_ROOT / "poses"
    poses_dir.mkdir(parents=True, exist_ok=True)

    for meta, builder in PACKS:
        entries = builder()
        blob = build_zppose_bundle(entries)
        out_dir = poses_dir / meta["id"]
        out_dir.mkdir(parents=True, exist_ok=True)
        (out_dir / "meta.json").write_text(
            json.dumps(meta, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
        )
        (out_dir / "bundle.zppose").write_bytes(blob)
        print(f"Generated {meta['id']}: {len(entries)} views, {len(blob)} B")

    items = validate_poses_tree(poses_dir)
    print(f"Validated all {len(items)} starter pose packs successfully.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
