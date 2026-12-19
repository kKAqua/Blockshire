// EIP-6963 provider objects are in-memory only. Never load wallet-supplied icons or HTML.
export function discover(host, render) {
  const announced = new Map()
  let entries = []
  const requestable = p => p && typeof p.request === 'function'
  function refresh() {
    const list = [...announced.values()]
    if (!list.length) {
      const legacy = host.ethereum
      const fallback = legacy?.providers?.length ? legacy.providers : [legacy]
      for (const p of fallback) if (requestable(p) && !list.some(v=>v.provider===p)) {
        const name = p.isRabby ? 'Rabby' : p.isOkxWallet ? 'OKX Wallet' :
          p.isMetaMask ? 'MetaMask' : '浏览器默认钱包'
        list.push({name:name+' · 兼容模式',provider:p})
      }
    }
    list.sort((a,b)=>Number(b.rdns==='io.metamask')-Number(a.rdns==='io.metamask'))
    if (list.length === entries.length && list.every((v,i)=>v.provider===entries[i].provider &&
      v.name===entries[i].name)) return
    entries = list
    render(entries)
  }
  host.addEventListener('eip6963:announceProvider',event=>{
    const {info,provider} = event.detail || {}
    if (!info || !requestable(provider) || typeof info.uuid!=='string' || !info.uuid ||
        typeof info.name!=='string' || typeof info.rdns!=='string' ||
        announced.has(info.uuid) || announced.size>=32) return
    if ([...announced.values()].some(v=>v.provider===provider)) return
    announced.set(info.uuid,{provider,rdns:info.rdns,name:info.name.slice(0,45)+' · '+info.rdns.slice(0,64)})
    refresh()
  })
  host.addEventListener('ethereum#initialized',refresh)
  const scan = () => {
    host.dispatchEvent(new Event('eip6963:requestProvider'))
    refresh()
  }
  scan()
  return scan
}

export function timeout(promise, ms, message) {
  let timer
  const limit = new Promise((_, reject)=>{ timer=setTimeout(()=>reject(Error(message)),ms) })
  return Promise.race([promise,limit]).finally(()=>clearTimeout(timer))
}

// Only an explicit click on Connect requests access. The recheck button is always read-only.
export async function authorize(wallet, readOnly, ms=25000) {
  const wait = '请手动打开所选钱包查看待处理请求。若已授权，点「检查已有连接」。'
  try {
    const accounts = await timeout(wallet.request({method:readOnly ? 'eth_accounts':'eth_requestAccounts'}),
      ms, readOnly ? '钱包读取超时。请检查扩展的网站访问权限。' : '钱包尚未回应。'+wait)
    if (!accounts?.length) throw Error('钱包没有向此页面开放账户。请解锁扩展，确认网站访问权限后点「连接钱包并检查」。')
    return accounts
  } catch(e) {
    const code = Number(e.code ?? e.data?.originalError?.code)
    if (code===-32002) throw Error('钱包中已有连接请求。'+wait)
    if (code===4001) throw Error('你已取消钱包连接。没有发送交易。')
    throw e
  }
}

