#!/usr/bin/env python3
"""Decode the font subsets already embedded in the manual SVGs for exact text outlines.

Run with Python + fontTools[woff] (including Brotli). No network or original font files are
needed. The index retains page-specific subsets first; same-face subsets from other pages
cover new wording without substituting a different typeface. Font licences stay alongside
the source SVGs in pages/font-licences. The input SVGs are never modified.
"""
import base64
import hashlib
import io
import json
from pathlib import Path
import re
from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parents[1] / 'manuals/bc/pages'
OUT = ROOT / 'template-fonts'
OUT.mkdir(exist_ok=True)
fonts = {}
pages = {}
coverage = {}
def source_fingerprint(text):
    data = text.encode('utf-16-le')
    value = 2166136261
    for offset in range(0, len(data), 2):
        value = ((value ^ (data[offset] + (data[offset + 1] << 8))) * 16777619) & 0xffffffff
    return f'fnv1a32-{value:08x}-{len(data) // 2}'
for path in sorted(ROOT.glob('*/*.svg')):
    source = path.read_text()
    entries = []
    for css in re.findall(r'@font-face\s*\{([^}]+)\}', source):
        encoded = re.search(r'data:[^;]+;base64,([A-Za-z0-9+/=]+)', css)
        if not encoded:
            continue
        data = base64.b64decode(encoded.group(1))
        digest = hashlib.sha256(data).hexdigest()
        key = f'font-{digest[:20]}'
        family = re.search(r'font-family:\s*["\']?([^;"\']+)', css).group(1)
        weight = int(re.search(r'font-weight:\s*(\d+)', css).group(1))
        style = re.search(r'font-style:\s*([^;]+)', css).group(1)
        if key not in fonts:
            font = TTFont(io.BytesIO(data), recalcBBoxes=False, recalcTimestamp=False)
            cmap = font.getBestCmap()
            coverage[key] = set(cmap)
            font.flavor = None
            extension = 'otf' if font.sfntVersion == 'OTTO' else 'ttf'
            file = f'{key}.{extension}'
            font.save(OUT / file, reorderTables=False)
            decoded = (OUT / file).read_bytes()
            fonts[key] = {'file': file, 'family': family, 'weight': weight, 'style': style,
                          'sourceSha256': digest, 'sha256': hashlib.sha256(decoded).hexdigest(),
                          'bytes': len(decoded), 'glyphCount': len(cmap)}
        entries.append({'id': key, 'family': family, 'weight': weight, 'style': style})
    pages[f'{path.parent.name}/{path.stem}'] = {'sourceSha256': hashlib.sha256(path.read_bytes()).hexdigest(), 'sourceFingerprint': source_fingerprint(source), 'fonts': entries}

# The smallest greedy cover for each face gives edits the union of that exact face's glyphs.
# The page's own subset is always loaded first. This never introduces a new font family.
fallbacks = {}
for key, spec in fonts.items():
    face = f"{spec['family']}|{spec['weight']}|{spec['style']}"
    fallbacks.setdefault(face, []).append(key)
for face, candidates in fallbacks.items():
    selected = []
    covered = set()
    while candidates:
        best = max(candidates, key=lambda key: len(coverage[key] - covered))
        if not coverage[best] - covered:
            break
        selected.append(best)
        covered.update(coverage[best])
        candidates.remove(best)
    fallbacks[face] = selected

index = {'format': 'brandkit-manual-template-fonts', 'version': 1, 'source': 'Decoded from the embedded font subsets in the repository manual SVGs.',
         'licences': '../font-licences/', 'fonts': fonts, 'fallbacks': fallbacks, 'pages': pages}
(OUT / 'index.json').write_text(json.dumps(index, indent=2) + '\n')
print(f'{len(pages)} pages; {len(fonts)} deduplicated fonts; {sum(item["bytes"] for item in fonts.values())} bytes')
