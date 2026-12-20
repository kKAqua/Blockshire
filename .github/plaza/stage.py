from pathlib import Path
from hashlib import sha256
import re,sys
base=Path(sys.argv[1])
out=Path(sys.argv[2])
for name in ['index.html','workspace.mjs']:
 (out/'editor'/name).write_bytes((base/'tools/editor'/name).read_bytes())
game=base/'frontend/ver-004/game'
play=out/'ver-004/play'
for f in ['forest.js','world/forge.js','world/workshop.js','world/workshop-walk.js','world/plaza-ground.js','world/runtime.js','world/index.mjs','world/scene.html','world/fountain.js','world/bin.js','world/plaza.js','discard.css']:
 (play/f).write_bytes((game/f).read_bytes())
def pin(data,dep,version='glow3'):
 return re.sub('('+re.escape(dep)+r')(?:\?v=[\w-]+)?(?=[\x27\x22])',r'\1?v='+version,data)
for session in ['session.mjs','editor-session.mjs']:
 path=play/session
 raw=path.read_text()
 assert ("'manifest.json': 'practice'" in raw or "'manifest.json': 'editor'" in raw)
 path.write_text(pin(pin(raw,'./actions.mjs'),'./plaza-wish.mjs'))
for f in ['plaza.mjs','training.mjs','game.mjs','editor-game.mjs','discard.mjs','discard-wallet.mjs','discard-practice.mjs','actions.mjs','checkout.mjs','practice.mjs','plaza-wish.mjs']:
 current=(play/f).read_text() if (play/f).exists() else ''
 src=(game/f.replace('editor-','')).read_text()
 if f=='editor-game.mjs':
  src=src.replace('./session.mjs','./editor-session.mjs').replace('./training.mjs','./editor-training.mjs')
 for dep,version in re.findall(r"(?<=[\x27\x22])(\.\.?/[\w./-]+\.mjs)\?v=([\w-]+)",current):
  src=re.sub(re.escape(dep)+r'(?:\?v=[\w-]+)?',dep+'?v='+version,src)
 for dep in ['world/index.mjs','plaza.mjs','training.mjs','editor-training.mjs','plaza-wish.mjs','actions.mjs','checkout.mjs','discard.mjs','discard-wallet.mjs','discard-practice.mjs','practice.mjs']:
  src=pin(src,'./'+dep)
 for session in ['session.mjs','editor-session.mjs']:
  src=pin(src,'./'+session,sha256((play/session).read_bytes()).hexdigest()[:16])
 (play/f).write_text(src)
for name,dep in [('editor-training.mjs','training.mjs'),('index.html','game.mjs'),('editor.html','editor-game.mjs')]:
 page=pin((play/name).read_text(),dep)
 if name.endswith('html') and 'discard.css' not in page:
  page=page.replace('<link rel="stylesheet" href="./plaza-wish.css', '<link rel="stylesheet" href="./discard.css?v=bin1">\n<link rel="stylesheet" href="./plaza-wish.css')
 (play/name).write_text(page)
