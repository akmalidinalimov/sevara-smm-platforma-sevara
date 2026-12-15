#!/usr/bin/env python3
"""Mahsulot rasmini Brand Kit'ga moslash (F52).
Ishlatish: python3 scripts/product-bg.py <rasm> <brand-kit.json> <chiqish_papka> [--mode key|ai]
  key — bir xil rangli fon (qizil, oq, kulrang): burchak rangini kalit qilib shaffof qiladi (faqat Pillow).
  ai  — murakkab fon: rembg (U2-Net) bilan kesadi: pip install rembg onnxruntime.
Natija: <id>.png (fonsiz), <id>-1x1.png va <id>-4x5.png (Brand Kit foni + aksent doira + soya)."""
import sys, os, json, math
from PIL import Image, ImageDraw, ImageFilter

def key_out(im, tol=45, soft=45):
    im = im.convert("RGBA"); W, H = im.size; px = im.load()
    cs = [px[2, 2], px[W - 3, 2], px[2, H - 3], px[W - 3, H - 3]]
    bg = [sum(c[k] for c in cs) / 4 for k in range(3)]
    if max(math.dist(c[:3], bg) for c in cs) > 60:
        raise SystemExit("Fon bir xil emas — --mode ai ishlating")
    for y in range(H):
        for x in range(W):
            r, g, b, a = px[x, y]; d = math.dist((r, g, b), bg)
            if d < tol + soft: px[x, y] = (r, g, b, 0 if d < tol else int((d - tol) / soft * 255))
    return im

def ai_cut(im):
    from rembg import remove
    return remove(im.convert("RGBA"))

def place(cut, kit, size):
    W, H = size; c = kit["colors"]; bg = Image.new("RGBA", size, c.get("bg", "#FFFFFF"))
    d = ImageDraw.Draw(bg); r = int(min(W, H) * 0.36); cx, cy = W // 2, int(H * 0.55)
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=c.get("accent", "#F9A825"))
    bb = cut.getbbox(); cut = cut.crop(bb) if bb else cut
    s = (H * 0.7) / cut.height; cut = cut.resize((max(1, int(cut.width * s)), max(1, int(cut.height * s))), Image.LANCZOS)
    pad = 60; al = Image.new("L", (cut.width + 2 * pad, cut.height + 2 * pad), 0); al.paste(cut.getchannel("A").point(lambda a: int(a * 0.35)), (pad, pad))
    sh = Image.new("RGBA", al.size, (0, 0, 0, 0)); sh.putalpha(al.filter(ImageFilter.GaussianBlur(22))); x, y = (W - cut.width) // 2, int(H * 0.88) - cut.height
    bg.alpha_composite(sh, (x + 12 - pad, y + 24 - pad)); bg.alpha_composite(cut, (x, y)); return bg.convert("RGB")

if __name__ == "__main__":
    src, kitp, out = sys.argv[1:4]; mode = sys.argv[sys.argv.index("--mode") + 1] if "--mode" in sys.argv else "key"
    kit = json.load(open(kitp, encoding="utf-8")); os.makedirs(out, exist_ok=True)
    pid = os.path.splitext(os.path.basename(src))[0]; im = Image.open(src)
    cut = key_out(im) if mode == "key" else ai_cut(im); cut.save(os.path.join(out, pid + ".png"))
    place(cut, kit, (1080, 1080)).save(os.path.join(out, pid + "-1x1.png")); place(cut, kit, (1080, 1350)).save(os.path.join(out, pid + "-4x5.png"))
    print("DONE", pid)
