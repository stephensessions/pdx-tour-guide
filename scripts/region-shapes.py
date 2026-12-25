"""Draws the colored shapes for the zoomed-out map: python3 scripts/region-shapes.py (needs shapely)

These areas have no official borders, so the outlines are ours and approximate. Portland comes from the
city's boundaries. Smaller areas are cut out of larger ones, so no two shapes overlap. To add an area, add its
outline here and its entry in src/data/areas.ts. Points are longitude, latitude.
"""
import json
from pathlib import Path
from shapely.geometry import Polygon, mapping, shape
from shapely.ops import unary_union

DATA = Path(__file__).parent.parent / 'src' / 'data'
parts = json.loads((DATA / 'portland-parts.json').read_text())
portland = unary_union([shape(f['geometry']).buffer(0.002) for f in parts['features']]).buffer(-0.002)
portland = Polygon(max(getattr(portland, 'geoms', [portland]), key=lambda g: g.area).exterior)

# First in the list wins where two would overlap. The coast reaches into the sea, which the map draws on top.
outlines = {
    'vancouver': [(-122.90, 46.05), (-122.80, 45.72), (-122.76, 45.655), (-122.70, 45.618), (-122.58, 45.602), (-122.42, 45.568), (-122.36, 45.60), (-122.36, 45.80), (-121.95, 45.95), (-121.95, 46.32), (-122.55, 46.32)],
    'gorge': [(-122.42, 45.49), (-122.42, 45.565), (-122.36, 45.70), (-121.95, 45.82), (-121.45, 45.84), (-120.85, 45.80), (-120.85, 45.56), (-121.45, 45.58), (-121.95, 45.52), (-122.2, 45.46)],
    'mt-hood': [(-122.18, 45.60), (-121.35, 45.60), (-121.3, 45.05), (-122.1, 45.02), (-122.42, 45.28), (-122.42, 45.42), (-122.2, 45.47)],
    'astoria': [(-124.3, 46.26), (-123.85, 46.23), (-123.7, 46.235), (-123.42, 46.24), (-123.38, 46.04), (-124.3, 46.04)],
    'wine-country': [(-123.28, 45.73), (-123.05, 45.71), (-122.96, 45.42), (-122.84, 45.30), (-122.95, 45.10), (-123.05, 45.00), (-123.68, 45.00), (-123.68, 45.13), (-123.5, 45.25)],
    'coast': [(-124.6, 46.1), (-123.55, 46.03), (-123.55, 45.8), (-123.68, 45.5), (-123.75, 45.0), (-123.82, 44.4), (-123.9, 43.7), (-124.1, 42.0), (-124.8, 42.0)],
    'willamette-valley': [(-123.5, 45.12), (-123.3, 45.12), (-122.93, 45.45), (-122.5, 45.45), (-122.35, 45.2), (-122.4, 44.7), (-122.65, 44.2), (-122.8, 43.8), (-123.35, 43.8), (-123.5, 44.4)],
    'central-oregon': [(-121.9, 44.88), (-120.4, 44.88), (-120.15, 44.6), (-120.35, 44.2), (-120.5, 43.45), (-120.85, 43.3), (-121.3, 43.3), (-121.85, 43.45), (-122.0, 44.1)],
    'southern-oregon': [(-123.9, 43.7), (-123.35, 43.8), (-122.8, 43.8), (-121.85, 43.45), (-120.5, 43.45), (-120.5, 42.0), (-124.1, 42.0)],
    'eastern-oregon': [(-120.85, 45.70), (-119.3, 45.93), (-118.98, 46.0), (-116.92, 46.0), (-116.5, 45.5), (-117.2, 44.4), (-117.03, 42.0), (-120.5, 42.0), (-120.5, 43.45), (-120.35, 44.2), (-120.55, 44.88), (-121.3, 45.05)],
    'washington': [(-124.75, 48.4), (-123.2, 48.2), (-122.75, 49.0), (-117.04, 49.0), (-117.04, 46.0), (-118.98, 46.0), (-119.3, 45.93), (-120.85, 45.72), (-121.45, 45.84), (-121.95, 45.82), (-122.36, 45.70), (-122.9, 46.05), (-123.42, 46.24), (-124.1, 46.28)],
}
GAP = 0.018  # a sliver of plain map between neighbors
taken, features = portland.buffer(GAP), []
for slug, line in outlines.items():
    s = Polygon(line).buffer(0.05).buffer(-0.1).buffer(0.05).difference(taken)
    s = max(getattr(s, 'geoms', [s]), key=lambda g: g.area)
    taken = taken.union(s.buffer(GAP))
    features.append((slug, s))
features.append(('portland', portland))
round4 = lambda g: [[[round(x, 4), round(y, 4)] for x, y in ring] for ring in g['coordinates']]
out = {'type': 'FeatureCollection', 'note': 'Made by scripts/region-shapes.py. Approximate outlines, except Portland.',
       'features': [{'type': 'Feature', 'properties': {'slug': k}, 'geometry': {'type': 'Polygon', 'coordinates': round4(mapping(s.simplify(0.002)))}} for k, s in features]}
(DATA / 'region-shapes.json').write_text(json.dumps(out, separators=(',', ':')) + '\n')
print({k: len(s.exterior.coords) for k, s in features})
