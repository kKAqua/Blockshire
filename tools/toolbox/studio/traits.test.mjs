import test from 'node:test'
import assert from 'node:assert/strict'
import {identityTraits,metadataFor} from './traits.mjs'
import {generations} from './generations.mjs'
const values=(...args)=>identityTraits(...args).map(t=>t.value)
test('character grant, display name and rename right are independent',()=>{
  assert.deepEqual(values('Aqua'),['No','Aqua','No','Unnamed',1])
  assert.deepEqual(values('Aqua',true),['Yes','Aqua','No','Unnamed',1])
  assert.deepEqual(values('Aqua',true,'Aqua'),['Yes','Aqua','Yes','Named',0])
  assert.deepEqual(values('Aqua',true,'abc1234567'),['Yes','abc1234567','Yes','Named',0])
  for(const bad of ['a b','猫','a_','abc12345678'])assert.throws(()=>identityTraits('Aqua',true,bad))
  const ed=generations[0],token=ed.tokens[0]
  const design=metadataFor(ed,token,{name:token.name,components:{race:{name:token.race,code:token.code}}})
  assert.deepEqual(design.attributes.slice(-5),identityTraits('Aqua'))
})
