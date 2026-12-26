// Use only the plant's locked thresholds. All times must share one unit.
// The front end predicts the current rates. Cropland rechecks at execution.
export function waterWindow({watered,rain,elapsed,reminder,damage,death,damaged,remaining}){
  if(remaining<=0)return {state:'mature',allowed:false}
  if(rain)return {state:'rain',allowed:false}
  // The first manual pour still earns growth, even after automatic rain.
  if(!watered)return {state:'first',allowed:true}
  // Damage at the exact maturity tick still counts.
  if((damaged?death:damage)-elapsed>remaining)return {state:'safe',allowed:false}
  if(elapsed<reminder)return {state:'wait',allowed:false,wait:reminder-elapsed}
  return {state:damaged?'urgent':'due',allowed:true}
}

export function waterLabel(window,formatTime){
  switch(window.state){
    case 'first':
    case 'due':return 'Water plot'
    case 'urgent':return 'Water now'
    case 'rain':return 'Rain · Watered'
    case 'wait':return 'Watered · '+formatTime(window.wait)
    case 'safe':return 'Fully watered'
    default:return 'Checking harvest…'
  }
}
