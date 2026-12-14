"""Build index.html (single self-contained page) from src/template.html + src/data.js + src/app.js."""
from pathlib import Path
root = Path(__file__).resolve().parent.parent
t = (root / 'src' / 'template.html').read_text(encoding='utf-8')
d = (root / 'src' / 'data.js').read_text(encoding='utf-8')
a = (root / 'src' / 'app.js').read_text(encoding='utf-8')
assert '</script' not in d.lower() and '</script' not in a.lower()
t = t.replace('/*DATA*/', d).replace('/*APP*/', a)
(root / 'index.html').write_text(t, encoding='utf-8')
print('index.html written,', len(t), 'bytes')
