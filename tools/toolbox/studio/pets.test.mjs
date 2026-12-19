import test from 'node:test'
import assert from 'node:assert/strict'
import {pixels,faces,actions,timing,cell} from '../pet-motion.mjs'
import {rules} from '../../editor/encounters/rules.mjs'
import {openDesign,packageDesign} from './house-model.mjs'

test('all 90 clips animate with transparent margins',()=>{
  assert.equal(timing.walk*8,880)
  assert.deepEqual(faces,['front','side','back'])
  assert.deepEqual(actions,['idle','walk'])
  for(let id=1;id<=15;id++)for(const action of actions){
    const views=new Set()
    for(const face of faces){
      const frames=new Set()
      for(let f=0;f<8;f++){
        const g=pixels(id,face,action,f)
        assert.equal(g.length,cell*cell)
        assert.ok(g.filter(Boolean).length>50)
        assert.ok(g.every((color,i)=>!color||(
          /^#[a-f0-9]{6}$/i.test(color)&&i>=cell&&i<cell*(cell-1)&&i%cell>0&&i%cell<cell-1
        )),[id,action,face,f].join('/'))
        frames.add(g.join(','))
      }
      assert.ok(frames.size>=4)
      views.add([...frames].join(';'))
    }
    assert.equal(views.size,3)
  }
})

test('biome recipes and relative Taming modifiers',()=>{
  const bs={get:key=>({name:key,image:key}),talent:key=>({list:[{name:'Taming',bps:({'GenesisCharacters/1/8':1500,'Farms/1/2':500})[key]||0}]})}
  for(let id=1;id<=15;id++){
    const r=rules(bs,id,0)
    assert.equal(r.ticks,[900,600,450,300,150][(id-1)%5])
    assert.equal(r.food.length,id%5===0?2:1)
  }
  assert.equal(rules(bs,12,8).percent,60)
  assert.equal(rules(bs,1,0).percent,80)
  assert.deepEqual(rules(bs,5,0).food.map(o=>o.name),['Farm/1/4015','Farm/1/4014'])
  assert.deepEqual(rules(bs,10,0).food.map(o=>o.count),[50,10])
})

test('finalizing and reopening a pet preserves all strips and keeps talents out of traits',()=>{
  const id={trait_type:'Design ID',value:'12'},bonus={trait_type:'Bonus (bps)',value:600}
  const a={id:12,key:'Wildlife/1/12',collection:'Wildlife',name:'Frost Fox',revision:1,
    assets:{front:'f',side:'s',back:'b'},image:'image',metadata:{attributes:[id,bonus]}}
  const bs={seed:()=>a,get:()=>a,designTraits:()=>[],isTalent:k=>k===bonus.trait_type,reserved:()=>true,traitId:k=>k.toLowerCase()}
  const d=openDesign(a,bs)
  for(const f of faces)for(const m of actions)d.art[f+'-'+m]='test-'+f+m
  const final=packageDesign(a,d,'portrait',bs)
  assert.deepEqual(openDesign(final,bs).art,d.art)
  assert.deepEqual(final.metadata.attributes[0],id)
  assert.ok(!final.metadata.attributes.some(t=>bs.isTalent(t.trait_type)))
})
