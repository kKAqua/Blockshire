import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'

// Keep the original plaza transport unchanged. A friend is added only by an
// explicit click on a resolved wallet profile, never by a presence packet.
export function patchFriends(root){
  function edit(file,changes){
    const path=join(root,'frontend/ver-004/game',file)
    let code=readFileSync(path,'utf8')
    for(const [before,after] of changes){
      if(code.split(before).length!==2)throw Error('Recheck friends integration in '+file)
      code=code.replace(before,()=>after)
    }
    writeFileSync(path,code)
  }
  edit('plaza-profile.mjs',[
    ["import {individual}", "import {renderFriendAction} from './friends.mjs'\nimport {individual}"],
    ["  if(!own&&visit)button(bar", "  if(!own&&ctx?.account)renderFriendAction(bar,ctx,profile)\n  if(!own&&visit)button(bar"]
  ])
  edit('plaza.mjs',[
    ["import {mountWorld}", "import {renderFriends} from './friends.mjs'\nimport {mountWorld}"],
    ['    if(!host.isConnected||!send)return',`    if(!host.isConnected||!send)return
    if(!own&&session&&peers.get(id)?.profile.wallet?.toLowerCase()!==person.wallet){
      host.textContent='This visitor left or changed wallets. Reopen their profile.'
      return
    }`],
    ["    if(editorMode)btn(host,'Plaza sculptures',statues)",`    if(session)btn(host,'Friends',()=>{
      if(!host.isConnected||!send)return
      const book=sheet('Friends','presence')
      back(roster)
      renderFriends(book,{...session,rows:getDesign().rows})
    })
    if(editorMode)btn(host,'Plaza sculptures',statues)`]
  ])
  edit('index.html',[
    ['<link rel="stylesheet" href="./plaza-profile.css', '<link rel="stylesheet" href="./friends.css?v=1">\n<link rel="stylesheet" href="./plaza-profile.css']
  ])
}
