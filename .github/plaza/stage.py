from pathlib import Path
import shutil,sys,re
repo=Path(sys.argv[1])
g=repo/'frontend/ver-004/game'
out=Path(sys.argv[2])
play=out/'ver-004/play'
# Keep the deployed runtime's data and contract binding untouched. Import only
# changed resources. Existing version pins for unchanged files are preserved.
version='square1'
shutil.copyfile(repo/'contracts/ver-004/admin/world.mjs',play.parent/'world.mjs')
market=play/'market.mjs'
market.write_text(market.read_text().splitlines(keepends=True)[0]+(g/'market.mjs').read_text().split('\n',1)[1])
shutil.copyfile(g/'practice.mjs',play/'practice.mjs')
shutil.copyfile(g/'design/published.mjs',play/'design/published.mjs')
for name in ['index.html','workspace.mjs']:
 shutil.copyfile(repo/'tools/editor'/name,out/'editor'/name)
for src in [*g.glob('plaza*'),*g.glob('vendor/peerjs*'),*g.glob('world/plaza*'),*[g/'world'/p for p in ['statues.js','fountain.js','scene.html','runtime.js','index.mjs']]]:
 dest=play/src.relative_to(g)
 dest.parent.mkdir(exist_ok=True)
 if src.suffix=='.mjs':
  s=src.read_text()
  s=re.sub(r'''((?:import\(|from )['"]\./plaza[\w-]*\.mjs)(?=['"])''',r'\1?v='+version,s)
  dest.write_text(s)
 else:shutil.copyfile(src,dest)
for name,source in [('training.mjs','training.mjs'),('editor-game.mjs','game.mjs'),('game.mjs','game.mjs'),('index.html','index.html'),('editor.html','index.html')]:
 path=play/name
 old=path.read_text()
 data=(g/source).read_text()
 if name=='editor.html':data=data.replace('Base Sepolia · Testnet','Editor · No wallet').replace('./game.mjs?', './editor-game.mjs?')
 if name=='editor-game.mjs':data=data.replace('./session.mjs?', './editor-session.mjs?').replace("'./training.mjs?", "'./editor-training.mjs?")
 def swap(m):
  p=m[1]
  if p.startswith('./plaza') or p in ['./practice.mjs','./world/index.mjs','./game.mjs','./editor-game.mjs','./training.mjs','./editor-training.mjs']:
   return p+'?v='+version
  match=re.search(re.escape(p)+r'\?v=[a-zA-Z0-9_-]+',old)
  return match[0] if match else m[0]
 data=re.sub(r'''(\.\.?/[\w./-]+\.(?:mjs|css))(?:\?v=[a-zA-Z0-9_-]+)?''',swap,data)
 path.write_text(data)
(play/'editor-training.mjs').write_text("export {startPractice} from './training.mjs?v="+version+"'\n")
