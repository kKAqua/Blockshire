// Read-only NFT metadata. The caller owns the verified round and its block snapshot.
const gateway='https://ipfs.io/ipfs/'
const limit=2*1024*1024
const utf8=new TextDecoder('utf-8',{fatal:true})

function check(condition){
  if(!condition)throw new Error('Invalid token metadata')
}

// Labels and values are untrusted text. Only render them as text nodes or escaped HTML.
export function parseTraits(metadata){
  check(metadata&&typeof metadata==='object'&&!Array.isArray(metadata))
  const attrs=metadata.attributes
  if(attrs===undefined)return []
  check(Array.isArray(attrs)&&attrs.length<=128)
  return attrs.map(attr=>{
    const label=attr?.trait_type,value=attr?.value
    check(typeof label==='string'&&label.trim()&&label.length<=128)
    check(typeof value==='string'||typeof value==='boolean'||Number.isFinite(value))
    const text=String(value).trim()
    check(text&&text.length<=256)
    return [label.trim(),text]
  })
}

function embedded(uri){
  const header=/^data:application\/json(?:;charset=utf-8|;utf8)?(;base64)?,/i.exec(uri)
  check(header)
  const data=uri.slice(header[0].length)
  if(header[1]){
    const bytes=atob(decodeURIComponent(data))
    check(bytes.length<=limit)
    return utf8.decode(Uint8Array.from(bytes,c=>c.charCodeAt(0)))
  }
  const json=data.trimStart().startsWith('{')?data:decodeURIComponent(data)
  check(new TextEncoder().encode(json).length<=limit)
  return json
}

async function remote(uri,signal,fetcher){
  check(uri.length<=4096)
  const ipfs=/^ipfs:\/\//i.test(uri)
  const url=new URL(uri.replace(/^ipfs:\/\/(?:ipfs\/)?/i,gateway),globalThis.location?.href)
  check(!url.username&&!url.password&&url.protocol==='https:')
  check(url.href.startsWith(gateway)||(!ipfs&&url.origin===globalThis.location?.origin))
  const response=await fetcher(url.href,{signal,credentials:'omit',redirect:'error',referrerPolicy:'no-referrer'})
  const reader=response.body?.getReader()
  check(reader)
  let text='',size=0
  const decoder=new TextDecoder('utf-8',{fatal:true})
  try{
    check(response.ok&&Number(response.headers.get('content-length'))<=limit)
    while(true){
      const {value,done}=await reader.read()
      if(done)return text+decoder.decode()
      size+=value.byteLength
      check(size<=limit)
      text+=decoder.decode(value,{stream:true})
    }
  }finally{
    reader.cancel().catch(()=>{})
  }
}

export async function readTokenMetadata(ctx,id,{signal,fetcher=fetch}={}){
  check(ctx?.verified===true&&Number.isSafeInteger(ctx.block)&&ctx.block>=0)
  const property=[1000,1001,1002,2000,2001,2002].includes(id)
  check(property||(Number.isInteger(id)&&id>=0&&id<=12))
  const deadline=AbortSignal.timeout(10000)
  const stop=signal?AbortSignal.any([signal,deadline]):deadline
  stop.throwIfAborted()
  const at={blockTag:ctx.block},contracts=ctx.contracts
  // The RPC cannot always be cancelled. Stop waiting for it and never follow its URI after exit.
  let abort
  const cancelled=new Promise((_,reject)=>{
    abort=()=>reject(stop.reason)
    stop.addEventListener('abort',abort,{once:true})
  })
  try{
    const uri=await Promise.race([cancelled,property?
      contracts.GenesisProperties.uri(id,at):contracts.GenesisCharacters.tokenURI(id,at)])
    stop.throwIfAborted()
    check(typeof uri==='string'&&uri.trim()&&uri.length<=limit*3)
    const resolveId=value=>property?value.replaceAll('{id}',id.toString(16).padStart(64,'0')):value
    const json=/^data:/i.test(uri)?embedded(uri):await Promise.race([cancelled,remote(resolveId(uri),stop,fetcher)])
    stop.throwIfAborted()
    const metadata=JSON.parse(resolveId(json))
    parseTraits(metadata)
    return metadata
  }finally{
    stop.removeEventListener('abort',abort)
  }
}

export async function readTokenTraits(ctx,id,opts){
  return parseTraits(await readTokenMetadata(ctx,id,opts))
}
