// One store per verified wallet connection or sandbox. Read adapters do not
// receive the signer. A write is never retried automatically.
export function createGameSDK({mode='chain',account,initial,read,submit,recover,disconnect,changes=()=>undefined}){
  if(!['chain','practice','preview'].includes(mode))throw TypeError('Invalid game mode')
  let state=initial,closed=false,epoch=0,busy=false,flight,version=0,phase='ready'
  const watchers=new Set(),verified=new WeakMap()
  const invariant=(ok,why)=>{if(!ok)throw Error(why)}
  const live=()=>invariant(!closed,'Session closed. Reconnect your wallet.')
  function validate(next,change){
    live()
    if(mode==='chain'){
      invariant(next?.account===account&&!!account,'Wallet changed. Reconnect.')
      // Unchanged draw polls return the existing object. Its clock may have
      // advanced independently, but a replacement must include that height.
      const minimum=Math.max(state?.blockTag??0,next===state?0:state?.live?.blockTag??0,
        change?.blockNumber??0,changes()?.blockNumber??0)
      invariant(Number.isSafeInteger(next.blockTag)&&next.blockTag>0&&next.blockTag>=minimum&&
        (next.live==null||Number.isSafeInteger(next.live.blockTag)&&next.live.blockTag>=next.blockTag),
        'Waiting for the current block.')
    }
    return next
  }
  function snapshot(){return Object.freeze({phase,mode,account,state,version,busy,closed})}
  function emit(value){
    phase=value;version++
    for(const f of watchers){try{f(snapshot())}catch(error){console.error('View update failed',error)}}
  }
  function current({ticket,pending}){
    invariant(ticket===epoch&&pending===changes(),'A newer farm request has replaced this read.')
  }
  function commit(next){
    validate(next)
    if(next!==state){
      // The caller may have awaited other verification after reload. Even a
      // same-height result can describe a different farm or pending receipt.
      const request=verified.get(next)
      if(request)current(request)
      epoch++
      flight=undefined
      state=next
    }
    emit(busy?'confirming':'ready')
    return state
  }
  function reload(key,change){
    live()
    const pending=changes()
    if(flight&&flight.key===key&&flight.change===change&&flight.pending===pending)return flight.job
    const request={ticket:++epoch,pending}
    const job=Promise.resolve().then(()=>{live();return read(key,change)}).then(value=>{
      current(request)
      const next=validate(value,change)
      if(mode==='chain'&&next!==state)verified.set(next,request)
      emit('verified')
      return next
    }).catch(e=>{if(!closed&&request.ticket===epoch)emit('retry');throw e})
    .finally(()=>{if(flight?.job===job)flight=undefined})
    flight={key,change,pending,job}
    emit('reading')
    return job
  }
  async function guarded(fn,args){
    live()
    invariant(mode==='chain'&&typeof fn==='function','Read-only session.')
    invariant(!busy,'A request is already pending.')
    busy=true;emit('confirming')
    try{
      const result=await fn(...args)
      live();emit('confirmed')
      return result
    }catch(error){if(!closed)emit(error.pending?'pending':'review');throw error}
    finally{busy=false;if(!closed)emit(phase)}
  }
  if(initial){
    validate(initial)
    if(mode==='chain')verified.set(initial,{ticket:epoch,pending:changes()})
  }
  return Object.freeze({snapshot,commit,reload,subscribe(fn){live();watchers.add(fn);fn(snapshot());return ()=>watchers.delete(fn)},
    execute:(...args)=>guarded(submit,args),resume:(...args)=>guarded(recover,args),
    close(){if(closed)return;closed=true;epoch++;state=undefined;emit('closed');watchers.clear();disconnect?.()}})
}
