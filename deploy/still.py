# The two weights of narrow Figtree that invite pictures are drawn with, from the font narrow.py makes.
# resvg can't read WOFF2's squeezed glyph tables ("unreachable"), so those are left as they are. Run it from the top folder.
from fontTools.ttLib import TTFont
from fontTools.ttLib.woff2 import WOFF2FlavorData
from fontTools.varLib.instancer import instantiateVariableFont
for w in (400, 600):
    f = instantiateVariableFont(TTFont("src/fonts/figtree-narrow-latin-wght-normal.woff2"), {"wght": w})
    for r in f["name"].names:  # it is found by this name
        if r.nameID in (1, 16): r.string = "Figtree Narrow"
        if r.nameID in (2, 17): r.string = "Regular" if w == 400 else "SemiBold"
    f["OS/2"].usWeightClass = w; f.flavor = "woff2"; f.flavorData = WOFF2FlavorData(transformedTables=[])
    f.save(f"server/vendor/figtree-narrow-latin-{w}-normal.woff2")
