// Overlay only the three maintenance tools and the unbound Ver. 004 practice client.
// Run from the source repo with a separate checkout of gh-pages as the destination.
import {readFileSync,writeFileSync,existsSync,cpSync,mkdirSync,readdirSync,lstatSync} from 'node:fs'
import {resolve,join,dirname} from 'node:path'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'
import {stageInteriors} from './toolbox-interiors.mjs'

const [buildDir,siteDir]=process.argv.slice(2)
assert(buildDir&&siteDir,'Supply the completed toolbox build and a separate Pages checkout')
const site=resolve(siteDir),build=resolve(buildDir)
const git=(...args)=>execFileSync('git',args,{encoding:'utf8'}).trim()
const head=git('rev-parse','HEAD')
const revision=head.slice(0,12)
const read=p=>readFileSync(p,'utf8')
const sha=p=>createHash('sha256').update(readFileSync(p)).digest('hex')
const at=p=>join(site,p)
const target=at('ver-004')
assert(site!==resolve('.')&&site!==build&&existsSync(at('.nojekyll'))&&existsSync(at('toolbox/bridge.js')))
assert(!existsSync(join(build,'manifest.json'))&&!existsSync(join(target,'manifest.json')),'Preserve the deployed round')
assert(read(join(build,'play/session.mjs')).includes("'manifest.json': 'practice'"))
assert(read(join(build,'play/editor-session.mjs')).includes("'manifest.json': 'editor'"))
assert(!existsSync(join(target,'play/session.mjs'))||read(join(target,'play/session.mjs')).includes("'manifest.json': 'practice'"),'Existing game is not practice')
const protectedPaths=['index.html','ver-004/deploy/release.mjs','ver-004/data.json','ver-004/deploy-core.mjs','ver-004/player.html','ver-004/player.mjs','ver-003/index.html']
const saved=protectedPaths.map(p=>sha(at(p)))
const write=(p,text)=>{mkdirSync(dirname(p),{recursive:true});writeFileSync(p,text)}
const catalog=JSON.parse(read(join(build,'data.json')))
assert(catalog.rows.length>=95&&catalog.rows.every(r=>r.metadata.startsWith('./ops/art/')))
for(const name of ['animalQuote','sellAnimalAt','setAnimalTerms','animalTerms'])assert(catalog.abi.OfficialStore.some(f=>f.name===name))
const files=dir=>readdirSync(dir,{recursive:true}).filter(p=>lstatSync(join(dir,p)).isFile())
const ops=join(target,'ops')
const imports=/((?:from\s+|import\s*\(\s*)['"])(\.\.?\/[\w./-]+\.mjs)(?:\?v=[\w.-]+)?(?=['"])/g
const pin=(text,route)=>text.replace(imports,(_,prefix,path)=>prefix+route(path)+'?v='+revision)
const copy=(from,to)=>{mkdirSync(dirname(to),{recursive:true});cpSync(from,to)}
// Keep the release wallet, its ABI/data.json, historical builds, licences and bookmarks.
for(const path of files(build)){
  const src=join(build,path)
  if(path.startsWith('play/')){
    const dest=join(target,path)
    if(path.endsWith('.mjs')){
      let code=read(src)
      if(!path.slice(5).includes('/')){
        // Top-level game imports use the sandbox helpers, never the deployed wallet modules.
        code=code.replace(/(['"])\.\.\/(ethers\.min\.js|[\w-]+\.mjs)(?=['"?])/g,'$1../ops/$2')
        if(/\/(?:editor-)?session\.mjs$/.test(path)){
          assert(code.includes("new URL('../'+name,import.meta.url)"))
          code=code.replace("new URL('../'+name,import.meta.url)","new URL('../ops/'+name,import.meta.url)")
        }
      }
      write(dest,code)
    }else copy(src,dest)
    continue
  }
  if(path==='index.html'){
    const html=read(src).replace('./app.mjs?', './ops/app.mjs?').replace('./style.css?', './ops/style.css?')
      .replace('./art/brand/', './ops/art/brand/').replace(/\?v=[\w.-]+/g,'?v='+revision)
    assert(html.includes('ops/app.mjs?')&&html.includes('data-round="ver-004-rc4"'))
    write(join(target,path),html)
    continue
  }
  if(/^player\./.test(path))continue
  if(path.endsWith('.mjs')){
    const code=pin(read(src),p=>p.startsWith('./play/')?'../play/'+p.slice(7):
      p.startsWith('../toolbox/')?'../'+p:p)
      .replace("fetch('./data.json'", "fetch('./ops/data.json'")
      .replace("['./deploy/','部署准备']","['./usdc-deploy/','USDC 部署准备']")
      .replace("['./player.html','玩家入口']","['./play/','玩家试玩']")
    write(join(ops,path),code)
  }else copy(src,join(ops,path))
}
// New kit only. The original deploy/ entry and all its imports remain available for recovery.
const kit=resolve(build,'../usdc-deploy')
const kitTarget=join(target,'usdc-deploy')
assert(catalog.abi.USDC && !catalog.abi.MockUSDC && !catalog.abi.MockUSDT)
assert(!catalog.abi.USDC.some(e=>['mint','faucet','claimed'].includes(e.name)))
for(const p of files(kit)){
  const src=join(kit,p),dest=join(kitTarget,p)
  if(!p.endsWith('.mjs')){copy(src,dest);continue}
  const code=read(src).replace(/(['"])\.\.\/(ethers\.min\.js|[\w-]+\.mjs|data\.json)(?=['"?])/g,'$1../ops/$2')
  write(dest,code)
}
assert(read(join(kitTarget,'page.mjs')).includes('../ops/data.json'))
assert(read(join(kitTarget,'release.mjs')).includes('0x036CbD53842c5426634e7929541eC2318f3dCF7e'))
const required=['toolbox/vitality-rules.mjs','toolbox/economy.mjs','toolbox/economy-ui.mjs','toolbox/bridge.js','toolbox/index.html','toolbox/home.mjs','toolbox/studio/index.html',
  'toolbox/assets/index.html','toolbox/assets/operating.mjs','toolbox/assets/assets.mjs',
  'editor/index.html','editor/workspace.mjs']
const statusPath=at('toolbox/sync.json')
const source=existsSync(statusPath)?JSON.parse(read(statusPath)).source:null
const changed=new Set(required)
// A restored Pages checkout may have neither the sync marker nor these new
// Ver. 004 covers. Once present, the normal diff handles their updates.
for(const id of [0,1,2]){
  const path='editor/art/estate/farm-004-'+id+'.webp'
  if(!existsSync(at(path)))changed.add(path)
}
if(source){
  assert.match(source,/^[a-f0-9]{40}$/)
  const paths=git('diff','--name-only','--diff-filter=ACMRT',source,head,'--','tools/toolbox','tools/editor')
  for(const path of paths.split('\n')){
    if(!path||!/^tools\/(?:toolbox|editor)\//.test(path)||/(?:^|\/)(?:node_modules|\.|.*\.test\.|test\.|build\.)/.test(path))continue
    if(/\.(?:html|css|m?js|json|png|webp|svg|jpe?g|gif|woff2?|ttf|wav|mp3|ogg)$/i.test(path))changed.add(path.slice(6))
  }
}
for(const path of changed){
  const src=join('tools',path)
  assert(!path.includes('..')&&lstatSync(src).isFile())
  if(path.endsWith('.html')){
    write(at(path),read(src).replace(/(\/?(?:bridge\.js|home\.mjs|assets\.mjs|workspace\.mjs))\?v=[\w.-]+/g,'$1?v='+revision))
  }else if(path==='toolbox/economy-ui.mjs'||path==='toolbox/assets/assets.mjs'){
    write(at(path),pin(read(src),p=>p))
  }else if(path==='editor/workspace.mjs'){
    write(at(path),read(src)
      .replace(/ver-004\/play\/editor\.html\?v=[\w.-]+/g,'ver-004/play/editor.html?v='+revision)
      .replace('new URLSearchParams({v: release.build})',"new URLSearchParams({v:candidate?'"+revision+"':release.build})"))
  }else copy(src,at(path))
}
stageInteriors(site,revision)
for(const p of ['toolbox/studio/index.html','toolbox/assets/index.html','editor/index.html','ver-004/index.html']){
  assert(read(at(p)).includes('bridge.js?v='+revision),'Missing shared bridge at '+p)
}
assert.equal(catalog.beer.id,'6100')
assert.equal(catalog.beer.collection,'Farm')
for(const row of [...catalog.rows,catalog.beer]){
  for(const field of ['image','metadata'])if(row[field].startsWith('./'))assert(existsSync(join(target,row[field])),row[field])
}
for(const folder of [ops,join(target,'play'),kitTarget]){
  for(const path of files(folder).filter(x=>x.endsWith('.mjs'))){
    const full=join(folder,path)
    for(const [, ,rel] of read(full).matchAll(imports))assert(existsSync(resolve(dirname(full),rel)),path+' → '+rel)
  }
}
const digest=sha(join(ops,'data.json'))
for(const path of ['ops/app.mjs','play/session.mjs','play/editor-session.mjs'])assert(read(join(target,path)).includes(digest))
assert.deepEqual(protectedPaths.map(p=>sha(at(p))),saved)
write(statusPath,JSON.stringify({source:head,version:'004',mode:'practice',catalog:digest,bridge:sha(at('toolbox/bridge.js'))},null,2)+'\n')
console.log('Verified toolbox overlay',head,changed.size,'editor and Studio files',catalog.rows.length,'NFT records')
