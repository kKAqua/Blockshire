// A closed local rehearsal. No wallet, RPC provider or imported sender flags.
export function practicePost(){
  const people=[['Aqua',0,'a1'],['Elowen',1,'e2'],['Fenrir',8,'f3'],['BlockShire',null,'b4']].map(([name,hero,hex])=>
    ({name,hero,characterId:hero,address:'0x'+hex.repeat(20)}))
  const [a,e,f,admin]=people
  const history=[],contacts=new Map(people.map(p=>[p.address,[]])),memory=new Map()
  contacts.get(a.address).push(f)
  contacts.get(f.address).push(a)
  contacts.get(admin.address).push(a,e,f)
  const find=address=>people.find(p=>p.address===String(address).toLowerCase())
  const put=(from,to,subject,body,ago=0)=>history.push([from.address,to.address,BigInt(Math.floor(Date.now()/1000)-ago),from===admin,subject,body])
  put(a,f,'The forest path','Meet you at the bridge after the rain.',19000)
  put(f,a,'Re: The forest path','I found the path behind the trees. Bring your hammer!',18000)
  put(admin,a,'Welcome to River Market','Aqua, your mailbox is ready. You can now write to other farmers. Keep personal details out of letters.',3600)
  put(f,a,'A table by the river','I saved us a table outside the Blue Lantern. Meet me after the harvest?',240)
  const box=(p,out)=>history.filter(letter=>letter[out?0:1]===p.address)
  function context(p=a){
    const mail={
      inboxCount:()=>BigInt(box(p,false).length),sentCount:()=>BigInt(box(p,true).length),
      inboxAt:(_,i)=>box(p,false)[i],sentAt:(_,i)=>box(p,true)[i]
    }
    return {practice:true,account:p.address,a:{PaidDraw:'preview'},mailMemory:memory,
      demoFriends:contacts.get(p.address),demoMail:mail,demoPeople:people,
      sendPreview:(to,subject,body)=>{
        const peer=find(to)
        if(!peer||peer===p)throw Error('Select a different preview player.')
        put(p,peer,subject,body)
        return true
      }}
  }
  return {people,context,find}
}
