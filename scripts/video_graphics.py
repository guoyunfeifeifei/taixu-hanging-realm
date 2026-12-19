"""Compose the storyboard sheet and QA contact sheet for the film."""
import os
import subprocess
import sys
import tempfile
from PIL import Image, ImageDraw, ImageFont, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
VIDEO = os.path.join(ROOT, "video")
STILLS = os.path.join(VIDEO, "stills")

FONT_CANDIDATES = {
    "regular": ["C:/Windows/Fonts/georgia.ttf", "/System/Library/Fonts/Supplemental/Georgia.ttf", "/usr/share/fonts/truetype/liberation/LiberationSerif-Regular.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf"],
    "bold": ["C:/Windows/Fonts/georgiab.ttf", "/System/Library/Fonts/Supplemental/Georgia Bold.ttf", "/usr/share/fonts/truetype/liberation/LiberationSerif-Bold.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf"],
    "italic": ["C:/Windows/Fonts/georgiai.ttf", "/System/Library/Fonts/Supplemental/Georgia Italic.ttf", "/usr/share/fonts/truetype/liberation/LiberationSerif-Italic.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSerif-Italic.ttf"],
    "sans": ["C:/Windows/Fonts/segoeui.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"],
    "sansbold": ["C:/Windows/Fonts/segoeuib.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"],
}


def font(kind, size):
    for p in FONT_CANDIDATES[kind]:
        if os.path.exists(p):
            try:
                return ImageFont.truetype(p, size)
            except Exception:
                pass
    return ImageFont.load_default()


def text_w(draw, text, f):
    b = draw.textbbox((0, 0), text, font=f)
    return b[2] - b[0]


def wrap(draw, text, f, max_w):
    words = text.split()
    lines, cur = [], ""
    for w in words:
        test = (cur + " " + w).strip()
        if text_w(draw, test, f) <= max_w:
            cur = test
        else:
            if cur:
                lines.append(cur)
            cur = w
    if cur:
        lines.append(cur)
    return lines


def round_corners(img, radius):
    mask = Image.new("L", img.size, 0)
    d = ImageDraw.Draw(mask)
    d.rounded_rectangle([0, 0, img.size[0] - 1, img.size[1] - 1], radius=radius, fill=255)
    out = img.convert("RGBA")
    out.putalpha(mask)
    return out


SHOTS = [
    ("01", "0.00 to 4.50 s", "EXTREME WIDE · DAWN", "The Hanging Realm", "A jade world adrift on the cloud sea. Opening title over the whole floating realm."),
    ("02", "4.50 to 8.25 s", "MEDIUM · CELADON", "The Cloud Stair", "Stone steps climb a thousand feet; travelers pass like seeds of dust."),
    ("03", "8.25 to 12.00 s", "MEDIUM · CELADON", "Mirror Lake", "A cascade falls from the palace; a pavilion floats on the mirror."),
    ("04", "12.00 to 15.50 s", "CLOSE · DUSK", "Peach Blossom Village", "Petals drift past lantern light while the old tree keeps its years."),
    ("05", "15.50 to 18.50 s", "EXTREME CLOSE-UP · DUSK", "A Grain of Dust", "One lantern, a few stone steps, and a mountain that does not notice."),
    ("06", "18.50 to 22.00 s", "MEDIUM WIDE · DUSK", "Bridge to Penglai", "A stone span crosses the blue void; lanterns wake one by one."),
    ("07", "22.00 to 25.00 s", "WIDE · MOONLIT", "Sea of Clouds", "Three floating isles, a thousand lanterns, one piece of jade in the dark."),
    ("08", "25.00 to 28.00 s", "END CARD · MOONLIT", "The Hanging Realm", "Title, site address and edition links over the night sky."),
]


