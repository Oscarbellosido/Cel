"""Genera js/dades.js a partir de les dades de d3-celestial (BSD-3, Olaf Frohn).

Ús: python3 eines/genera_dades.py CARPETA_AMB_ELS_JSON
Fitxers: stars.6.json starnames.json constellations.json constellations.lines.json mw.json
"""
import base64, io, json, sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter, ImageChops

src = Path(sys.argv[1])
out = Path(__file__).resolve().parent.parent / "js" / "dades.js"
load = lambda f: json.loads((src / f).read_text(encoding="utf-8"))

names = load("starnames.json")
stars = []
for f in sorted(load("stars.6.json")["features"], key=lambda f: f["properties"]["mag"]):
    n = names.get(str(f["id"]), {})
    ra, dec = f["geometry"]["coordinates"]
    try: bv = float(f["properties"]["bv"])
    except ValueError: bv = 0.6
    stars.append("|".join([str(f["id"]), f"{ra % 360:.3f}", f"{dec:.3f}", f'{f["properties"]["mag"]:g}',
                           f"{bv:.2f}", n.get("c", ""), n.get("name", ""), n.get("bayer") or n.get("flam") or ""]))

cons = [[f["id"], f["properties"]["name"], *f["geometry"]["coordinates"]] for f in load("constellations.json")["features"]]
lines = [[f["id"], [[[round(a, 2), round(b, 2)] for a, b in l] for l in f["geometry"]["coordinates"]]]
         for f in load("constellations.lines.json")["features"]]

# Via Làctia: cinc isofotes -> textura equirectangular (x = AR 0..360, y = dec +90..-90)
K, W, H = 2, 1024, 512
acc = Image.new("L", (W * K, H * K), 0)
# Cada anell es desplega en AR contínua; si fa la volta sencera es tanca pel pol, i la
# regla parell-senar (XOR) deixa plena només la franja entre les dues vores.
for f in load("mw.json")["features"]:
    layer = Image.new("1", acc.size, 0)
    for poly in f["geometry"]["coordinates"]:
        for ring in poly:
            pts, prev = [], None
            for a, b in ring:
                if prev is not None: a += 360 * round((prev - a) / 360)
                pts.append((a, b)); prev = a
            if abs(pts[-1][0] - pts[0][0]) > 180:
                pts += [(pts[-1][0], 90), (pts[0][0], 90)]
            for shift in (-720, -360, 0, 360, 720):
                m = Image.new("1", acc.size, 0)
                ImageDraw.Draw(m).polygon([((a + shift) / 360 * W * K, (90 - b) / 180 * H * K) for a, b in pts], fill=1)
                layer = ImageChops.logical_xor(layer, m)
    layer = layer.convert("L").filter(ImageFilter.MinFilter(3)).filter(ImageFilter.MaxFilter(3))  # treu costures d'1 px
    acc = ImageChops.add(acc, layer.point(lambda v: v // 5))
wide = Image.new("L", (W * K + 200, H * K))          # desenfocament continu a la vora
wide.paste(acc.crop((W * K - 100, 0, W * K, H * K)), (0, 0)); wide.paste(acc, (100, 0))
wide.paste(acc.crop((0, 0, 100, H * K)), (W * K + 100, 0))
acc = wide.filter(ImageFilter.GaussianBlur(7)).crop((100, 0, 100 + W * K, H * K)).resize((W, H), Image.LANCZOS)
buf = io.BytesIO(); acc.save(buf, "WEBP", quality=82)

out.write_text("// Generat per eines/genera_dades.py. No l'editis a mà.\n"
    "// Estrelles: HIP|AR|dec|magnitud|B-V|constel·lació|nom|designació (J2000)\n"
    "const DADES={\nestrelles:`\n" + "\n".join(stars) + "`,\n"
    "constellacions:" + json.dumps(cons, ensure_ascii=False) + ",\n"
    "linies:" + json.dumps(lines, separators=(",", ":")) + ",\n"
    'viaLactia:"data:image/webp;base64,' + base64.b64encode(buf.getvalue()).decode() + '"\n};\n', encoding="utf-8")
print(len(stars), "estrelles,", len(cons), "constel·lacions,", out.stat().st_size, "bytes")
if len(sys.argv) > 2: acc.save(sys.argv[2])
