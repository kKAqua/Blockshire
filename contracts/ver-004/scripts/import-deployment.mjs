// Offline import of the public Ver. 004 RC3 wallet kit's completed manifest. Never sign or use RPC.
import {resolve} from 'node:path'
import {fileURLToPath, pathToFileURL} from 'node:url'
import {parseArgs} from 'node:util'
import {check, releaseTag} from './deploy-core.mjs'
import {offlineImporter} from './offline-import.mjs'

// Pin the release deployed by the browser. Local recompilation alone cannot identify a release.
const release = {
  buildSha256:'db0b41ac00a3017b38ed5ee4d21014c664b9cfbae9120dcccc2899db25963f10',
  abiSha256:'0849cd6a455875fd50c015dfd3f8920eff0ebacebaeb2ea83688d56076cb76b0',
  dashboard:'0x4a22ad0ab2d65a053433bb0ebd0abff9c9efd93470af771a4347d1df8d0c2a7c',
  original:'0x8abd16a953f5bd9879263f32f28aa21ab9028b3e103478f89aa20815fcdf24a6',
}
const root = fileURLToPath(new URL('../../../deployments',import.meta.url))
export const {checkDownload, importDeployment}=offlineImporter(release,root)

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href===import.meta.url) {
  try {
    check(resolve('.')===fileURLToPath(new URL('../',import.meta.url)).slice(0,-1),'Run from contracts/ver-004')
    const {positionals,values}=parseArgs({allowPositionals:true,options:{write:{type:'boolean'},plan:{type:'string'}}})
    check(positionals.length===1 || positionals.length===2,
      'Usage: node scripts/import-deployment.mjs [--write] [--plan genesis.json] manifest.json [abi.json]')
    const [manifest,abi]=positionals
    const result=importDeployment({...values,manifest,abi})
    const {deployer,addresses,receipts}=result.manifest
    console.log(JSON.stringify({status:result.status,offline:true,tag:releaseTag,chainId:84532,
      preset:result.preset,deployer,Genesis:addresses.Genesis,transactions:new Set(receipts.map(r=>r.hash)).size}))
  } catch (error) {
    console.error('Import failed:',error.message)
    process.exitCode=1
  }
}
