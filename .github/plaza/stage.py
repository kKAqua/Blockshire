from pathlib import Path
from hashlib import sha256
import re,sys
base=Path(sys.argv[1])
before=Path(sys.argv[2]).parent
out=Path(sys.argv[2])
def admin(folder,name):
 return (folder/'contracts/ver-004/admin'/name).read_text().replace("from 'ethers'", "from './ethers.min.js'").replace("from '../scripts/", "from './").replace("from '../../../frontend/ver-004/game/scout-rules.mjs'", "from './play/scout-rules.mjs?v=pet5'")
for name in ['app.mjs','chain.mjs','model.mjs','directory.mjs','world.mjs','index.html']:
 (out/'ver-004'/name).write_text(admin(base,name))
for name in ['index.html','workspace.mjs']:
 (out/'editor'/name).write_bytes((base/'tools/editor'/name).read_bytes())
game=base/'frontend/ver-004/game'
play=out/'ver-004/play'
for f in ['plaza-wish.mjs','plaza-wish.css']:
 (play/f).write_bytes((game/f).read_bytes())
def pin(file,dependency,version='wish1'):
 return re.sub(r'(\./'+re.escape(dependency)+r')(?:\?v=[\w-]+)?',r'\1?v='+version,file)
for prefix in ['','editor-']:
 session=prefix+'session.mjs'
 orig=(out/'ver-004/play'/session).read_text()
 src=(game/'session.mjs').read_text()
 assert ("'manifest.json': 'practice'" in orig or "'manifest.json': 'editor'" in orig)
 # The published practice and editor entry points remain wallet-free.
 for key in ['manifest','data']:
  value=re.search("'"+key+".json': '([^']+)'",orig)[1]
  src=src.replace('__'+key.upper()+'_SHA256__',value)
 for dep,version in re.findall(r"(\.\.?/[\w./-]+\.mjs)\?v=([\w-]+)",orig):
  src=re.sub(re.escape(dep)+r'(?:\?v=[\w-]+)?',dep+'?v='+version,src)
 src=pin(src,'plaza-wish.mjs')
 (play/session).write_text(src)
 script=prefix+'game.mjs'
 data=(out/'ver-004/play'/script).read_text()
 data=pin(data,session,sha256(src.encode()).hexdigest()[:16])
 data=pin(pin(data,'plaza-wish.mjs'),prefix+'training.mjs')
 (play/script).write_text(data)
 doc='editor.html' if prefix else 'index.html'
 data=(out/'ver-004/play'/doc).read_text()
 (play/doc).write_text(pin(pin(data,'plaza-wish.css'),script))
for script in ['editor-training.mjs','training.mjs']:
 data=(out/'ver-004/play'/script).read_text()
 (play/script).write_text(pin(pin(data,'plaza-wish.mjs'),'training.mjs'))
