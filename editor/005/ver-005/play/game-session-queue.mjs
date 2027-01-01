// One ordered writer per tab. Only explicit clicks enter this short queue.
// A validation failure cancels all dependent work. Never split or retry it.
export function createWorkQueue(delay=450){
  let timer,running=[],waiting=[]
  function cancel(){
    clearTimeout(timer)
    for(const item of waiting.splice(0))item.resolve(false)
  }
  async function flush(){
    if(!waiting.length||running.length)return
    const {send,notify,id,step}=waiting[0]
    while(waiting.length&&waiting[0].step.method===step.method&&running.length<9){
      running.push(waiting.shift())
    }
    let ok=false
    try{
      notify('Checking '+running.length+' farm action'+(running.length===1?'':'s')+'…')
      ok=await send({gameBatch:id,steps:running.map(item=>item.step),
        title:running.length===1?running[0].title:'Review '+running.length+' farm actions',
        summary:running.map(item=>item.summary).join(' '),
        validate:async()=>{for(const item of running)await item.validate?.()}})
    }catch{
      notify('Farm actions stopped. Check Wallet before trying again.')
    }finally{
      for(const item of running.splice(0))item.resolve(!!ok)
      if(ok&&waiting.length)timer=setTimeout(flush,0)
      if(!ok)cancel()
    }
  }
  function enqueue(plan,id,send,notify){
    const step=structuredClone(plan.steps[0])
    const key=step.target+'.'+step.method+':'+step.args.join(',')
    if([...running,...waiting].some(item=>item.key===key)){
      notify('This action is already pending.')
      return Promise.resolve(false)
    }
    if(waiting.length>=9){
      notify('Nine actions queued. Wait for confirmation.')
      return Promise.resolve(false)
    }
    return new Promise(resolve=>{
      waiting.push({step,key,id,validate:plan.validate,title:plan.title,summary:plan.summary,send,notify,resolve})
      notify('Queued · '+waiting.length+' pending · '+plan.title)
      if(!running.length&&waiting.length===1)timer=setTimeout(flush,delay)
    })
  }
  function plotWork(id,submitted=[]){
    const hints=Array(9).fill(0)
    function add(step){
      const index=step.args[0]
      if(step.target!=='Homestead'||!Number.isInteger(index)||index<0||index>8||hints[index])return
      hints[index]=1+['plant','water','harvest','fertilize'].indexOf(step.method)
    }
    for(const step of submitted)add(step)
    for(const item of [...running,...waiting])if(item.id===id)add(item.step)
    return hints
  }
  return {enqueue,cancel,plotWork,busy:()=>!!(running.length||waiting.length)}
}
