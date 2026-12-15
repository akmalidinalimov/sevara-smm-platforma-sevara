#!/usr/bin/env python3
"""Build a Greenleaf fresh panorama carousel (green + sunny yellow) as Design-canvas artboards.

Usage:
  python3 build_carousel.py content.json OUT_ROOT

Writes OUT_ROOT/project/canvas.json plus one .dc.html per slide
(Main.dc.html = cover, Slide2.dc.html ... SlideN.dc.html), each 1080x1440.
Elements that cross a slide edge (photo, arches, gold bars, rings) are
written into BOTH slides with matching offsets, so the slides join up when
swiped on Instagram.
"""
import json, os, sys, datetime

W, H = 1080, 1440

def esc(t):
    return (t or "").replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")

def rich(t):
    """Allow **bold** and a manual line break '\\n' in copy."""
    t = esc(t)
    parts = t.split("**")
    out = "".join(f"<b>{p}</b>" if i % 2 else p for i, p in enumerate(parts))
    return out.replace("\n", "<br>")

def main(spec_path, root):
    S = json.load(open(spec_path, encoding="utf-8"))
    A = S.get("accent", "#F9A825")      # gold: rings, bars, decorative lines (never under text)
    F = S.get("fill", "#0E5E14")        # navy: tags, pills, label blocks (cream text on it)
    INK = S.get("ink", "#0E5E14"); BG = S.get("bg", "#F7FBF4")
    LBL = S.get("label_color", "#0E7A0B")  # darker gold for small text on cream (contrast >= 4.5)
    SERIF = "font-family:'Montserrat',Arial,sans-serif;font-weight:800;"
    logo = S.get("logo_url"); avatar = S.get("avatar_url")
    mono = esc(S.get("monogram", "GL"))
    name = esc(S.get("name", "Greenleaf"))
    handle = esc(S.get("handle") or name)
    expert = esc(S.get("expert_line", "Tabiiy parvarish va uy uchun"))
    def badge(size, border):
        if avatar:
            return f'<div style="width:{size}px;height:{size}px;box-sizing:border-box;border-radius:50%;border:{border}px solid {A};overflow:hidden;flex:none"><img src="{avatar}" alt="" style="width:100%;height:100%;object-fit:cover;display:block"></div>'
        return f'<div style="width:{size}px;height:{size}px;box-sizing:border-box;border-radius:50%;border:{border}px solid {A};background:{F};color:{BG};display:flex;align-items:center;justify-content:center;flex:none;{SERIF}font-weight:700;font-size:{int(size*0.38)}px;letter-spacing:1px">{mono}</div>'
    steps = S["steps"]
    bonus = S.get("bonus")
    n = 1 + len(steps) + (1 if bonus else 0) + 1
    TOTAL = n * W
    E = []
    def el(x, y, w, h, html): E.append((x, y, w, h, html))

    # leaf motif — replaces the chess kings of the source style
    KING = ('<svg aria-hidden="true" width="{w}" height="{h}" viewBox="0 0 100 200" style="position:absolute;left:{{L}}px;top:{{T}}px;transform:rotate({r}deg)">'
            '<path d="M50 198 C4 150 2 64 50 4 C98 64 96 150 50 198 Z" fill="{F}"></path>'
            '<path d="M50 196 V20" stroke="{A}" stroke-width="3" fill="none"></path><path d="M50 70 L26 48 M50 100 L74 76 M50 130 L24 106 M50 160 L76 136" stroke="{A}" stroke-width="2" fill="none" stroke-linecap="round"></path></svg>')
    def ring(x, y, size=840):
        el(x, y, size, size, f'<svg aria-hidden="true" width="{size}" height="{size}" viewBox="0 0 420 420" style="position:absolute;left:{{L}}px;top:{{T}}px"><circle cx="210" cy="210" r="200" fill="none" stroke="{A}" stroke-width="5"></circle></svg>')
    def bar(x, y, w, h):
        el(x, y, w, h, f'<div style="position:absolute;left:{{L}}px;top:{{T}}px;width:{w}px;height:{h}px;background:{A}"></div>')
    def text_block(x, y, w, st, center=False, lines=False):
        if st.get("label", "").split("-")[0].isdigit():
            nn = st["label"].split("-")[0].zfill(2)
            el(x - 40 if not center else x + w // 2 - 260, y - 330, 520, 360, f'<div style="position:absolute;left:{{L}}px;top:{{T}}px;width:520px;{SERIF}font-size:340px;font-weight:800;line-height:1;color:#E3F2E4;letter-spacing:-8px;text-align:{'center' if center else 'left'}">{nn}</div>')
        if lines:
            hd = f'<div style="display:flex;align-items:center;gap:24px;width:100%"><div style="flex:1;height:4px;background:{A}"></div><div style="{SERIF}font-size:64px;font-weight:700;line-height:1">{esc(st["title"])}</div><div style="flex:1;height:4px;background:{A}"></div></div>'
        else:
            hd = f'<div style="display:flex;align-items:center;gap:24px"><div style="width:44px;height:44px;border-radius:50%;background:{A}"></div><div style="{SERIF}font-size:64px;font-weight:700;line-height:1">{esc(st["title"])}</div></div>'
        s = hd + f'<div style="font-size:24px;font-weight:700;color:{LBL};letter-spacing:4px">{esc(st.get("label",""))}</div><div style="font-size:30px;line-height:1.5;color:#2B2B2B">{rich(st["body"])}</div>'
        if st.get("bold"):
            s += f'<div style="font-size:27px;font-weight:800;letter-spacing:1px;margin-top:8px">{rich(st["bold"])}</div>'
        al = "align-items:center;text-align:center;" if center else ""
        el(x, y, w, 560, f'<div style="position:absolute;left:{{L}}px;top:{{T}}px;width:{w}px;display:flex;flex-direction:column;{al}gap:24px">{s}</div>')

    # background swirls across the whole panorama
    el(0, 0, TOTAL, H, f'<svg aria-hidden="true" width="{TOTAL}" height="{H}" viewBox="0 0 4320 720" preserveAspectRatio="none" style="position:absolute;left:{{L}}px;top:{{T}}px"><g fill="none" stroke="#E3F2E4" stroke-width="2"><path d="M0 300 C400 200 700 420 1100 320 S1800 120 2200 300 S3000 480 3400 300 S4000 160 4320 260"></path><path d="M0 480 C500 400 800 600 1300 500 S2000 360 2500 520 S3300 640 3800 480 S4200 420 4320 460"></path><path d="M0 140 C300 60 900 220 1400 110 S2300 20 2800 150 S3700 230 4320 90"></path></g></svg>')

    # ---- cover (slide 1) ----
    C = S["cover"]
    el(76, 256, 400, 580, f'<div style="position:absolute;left:{{L}}px;top:{{T}}px;{SERIF}font-size:600px;font-weight:800;line-height:1;letter-spacing:-10px">{esc(C["number"])}</div>')
    el(384, 424, 140, 140, f'<div style="position:absolute;left:{{L}}px;top:{{T}}px;width:140px;height:140px;box-sizing:border-box;border-radius:50%;background:{BG};border:8px solid {A};display:flex;align-items:center;justify-content:center;text-align:center;font-size:26px;font-weight:700;line-height:1.05">{rich(C["bubble"])}</div>')
    el(80, 896, 500, 80, f'<div style="position:absolute;left:{{L}}px;top:{{T}}px;background:{F};color:{BG};{SERIF}font-size:46px;font-weight:700;font-style:italic;padding:16px 32px;line-height:1.2;max-width:520px">{esc(C["tag"])}</div>')
    if C.get("sub"):
        el(84, 1040, 460, 80, f'<div style="position:absolute;left:{{L}}px;top:{{T}}px;width:460px;font-size:26px;font-weight:500;color:#555555;line-height:1.4">{rich(C["sub"])}</div>')
    if not S.get("photo_url") and S.get("cover_art") == "phone":
        # code-drawn cover visual (no photo yet): navy arch + tilted phone with an Instagram-like profile, crossing into slide 2
        el(600, 300, 700, 1140, f'<div style="position:absolute;left:{{L}}px;top:{{T}}px;width:700px;height:1140px;border-radius:350px 350px 0 0;background:{F};box-shadow:inset 0 0 0 22px {F},inset 0 0 0 26px {A}"></div>')
        el(1000, 170, 240, 240, f'<svg aria-hidden="true" width="240" height="240" viewBox="0 0 240 240" style="position:absolute;left:{{L}}px;top:{{T}}px"><circle cx="120" cy="120" r="110" fill="none" stroke="{A}" stroke-width="3"></circle><circle cx="120" cy="120" r="80" fill="none" stroke="{A}" stroke-width="1.5" stroke-dasharray="6 10"></circle></svg>')
        tiles = "".join(f'<rect x="{38 + (q % 3) * 124}" y="{372 + (q // 3) * 124}" width="118" height="118" rx="6" fill="{[F, A, "#A5D6A7", "#E3F2E4", F, A, A, "#A5D6A7", F][q]}"></rect>' for q in range(9))
        el(640, 380, 520, 1000, f'<svg aria-hidden="true" width="520" height="1000" viewBox="0 0 448 860" style="position:absolute;left:{{L}}px;top:{{T}}px;transform:rotate(7deg);filter:drop-shadow(0 30px 40px rgba(20,25,45,.35))">'
           f'<rect x="4" y="4" width="440" height="852" rx="58" fill="#0A3D0F"></rect><rect x="18" y="18" width="412" height="824" rx="46" fill="{BG}"></rect><rect x="174" y="30" width="100" height="22" rx="11" fill="#0A3D0F"></rect>'
           f'<circle cx="92" cy="150" r="52" fill="{F}" stroke="{A}" stroke-width="5"></circle><text x="92" y="166" text-anchor="middle" font-family="Montserrat,Arial" font-weight="700" font-size="44" fill="{BG}">{mono}</text>'
           f'<rect x="168" y="112" width="70" height="16" rx="8" fill="{F}" opacity=".85"></rect><rect x="258" y="112" width="70" height="16" rx="8" fill="{F}" opacity=".85"></rect><rect x="348" y="112" width="56" height="16" rx="8" fill="{F}" opacity=".85"></rect>'
           f'<rect x="168" y="140" width="40" height="10" rx="5" fill="#9AA0B0"></rect><rect x="258" y="140" width="40" height="10" rx="5" fill="#9AA0B0"></rect><rect x="348" y="140" width="40" height="10" rx="5" fill="#9AA0B0"></rect>'
           f'<rect x="40" y="226" width="220" height="16" rx="8" fill="{F}"></rect><rect x="40" y="254" width="300" height="12" rx="6" fill="#9AA0B0"></rect><rect x="40" y="276" width="250" height="12" rx="6" fill="#9AA0B0"></rect>'
           f'<rect x="40" y="308" width="176" height="40" rx="10" fill="{F}"></rect><text x="128" y="334" text-anchor="middle" font-family="Montserrat,Arial" font-weight="700" font-size="17" fill="{BG}">Direct</text><rect x="228" y="308" width="176" height="40" rx="10" fill="#E3F2E4"></rect>'
           f'{tiles}</svg>')
        el(560, 1020, 300, 120, f'<div style="position:absolute;left:{{L}}px;top:{{T}}px;transform:rotate(-4deg);background:{BG};border:3px solid {A};border-radius:28px 28px 28px 6px;padding:18px 26px;box-shadow:0 18px 30px rgba(20,25,45,.25);display:flex;align-items:center;gap:14px"><span style="width:46px;height:46px;border-radius:50%;background:{F};color:{A};display:flex;align-items:center;justify-content:center;font-size:24px">✉</span><span style="font-size:26px;font-weight:700;color:{INK};white-space:nowrap">«REJA»</span></div>')
    elif not S.get("photo_url") and S.get("cover_art") == "bottle":
        # code-drawn product visual: sun circle + leaves + bottle with GL label, crossing into slide 2
        el(640, 330, 760, 760, f'<div style="position:absolute;left:{{L}}px;top:{{T}}px;width:760px;height:760px;border-radius:50%;background:{A}"></div>')
        for (lx, ly, lw, lr) in [(640, 250, 300, -38), (1000, 300, 260, 32), (640, 820, 260, -62), (1060, 820, 300, 60)]:
            el(lx, ly, lw, lw * 2, f'<svg aria-hidden="true" width="{lw}" height="{lw*2}" viewBox="0 0 100 200" style="position:absolute;left:{{L}}px;top:{{T}}px;transform:rotate({lr}deg)"><path d="M50 198 C4 150 2 64 50 4 C98 64 96 150 50 198 Z" fill="{F}"></path><path d="M50 196 V20" stroke="#7BC67E" stroke-width="3"></path><path d="M50 70 L28 50 M50 100 L72 78 M50 130 L26 108 M50 160 L74 138" stroke="#7BC67E" stroke-width="2" stroke-linecap="round"></path></svg>')
        el(770, 380, 400, 1060, f'<svg aria-hidden="true" width="400" height="1060" viewBox="0 0 200 530" style="position:absolute;left:{{L}}px;top:{{T}}px;filter:drop-shadow(0 30px 40px rgba(10,61,15,.35))">'
           f'<rect x="78" y="0" width="44" height="46" rx="6" fill="#0A3D0F"></rect><rect x="70" y="40" width="60" height="22" rx="5" fill="#2B2B2B"></rect>'
           f'<path d="M70 62 H130 C130 92 178 104 178 150 V500 Q178 528 150 528 H50 Q22 528 22 500 V150 C22 104 70 92 70 62 Z" fill="#FFFFFF"></path>'
           f'<path d="M30 160 H170 V470 H30 Z" fill="{F}"></path><circle cx="100" cy="250" r="44" fill="#F7FBF4"></circle>'
           f'<text x="100" y="266" text-anchor="middle" font-family="Montserrat,Arial" font-weight="900" font-size="40" fill="{F}">{mono}</text>'
           f'<text x="100" y="340" text-anchor="middle" font-family="Montserrat,Arial" font-weight="800" font-size="22" fill="#FFFFFF">{name}</text>'
           f'<rect x="56" y="360" width="88" height="6" rx="3" fill="{A}"></rect><text x="100" y="400" text-anchor="middle" font-family="Montserrat,Arial" font-weight="600" font-size="13" fill="#E3F2E4">TABIIY PARVARISH</text>'
           f'<path d="M40 90 Q44 140 40 480" stroke="#FFFFFF" stroke-opacity=".5" stroke-width="7" fill="none" stroke-linecap="round"></path></svg>')
        el(900, 1180, 320, 110, f'<div style="position:absolute;left:{{L}}px;top:{{T}}px;transform:rotate(-5deg);background:#FFFFFF;border:3px solid {F};border-radius:60px;padding:16px 28px;box-shadow:0 18px 30px rgba(10,61,15,.25);font-size:26px;font-weight:800;color:{F};white-space:nowrap">🌿 Tabiiy tarkib</div>')
    elif S.get("photo_url"):
        el(560, 240, 880, 1200, f'<img src="{S["photo_url"]}" alt="" style="position:absolute;left:{{L}}px;top:{{T}}px;width:880px;height:1200px;object-fit:contain;object-position:center bottom">')
    else:
        el(580, 280, 840, 1160, '<div style="position:absolute;left:{L}px;top:{T}px;width:840px;height:1160px;box-sizing:border-box;border:6px dashed #A5D6A7;border-bottom:none;border-radius:420px 420px 0 0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:20px;text-align:center;color:#2E7D32"><div style="font-size:30px;font-weight:600">Fonsiz rasmingiz (PNG)</div><div style="font-size:24px;width:480px;line-height:1.4">O\'ng tomonga ishora qilib turgan poza — qo\'l 2-slaydga o\'tib tursin</div></div>')

    # ---- step slides: 5 layouts, cycled ----
    for k, st in enumerate(steps):
        X = (k + 1) * W
        v = k % 5
        if v == 0:   # centred, lines around title, bar on right seam
            text_block(X + 380, 500, 600, st, center=True, lines=True)
            bar(X + 1036, 0, 88, H)
        elif v == 1: # dot title, ring on right seam, king crossing right seam
            ring(X + 660, -670)
            text_block(X + 140, 520, 640, st)
            el(X + 820, 100, 540, 780, KING.format(w=340, h=680, r=0, F=F, A=A))
        elif v == 2: # dot title lower, short bar on right seam
            text_block(X + 260, 660, 660, st)
            bar(X + 1040, 360, 80, 660)
        elif v == 3: # centred dot title, big king crossing right seam
            text_block(X + 140, 460, 660, st, center=True)
            el(X + 800, 560, 580, 880, KING.format(w=380, h=760, r=0, F=F, A=A))
        else:        # dot title, ring on left seam, tall bar on right seam
            ring(X - 420, -670)
            text_block(X + 200, 600, 660, st)
            bar(X + 1010, 140, 112, 1160)

    # ---- bonus slide ----
    X = (1 + len(steps)) * W
    if bonus:
        el(X + 120, 192, 840, 4, f'<div style="position:absolute;left:{{L}}px;top:{{T}}px;width:840px;height:4px;background:{A}"></div>')
        el(X + 120, 280, 400, 580, f'<div style="position:absolute;left:{{L}}px;top:{{T}}px;{SERIF}font-size:600px;font-weight:800;line-height:1;letter-spacing:-10px">{esc(bonus["number"])}</div>')
        el(X + 500, 440, 460, 500, f'<div style="position:absolute;left:{{L}}px;top:{{T}}px;display:flex;flex-direction:column;align-items:flex-start;gap:16px"><div style="{SERIF}font-size:46px;font-weight:600;line-height:1.1">{esc(bonus["label"])}</div><div style="background:{F};color:{BG};{SERIF}font-style:italic;font-size:44px;font-weight:700;padding:12px 28px;line-height:1.2">{esc(bonus["tag"])}</div><div style="width:440px;font-size:26px;line-height:1.45;color:#2B2B2B">{rich(bonus["body"])}</div></div>')
        el(X + 440, 1000, 960, 960, f'<svg aria-hidden="true" width="960" height="960" viewBox="0 0 480 480" style="position:absolute;left:{{L}}px;top:{{T}}px"><circle cx="240" cy="240" r="230" fill="none" stroke="{A}" stroke-width="5"></circle></svg>')
        X += W

    # ---- CTA slide ----
    T = S["cta"]
    el(X + 680, 0, 400, 260, f'<svg aria-hidden="true" width="400" height="260" viewBox="0 0 200 130" style="position:absolute;left:{{L}}px;top:{{T}}px"><path d="M200 0 H0 C30 36 80 30 110 66 C140 104 170 112 200 130 Z" fill="{F}"></path></svg>')
    el(X + 740, 1220, 340, 220, f'<svg aria-hidden="true" width="340" height="220" viewBox="0 0 170 110" style="position:absolute;left:{{L}}px;top:{{T}}px"><path d="M170 0 C130 30 80 22 50 60 C30 86 14 100 0 110 H170 Z" fill="{A}"></path></svg>')
    el(X + 100, 340, 880, 4, '<div style="position:absolute;left:{L}px;top:{T}px;width:880px;height:4px;background:#C8E6C9"></div>')
    el(X + 100, 392, 860, 170, f'<div style="position:absolute;left:{{L}}px;top:{{T}}px;{SERIF}font-size:168px;font-weight:700;letter-spacing:-2px;line-height:1">{esc(T.get("big","RAHMAT"))}</div>')
    el(X + 660, 504, 400, 140, f'<div style="position:absolute;left:{{L}}px;top:{{T}}px;font-family:\'Montserrat\',Arial,sans-serif;font-style:italic;font-weight:700;font-size:120px;color:{LBL};line-height:1">{esc(T.get("script","sizga"))}</div>')
    el(X + 360, 720, 360, 480, f'<div style="position:absolute;left:{{L}}px;top:{{T}}px;width:360px;display:flex;flex-direction:column;align-items:center;gap:20px;text-align:center">{badge(236, 8)}<div style="background:{F};color:{BG};font-size:28px;font-weight:700;padding:12px 24px;white-space:nowrap">{handle}</div><div style="font-size:24px;font-weight:600;color:#2B2B2B;white-space:nowrap">{expert}</div></div>')
    el(X + 330, 1212, 580, 100, f'<div style="position:absolute;left:{{L}}px;top:{{T}}px;width:580px;font-size:26px;line-height:1.4;color:#2B2B2B">{rich(T["text"])}</div>')

    # ---- brand frame on every slide: logo top-left, avatar footer, swipe pill ----
    for i in range(n):
        if logo:
            el(i * W + 64, 56, 260, 52, f'<img src="{logo}" alt="{name}" style="position:absolute;left:{{L}}px;top:{{T}}px;width:260px;height:auto">')
        else:
            el(i * W + 64, 52, 520, 64, f'<div style="position:absolute;left:{{L}}px;top:{{T}}px;display:flex;align-items:center;gap:16px">{badge(60, 3)}<div style="{SERIF}font-size:26px;font-weight:700;letter-spacing:.5px;color:{INK}">{name}</div></div>')
        el(i * W + 52, 1326, 480, 92, f'<div style="position:absolute;left:{{L}}px;top:{{T}}px;display:flex;align-items:center;gap:16px;background:{BG};padding:10px 22px 10px 10px;border-radius:50px">{badge(72, 3)}<div style="font-size:26px;font-weight:600;color:{INK}">{handle}</div></div>')
        if i < n - 1:
            el(i * W + W - 224, 1360, 200, 40, f'<div style="position:absolute;left:{{L}}px;top:{{T}}px;background:{F};color:{BG};font-size:20px;font-weight:600;padding:8px 20px;border-radius:24px;white-space:nowrap">{esc(S.get("swipe","Varaqlang →"))}</div>')

    names = ["Main.dc.html"] + [f"Slide{i}.dc.html" for i in range(2, n + 1)]
    titles = ["Muqova"] + [s["title"] for s in steps] + ([bonus["tag"]] if bonus else []) + ["CTA"]
    tpl = open(os.path.join(os.path.dirname(__file__), "slide_template.html"), encoding="utf-8").read()
    proj = os.path.join(root, "project"); os.makedirs(proj, exist_ok=True)
    boards = {}
    for i, nm in enumerate(names):
        x0 = i * W
        parts = [h.replace("{L}", str(x - x0)).replace("{T}", str(y))
                 for (x, y, w, hh, h) in E if x < x0 + W and x + w > x0]
        body = "\n".join(parts)
        html = tpl.replace("%%TITLE%%", f"{i+1}-slayd — {esc(titles[i])}").replace("%%BODY%%", body)
        open(os.path.join(proj, nm), "w", encoding="utf-8").write(html)
        boards[nm] = {"x": i * 1160, "y": 0, "w": W, "h": H, "title": f"{i+1}-slayd · {titles[i]}"}
    canvas = {"v": 3,
              "createdOnFiles": {"v": 1, "at": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")},
              "title": S["title"], "launch": {"view": "canvas"}, "pages": [],
              "boards": boards, "order": names,
              "notes": {"title": {"x": 0, "y": -300, "text": S["title"], "kind": "title1", "maxW": n * 1160 - 80}},
              "designSystems": []}
    json.dump(canvas, open(os.path.join(proj, "canvas.json"), "w", encoding="utf-8"), ensure_ascii=False)
    print("\n".join(os.path.join(proj, f) for f in ["canvas.json"] + names))

if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
