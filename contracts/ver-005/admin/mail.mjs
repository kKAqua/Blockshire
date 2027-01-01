// Mail is authenticated independently from Dashboard transactions. The
// social service, not browser input, derives the sender and official status.
import {ZeroAddress,getAddress,toUtf8Bytes} from 'ethers'

const check=(ok,message)=>{if(!ok)throw Error(message)}
const adminOnly='请连接当前 Genesis 管理员钱包'
const signIn='信箱登录已过期，请关闭弹窗后重新登录信箱'
const errors={
  offline:'信箱服务暂时不可用，请稍后重试',
  unauthorized:signIn,
  denied:'请检查登录签名、当前钱包权限或收件人资格',
  forbidden:'当前钱包没有权限，请检查管理员身份和收件人',
  rate_limited:'操作过于频繁，请稍后重试',
  conflict:'请求已处理，请先核对已发送列表',
  cooldown:'发信过于频繁，请稍后重试',
  invalid:'请核对收件人及邮件内容',
  unconfigured:'本轮暂未配置链下信箱服务'
}
export const mailError=e=>Object.hasOwn(errors,e?.code)?Error(errors[e.code]):e

export function adminSession(createSocial,{account,genesis,chainId,contracts,provider,assertSession}){
  async function mailAt(){
    await assertSession()
    const at={blockTag:await provider.getBlockNumber()}
    check(getAddress(await contracts.Genesis.owner(at))===getAddress(account),adminOnly)
    await assertSession()
    return at
  }
  async function signMessage(message){
    await assertSession()
    const signer=await provider.getSigner(account)
    await mailAt()
    const signature=await signer.signMessage(message)
    await assertSession()
    return signature
  }
  // Missing configuration must never prevent opening another Dashboard tool.
  let social
  try{social=createSocial({account,genesis,chainId,signMessage})}catch{}
  return {social,mailAt}
}

export function letterArgs(wallet,subject,body,account){
  let to
  try{if(/^0x[0-9a-fA-F]{40}$/.test(wallet))to=getAddress(wallet)}catch{}
  check(to&&to!==ZeroAddress,'请填写有效的收件钱包地址')
  check(to!==getAddress(account),'不能给自己寄信')
  for(const [text,name,max] of [[subject,'主题',96],[body,'正文',512]]){
    check(typeof text==='string'&&text.replace(/[\s\u200b-\u200f\u2060]/gu,'')&&!/[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069\ud800-\udfff]/u.test(text)
      &&(name==='正文'||!/[\n\u2028\u2029]/.test(text)),name+'不能为空或包含控制字符')
    check(toUtf8Bytes(text).length<=max,name+'不能超过 '+max+' 个 UTF-8 字节')
  }
  return [to,subject,body]
}
export function cooldownSeconds(input){
  check(/^\d{1,5}$/.test(String(input))&&Number(input)<=86400,'请输入 0 至 86,400 的整数秒数')
  return Number(input)
}

const admin=({s,live})=>!!live&&s.account===live.account&&s.owners?.Genesis===s.account
const seconds=n=>n===0?'不限频率':n+' 秒'
const privacy='普通邮件保存在链下服务中，支持跨设备同步。发信不会发起交易或转移资产。请勿填写私钥、助记词等敏感信息。'
const lastPages=new WeakMap(),synced=new WeakSet()

export function mailPanel(scope){
  const {live,btn,head,tag}=scope
  const social=live?.social
  let tools='',help=''
  if(!admin(scope))help=adminOnly
  else if(!social?.configured)help=errors.unconfigured
  else if(!social.connected){
    tools=btn('mailConnect','登录信箱','mini primary')
    help='使用当前钱包签名登录，仅用于链下身份验证。会话有效期间收发邮件无需再次签名。'
  }else{
    tools=btn('mailInbox','收件箱'+(social.unread?' · '+Number(social.unread):''),'mini')+
      btn('mailSent','已发送','mini')+btn('mailInterval','调整间隔','mini')+
      btn('mailRefresh','同步','mini')+btn('mailDisconnect','退出信箱','mini')+
      btn('mailCompose','写官方邮件','primary mini')
    help='按钱包或角色给已激活玩家发信。'+(synced.has(social)?
      '玩家发信间隔为 '+seconds(Number(social.cooldown))+'，管理员不受限制。':'点击同步可查看未读数量和发信间隔。')
  }
  if(admin(scope))tools+=btn('mailSealed','加密信','mini')+btn('mailFeedback','玩家反馈','mini primary')
  return '<section class="panel">'+head('玩家信箱',tools?'<div class="tools">'+tools+'</div>':tag('未连接','grey'))+
    '<p class="sub pad">'+help+'</p></section>'
}

