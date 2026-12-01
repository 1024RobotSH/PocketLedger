from __future__ import annotations

from pathlib import Path
from typing import Sequence

from PIL import Image, ImageDraw


SIZE = 1024
SUPERSAMPLE = 4
BRAND_DEEP = (21, 128, 61)
PRIMARY_DARK = (34, 197, 94)
LEAF = (134, 239, 172)
LEAF_LINE = (220, 252, 231)
PAGE_LINE = (134, 239, 172)
SIZES = (1024, 512, 192, 180, 152, 120, 96, 64, 32)

LEFT_PAGE = (
    ("M", 512, 446),
    ("C", 512, 420, 494, 402, 464, 397),
    ("L", 306, 365),
    ("C", 258, 357, 222, 385, 222, 429),
    ("L", 222, 635),
    ("C", 222, 675, 247, 698, 284, 705),
    ("L", 416, 731),
    ("C", 454, 739, 484, 752, 512, 776),
    ("Z",),
)
RIGHT_PAGE = (
    ("M", 512, 446),
    ("C", 512, 420, 530, 402, 560, 397),
    ("L", 718, 365),
    ("C", 766, 357, 802, 385, 802, 429),
    ("L", 802, 635),
    ("C", 802, 675, 777, 698, 740, 705),
    ("L", 608, 731),
    ("C", 570, 739, 540, 752, 512, 776),
    ("Z",),
)
LEFT_LEAF = (
    ("M", 508, 298),
    ("C", 470, 290, 430, 268, 410, 237),
    ("C", 386, 200, 397, 161, 414, 137),
    ("C", 458, 148, 492, 180, 507, 219),
    ("C", 517, 245, 517, 274, 508, 298),
    ("Z",),
)
RIGHT_LEAF = (
    ("M", 516, 291),
    ("C", 520, 252, 539, 214, 572, 190),
    ("C", 609, 163, 651, 166, 679, 180),
    ("C", 673, 223, 649, 259, 613, 279),
    ("C", 584, 294, 548, 301, 516, 291),
    ("Z",),
)
STEM = (
    ("M", 512, 403),
    ("C", 513, 363, 510, 325, 512, 278),
)
LEFT_VEIN = (
    ("M", 507, 276),
    ("C", 474, 250, 447, 219, 422, 178),
)
RIGHT_VEIN = (
    ("M", 521, 276),
    ("C", 566, 260, 608, 231, 650, 191),
)
BOOK_SPINE = (
    ("M", 512, 452),
    ("C", 512, 548, 512, 661, 512, 768),
)
PAGE_RULES = (
    (("M", 276, 477), ("C", 332, 485, 389, 494, 451, 509)),
    (("M", 276, 536), ("C", 337, 545, 394, 557, 451, 574)),
    (("M", 277, 595), ("C", 337, 606, 394, 619, 451, 638)),
    (("M", 573, 509), ("C", 635, 494, 692, 485, 748, 477)),
    (("M", 573, 574), ("C", 630, 557, 687, 545, 748, 536)),
    (("M", 573, 638), ("C", 630, 619, 687, 606, 747, 595)),
)


def _svg_path(commands: Sequence[tuple]) -> str:
    return " ".join(
        command + (" " + " ".join(str(value) for value in values) if values else "")
        for command, *values in commands
    )


def _svg_master() -> str:
    return f"""<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
  <defs>
    <linearGradient id="brand" x1="0%" y1="100%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#15803D"/>
      <stop offset="100%" stop-color="#22C55E"/>
    </linearGradient>
  </defs>
  <rect width="1024" height="1024" rx="229" fill="url(#brand)"/>
  <g fill="#FFFFFF">
    <path d="{_svg_path(LEFT_PAGE)}"/>
    <path d="{_svg_path(RIGHT_PAGE)}"/>
  </g>
  <g fill="none" stroke="#86EFAC" stroke-width="16" stroke-linecap="round">
    {''.join(f'<path d="{_svg_path(rule)}"/>' for rule in PAGE_RULES)}
  </g>
  <path d="{_svg_path(BOOK_SPINE)}" fill="none" stroke="#DCFCE7" stroke-width="12" stroke-linecap="round"/>
  <path d="{_svg_path(STEM)}" fill="none" stroke="#DCFCE7" stroke-width="20" stroke-linecap="round"/>
  <g fill="#86EFAC">
    <path d="{_svg_path(LEFT_LEAF)}"/>
    <path d="{_svg_path(RIGHT_LEAF)}"/>
  </g>
  <g fill="none" stroke="#DCFCE7" stroke-width="8" stroke-linecap="round">
    <path d="{_svg_path(LEFT_VEIN)}"/>
    <path d="{_svg_path(RIGHT_VEIN)}"/>
  </g>
</svg>
"""


def _background(size: int, maskable: bool) -> Image.Image:
    if maskable:
        return Image.new("RGBA", (size, size), (*BRAND_DEEP, 255))

    image = Image.new("RGBA", (size, size))
    pixels = image.load()
    denominator = max(1, 2 * (size - 1))
    for y in range(size):
        for x in range(size):
            ratio = (x + size - 1 - y) / denominator
            color = tuple(
                round(start + (end - start) * ratio)
                for start, end in zip(BRAND_DEEP, PRIMARY_DARK)
            )
            pixels[x, y] = (*color, 255)

    mask = Image.new("L", (size, size), 0)
    ImageDraw.Draw(mask).rounded_rectangle(
        (0, 0, size - 1, size - 1),
        radius=round(size * 0.2237),
        fill=255,
    )
    image.putalpha(mask)

    return image


