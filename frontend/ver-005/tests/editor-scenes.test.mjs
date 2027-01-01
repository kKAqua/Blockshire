import test from 'node:test'
import assert from 'node:assert/strict'
import {runInNewContext} from 'node:vm'
import {readFileSync} from 'node:fs'
import snapshot from '../game/design/published.mjs'
import {scenes,currentVersion,designStart,designTarget} from '../../../tools/ver-005/editor/scenes.mjs'

const href=path=>new URL(path,'https://example.test/Blockshire/editor/')
const source=path=>readFileSync(new URL(path,import.meta.url),'utf8')
const game='../ver-005/play/editor.html?v=rev'

test('the default workspace offers every published scene in the 005 practice renderer, with old project links preserved',()=>{
  assert(currentVersion(href('')))
  assert(!currentVersion(href('?version=003')))
  assert(currentVersion(href('?version=005')))
  assert.equal(designStart(href('')),'layout')
  for(const entry of snapshot.project.scenes){
    const url=href('?scene='+entry.id)
    assert.equal(designStart(url),entry.id)
    const target=href(designTarget(entry.id,url,game))
    assert.equal(target.pathname,'/Blockshire/ver-005/play/editor.html')
    assert(!target.searchParams.has('previewLayout'))
  }
  for(const path of ['?scene=training-project','?project=my-id','?layers=1&scene=room-0-0','?asset=Apparel/1/1']){
    assert.equal(designStart(href(path)),'layers')
  }
  assert.equal(designTarget('layers',href(''),game),null)
  assert.equal(designStart(href('?scene=tavern')),'tavern-0')
  assert.equal(designStart(href('?scene=workshop')),'forge-0')
})

test('a shared layout follows the same origin to Editor without putting it into game preview query strings',()=>{
  const hash='#layout/v2!forge.1.2.0!0.0.0.0!'
  const url=href('?version=005&scene=layout'+hash)
  const target=href(designTarget('layout',url,game))
  assert.equal(target.hash,hash)
  assert.equal(target.pathname,'/Blockshire/toolbox/studio/buildings/')
  assert.equal(target.searchParams.get('workspace'),'editor')
  assert.equal(href(designTarget('layout',href(''),game)).hash,'#arrange')
  assert.equal(designTarget('draft',url,game),game+'&plaza=1&previewLayout=1')
  assert.equal(designTarget('market',url,game),game+'&plaza=1')
})

test('Editor addresses five ground floors, five upper floors, nine farm/house combinations and three ranches',()=>{
  const code=source('../game/game.mjs')
  const route=code.slice(code.indexOf('const requestedSpot='),code.indexOf('async function boot()'))
  const data={selection:{hero:7,region:2,house:1,scene:'draw'}}
  function get(params,editorMode=true){
    const previewLocation=new URLSearchParams(params)
    return runInNewContext(route+'\n;({spot:plazaSpot,design:startingDesign(data)})',{
      previewLocation,editorMode,trail:previewLocation.get('trail'),startPlaza:previewLocation.get('plaza')==='1',data
    })
  }
  for(const shop of ['tavern','tailor','furnisher','forge','fishery']){
    for(const [i,mode] of ['inside','upper'].entries()){
      assert.equal(get(scenes.get(shop+'-'+i).params).spot,mode+'-'+shop)
    }
  }
  assert.equal(get('plaza=1&spot=upper-camp').spot,'')
  for(const i of [0,1,2]){
    for(const j of [0,1,2]){
      const params=scenes.get('farm-'+i+'-'+j).params
      const {selection}=get(params).design
      assert.equal(selection.house,j)
      assert.equal(selection.region,i)
      assert.equal(selection.scene,'farm')
      assert.equal(selection.hero,7)
      assert.equal(get(params,false).design,data)
    }
    const {selection}=get(scenes.get('ranch-'+i).params).design
    assert.equal(selection.scene,'ranch')
    assert.equal(selection.region,i)
  }
})

test('the preview shortcut refuses missing, changed, or corrupt local plans and never saves implicitly',()=>{
  const js=source('../../../tools/toolbox/studio/buildings/arrange.js')
  const start=js.indexOf('function previewSavedLayout()')
  const end=js.indexOf('function finishPlan(',start)
  const saved={version:2,buildings:[],scenery:[],paving:[2]}
  let old=null
  const run=runInNewContext(js.slice(start,end)+'\npreviewSavedLayout',{
    ui:{ready:true},edit:{active:true},planKey:'key',packPlan:()=>saved,
    samePlan:(a,b)=>JSON.stringify(a)===JSON.stringify(b),
    localStorage:{getItem:()=>old},finishAngle(){},notify(){}
  })
  assert(!run())
  old='bad';assert(!run())
  old=JSON.stringify({...saved,paving:[]});assert(!run())
  old=JSON.stringify(saved);assert(run())
})
