"""生成 LifeHud 项目页图标的像素画（32x32 画布，8 倍最近邻放大到 256x256）。

风格对齐 blog/src/assets/icons/nowtree-icon.png：纯色块像素画 + 深色描边。
主题：2x2 面板 = 一个 HUD，四格分别是「任务清单 / 天气 / 活跃柱状 / 体重折线」。
"""
import os
from PIL import Image, ImageDraw

S = 32  # 逻辑像素网格
SCALE = 8  # 放大倍率 → 256x256

K = (17, 24, 39)  # 深色描边
P = (34, 50, 82)  # 面板底色
A = (59, 108, 246)  # 主题蓝（强调）
L = (139, 172, 255)  # 浅蓝
W = (232, 238, 248)  # 近白
Y = (242, 193, 78)  # 暖黄（太阳）

im = Image.new("RGBA", (S, S), (0, 0, 0, 0))
d = ImageDraw.Draw(im)

# ---- 四个面板：13x13，间距 2，外边距 2 ----
panels = [(2, 2), (17, 2), (2, 17), (17, 17)]
for ox, oy in panels:
    d.rounded_rectangle([ox, oy, ox + 12, oy + 12], radius=2, fill=P, outline=K, width=1)


def rect(ox, oy, x0, y0, x1, y1, color):
    """面板内本地坐标（含端点）的矩形。"""
    d.rectangle([ox + x0, oy + y0, ox + x1, oy + y1], fill=color)


# ---- 左上：任务清单（勾选框 + 文字条） ----
ox, oy = panels[0]
for i, y in enumerate((3, 6, 9)):
    rect(ox, oy, 2, y, 3, y + 1, A if i == 0 else L)
    rect(ox, oy, 5, y, 10 - i, y + 1, W if i == 0 else L)

# ---- 右上：天气（太阳 + 云） ----
ox, oy = panels[1]
# 太阳：4x4 实心块 + 三个方向的短光芒
rect(ox, oy, 7, 1, 9, 3, Y)
rect(ox, oy, 6, 2, 6, 2, Y)  # 左光芒
rect(ox, oy, 10, 2, 10, 2, Y)  # 右光芒
rect(ox, oy, 8, 4, 8, 4, Y)  # 下光芒
# 云：四层，从左下压住太阳底边
rect(ox, oy, 4, 7, 7, 7, W)  # 云顶凸起
rect(ox, oy, 3, 8, 9, 8, W)  # 云肩
rect(ox, oy, 2, 9, 10, 9, W)  # 云身
rect(ox, oy, 2, 10, 10, 10, W)  # 云底

# ---- 左下：活跃柱状（高矮不一的竖条） ----
ox, oy = panels[2]
rect(ox, oy, 1, 11, 11, 11, K)  # 基线
bars = [(2, 4, A), (4, 7, L), (6, 3, A), (8, 8, L), (10, 6, A)]
for x, h, color in bars:
    rect(ox, oy, x, 11 - h, x + 1, 10, color)

# ---- 右下：体重折线（上升趋势 + 点） ----
ox, oy = panels[3]
AX = (96, 112, 145)  # 坐标轴（比描边浅，才看得见）
rect(ox, oy, 2, 2, 2, 10, AX)  # 纵轴
rect(ox, oy, 2, 10, 10, 10, AX)  # 横轴
pts = [(3, 9), (5, 8), (7, 7), (8, 5), (10, 3)]
d.line([(ox + x, oy + y) for x, y in pts], fill=L, width=1)
for x, y in (pts[0], pts[-1]):
    d.rectangle([ox + x - 1, oy + y - 1, ox + x, oy + y], fill=W)

im = im.resize((S * SCALE, S * SCALE), Image.NEAREST)
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "src", "assets", "icons", "lifehud-icon.png")
im.save(os.path.normpath(out))
print("saved", im.size, im.mode)
