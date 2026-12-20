from pathlib import Path
import re,sys
base=Path(sys.argv[1])
out=Path(sys.argv[2])
for name in ['index.html','workspace.mjs']:
 (out/'editor'/name).write_bytes((base/'tools/editor'/name).read_bytes())
game=base/'frontend/ver-004/game'
play=out/'ver-004/play'
for f in ['world/runtime.js','world/index.mjs','world/scene.html','world/fountain.js']:
 (play/f).write_bytes((game/f).read_bytes())
def pin(data,dep):
 return re.sub('('+re.escape(dep)+r')\?v=[\w-]+',r'\1?v=dawn1',data)
for f in ['plaza.mjs','training.mjs','game.mjs','editor-game.mjs']:
 current=(play/f).read_text()
 src=(game/f.replace('editor-','')).read_text()
 # Preserve all existing release pins and the separate Editor/practice entry points.
 if f=='editor-game.mjs':
  src=src.replace('./session.mjs','./editor-session.mjs').replace('./training.mjs','./editor-training.mjs')
 for dep,version in re.findall(r"(?<=[\x27\x22])(\.\.?/[\w./-]+\.mjs)\?v=([\w-]+)",current):
  src=re.sub(re.escape(dep)+r'(?:\?v=[\w-]+)?',dep+'?v='+version,src)
 for dep in ['world/index.mjs','plaza.mjs','training.mjs']:
  src=pin(src,dep)
 (play/f).write_text(src)
for name,dep in [('editor-training.mjs','training.mjs'),('index.html','game.mjs'),('editor.html','editor-game.mjs')]:
 (play/name).write_text(pin((play/name).read_text(),dep))