function session(scope){
  check(scope.current()&&admin(scope),adminOnly)
  const social=scope.live.social
  check(social?.configured,errors.unconfigured)
  check(social.connected,signIn)
  return social
}

// A role or token can change hands while a review dialog is open. Resolve all
// reads at the same fresh height, before preview and again before delivery.
async function reviewLetter(scope,letter){
  const {live,s}=scope,{to,characterId}=letter
  const at=await live.mailAt()
  const c=live.contracts
  if(characterId!=null){
    check(/^\d{1,78}$/.test(characterId)&&getAddress(await c.GenesisCharacters.ownerOf(characterId,at))===to,
      '收件人已变化，请刷新并重新选择角色')
  }
  check(await c.Genesis.active(to,at),'该收件钱包尚未激活')
  check(s.account!==to,'不能给自己寄信')
  return session(scope)
}

function compose(scope,recipient=''){
  const {s,live,editor,F,field,notice,label,sel,value,execute,dl,show}=scope
  const options=s.rows.filter(r=>r.c===0).flatMap(r=>(r.tokens||[]).map(id=>
    [String(id),'#'+id+' · '+(s.characterNames?.[id]||r.zh||r.name)]))
  editor('发送官方邮件',notice(privacy)+'<div class="stack">'+
    label('收件人',sel('characterId',[['','输入钱包地址'],...options]))+
    field('recipient','收件钱包地址',recipient,'autocomplete="off" spellcheck="false" placeholder="0x…"')+
    field('subject','主题 · 最多 96 字节','','maxlength="96" autocomplete="off"')+
    label('正文 · 最多 512 字节','<textarea name="body" rows="6" maxlength="512" style="resize:vertical"></textarea>')+
    '<small role="status" id="mailSize"></small></div>',()=>execute(async()=>{
      const characterId=value('characterId')||null
      const [to,subject,body]=letterArgs(value('recipient'),value('subject'),value('body'),s.account)
      const letter={to,characterId}
      await reviewLetter(scope,letter)
      editor('核对官方邮件',notice(privacy)+'<div style="white-space:pre-wrap;overflow-wrap:anywhere">'+
        dl([[characterId?'角色 #'+characterId+' 的持有钱包':'收件钱包',to],['主题',subject],['正文',body]])+'</div>',
        ()=>execute(async()=>{
          const social=await reviewLetter(scope,letter)
          const result=await social.send(to,subject,body)
          check(result?.id,'未能确认投递，请先核对已发送列表')
          if(scope.current())show('已发送',dl([['收件钱包',to],['主题',subject]]))
        }),'确认发送')
    }),'核对收件人与内容')
  const input=F('recipient'),select=F('characterId'),status=document.getElementById('mailSize')
  const sizes=()=>{
    const count=key=>new TextEncoder().encode(value(key)).length
    status.textContent='主题 '+count('subject')+' / 96　正文 '+count('body')+' / 512 字节'
  }
  F('subject').oninput=F('body').oninput=sizes
  sizes()
  let request=0
  select.onchange=async()=>{
    const id=select.value,token=++request
    input.value=''
    input.readOnly=!!id
    input.placeholder=id?'正在核对持有人…':'0x…'
    if(!id)return
    try{
      const owner=await live.contracts.GenesisCharacters.ownerOf(id,{blockTag:s.block})
      if(scope.current()&&input.isConnected&&token===request)input.value=getAddress(owner)
    }catch{
      if(input.isConnected&&token===request)input.placeholder='读取失败，请重新选择角色或直接输入地址'
    }
  }
}

async function interval(scope,social){
  const {editor,field,notice,value,live,execute,show}=scope
  await social.refresh()
  synced.add(social)
  const prior=cooldownSeconds(social.cooldown)
  session(scope)
  editor('玩家发信间隔',field('interval','间隔秒数',prior,'inputmode="numeric"')+
    notice('可设置 0 至 86,400 秒。0 表示关闭限频。仅影响链下玩家发信，管理员不受限制。'),()=>execute(async()=>{
      const next=cooldownSeconds(value('interval'))
      check(next!==prior,'发信间隔没有变化')
      await live.mailAt()
      await session(scope).refresh()
      check(social.cooldown===prior,'发信间隔已变化，请重新打开设置')
      await session(scope).setCooldown(next)
      if(scope.current())show('已更新玩家发信间隔',notice(seconds(next)))
    }),'保存间隔')
}

