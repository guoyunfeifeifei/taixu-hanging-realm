"""Compose the storyboard sheet and QA contact sheet for the film (English or Chinese edition)."""
import os
import subprocess
import sys
import tempfile
from PIL import Image, ImageDraw, ImageFont, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
VIDEO = os.path.join(ROOT, "video")

# CLI: video_graphics.py [--lang en|zh] [mp4]
_raw_args = sys.argv[1:]
LANG = "en"
_mp4_arg = None
_i = 0
while _i < len(_raw_args):
    _a = _raw_args[_i]
    if _a == "--lang" and _i + 1 < len(_raw_args):
        LANG = _raw_args[_i + 1]
        _i += 2
    elif _a.startswith("--lang="):
        LANG = _a.split("=", 1)[1]
        _i += 1
    else:
        _mp4_arg = _a
        _i += 1
IS_ZH = LANG.lower().startswith("zh")

FONT_CANDIDATES = {
    "regular": ["C:/Windows/Fonts/georgia.ttf", "/System/Library/Fonts/Supplemental/Georgia.ttf", "/usr/share/fonts/truetype/liberation/LiberationSerif-Regular.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf"],
    "bold": ["C:/Windows/Fonts/georgiab.ttf", "/System/Library/Fonts/Supplemental/Georgia Bold.ttf", "/usr/share/fonts/truetype/liberation/LiberationSerif-Bold.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf"],
    "italic": ["C:/Windows/Fonts/georgiai.ttf", "/System/Library/Fonts/Supplemental/Georgia Italic.ttf", "/usr/share/fonts/truetype/liberation/LiberationSerif-Italic.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSerif-Italic.ttf"],
    "sans": ["C:/Windows/Fonts/segoeui.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"],
    "sansbold": ["C:/Windows/Fonts/segoeuib.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"],
    "zh_title": ["C:/Windows/Fonts/simkai.ttf", "C:/Windows/Fonts/STKAITI.TTF", "/System/Library/Fonts/Supplemental/Kaiti.ttc", "/usr/share/fonts/opentype/noto/NotoSerifCJK-Bold.ttc", "/usr/share/fonts/truetype/arphic/ukai.ttc"],
    "zh_serif": ["C:/Windows/Fonts/simsun.ttc", "C:/Windows/Fonts/simfang.ttf", "/System/Library/Fonts/Supplemental/Songti.ttc", "/usr/share/fonts/opentype/noto/NotoSerifCJK-Regular.ttc", "/usr/share/fonts/truetype/arphic/uming.ttc"],
    "zh_sans": ["C:/Windows/Fonts/msyh.ttc", "C:/Windows/Fonts/Deng.ttf", "C:/Windows/Fonts/simhei.ttf", "/System/Library/Fonts/PingFang.ttc", "/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc"],
    "zh_sansbold": ["C:/Windows/Fonts/msyhbd.ttc", "C:/Windows/Fonts/simhei.ttf", "/System/Library/Fonts/PingFang.ttc", "/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc"],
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


def wrap_cjk(draw, text, f, max_w):
    """Character-level wrap for Chinese copy, keeping closing punctuation off the start of a line."""
    lines, cur = [], ""
    no_start = "，。、；：！？）》」』”’"
    for ch in text:
        if ch == "\n":
            lines.append(cur)
            cur = ""
            continue
        test = cur + ch
        if text_w(draw, test, f) <= max_w or (not cur) or ch in no_start:
            cur = test
        else:
            lines.append(cur)
            cur = ch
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


SHOTS_EN = [
    ("01", "0.00 to 4.50 s", "EXTREME WIDE · DAWN", "The Hanging Realm", "A jade world adrift on the cloud sea. Opening title over the whole floating realm."),
    ("02", "4.50 to 8.25 s", "MEDIUM · CELADON", "The Cloud Stair", "Stone steps climb a thousand feet; travelers pass like seeds of dust."),
    ("03", "8.25 to 12.00 s", "MEDIUM · CELADON", "Mirror Lake", "A cascade falls from the palace; a pavilion floats on the mirror."),
    ("04", "12.00 to 15.50 s", "CLOSE · DUSK", "Peach Blossom Village", "Petals drift past lantern light while the old tree keeps its years."),
    ("05", "15.50 to 18.50 s", "EXTREME CLOSE-UP · DUSK", "A Grain of Dust", "One lantern, a few stone steps, and a mountain that does not notice."),
    ("06", "18.50 to 22.00 s", "MEDIUM WIDE · DUSK", "Bridge to Penglai", "A stone span crosses the blue void; lanterns wake one by one."),
    ("07", "22.00 to 25.00 s", "WIDE · MOONLIT", "Sea of Clouds", "Three floating isles, a thousand lanterns, one piece of jade in the dark."),
    ("08", "25.00 to 28.00 s", "END CARD · MOONLIT", "The Hanging Realm", "Title, site address and edition links over the night sky."),
]

SHOTS_ZH = [
    ("01", "0.00–4.50 秒", "大远景 · 晨曦", "太虚悬境", "青绿江山悬于云海之上，片名在整座浮岛前缓缓浮现。"),
    ("02", "4.50–8.25 秒", "中景 · 青岚", "云梯问天", "石阶盘千仞，行人一芥微。云梯绕崖而上，宫阙飞瀑垂落。"),
    ("03", "8.25–12.00 秒", "中景 · 青岚", "天池镜影", "水底流霞色，亭浮明镜中。天池、映月亭与飞瀑层层递进。"),
    ("04", "12.00–15.50 秒", "近景 · 暮金", "桃源人家", "阡陌桑竹里，桃夭不知年。桃树荫庇灯火人家，落英纷飞。"),
    ("05", "15.50–18.50 秒", "特写 · 暮金", "一芥行人", "一盏灯，几级石阶，一座不曾留意的山。镜头跟拍提灯人。"),
    ("06", "18.50–22.00 秒", "中远景 · 暮金", "蓬莱飞阁", "一桥横碧落，飞阁出云来。石桥连通东屿，夕阳沉入塔后。"),
    ("07", "22.00–25.00 秒", "远景 · 月夜", "云海俯瞰", "忽闻海上有仙山，山在虚无缥缈间。群岛灯火尽收一眸。"),
    ("08", "25.00–28.00 秒", "片尾 · 月夜", "太虚悬境", "片名、网址与版本入口在夜色中淡入，最后淡出至黑场。"),
]


def make_storyboard():
    shots = SHOTS_ZH if IS_ZH else SHOTS_EN
    stills_dir = os.path.join(VIDEO, "stills-zh" if IS_ZH else "stills")
    out_name = "storyboard-zh.jpg" if IS_ZH else "storyboard.jpg"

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

    if IS_ZH:
        f_kick = font("zh_sansbold", 20)
        f_title = font("zh_title", 84)
        f_meta = font("zh_serif", 24)
        f_num = font("zh_sansbold", 19)
        f_name = font("zh_title", 36)
        f_desc = font("zh_serif", 20)
        f_type = font("zh_sansbold", 18)
        f_foot = font("zh_sans", 20)
        kicker = "太虚悬境  ·  程序化青绿山水影片"
        heading = "分镜总览"
        meta_lines = [
            "28.0 秒 · 672 帧 · 24 fps · 1920 × 1080",
            "H.264 High · yuv420p · BT.709 · AAC 48 kHz 立体声 · 全中文",
            "四种景别：远景 · 中景 · 近景 · 特写",
        ]
        footer = "全幅三维渲染 · 切镜黑场过渡 0.44 秒 · 片头淡入 0.75 秒 · 片尾淡出 0.78 秒"
        wrap_fn = wrap_cjk
    else:
        f_kick = font("sansbold", 20)
        f_title = font("bold", 82)
        f_meta = font("regular", 25)
        f_num = font("sansbold", 19)
        f_name = font("bold", 35)
        f_desc = font("italic", 20)
        f_type = font("regular", 19)
        f_foot = font("regular", 20)
        kicker = "THE HANGING REALM  ·  A PROCEDURAL FILM IN THREE.JS"
        heading = "Storyboard"
        meta_lines = [
            "28.0 seconds · 672 frames · 24 fps · 1920 × 1080",
            "H.264 High · yuv420p · BT.709 · AAC 48 kHz stereo · English only",
            "4 shot scales: wide · medium · close · extreme close-up",
        ]
        footer = "Full-bleed 3D render · fade through black 0.44 s at each cut · opening fade 0.75 s · closing fade 0.78 s"
        wrap_fn = wrap

    # header
    d.text((margin, 52), kicker, font=f_kick, fill=(255, 205, 140))
    d.text((margin - 3, 84), heading, font=f_title, fill=(255, 247, 233))
    for i, line in enumerate(meta_lines):
        d.text((W - margin - text_w(d, line, f_meta), 108 + i * 35), line, font=f_meta, fill=(206, 196, 184))
    d.line([(margin, header_h - 24), (W - margin, header_h - 24)], fill=(64, 58, 50), width=1)

    for idx, (num, span, kind, title, desc) in enumerate(shots):
        r, c = divmod(idx, cols)
        x = margin + c * (cell_w + gap)
        y = header_h + r * (img_h + label_h + row_gap)
        src = os.path.join(stills_dir, "shot-%s.jpg" % num)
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
        lines = wrap_fn(d, desc, f_desc, cell_w - 10)[:2]
        for li, ln in enumerate(lines):
            d.text((x + 2, ty + 80 + li * 27), ln, font=f_desc, fill=(208, 198, 186))

    # footer timeline bar
    fy = H - footer_h + 6
    d.line([(margin, fy), (W - margin, fy)], fill=(48, 52, 62), width=2)
    x0, x1 = margin, W - margin
    total = 28.0
    cuts = [0, 4.5, 8.25, 12.0, 15.5, 18.5, 22.0, 25.0, 28.0]
    for i in range(8):
        sx = x0 + (x1 - x0) * cuts[i] / total
        ex = x0 + (x1 - x0) * cuts[i + 1] / total
        col = (255, 205, 140) if i < 7 else (150, 170, 220)
        d.rectangle([sx + 2, fy - 2, ex - 2, fy + 4], fill=col)
        d.text((sx + 3, fy + 14), shots[i][0], font=f_kick, fill=(206, 196, 184))
    d.text((W - margin - text_w(d, footer, f_foot), fy - 34), footer, font=f_foot, fill=(170, 164, 156))
    out = os.path.join(VIDEO, out_name)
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
    if IS_ZH:
        f_kick = font("zh_sansbold", 21)
        f_sub = font("zh_serif", 25)
        f_label = font("zh_sansbold", 20)
        kicker = "太虚悬境  ·  成片质检抽帧"
        sub = "从成片 MP4 抽取的 12 帧 · 1920 × 1080 · 24 fps"
        out_name = "qa-sheet-zh.jpg"
    else:
        f_kick = font("sansbold", 21)
        f_sub = font("regular", 25)
        f_label = font("sansbold", 20)
        kicker = "THE HANGING REALM  ·  QA CONTACT SHEET"
        sub = "Frames sampled from the finished MP4 · 1920 × 1080 · 24 fps"
        out_name = "qa-sheet.jpg"
    d.text((margin, 34), kicker, font=f_kick, fill=(255, 205, 140))
    d.text((margin, 66), sub, font=f_sub, fill=(235, 228, 216))
    for i, (t, im) in enumerate(thumbs):
        r, c = divmod(i, cols)
        x = margin + c * (cell_w + gap)
        y = 130 + r * (cell_h + 42 + gap)
        sheet.paste(im.resize((cell_w, cell_h), Image.LANCZOS), (x, y))
        d.rectangle([x, y, x + cell_w - 1, y + cell_h - 1], outline=(70, 72, 82), width=1)
        label = ("时间 %05.2f s" % t) if IS_ZH else ("t = %05.2f s" % t)
        d.text((x + 2, y + cell_h + 9), label, font=f_label, fill=(255, 205, 140))
    out = os.path.join(VIDEO, out_name)
    sheet.save(out, quality=90, optimize=True)
    print("wrote", os.path.basename(out), sheet.size)


if __name__ == "__main__":
    make_storyboard()
    default_mp4 = os.path.join(VIDEO, "final", "the-hanging-realm-zh.mp4" if IS_ZH else "the-hanging-realm.mp4")
    mp4 = _mp4_arg or default_mp4
    if os.path.exists(mp4):
        make_qa_sheet(mp4)