def make_storyboard():
    W = 2400
    margin = 70
    gap = 26
    cols = 4
    cell_w = (W - 2 * margin - gap * (cols - 1)) // cols
    img_h = round(cell_w * 9 / 16)
    label_h = 146
    row_gap = 28
    header_h = 230
    footer_h = 86
    rows = 2
    H = header_h + rows * (img_h + label_h) + (rows - 1) * row_gap + footer_h + 46
    sheet = Image.new("RGB", (W, H), (7, 15, 29))
    d = ImageDraw.Draw(sheet)
    # subtle top glow bands
    for i in range(190):
        a = int(24 * (1 - i / 190) ** 2)
        d.rectangle([0, i, W, i + 1], fill=(7 + a // 2, 15 + a // 2, 29 + a))
    # header
    f_kick = font("sansbold", 20)
    f_title = font("bold", 82)
    f_meta = font("regular", 25)
    d.text((margin, 52), "THE HANGING REALM  ·  A PROCEDURAL FILM IN THREE.JS", font=f_kick, fill=(255, 205, 140))
    d.text((margin - 3, 84), "Storyboard", font=f_title, fill=(255, 247, 233))
    meta_lines = [
        "28.0 seconds · 672 frames · 24 fps · 1920 × 1080",
        "H.264 High · yuv420p · BT.709 · AAC 48 kHz stereo · English only",
        "4 shot scales: wide · medium · close · extreme close-up",
    ]
    for i, line in enumerate(meta_lines):
        d.text((W - margin - text_w(d, line, f_meta), 108 + i * 35), line, font=f_meta, fill=(206, 196, 184))
    d.line([(margin, header_h - 24), (W - margin, header_h - 24)], fill=(64, 58, 50), width=1)

    f_num = font("sansbold", 19)
    f_name = font("bold", 35)
    f_desc = font("italic", 20)
    f_type = font("regular", 19)
    for idx, (num, span, kind, title, desc) in enumerate(SHOTS):
        r, c = divmod(idx, cols)
        x = margin + c * (cell_w + gap)
        y = header_h + r * (img_h + label_h + row_gap)
        src = os.path.join(STILLS, "shot-%s.jpg" % num)
        if os.path.exists(src):
            im = Image.open(src).convert("RGB").resize((cell_w, img_h), Image.LANCZOS)
        else:
            im = Image.new("RGB", (cell_w, img_h), (16, 28, 44))
        # soft shadow under card
        shadow = Image.new("RGBA", (cell_w + 40, img_h + 40), (0, 0, 0, 0))
        sd = ImageDraw.Draw(shadow)
        sd.rounded_rectangle([20, 24, 20 + cell_w, 24 + img_h], radius=14, fill=(0, 0, 0, 150))
        shadow = shadow.filter(ImageFilter.GaussianBlur(10))
        sheet.paste(shadow, (x - 20, y - 14), shadow)
        card = round_corners(im, 12)
        sheet.paste(card, (x, y), card)
        d.rounded_rectangle([x, y, x + cell_w - 1, y + img_h - 1], radius=12, outline=(255, 220, 170), width=1)
        ty = y + img_h + 16
        # line 1: number + span + shot scale
        d.text((x + 2, ty), num, font=f_num, fill=(255, 205, 140))
        line1 = "  " + span + "   ·   " + kind
        d.text((x + 2 + text_w(d, num, f_num), ty + 1), line1, font=f_type, fill=(255, 205, 140))
        d.text((x + 1, ty + 30), title, font=f_name, fill=(255, 247, 233))
        lines = wrap(d, desc, f_desc, cell_w - 10)[:2]
        for li, ln in enumerate(lines):
            d.text((x + 2, ty + 78 + li * 26), ln, font=f_desc, fill=(208, 198, 186))

    # footer timeline bar
    fy = H - footer_h + 6
    d.line([(margin, fy), (W - margin, fy)], fill=(48, 52, 62), width=2)
    # proportional shot segments
    x0, x1 = margin, W - margin
    total = 28.0
    cuts = [0, 4.5, 8.25, 12.0, 15.5, 18.5, 22.0, 25.0, 28.0]
    for i in range(8):
        sx = x0 + (x1 - x0) * cuts[i] / total
        ex = x0 + (x1 - x0) * cuts[i + 1] / total
        col = (255, 205, 140) if i < 7 else (150, 170, 220)
        d.rectangle([sx + 2, fy - 2, ex - 2, fy + 4], fill=col)
        d.text((sx + 3, fy + 14), SHOTS[i][0], font=f_kick, fill=(206, 196, 184))
    f_foot = font("regular", 20)
    foot = "Full-bleed 3D render · fade through black 0.44 s at each cut · opening fade 0.75 s · closing fade 0.78 s"
    d.text((W - margin - text_w(d, foot, f_foot), fy - 34), foot, font=f_foot, fill=(170, 164, 156))
    out = os.path.join(VIDEO, "storyboard.jpg")
    sheet.save(out, quality=92, optimize=True)
    print("wrote", os.path.basename(out), sheet.size)


def make_qa_sheet(mp4):
    times = [1.9, 3.3, 5.6, 7.0, 9.5, 11.0, 13.5, 15.1, 17.0, 20.2, 23.6, 26.6]
    tmp = tempfile.mkdtemp(prefix="taixu-qa-")
    thumbs = []
    for i, t in enumerate(times):
        fp = os.path.join(tmp, "q%02d.jpg" % i)
        r = subprocess.run(["ffmpeg", "-y", "-hide_banner", "-loglevel", "error", "-ss", str(t), "-i", mp4, "-frames:v", "1", "-q:v", "2", fp], capture_output=True)
        if r.returncode != 0 or not os.path.exists(fp):
            print("frame extract failed at", t, r.stderr.decode("utf-8", "ignore")[:200])
            continue
        thumbs.append((t, Image.open(fp).convert("RGB")))
    cols = 4
    rows = (len(thumbs) + cols - 1) // cols
    cell_w, cell_h = 544, 306
    gap = 22
    margin = 48
    W = margin * 2 + cols * cell_w + (cols - 1) * gap
    H = 130 + rows * (cell_h + 42) + (rows - 1) * gap + 42
    sheet = Image.new("RGB", (W, H), (7, 15, 29))
    d = ImageDraw.Draw(sheet)
    d.text((margin, 34), "THE HANGING REALM  ·  QA CONTACT SHEET", font=font("sansbold", 21), fill=(255, 205, 140))
    d.text((margin, 66), "Frames sampled from the finished MP4 · 1920 × 1080 · 24 fps", font=font("regular", 25), fill=(235, 228, 216))
    for i, (t, im) in enumerate(thumbs):
        r, c = divmod(i, cols)
        x = margin + c * (cell_w + gap)
        y = 130 + r * (cell_h + 42 + gap)
        sheet.paste(im.resize((cell_w, cell_h), Image.LANCZOS), (x, y))
        d.rectangle([x, y, x + cell_w - 1, y + cell_h - 1], outline=(70, 72, 82), width=1)
        label = "t = %05.2f s" % t
        d.text((x + 2, y + cell_h + 9), label, font=font("sansbold", 20), fill=(255, 205, 140))
    out = os.path.join(VIDEO, "qa-sheet.jpg")
    sheet.save(out, quality=90, optimize=True)
    print("wrote", os.path.basename(out), sheet.size)


if __name__ == "__main__":
    make_storyboard()
    mp4 = sys.argv[1] if len(sys.argv) > 1 else os.path.join(VIDEO, "final", "the-hanging-realm.mp4")
    if os.path.exists(mp4):
        make_qa_sheet(mp4)