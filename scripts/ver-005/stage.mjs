// Assemble a clean build from the actual Ver. 005 sources. No rewriting
// functions, Solidity, tests, identities or ABI fragments during staging.
import {cpSync,existsSync,mkdirSync,mkdtempSync,readFileSync,writeFileSync,rmSync} from 'node:fs'
import {basename,dirname,join,resolve} from 'node:path'
import {tmpdir} from 'node:os'
import {fileURLToPath,pathToFileURL} from 'node:url'
const repo=fileURLToPath(new URL('../../',import.meta.url))
const skip=new Set(['node_modules','cache','out','dist','deployments','.git','.env','.anvil','broadcast','coverage','manifest.json'])
const text=p=>readFileSync(p,'utf8')
export function stage(){
  const root=mkdtempSync(join(tmpdir(),'blockshire-005-'))
  function copy(src,dst=src){
    mkdirSync(dirname(join(root,dst)),{recursive:true})
    cpSync(join(repo,src),join(root,dst),{recursive:true,filter:p=>!skip.has(basename(p))&&!basename(p).startsWith('.env.')})
  }
  try{
    const contracts='contracts/ver-005', game='frontend/ver-005/game'
    for(const folder of ['src','admin','scripts','test','config','package.json','package-lock.json','foundry.toml'])copy(contracts+'/'+folder)
    for(const folder of ['tests','supabase/functions'])copy('social/ver-005/'+folder,contracts+'/social/'+folder)
    copy(game)
    copy('frontend/ver-005/tests')
    // Test the actual shared design baseline and this candidate's route table.
    copy('frontend/brand/BlockShire-sprout.svg')
    copy('frontend/ver-002/engine/src','frontend/ver-005/engine/src')
    copy('tools/editor/app.html')
    copy('tools/editor/release.json')
    copy('tools/ver-005/editor/scenes.mjs')
    copy('tools/toolbox')
    copy('tools/ver-005/toolbox','tools/toolbox')
    copy('tools/ver-005/toolbox')
    copy('scripts/ver-005/river-street.mjs')
    copy('scripts/ver-005/river-walk.mjs')
    copy(contracts+'/integration/WalletClock.t.sol',contracts+'/test/WalletClock.t.sol')
    copy(contracts+'/integration/watering/WaterStamina.t.sol',contracts+'/test/economy/WaterStamina.t.sol')
    for(const name of ['unlock-catalog.mjs','unlock-preview.mjs']){
      for(const zone of ['tools/toolbox',game])copy(contracts+'/admin/'+name,zone+'/'+name)
    }
    if(existsSync(join(repo,game,'production-rules.mjs')))copy(game+'/production-rules.mjs','tools/toolbox/production-rules.mjs')
    const service=process.env.BLOCKSHIRE_SOCIAL_URL||''
    if(service&&!/^https:\/\/[a-z0-9.-]+\/functions\/v1\/blockshire-social$/.test(service))throw Error('Invalid social endpoint')
    for(const target of [game,contracts+'/admin']){
      const shared='social/ver-005/supabase/functions/_shared/'
      copy(shared+'social.mjs',target+'/social.mjs')
      copy(shared+'social-config.mjs',target+'/social-config.mjs')
      if(service){
        const cfg=join(root,target,'social-config.mjs'),index=join(root,target,'index.html')
        const anchor="connect-src 'self'"
        if(text(index).split(anchor).length!==2)throw Error('Review connect-src in '+target)
        writeFileSync(cfg,text(cfg).replace("endpoint=''",'endpoint='+JSON.stringify(service)))
        writeFileSync(index,text(index).replace(anchor,anchor+' '+new URL(service).origin))
      }
    }
    for(const file of [game+'/session.mjs',game+'/practice.mjs',game+'/training.mjs',contracts+'/admin/round-link.mjs',contracts+'/scripts/deploy-core.mjs','tools/toolbox/bridge.js']){
      if(!text(join(root,file)).includes('ver-005-dev'))throw Error('Wrong round in '+file)
    }
    if(existsSync(join(root,'deployments')))throw Error('A candidate cannot contain deployments')
    return root
  }catch(e){rmSync(root,{recursive:true,force:true});throw e}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)console.log(stage())
