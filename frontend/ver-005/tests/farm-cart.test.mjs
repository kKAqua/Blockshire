import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'

test('farm cart requests seeds, the south road still travels to the market, visits stay read-only',async()=>{
  const player=readFileSync(new URL('../game/world/player.js',import.meta.url),'utf8')
  const calls=[],live={plots:[],pens:[]},nodes={'#stick':{hidden:true},'#near':{},'#talk':{}}
  let hooks,target,tip
  const noop=()=>{}
  const game={state:{route:[]},load:()=>true,attachStudio:noop,interact:()=>hooks.onAction(target)}
  const api={live,noop,canvas:{focus:noop},$:id=>nodes[id],matchMedia:()=>({matches:true}),
    use:()=>({kinds:[],createEstate:(_,handlers)=>{hooks=handlers;return game}}),
    BS:{scene:{kind:'farm'},loadout:{hero:0,region:0,house:0},link:id=>calls.push('link:'+id)},
    send:m=>calls.push(JSON.stringify(m)),action:id=>calls.push('action:'+id),hint:(_,event,text)=>{tip=text}}
  await runInNewContext(player.slice(player.indexOf('const farmLabels='),player.indexOf('async function market()'))+'\nestate()',api)
  function focus(kind){
    target={kind}
    hooks.onHover(target,{})
    hooks.onTick(0,game.state,target)
    return tip
  }
  assert.equal(focus('cart'),'Buy seeds')
  assert.equal(nodes['#talk'].textContent,'E · Buy seeds')
  // Pointer arrival and keyboard / nearby button both dispatch onAction.
  hooks.onAction(target)
  nodes['#talk'].onclick()
  assert.equal(focus('market'),'Market')
  hooks.onAction(target)
  live.visiting=true
  assert.equal(focus('cart'),'')
  assert.equal(nodes['#near'].hidden,true)
  hooks.onAction(target)
  const seeds=JSON.stringify({type:'seed-cart'})
  assert.deepEqual(calls,[seeds,seeds,'link:market'])
})
