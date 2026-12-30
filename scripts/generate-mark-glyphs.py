"""Turns the heavy cut of Anybody (OFL) into src/theme/markGlyphs.json: each letter at three widths."""
import json, sys
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
from fontTools.pens.recordingPen import DecomposingRecordingPen
src, out = sys.argv[1], sys.argv[2]
chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789&!?.,:;'’\"“”-–—+/()#@%*•×$£€ÀÁÂÃÄÅÆÇÈÉÊËÌÍÎÏÑÒÓÔÕÖØÙÚÛÜÝŒŞĞİ"
fonts = [instancer.instantiateVariableFont(TTFont(src), {"wdth": w, "wght": 900}, overlap=0) for w in (50, 100, 150)]
def outline(font, ch):
    cmap = font.getBestCmap(); gs = font.getGlyphSet(); name = cmap[ord(ch)]
    pen = DecomposingRecordingPen(gs); gs[name].draw(pen)
    ops, pts = "", []
    for op, args in pen.value:
        if op == "moveTo": ops += "M"; pts += args[0]
        elif op == "lineTo": ops += "L"; pts += args[0]
        elif op == "qCurveTo":
            if args[-1] is None: raise SystemExit("implied")
            off, end = args[:-1], args[-1]
            for i, p in enumerate(off):
                to = end if i == len(off)-1 else ((p[0]+off[i+1][0])/2, (p[1]+off[i+1][1])/2)
                ops += "Q"; pts += [*p, *to]
        elif op in ("closePath",): ops += "Z"
        else: raise SystemExit(op)
    return ops, [round(v) for v in pts], font["hmtx"][name][0]
glyphs = {}
for ch in chars:
    try: o = [outline(f, ch) for f in fonts]
    except KeyError: print("missing", ch); continue
    assert len({x[0] for x in o}) == 1, ch
    glyphs[ch] = [o[0][0], [x[2] for x in o], [x[1] for x in o]]
f = fonts[1]; space = [x["hmtx"]["space"][0] for x in fonts]
json.dump({"cap": f["OS/2"].sCapHeight, "space": space, "glyphs": glyphs}, open(out, "w"), ensure_ascii=False, separators=(",", ":"))
print(len(glyphs), f["OS/2"].sCapHeight, f["head"].unitsPerEm, space)
