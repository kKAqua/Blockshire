// Recipe coordinates stay in each host's unscaled local axes. The kit handles
// transforms, so the same connections also work under a rotated assembly.
const origin = [0, 0, 0]
const variant = seed => Math.abs(Math.trunc(Number(seed) || 0)) % 10000
const uniform = k => [k, k, k]

function sockets(kit, group, seed) {
  let serial = 0
  return (id, kind, host, socket, joint = origin, opts = {}) => {
    kit.pin(host, id, socket)
    kit.attach(id, kind, host, id, joint, {
      group, seed: (seed + 17 * ++serial) % 10000, ...opts
    })
  }
}

export function buildTable(kit, seed = 0) {
  const n = variant(seed), group = '长桌宴席', fit = sockets(kit, group, n)
  const carpet = n % 2 === 0
  // t_persian is not based at zero. Its backing begins at .14 and the
  // central pile ends at .725. All chair and table feet share that plane.
  kit.part('table', 't_table', [0, 0, carpet ? .725 - .14 : 0], {group, seed:n})
  if (carpet) fit('carpet','t_persian','table',origin,[0,0,.725],{seed:0})

  // Slanted stool legs extend slightly below their origin. Match both
  // bottom contact and the 10.69 unit seat height of the long benches.
  const foot = -.059527375144891405
  for (const side of [-1, 1]) {
    const row = side < 0 ? 'far' : 'near'
    const stools = (n % 4 === 3) || (side > 0 && n % 4 === 1) || (side < 0 && n % 4 === 2)
    if (stools) {
      for (const x of [-14,14]) {
        fit(row + (x < 0 ? 'Left' : 'Right'), 't_seat','table',
          [x,side*23.5,0], [0,0,foot], {scale:[1,1,10.69/(15.7-foot)]})
      }
    } else fit(row+'Bench','t_bench','table',[0,side*23.5,0])

    // The five plank faces are z=20. The thin grain ridges on their left
    // halves reach 20.07. Keep mugs clear of the nail heads at x=±26.
    const turn = side < 0 ? 1 : 3
    for (const s of [-1,1]) {
      const place = row + (s < 0 ? 'West' : 'East')
      const y = side*9, z = s < 0 ? 20.07 : 20
      fit(place+'Plate','t_plate','table',[s*14.1,y,z],origin,{turn})
      fit(place+'Cutlery','t_cutlery','table',[s*21.7,y,z],origin,{turn})
      const mug = s*side === (n%2 ? -1 : 1)
      fit(place+'Drink',mug ? 't_beer' : 't_wine','table',[s*28.1,y,z],origin,
        {turn,scale:mug ? uniform(.8) : uniform(.94)})
    }
  }
  fit('light','t_candles','table',[0,-9.4,20.07],origin,{scale:[.76,.76,.84]})
  const [dish,k] = [['t_roast',1],['m_breadBin',.91],['t_jug',.88]][n%3]
  fit('centre',dish,'table',[0,4,20.07],origin,{turn:2*(n%2),scale:uniform(k)})
}

export function buildStall(kit, seed = 0) {
  const n = variant(seed), group = '集市摊位', fit = sockets(kit,group,n)
  const trade = ['bakery','fish','trinkets','armory'][n%4]
  const style = 'm_'+trade
  kit.part('frame','m_stall',[0,-11,0],{group,seed:n})

  // At y=0 and 17 the pairs of posts at x=±20 end at z=38 and 31.
  // The canopy is .85 thick, its last segment drops from 3.6 to 6.4.
  // Fit its UNDERSIDE to both pairs without moving the 19-unit valance.
  const drop = 3.6 + (17-14.25)/(19-14.25)*(6.4-3.6)
  const pitch = (38-31)/drop
  fit('awning',style+'Shade','frame',[20,0,38],[20,0,-.85],{scale:[1,1,pitch]})
  for (const x of [-20,20]) {
    const bearing = x < 0 ? 'frontLeft' : 'frontRight'
    kit.pin('frame',bearing,[x,17,31])
    kit.pin('awning',bearing,[x,17,-drop-.85])
  }
  // Board back sits against the outer face of the front hem. The shelf
  // has ±20 ends, narrowed to fit between the posts' inner faces at ±19.
  fit('sign',style+'Sign','awning',[0,19.15,-7.1],[0,0,11],{scale:[.86,.78,.63]})
  fit('counter',style+'Shelf','frame',[0,17,0],origin,{scale:[.94,1,1]})

  const side = Math.floor(n/4)%2 ? -1 : 1
  fit('bracket','m_brassLamp','frame',[20*side,18,23],[0,-.7,9],{scale:uniform(.79)})
  // Side stock stays outside both front posts. A second tier sits on
  // the crate's recessed 10 × 8 lid, not on its four raised corners.
  fit('box','m_crate','frame',[30*side,20,0])
  const [extra,k,base] = {
    bakery:['m_breadBin',.53,0], fish:['m_pot',.62,0],
    trinkets:['m_jars',.8,.016], armory:['m_anvil',.44,0]
  }[trade]
  fit('onBox',extra,'box',[0,0,8.3],[0,0,base],{scale:uniform(k)})
  const stock = {bakery:'t_crate',fish:'m_pot',trinkets:'t_herb',armory:'m_swordRack'}[trade]
  fit('stock',stock,'frame',[-30*side,15,0])
  fit('reserve',Math.floor(n/8)%2 ? 'm_pot' : 'm_barrel','frame',[30*side,5,0])
}
