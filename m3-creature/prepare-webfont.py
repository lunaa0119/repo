"""Build a reproducible, glyph-subset webfont from the licensed original font.
Requires fonttools[woff] (build-time only); keep the original and its OFL.
"""
from pathlib import Path
from fontTools import subset
from fontTools.ttLib import TTFont

root = Path(__file__).resolve().parent
characters = set(chr(i) for i in range(32, 127))
for path in root.iterdir():
    if path.suffix in ('.html', '.css', '.mjs') and not path.name.endswith('.test.mjs'):
        characters.update(path.read_text())
source = root / 'assets/GenWanMin2TW-R.otf'
font = TTFont(source, recalcTimestamp=False)
# A subset is a modified font: give its internal family a distinct name.
for record in font['name'].names:
    value = {1:'Stone Mu Field Notes', 2:'Regular', 3:'StoneMuFieldNotes-Regular-1',
             4:'Stone Mu Field Notes Regular', 6:'StoneMuFieldNotes-Regular'}.get(record.nameID)
    if value is not None:
        record.string = value.encode(record.getEncoding(), errors='replace')
options = subset.Options()
options.flavor = 'woff2'
options.name_IDs = ['*']
options.name_legacy = True
options.name_languages = ['*']
subsetter = subset.Subsetter(options=options)
subsetter.populate(text=''.join(sorted(characters)))
subsetter.subset(font)
font.flavor = 'woff2'
output = root / 'assets/stone-mu-notes.woff2'
font.save(output)
original = TTFont(source).getBestCmap()
compact = TTFont(output).getBestCmap()
expected = {ord(c) for c in characters if ord(c) in original}
assert expected.issubset(compact)
print(f'{source.stat().st_size} -> {output.stat().st_size} bytes; {len(expected)} codepoints verified')
