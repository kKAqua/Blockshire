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
          p.isMetaMask ? 'MetaMask' : 'Browser wallet'
        list.push({name:name+'',provider:p})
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

