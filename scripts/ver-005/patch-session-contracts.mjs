// Same candidate overlay model as stage.mjs. Change caller resolution only
// inside the listed function/modifier bodies. Fail closed on source drift.
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'

const scopes={
  Equipment:['_focus'],
  Homestead:['_checkPlayer','_buy','plant','_tend','harvest'],
  Workshop:['_focus','_requirePlaying','_craft','_toolAccess','buyToolAt','drawWater','fillTrough'],
  Ranch:['_focus','_checkPlayer','_idle','_feedAnimal','_sync','_collect'],
  Wildlife:['_focus','scout','setEquipped'],
  Vitality:['sleep','wake','brew','drinkBeer','eat'],
  NpcBoard:['_focus','playing','_reserve','_accept','recordRain','deliver'],
  MonetaryPolicy:['buyMeal'],
  WishingPool:['_reserveQuota','wish'],
  OfficialStore:['player','_buy']
}

export function patchSessionContracts(root){
  const base=join(root,'contracts/ver-005/src')
  for(const [module,names] of Object.entries(scopes)){
    const path=join(base,module+'.sol')
    let source=readFileSync(path,'utf8')
    // Share repeated access checks to keep the nested creation bytecode
    // under EIP-3860, including the 64-byte Wildlife constructor arguments.
    if(module==='Ranch'||module==='Homestead'){
      const name=module==='Ranch'?'admitted':'playing'
      const header='    modifier '+name+'() {'
      if(source.split(header).length!==2)throw Error('Review '+module+' guard')
      source=source.replace(header,header+'\n        _checkPlayer();\n        _;\n    }\n    function _checkPlayer() private view {')
      const start=source.indexOf('    function _checkPlayer()')
      source=source.slice(0,start)+source.slice(start).replace('\n        _;\n    }','\n    }')
    }
    for(const name of names){
      const starts=[...source.matchAll(new RegExp('^    (?:function|modifier) '+name+' *[(]', 'gm'))]
      if(starts.length!==1)throw Error('Review signature '+module+'.'+name)
      const at=starts[0].index,line=source.indexOf('\n',at)
      const end=source.slice(at,line).endsWith('}')?line:source.indexOf('\n    }',at)
      const body=source.slice(at,end)
      if(end===-1||!body.includes('msg.sender')||body.includes('\n    function '))throw Error('Review caller '+module+'.'+name)
      const cached=body.split('msg.sender').length>2
      const changed=cached?body.replaceAll('msg.sender','actor005').replace('{','{\n        address actor005 = sessionPlayer();'):body.replace('msg.sender','sessionPlayer()')
      source=source.slice(0,at)+changed+source.slice(end)
    }
    writeFileSync(path,source.replace('pragma solidity 0.8.30;', "pragma solidity 0.8.30;\n\nimport {sessionPlayer} from \"./SessionContext.sol\";"))
  }
  const gateway=process.env.BLOCKSHIRE_SESSION_GATEWAY||''
  const gatewayHash=process.env.BLOCKSHIRE_SESSION_HASH||''
  const relayURL=process.env.BLOCKSHIRE_SESSION_RELAY||''
  const pins=process.env.BLOCKSHIRE_SESSION_LOGIC_HASHES||''
  if(gateway||gatewayHash||relayURL||pins){
    if(!/^0x[0-9a-fA-F]{40}$/.test(gateway)||!BigInt(gateway)||!/^0x[0-9a-f]{64}$/.test(gatewayHash)||
       !BigInt(gatewayHash)||!/^https:\/\/[a-z0-9.-]+\/session$/.test(relayURL))throw Error('Invalid session gateway, runtime hash or HTTPS relay')
    const path=join(base,'SessionContext.sol')
    const literal='address(bytes20(hex"'+gateway.slice(2)+'"))'
    writeFileSync(path,readFileSync(path,'utf8').replace('SESSION_GATEWAY = address(0);','SESSION_GATEWAY = '+literal+';'))
    // A configured address changes audited compiler metadata in the
    // transitive import graph. Never accept the live RPC as a source of pins.
    if(pins){
      const hashes=pins.split(',')
      if(hashes.length!==3||hashes.some(v=>!/^0x[0-9a-f]{64}$/.test(v)||!BigInt(v))||new Set(hashes).size!==3)
        throw Error('Expected three distinct session runtime hashes')
      const file=join(root,'contracts/ver-005/scripts/deploy-core.mjs')
      let source=readFileSync(file,'utf8')
      for(const [i,key] of ['currentLogicHash','appraisalHash','talentHash'].entries()){
        const match=new RegExp("const "+key+" = '0x[0-9a-f]{64}'",'g')
        if(source.match(match)?.length!==1)throw Error('Review candidate runtime pin '+key)
        source=source.replace(match,"const "+key+" = '"+hashes[i]+"'")
      }
      writeFileSync(file,source)
    }
    const index=join(root,'frontend/ver-005/game/index.html')
    const html=readFileSync(index,'utf8'),csp="connect-src 'self'"
    if(html.split(csp).length!==2)throw Error('Check game CSP')
    writeFileSync(index,html.replace(csp,csp+' '+new URL(relayURL).origin))
  }
  for(const zone of ['contracts/ver-005/admin','frontend/ver-005/game']){
    writeFileSync(join(root,zone,'game-session-config.mjs'),Object.entries({gateway,gatewayHash,relayURL})
      .map(([name,value])=>'export const '+name+'='+JSON.stringify(value)+'\n').join(''))
  }
}
