"""Privacy gate for the PUBLIC level-up repo.
Fails (exit 1) if any file that would be published contains personal details:
work place / shifts, class codes, his city, his Claude user id, his name.
His real schedule lives only in the private level-up-data repo (inside progress/state.json).
Run: python3 tools/privacy_check.py   (build.py runs it automatically; also installed as a pre-push hook)."""
import pathlib, re, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
SKIP_DIRS = {'.git', 'build', 'tests', '_staging-data', '__pycache__', 'node_modules'}
SKIP_FILES = {'privacy_check.py'}
TEXT_EXT = {'.js', '.html', '.json', '.md', '.py', '.txt', '.svg', '.css', ''}
USERNAME = 'philippeguimond19-tech'   # the GitHub username itself is public (it is in the Pages URL)
# MIND bank trivia that mentions the city as general knowledge (Fermi / constraint prompts) — allowed verbatim only.
ALLOW = ['City of Ottawa', 'from Ottawa to Toronto', 'University of Ottawa', 'Ottawa metro', 'uOttawa', 'Ottawa winter', 'in January in Ottawa', 'Prices as seen Nov 26 2026', 'Ottawa\\u00a0', ]
PATTERNS = [
    (r'\bADM\s?\d{4}\b', 'class code'),
    (r'\bGERMAN\b|\bGerman\b', 'class name'),
    (r'Ottawa', 'city'),
    (r'u_h8OX', 'Claude user id'),
    (r'\bCLH\b', 'work place'),
    (r'(?i)philippe|guimond', 'name'),
    (r'FINAL PRESENTATION|Time TBD', 'schedule detail'),
    (r"WORK 08–12|'(?:13:00|11:30)', '(?:14:20|12:50)', 'class'", 'his shift / class times'),
    (r'(?:Nov (?:2[6-9]|30)|Dec [1-6])\b(?!\d)', 'his schedule dates'),
]

def scan():
    hits = []
    for p in sorted(ROOT.rglob('*')):
        if not p.is_file() or any(part in SKIP_DIRS for part in p.relative_to(ROOT).parts) or p.name in SKIP_FILES:
            continue
        if p.suffix.lower() not in TEXT_EXT:
            continue
        try:
            text = p.read_text(encoding='utf-8')
        except Exception:
            continue
        for n, line in enumerate(text.splitlines(), 1):
            clean = line.replace(USERNAME, '')
            for a in ALLOW:
                clean = clean.replace(a, '')
            for pat, why in PATTERNS:
                m = re.search(pat, clean)
                if m:
                    hits.append(f'{p.relative_to(ROOT)}:{n}: {why}: …{clean[max(0, m.start() - 30):m.end() + 30]}…')
    return hits

if __name__ == '__main__':
    hits = scan()
    if hits:
        print('PRIVACY CHECK FAILED — personal details in public files:')
        print('\n'.join(hits[:200]))
        sys.exit(1)
    print('privacy check: clean')