def _sample_path(
    commands: Sequence[tuple], foreground_scale: float
) -> list[tuple[float, float]]:
    points = []
    current = None
    start = None

    def transform(x: float, y: float) -> tuple[float, float]:
        return (
            SIZE / 2 + (x - SIZE / 2) * foreground_scale,
            SIZE / 2 + (y - SIZE / 2) * foreground_scale,
        )

    for command, *values in commands:
        if command == "M":
            current = (values[0], values[1])
            start = current
            points.append(transform(*current))
        elif command == "L":
            current = (values[0], values[1])
            points.append(transform(*current))
        elif command == "C":
            x0, y0 = current
            x1, y1, x2, y2, x3, y3 = values
            for step in range(1, 33):
                t = step / 32
                inverse = 1 - t
                x = (
                    inverse**3 * x0
                    + 3 * inverse**2 * t * x1
                    + 3 * inverse * t**2 * x2
                    + t**3 * x3
                )
                y = (
                    inverse**3 * y0
                    + 3 * inverse**2 * t * y1
                    + 3 * inverse * t**2 * y2
                    + t**3 * y3
                )
                points.append(transform(x, y))
            current = (x3, y3)
        elif command == "Z":
            if start is not None:
                points.append(transform(*start))
                current = start

    return points


def _draw_path(
    draw: ImageDraw.ImageDraw,
    commands: Sequence[tuple],
    color: tuple[int, ...],
    canvas_scale: float,
    foreground_scale: float,
    stroke: float | None = None,
) -> None:
    points = [
        (round(x * canvas_scale), round(y * canvas_scale))
        for x, y in _sample_path(commands, foreground_scale)
    ]
    if stroke is None:
        draw.polygon(points, fill=color)
        return

    width = max(1, round(stroke * canvas_scale * foreground_scale))
    draw.line(points, fill=color, width=width, joint="curve")
    radius = width // 2
    for x, y in (points[0], points[-1]):
        draw.ellipse((x - radius, y - radius, x + radius, y + radius), fill=color)


def _render(size: int, maskable: bool = False) -> Image.Image:
    scale = SUPERSAMPLE
    canvas_size = size * scale
    coordinate_scale = canvas_size / SIZE
    foreground_scale = 0.86 if maskable else 1.0
    image = _background(canvas_size, maskable)
    draw = ImageDraw.Draw(image)

    for page in (LEFT_PAGE, RIGHT_PAGE):
        _draw_path(
            draw, page, (255, 255, 255, 255), coordinate_scale, foreground_scale
        )

    for rule in PAGE_RULES:
        _draw_path(
            draw,
            rule,
            (*PAGE_LINE, 255),
            coordinate_scale,
            foreground_scale,
            stroke=16,
        )

    _draw_path(
        draw,
        BOOK_SPINE,
        (*LEAF_LINE, 255),
        coordinate_scale,
        foreground_scale,
        stroke=12,
    )
    _draw_path(
        draw,
        STEM,
        (*LEAF_LINE, 255),
        coordinate_scale,
        foreground_scale,
        stroke=20,
    )

    for leaf in (LEFT_LEAF, RIGHT_LEAF):
        _draw_path(draw, leaf, (*LEAF, 255), coordinate_scale, foreground_scale)

    for vein in (LEFT_VEIN, RIGHT_VEIN):
        _draw_path(
            draw,
            vein,
            (*LEAF_LINE, 255),
            coordinate_scale,
            foreground_scale,
            stroke=8,
        )

    return image.resize((size, size), Image.Resampling.LANCZOS)


def _save_png(image: Image.Image, path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    image.save(path, format="PNG", optimize=True)


def main() -> None:
    preview_dir = Path(__file__).resolve().parent
    repository_root = preview_dir.parents[2]
    app_icons_dir = repository_root / "public" / "icons"
    variants_dir = preview_dir / "a-ledger-sprout"
    master = _svg_master().encode("utf-8")

    for path in (preview_dir / "icon-master.svg", app_icons_dir / "icon-master.svg"):
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(master)

    for size in SIZES:
        _save_png(_render(size), variants_dir / f"icon-{size}.png")

    preview_icons = {
        "icon-512.png": _render(512),
        "icon-192.png": _render(192),
        "icon-maskable-512.png": _render(512, maskable=True),
        "icon-maskable-192.png": _render(192, maskable=True),
        "apple-touch-icon.png": _render(180),
        "favicon-32.png": _render(32),
    }

    for name, image in preview_icons.items():
        _save_png(image, preview_dir / name)
        _save_png(image, app_icons_dir / name)

    for size in (512, 192):
        image = preview_icons[f"icon-maskable-{size}.png"]
        _save_png(image, variants_dir / f"icon-maskable-{size}.png")

    (repository_root / "public" / "icon.svg").write_bytes(master)
    print(f"Generated icon assets in {preview_dir} and {app_icons_dir}")


if __name__ == "__main__":
    main()
