# -*- coding: utf-8 -*-
"""简账 Pocket Ledger · APP 图标生成器（最终版：方案 A 账本嫩芽）
用 Pillow 4x 超采样绘制，输出多尺寸 PNG 与 Android maskable 版本。
设计方案见 icon-master.svg 与 简账-APP图标设计稿-最终版.html。
"""
from PIL import Image, ImageDraw, ImageFont
import os

OUT = os.path.dirname(os.path.abspath(__file__))
SS = 4  # supersample

# 品牌令牌（来自 DESIGN.md）
GREEN      = (22, 163, 74)     # #16A34A
GREEN_LT   = (34, 197, 94)     # #22C55E
GREEN_DK   = (21, 128, 61)     # #15803D
WHITE      = (255, 255, 255)
MINT       = (220, 252, 231)   # #DCFCE7


def new_canvas(size):
    S = size * SS
    img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    return img, ImageDraw.Draw(img), S


def gradient(img, S, c1, c2, rounded=False):
    """135° 线性渐变；rounded=True 时画 iOS squircle 圆角，否则满铺（maskable 用）。"""
    if rounded:
        mask = Image.new("L", (S, S), 0)
        ImageDraw.Draw(mask).rounded_rectangle([0, 0, S-1, S-1], radius=int(S*0.2237), fill=255)
    else:
        mask = Image.new("L", (S, S), 255)
    grad = Image.new("RGBA", (S, S))
    gp = grad.load()
    for y in range(S):
        for x in range(S):
            t = max(0.0, min(1.0, (x + y) / (2 * S)))
            gp[x, y] = (int(c1[0]+(c2[0]-c1[0])*t),
                        int(c1[1]+(c2[1]-c1[1])*t),
                        int(c1[2]+(c2[2]-c1[2])*t), 255)
    img.paste(grad, (0, 0), mask)


def finish(img, size):
    return img.resize((size, size), Image.Resampling.LANCZOS)


def draw_a_body(d, u):
    """方案 A 主体：账本 + 嫩芽（设计坐标 1024 基准，u 为缩放因子）。"""
    # 账本左页
    d.polygon([(int(268*u),int(430*u)),(int(500*u),int(388*u)),
               (int(500*u),int(742*u)),(int(268*u),int(690*u))], fill=WHITE)
    # 账本右页
    d.polygon([(int(524*u),int(388*u)),(int(756*u),int(430*u)),
               (int(756*u),int(690*u)),(int(524*u),int(742*u))], fill=(238,250,241,255))
    # 书脊
    d.rounded_rectangle([int(497*u),int(386*u),int(527*u),int(744*u)],
                        radius=int(8*u), fill=(209,240,218,255))
    # 账目横线
    for i, y in enumerate([500,562,624]):
        d.rounded_rectangle([int(310*u),int(y*u),int(470*u-(i%2)*30*u),int((y+16)*u)],
                            radius=int(8*u), fill=(170,220,185,255))
    for i, y in enumerate([500,562,624]):
        d.rounded_rectangle([int(554*u),int(y*u),int(714*u-((i+1)%2)*30*u),int((y+16)*u)],
                            radius=int(8*u), fill=(198,234,207,255))
    # 嫩芽茎
    d.line([(int(512*u),int(400*u)),(int(512*u),int(256*u))], fill=MINT, width=int(16*u))
    # 左叶 / 右叶
    d.ellipse([int(392*u),int(176*u),int(510*u),int(320*u)], fill=MINT)
    d.ellipse([int(514*u),int(150*u),int(646*u),int(306*u)], fill=WHITE)
    # 叶脉
    d.line([(int(452*u),int(298*u)),(int(470*u),int(212*u))], fill=(158,222,178,255), width=int(8*u))
    d.line([(int(580*u),int(288*u)),(int(566*u),int(192*u))], fill=(198,234,207,255), width=int(8*u))


# ---------------- 方案 A：账本嫩芽（最终方案） ----------------
def icon_a(size):
    img, d, S = new_canvas(size)
    gradient(img, S, GREEN_DK, GREEN_LT, rounded=True)
    draw_a_body(d, S / 1024.0)
    return finish(img, size)


# ---------------- 方案 A · maskable（Android 自适应图标） ----------------
def icon_a_maskable(size):
    """满铺渐变无透明角；主体缩放至 86% 居中，确保在圆形/方形遮罩下不被裁切。"""
    img, d, S = new_canvas(size)
    gradient(img, S, GREEN_DK, GREEN_LT, rounded=False)
    scale = 0.86
    u = (S / 1024.0) * scale
    # 以画布中心为基准重新定位主体（主体原始中心约 (512, 446)）
    offx = S/2 - 512*u
    offy = S/2 - 446*u
    # 在临时图层按偏移后的坐标绘制主体，再合成到满铺背景
    layer = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    ld = ImageDraw.Draw(layer)
    _draw_a_body_offset(ld, u, offx, offy)
    img.alpha_composite(layer)
    return finish(img, size)


