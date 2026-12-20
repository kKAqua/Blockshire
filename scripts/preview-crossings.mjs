// Assemble only the practice build against the published asset tree.
// Emit public, changed client files for a separate reviewed Pages update.
import * as fs from 'node:fs'
import {join} from 'node:path'
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'
const site=process.argv[2],out='contracts/ver-004/deployments/admin'
assert.ok(site&&fs.existsSync(join(site,'ver-004/play/index.html')))
assert.ok(!fs.existsSync(join(out,'manifest.json')))
assert.ok(fs.readFileSync(join(out,'play/session.mjs'),'utf8').includes("'practice'"))
const changes=[]
for(const path of fs.readdirSync(out,{recursive:true}).sort()){
  const src=join(out,path),dest=join(site,'ver-004',path)
  if(!fs.statSync(src).isFile())continue
  const data=fs.readFileSync(src)
  if(fs.existsSync(dest)&&data.equals(fs.readFileSync(dest)))continue
  assert.match(path,/^(play\/|art\/ver-003\/nft\/|[^/]+$)/)
  assert.match(path,/\.(js|mjs|html|css|json)$/)
  const key='ver-004/'+path
  const sha=execFileSync('git',['hash-object',src],{encoding:'utf8'}).trim()
  const stored=!!execFileSync('git',['cat-file','--batch-check=%(objecttype)'],{input:sha+'\n',encoding:'utf8'}).startsWith('blob')
  changes.push([key,sha,stored,data.length])
  if(!stored){
    const encoded=data.toString('base64')
    for(let i=0;i<encoded.length;i+=2400)console.log('SITEFILE',key,encoded.slice(i,i+2400))
  }
  fs.mkdirSync(join(dest,'..'),{recursive:true})
  fs.writeFileSync(dest,data)
}
for(const name of ['index.html','workspace.mjs','workspace.css','dock.mjs','trails/gate.mjs','trails/patch.mjs','encounters/encounters.mjs','encounters/encounters.css','encounters/index.html']){
  const path='editor/'+name,src=join('tools',path)
  const sha=execFileSync('git',['hash-object',src],{encoding:'utf8'}).trim()
  changes.push([path,sha,true,fs.statSync(src).size])
  fs.copyFileSync(src,join(site,path))
}
for(const row of changes)console.log('SITEINDEX',JSON.stringify(row))
console.log('SITECOUNT',changes.length)
