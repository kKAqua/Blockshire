// Offline import of the public Ver. 004 RC7 wallet kit's completed manifest. Never sign or use RPC.
import {resolve} from 'node:path'
import {fileURLToPath, pathToFileURL} from 'node:url'
import {parseArgs} from 'node:util'
import {check, releaseTag} from './deploy-core.mjs'
import {offlineImporter} from './offline-import.mjs'

// Pin the release deployed by the browser. Local recompilation alone cannot identify a release.
const release = {
  extensionsSha256:'9bb915b36e41854773006649bb6aed8525d10f13f7934e26ed7a09f773617d6f',
  buildSha256:'86b23dc66629b6cc8e6f3c46c23d3c0a1063e87866d0a6a26709940b5c8999cd',
  abiSha256:'3cdbdc9d74d2d790b3a8a94f21282ea786b20ddebf49e85e2200d7fe6ba0b23b',
  dashboard:'0xf5bc64d90daf83ee277ad3700570dec93aa97b9389ee58e510d54791b2625a34',
  original:'0x64c331d3871b9d5d8acb0a2cfc6b103dc331cf1979b48579676a202a743323bc',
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
    const {deployer,addresses}=result.manifest
    console.log(JSON.stringify({status:result.status,offline:true,tag:releaseTag,chainId:84532,
      preset:result.preset,deployer,Genesis:addresses.Genesis,USDC:addresses.USDC,transactions:result.transactions}))
  } catch (error) {
    console.error('Import failed:',error.message)
    process.exitCode=1
  }
}
