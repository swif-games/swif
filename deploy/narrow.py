# Figtree at 85% width, with 400 drawn as 425 so the stems keep their weight.
# Figtree is under the SIL Open Font License. Run it with fonttools and brotli: narrow.py <figtree-latin-wght-normal.woff2> <out.woff2>
import sys
from fontTools.ttLib import TTFont
from fontTools.ttLib.tables._g_l_y_f import GlyphCoordinates
from fontTools.varLib.models import piecewiseLinearMap
X = 0.85
def go(src, out):
    f = TTFont(src); glyf = f["glyf"]
    for n in f.getGlyphOrder():
        g = glyf[n]
        if g.isComposite():
            for c in g.components: c.x = round(c.x * X)
        elif g.numberOfContours > 0:
            g.coordinates = GlyphCoordinates([(x * X, y) for x, y in g.coordinates]); g.coordinates.toInt()
        a, l = f["hmtx"][n]; f["hmtx"][n] = (round(a * X), round(l * X))
    for n in f.getGlyphOrder(): glyf[n].recalcBounds(glyf)
    for vs in f["gvar"].variations.values():
        for v in vs: v.coordinates = [None if c is None else (round(c[0] * X), c[1]) for c in v.coordinates]
    if "HVAR" in f: del f["HVAR"]   # gvar carries the widths
    seen = set()
    def vr(v):
        if v is None or id(v) in seen: return
        seen.add(id(v))
        for k in ("XPlacement", "XAdvance"):
            if hasattr(v, k): setattr(v, k, round(getattr(v, k) * X))
    def anc(a):
        if a is None or id(a) in seen: return
        seen.add(id(a)); a.XCoordinate = round(a.XCoordinate * X)
    def walk(o):
        if id(o) in seen or not hasattr(o, "__dict__"): return
        t = type(o).__name__
        if t == "ValueRecord": return vr(o)
        if t == "Anchor": return anc(o)
        if t in ("Device", "VariationIndex"): return
        seen.add(id(o))
        for v in list(vars(o).values()):
            for i in (v if isinstance(v, list) else [v]): walk(i)
    if "GPOS" in f:
        f["GPOS"].table.LookupList and [walk(s) for l in f["GPOS"].table.LookupList.Lookup for s in l.SubTable]
    if "GDEF" in f and getattr(f["GDEF"].table, "VarStore", None):
        for d in f["GDEF"].table.VarStore.VarData: d.Item = [[round(i * X) for i in r] for r in d.Item]  # kerning only moves sideways
    ax = f["fvar"].axes[0]; print(out, "axis", ax.minValue, ax.defaultValue, ax.maxValue, [t for t in f.keys()])
    n = lambda w: (w - ax.defaultValue) / (ax.maxValue - ax.defaultValue) if w >= ax.defaultValue else (w - ax.defaultValue) / (ax.defaultValue - ax.minValue)
    seg = dict(f["avar"].segments["wght"]) if "avar" in f else {-1.0: -1.0, 0.0: 0.0, 1.0: 1.0}
    if ax.defaultValue < 400:
        if "avar" not in f:
            from fontTools.ttLib import newTable; f["avar"] = newTable("avar"); f["avar"].segments = {}
        seg[n(400)] = piecewiseLinearMap(n(425), dict(f["avar"].segments.get("wght", seg)) or seg); f["avar"].segments["wght"] = dict(sorted(seg.items()))
    else: print("default is", ax.defaultValue, "so 400 stays 400")
    h = f["hhea"]; h.advanceWidthMax = round(h.advanceWidthMax * X); f["OS/2"].xAvgCharWidth = round(f["OS/2"].xAvgCharWidth * X); f["OS/2"].usWidthClass = 4
    for r in f["name"].names:
        if r.nameID in (1, 3, 4, 16): r.string = r.toUnicode().replace("Figtree", "Figtree Narrow")
        if r.nameID == 6 or r.nameID == 25: r.string = r.toUnicode().replace("Figtree", "FigtreeNarrow")
    f.flavor = "woff2"; f.save(out)
go(sys.argv[1], sys.argv[2])