async function openBox(scope,sent,page){
  const {s,live,show,btn,esc,execute}=scope,action=sent?'mailSent':'mailInbox'
  const social=session(scope)
  const trail=page?lastPages.get(live):{sent,cursors:[null]}
  check(Number.isSafeInteger(page)&&page>=0&&trail?.sent===sent&&page<trail.cursors.length,'请重新打开信箱')
  show((sent?'已发送':'收件箱')+' · 链下同步','<div id="mailList" role="status">正在读取邮件…</div>')
  const target=document.getElementById('mailList')
  const alive=()=>scope.current()&&target.isConnected
  try{
    const result=await social.page(sent?'sent':'inbox',trail.cursors[page],5)
    if(!alive())return
    const {items,next,total}=result
    if(!items.length){target.textContent=sent?'尚未发出邮件。':'暂无来信。';return}
    const rows=items.map(({from,to,sentAt,official,subject,body,read})=>{
      check(getAddress(sent?from:to)===s.account,'邮件与当前钱包不符')
      const other=getAddress(sent?to:from)
      const date=new Date(Number(sentAt)*1000).toLocaleString('zh-CN')
      return '<details><summary><strong>'+(!sent&&!read?'未读 · ':'')+'</strong><bdi>'+esc(subject)+'</bdi></summary><small>'+
        (official?'官方邮件':'玩家邮件')+' · '+esc(date)+'</small><p>'+(sent?'收件人':'发件人')+' '+esc(other)+'</p>'+
        '<p dir="auto" style="white-space:pre-wrap;overflow-wrap:anywhere;margin:12px 0">'+esc(body)+'</p>'+
        btn('mailReply',sent?'再次写信':'回复','mini',other)+'</details>'
    })
    trail.cursors.length=page+1
    if(next)trail.cursors.push(next)
    if(!page)trail.latest=items[0].id
    lastPages.set(live,trail)
    target.innerHTML=rows.join('')+'<hr><div class="row"><small>第 '+(page+1)+' 页 · 共 '+Number(total)+' 封</small><div class="tools">'+
      (!sent&&!page&&result.unread?btn('mailReadAll','全部标为已读','mini'):'')+
      btn(action,'刷新','mini',0)+(page?btn(action,'上一页','mini',page-1):'')+
      (next?btn(action,'下一页','mini',page+1):'')+'</div></div>'
    if(!sent)target.querySelectorAll('details').forEach((row,i)=>{
      const item=items[i]
      if(!item.read)row.ontoggle=()=>{
        if(row.open&&alive())return execute(async()=>{
          await session(scope).markRead(item.id)
          if(!alive())return
          row.querySelector('strong').textContent=''
          row.ontoggle=null
        })
      }
    })
  }catch(e){
    if(alive())target.innerHTML='读取邮件失败。 '+btn(action,'重试','mini',page)
    throw e
  }
}

export async function mailAction(scope,action,v=''){
  const {live,notify}=scope
  check(scope.current()&&admin(scope),adminOnly)
  const social=live.social
  check(social?.configured,errors.unconfigured)
  if(action==='mailDisconnect'){
    lastPages.delete(live)
    synced.delete(social)
    await social.disconnect()
    return
  }
  // An authenticated wallet can still read its own mail during an RPC outage.
  if(['mailConnect','mailInterval','mailCompose','mailReply'].includes(action)){
    await live.mailAt()
    if(!scope.current())return
  }
  if(action==='mailConnect'||action==='mailRefresh'){
    if(action==='mailConnect')await social.connect()
    else await session(scope).refresh()
    synced.add(social)
    if(scope.current())notify('信箱已同步')
    return
  }
  session(scope)
  if(action==='mailCompose'||action==='mailReply')return compose(scope,v?getAddress(v):'')
  if(action==='mailInterval')return interval(scope,social)
  if(action==='mailReadAll'){
    const last=lastPages.get(live)
    check(last&&!last.sent&&last.latest,'请重新打开收件箱')
    await social.markAll(last.latest)
    if(scope.current())return openBox(scope,false,0)
    return
  }
  if(action==='mailInbox'||action==='mailSent')return openBox(scope,action==='mailSent',Number(v))
  throw Error('未知信箱操作')
}