def _draw_a_body_offset(d, u, ox, oy):
    def P(x, y): return (int(x*u+ox), int(y*u+oy))
    d.polygon([P(268,430),P(500,388),P(500,742),P(268,690)], fill=WHITE)
    d.polygon([P(524,388),P(756,430),P(756,690),P(524,742)], fill=(238,250,241,255))
    d.rounded_rectangle([*P(497,386),*P(527,744)], radius=int(8*u), fill=(209,240,218,255))
    for i,y in enumerate([500,562,624]):
        d.rounded_rectangle([*P(310,y),*P(470-(i%2)*30,y+16)], radius=int(8*u), fill=(170,220,185,255))
    for i,y in enumerate([500,562,624]):
        d.rounded_rectangle([*P(554,y),*P(714-((i+1)%2)*30,y+16)], radius=int(8*u), fill=(198,234,207,255))
    d.line([P(512,400),P(512,256)], fill=MINT, width=max(1,int(16*u)))
    d.ellipse([*P(392,176),*P(510,320)], fill=MINT)
    d.ellipse([*P(514,150),*P(646,306)], fill=WHITE)
    d.line([P(452,298),P(470,212)], fill=(158,222,178,255), width=max(1,int(8*u)))
    d.line([P(580,288),P(566,192)], fill=(198,234,207,255), width=max(1,int(8*u)))


# ---------------- 方案 B：收支账页 ----------------
def icon_b(size):
    img, d, S = new_canvas(size)
    gradient(img, S, (20,150,68), GREEN, rounded=True)
    u = S / 1024.0
    d.rounded_rectangle([int(232*u),int(232*u),int(792*u),int(792*u)], radius=int(64*u), fill=WHITE)
    for cx in [332,512,692]:
        d.ellipse([int((cx-14)*u),int(286*u),int((cx+14)*u),int(314*u)], fill=(209,240,218,255))
    pts=[(int(308*u),int(600*u)),(int(408*u),int(520*u)),(int(508*u),int(566*u)),
         (int(612*u),int(438*u)),(int(716*u),int(378*u))]
    d.line(pts, fill=GREEN, width=int(26*u), joint="curve")
    for (x,y) in pts:
        d.ellipse([x-int(13*u),y-int(13*u),x+int(13*u),y+int(13*u)], fill=GREEN_LT)
    d.polygon([(int(716*u),int(346*u)),(int(694*u),int(404*u)),(int(756*u),int(392*u))], fill=GREEN)
    for x,h in [(320,60),(400,96),(480,76),(560,118)]:
        d.rounded_rectangle([int(x*u),int((660-h)*u),int((x+44)*u),int(660*u)],
                            radius=int(12*u), fill=(187,231,199,255))
    return finish(img, size)


# ---------------- 方案 C：简字印章 ----------------
def icon_c(size):
    img, d, S = new_canvas(size)
    gradient(img, S, GREEN_DK, GREEN, rounded=True)
    u = S / 1024.0
    d.rounded_rectangle([int(210*u),int(210*u),int(814*u),int(814*u)], radius=int(110*u), fill=WHITE)
    font = None
    for p in ["C:/Windows/Fonts/msyhbd.ttc","C:/Windows/Fonts/msyh.ttc","C:/Windows/Fonts/simhei.ttf"]:
        if os.path.exists(p):
            font = ImageFont.truetype(p, int(430*u)); break
    if font is None:
        font = ImageFont.load_default()
    bbox = d.textbbox((0,0),"简",font=font)
    tw,th = bbox[2]-bbox[0], bbox[3]-bbox[1]
    d.text(((S-tw)/2-bbox[0],(S-th)/2-bbox[1]-int(10*u)), "简", font=font, fill=GREEN)
    d.ellipse([int(690*u),int(690*u),int(790*u),int(772*u)], fill=GREEN_LT)
    d.line([(int(700*u),int(776*u)),(int(772*u),int(706*u))], fill=GREEN, width=int(10*u))
    return finish(img, size)


SCHEMES = {"a-ledger-sprout": icon_a, "b-income-chart": icon_b, "c-jian-seal": icon_c}
SIZES = [1024,512,192,180,152,120,96,64,32]
MASKABLE_SIZES = [192, 512]

if __name__ == "__main__":
    for key, fn in SCHEMES.items():
        d = os.path.join(OUT, key)
        os.makedirs(d, exist_ok=True)
        for s in SIZES:
            fn(s).save(os.path.join(d, f"icon-{s}.png"))
        print(f"[OK] {key}: {len(SIZES)} sizes")
    # maskable（仅主推方案）
    md = os.path.join(OUT, "a-ledger-sprout")
    for s in MASKABLE_SIZES:
        icon_a_maskable(s).save(os.path.join(md, f"icon-maskable-{s}.png"))
        # 复制到根目录作为 PWA 标准命名
        import shutil
        shutil.copy(os.path.join(md, f"icon-maskable-{s}.png"),
                    os.path.join(OUT, f"icon-maskable-{s}.png"))
    print(f"[OK] maskable: {MASKABLE_SIZES}")
    print("DONE")
