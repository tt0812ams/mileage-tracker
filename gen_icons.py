"""PWAアプリアイコン生成スクリプト。一度実行すればicons/に192x192・512x512のPNGが作られる。"""
from PIL import Image, ImageDraw

BG_COLOR = (0, 121, 107)  # teal
FG_COLOR = (255, 255, 255)


def draw_fuel_drop_icon(size: int) -> Image.Image:
    img = Image.new("RGB", (size, size), BG_COLOR)
    draw = ImageDraw.Draw(img)

    cx, cy = size / 2, size / 2
    r = size * 0.22

    # 燃料の雫（円＋三角）を中央やや下に配置
    circle_cy = cy + size * 0.06
    draw.ellipse(
        [cx - r, circle_cy - r, cx + r, circle_cy + r],
        fill=FG_COLOR,
    )
    tip_y = circle_cy - r - size * 0.24
    draw.polygon(
        [
            (cx, tip_y),
            (cx - r * 0.85, circle_cy - r * 0.15),
            (cx + r * 0.85, circle_cy - r * 0.15),
        ],
        fill=FG_COLOR,
    )

    # 走行距離計をイメージした下部のバー
    bar_w = size * 0.5
    bar_h = size * 0.07
    bar_y = size * 0.78
    draw.rounded_rectangle(
        [cx - bar_w / 2, bar_y, cx + bar_w / 2, bar_y + bar_h],
        radius=bar_h / 2,
        fill=FG_COLOR,
    )

    return img


if __name__ == "__main__":
    for size in (192, 512):
        icon = draw_fuel_drop_icon(size)
        icon.save(f"icons/icon-{size}.png")
    print("icons generated")
