// The plaza and its buildings share the Plains climate. The farm forecast,
// crop and trough checks always keep the original farm frame.
export const inMarket=kind=>kind==='market'||kind==='tavern'||kind==='workshop'
const skies=['fair','rain','thunder','snow']
const PLAINS=1 // Solidity Climate.Plains. The corresponding map region is 0.

export function createMarketWeather({session,scene,region,paint,update,now=Date.now}){
  let day,last
  function redraw(){
    if(!last||session()?.state!==last.state)return
    const {state,frame,quality}=last
    paint(state,frame,quality,inMarket(scene())?day.value:frame.weather)
  }
  async function read(entry,blockTag){
    // A failed or stalled read must never pause the world clock. A subsequent
    // frame can retry, without sending a new request on every block.
    entry.retry=now()+12000
    try{
      const home=entry.owner.clockSource?.home??entry.owner.c.Homestead
      const result=await home.weatherForDay(PLAINS,entry.index,{blockTag})
      if(result==null||!skies[Number(result)])throw Error('Invalid Plains weather')
      if(day!==entry||session()!==entry.owner||entry.value!=null)return
      entry.value=Number(result)
    }catch{
      entry.retry=now()+5000
      return
    }
    update({marketWeather:skies[entry.value]})
    redraw()
  }
  function showClock(state,frame=state.live||state,quality='live'){
    const owner=session(),index=frame?.calendar?.dayIndex
    if(!state.playing||!owner||index==null){
      day=last=null
      return paint(state,frame,quality,frame?.weather)
    }
    last={state,frame,quality}
    if(day?.owner!==owner||day.index!==index)day={owner,index,retry:0}
    if(region(state)===0)day.value=frame.weather
    else if(day.value==null&&now()>=day.retry)void read(day,frame.blockTag)
    redraw()
  }
  return {showClock,redraw,get sky(){return skies[day?.value]}}
}
