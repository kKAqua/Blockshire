// RC7 has its own published wallet entry. Keep its fast clock, provider,
// session pins and farm forecast intact when rolling out the shared sky.
export function bindMarketWeather(source){
  if(source.includes("import {createMarketWeather} from './market-weather.mjs?")){
    if(!source.includes('marketWeather.redraw()')||source.split('marketWeather:marketWeather.sky').length!==3)
      throw Error('Incomplete RC7 market weather binding')
    return source
  }
  function edit(before,after){
    if(source.split(before).length!==2)throw Error('Review RC7 clock before release: '+before)
    source=source.replace(before,()=>after)
  }
  edit("function showClock(s,frame=s.live||s,quality='live'){",`const marketWeather=createMarketWeather({
  session:()=>session,scene:()=>sceneKind,region:s=>worldGear(s)[2],
  paint:paintClock,update:patch=>world?.update(patch)
})
const {showClock}=marketWeather
function paintClock(s,frame,quality,local){`)
  edit('  const src=weatherIcon(frame.weather,frame.calendar.night)',`  const name=weather[local]??'Syncing…'
  const src=local==null?'./sprout.svg?v=3':weatherIcon(local,frame.calendar.night)`)
  edit("weather[frame.weather],'subtime'","name,'subtime'")
  edit("'Weather forecast · Year '+c.year+' · '+weather[frame.weather]","'Farm forecast · Year '+c.year+' · '+name")
  edit('...farmSky(hudClock.latest(s)),','...farmSky(hudClock.latest(s)),marketWeather:marketWeather.sky,')
  edit('      sceneKind=detail.kind\n','      sceneKind=detail.kind\n      marketWeather.redraw()\n')
  edit('world?.update(farmSky(frame))','world?.update({...farmSky(frame),marketWeather:marketWeather.sky})')
  return "import {createMarketWeather} from './market-weather.mjs?v=1'\n"+source
}
