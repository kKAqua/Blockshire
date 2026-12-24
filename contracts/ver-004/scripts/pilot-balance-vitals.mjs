// Hundredths of a point for wallet balances. Time is in real seconds.
// Four raw foods followed by the five existing menu IDs.
export const priorVitals = Object.freeze([
  100,100,360,60,10000,12500,15000,90,30,10,30,500,2000,5000,0,
  150,60,140,100,100,1200,6000,
  5,0, 8,0, 6,2, 12,5, 25,15, 25,15, 45,30, 45,30, 80,60, 50,20
])
export const vitalsDefaults = Object.freeze([
  ...priorVitals.slice(0,22), 6,0, 8,0, 6,2, 12,5, 7,3, 16,32, 68,44, 34,16, 100,100, 50,20
])
export const rawFood = [1,4,6,17]
export function fresh(r = vitalsDefaults) {
  return {stamina:r[0]*100, satiety:r[1]*100, fractional:0, carry:0}
}
export function recover(state, seconds, sleeping, house, r = vitalsDefaults) {
  const rate=r[40], floor=100*r[41], threshold=100*r[10]
  const food=state.satiety
  let normal=food>=threshold ? seconds : 0, empty=food ? 0 : seconds
  if (rate && food>floor) {
    const loss=seconds*rate+state.carry
    state.satiety=Math.max(floor,food-Math.floor(loss/3600))
    state.carry=state.satiety===floor ? 0 : loss%3600
    // The final second before a threshold uses the old rate. Compute elapsed
    // durations at each speed without stepping over individual seconds.
    if (normal && state.satiety<threshold)
      normal=seconds-Math.floor((loss-3600*(food-threshold+1))/rate)
    if (!state.satiety) empty=Math.floor((loss-3600*food)/rate)
  }
  if (state.satiety<=floor) state.carry=0
  // Split before scaling so the 1e9 contract remainder fits exactly in Number.
  const num=sleeping ? seconds*r[4+house] : normal*10000+(seconds-normal-empty)*r[13]+empty*r[14]
  const den=100*r[sleeping?3:2]
  const fractions=Math.floor((num%den)*1e9/den)+state.fractional
  const gain=Math.min(100*r[0]-state.stamina,Math.floor(num/den)+Math.floor(fractions/1e9))
  state.stamina+=gain
  state.fractional=state.stamina===r[0]*100 ? 0 : fractions%1e9
  return gain
}
export function restore(state, id, units=1, r = vitalsDefaults) {
  return replenishPoints(state,r[22+id*2]*units,r[23+id*2]*units,r)
}

// Beer is an independent consumable. In particular, 40 and 41 are clock
// parameters, never a tenth serving in the vitality array.
export const beerDefaults=Object.freeze([3,12,12,1800])
function replenishPoints(state,food,energy,r) {
  const satiety=Math.min(100*r[1]-state.satiety,food*100)
  const stamina=Math.min(100*r[0]-state.stamina,energy*100)
  state.satiety+=satiety
  if (food && state.satiety===r[1]*100) state.carry=0
  state.stamina+=stamina
  if (state.stamina===r[0]*100) state.fractional=0
  return {satiety,stamina}
}
export function drink(wallet,second,beer=beerDefaults,r=vitalsDefaults) {
  const [,food,energy,cooldown]=beer
  const s=wallet.state
  if (!wallet.beer || second<(wallet.nextDrink??0) ||
      ((!food || s.satiety===r[1]*100) && (!energy || s.stamina===r[0]*100))) return null
  wallet.beer--
  wallet.nextDrink=second+cooldown
  return replenishPoints(s,food,energy,r)
}
export function exert(state, id, r = vitalsDefaults) {
  if (id===5 && state.stamina<r[9]*100) return false
  const base=r[15+id], tired=state.stamina<r[8]*100
  const cost=base+(tired ? Math.ceil(base*r[12]/10000):0)
  if (state.stamina<cost) state.fractional=0
  state.stamina=Math.max(0,state.stamina-cost)
  state.satiety=Math.max(0,state.satiety-Math.ceil(base*r[21]/10000))
  if (state.satiety<=r[41]*100) state.carry=0
  return true
}

// A four-hour load test, independent from the financial ledger. One wallet,
// one well, and 9 plots in each of the first 1–3 distinct regional farms.
// At the 30-minute mark the optional meal is consumed once by the wallet.
export function sharedWallet(farms, feast=false, r=vitalsDefaults, stop=14400) {
  if (!Number.isInteger(farms) || farms<1 || farms>3) throw RangeError('Use 1–3 farms')
  const state=fresh(r), timeline=[]
  let time=0, firstExhaustion=null, acts=0, tired=0, wells=10800, drawn=0
  function advance(second) {
    recover(state,second-time,false,0,r)
    wells=Math.min(10800,wells+(second-time)/2)
    time=second
  }
  function action(id) {
    if (state.stamina<r[8]*100) tired++
    if (id===1) {
      // A full can holds 3 units. The well bills full cans of three, rounded down on the discount.
      const units=feast && time>=1800 ? (r===priorVitals ? 29 : 76/3) : 36
      if (wells<units) throw Error('Insufficient shared water')
      drawn+=units
      wells-=units
    }
    exert(state,id,r)
    if (state.stamina<r[9]*100) firstExhaustion??=time
    acts++
  }
  if (feast) timeline.push([1800,-1])
  for (let zone=0;zone<farms;zone++) {
    const duration=[1800,2250,3375][zone]
    let start=0
    for (;;) {
      const credit=feast && start>=1800 ? (r===priorVitals ? 1400 : 1800) : 1000
      const cycle=2*Math.ceil(duration*(10000-credit)/(zone===1 ? 10200 : 10000))
      if (start+cycle>14400) break
      timeline.push([start,0])
      for (let step=0;step<4;step++) timeline.push([start+2*Math.floor(step*cycle/8),1])
      start+=cycle
      timeline.push([start,2])
    }
  }
  for (const [second,id] of timeline.sort((a,b)=>a[0]-b[0])) {
    if (second>stop) break
    advance(second)
    if (id<0) restore(state,8,1,r)
    else for (let field=0;field<9;field++) action(id)
  }
  advance(stop)
  return {acts,tired,drawn:Math.round(drawn),firstExhaustion,stamina:state.stamina/100,satiety:state.satiety/100,
    minutesToFull:r.slice(4,7).map(speed=>Math.ceil((r[0]*100-state.stamina)*r[3]*100/(speed*60)))}
}
