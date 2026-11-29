import json, base64, pathlib, subprocess, hashlib, sys
ROOT = pathlib.Path(__file__).resolve().parent.parent   # repo root (level-up)
B = ROOT / 'src'; R = ROOT / 'data'; OUT = ROOT        # GitHub Pages serves main / (root)
# icon.png (180x180) is rendered from src/icon.svg on every build
subprocess.run(['rsvg-convert', '-w', '180', '-h', '180', str(B/'icon.svg'), '-o', str(B/'icon.png')], check=True)
ex = json.loads((R/'03_exercises.json').read_text())
mind = json.loads((R/'08_mind_bank.json').read_text())
nut = json.loads((R/'09_nutrition_example.json').read_text())
assert nut.get('example') is True, 'nutrition fixture must carry example:true'
js = "(function(){\n'use strict';\n/* ===== EXERCISE DATABASE — data/03_exercises.json embedded verbatim ===== */\nconst EXERCISES = " + json.dumps(ex, ensure_ascii=False, indent=1) + ";\n"
js += "/* ===== MIND BANK — data/08_mind_bank.json embedded verbatim ===== */\nconst MIND_BANK = " + json.dumps(mind, ensure_ascii=False, separators=(',', ':')) + ";\n"
js += "/* ===== NUTRITION TEST FIXTURE — data/09_nutrition_example.json (example:true). NEVER his plan: only loaded by the Load-example button / self-tests ===== */\nconst NUTRITION_EXAMPLE = " + json.dumps(nut, ensure_ascii=False, separators=(',', ':')) + ";\n"
for f in ['data.js', 'core.js', 'mind.js', 'fuel.js', 'body.js', 'sync.js', 'more.js', 'ui.js']:
    js += "/* ---- " + f + " ---- */\n" + (B/f).read_text() + "\n"
js += "})();\n"
(ROOT/'build').mkdir(exist_ok=True); (ROOT/'build'/'bundle.js').write_text(js)   # debug copy, gitignored
icon = base64.b64encode((B/'icon.png').read_bytes()).decode()
html = (B/'shell.html').read_text().replace('__ICON__', icon).replace('__APP__', js.replace('</script>', '<\\/script>'))
OUT.mkdir(exist_ok=True); (OUT/'index.html').write_text(html)
(OUT/'icon.png').write_bytes((B/'icon.png').read_bytes())
(OUT/'manifest.json').write_text(json.dumps({"name": "LEVEL UP", "short_name": "LEVEL UP", "start_url": "./index.html", "scope": "./", "display": "standalone",
  "background_color": "#0A0A0C", "theme_color": "#0A0A0C", "icons": [{"src": "icon.png", "sizes": "180x180", "type": "image/png", "purpose": "any"}]}, indent=1))
build_id = hashlib.sha256((html + (B/'sw.js').read_text()).encode()).hexdigest()[:10]
(OUT/'sw.js').write_text((B/'sw.js').read_text().replace('__BUILD__', build_id)); (OUT/'.nojekyll').write_text('')
print('build', build_id)
# privacy gate: the public repo must never carry personal data (see tools/privacy_check.py)
r = subprocess.run([sys.executable, str(ROOT/'tools'/'privacy_check.py')]); 
if r.returncode: sys.exit('BUILD FAILED: privacy check')
print('index.html', len(html.encode()), 'bytes')
