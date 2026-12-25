import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'

const code=['path','paving'].map(file=>readFileSync(new URL('./buildings/'+file+'.js',import.meta.url),'utf8')).join('\n')
function editor(){
  // This suite can run in the repository's plain Node runner without a DOM.
  const marks=[]
  const ctx={
    translate(){},clearRect(){},
    fillRect(...args){marks.push([...args,this.fillStyle])}
  }
  const api=runInNewContext(code+'\n;({preparePaving,strokePaving,resetPaving,applyPaving,packPaving,parsePaving})',{
    makeCanvas:()=>({getContext:()=>ctx})
  })
  return {...api,marks,read:()=>Array.from(api.packPaving())}
}

test('a single worn stone comes out of the old path and goes back with identical grain',()=>{
  const e=editor(),tile=[888,456]
  assert.deepEqual(e.read(),[])
  e.preparePaving()
  e.marks.length=0
  assert(e.strokePaving(tile,tile,18,'erase'))
  assert.deepEqual(e.read(),[2424])
  assert(!e.strokePaving(tile,tile,18,'erase'))
  assert(e.strokePaving(tile,tile,18,'pave'))
  const grain=e.marks.splice(0)
  assert(grain.length>10)
  assert.deepEqual(e.read(),[])
  e.applyPaving([2424])
  e.applyPaving([])
  assert.deepEqual(e.marks,grain)
})

test('bare terrain, fast strokes, erasure and serialized history preserve exact cell sets',()=>{
  const e=editor(),a=[450,640],b=[1470,1010]
  e.resetPaving(true)
  assert.deepEqual(e.read(),[0])
  assert(e.strokePaving(a,b,45,'pave'))
  const prior=e.read()
  const cells=prior.slice(1).map(id=>[id%100*37+(Math.floor(id/100)%2)*18,Math.floor(id/100)*19])
  for(let i=0;i<=80;i++){
    const [x,y]=a.map((v,k)=>v+(b[k]-v)*i/80)
    assert(cells.some(([u,v])=>Math.hypot(x-u,(y-v)/.6)<23),'hole in the stroke')
  }
  assert(!e.strokePaving(b,a,45,'pave'))
  assert(e.strokePaving([790,720],[790,860],78,'erase'))
  assert(e.read().length<prior.length)
  e.applyPaving(JSON.parse(JSON.stringify(prior)))
  assert.deepEqual(e.read(),prior)
  e.resetPaving()
  assert.deepEqual(e.read(),[])
})

test('banks, bridge, forest and the southern farm exit stay distinct',()=>{
  const e=editor()
  e.resetPaving(true)
  for(const p of [[2260,720],[1530,45],[2300,400],[3200,1100]]){
    assert(!e.strokePaving(p,p,78,'pave'))
  }
  for(const p of [[1100,1510],[2700,690],[740,560]]){
    assert(e.strokePaving(p,p,18,'pave'))
  }
  assert.equal(e.read().length,4)
})

test('invalid road payloads never replace the active layout',()=>{
  const e=editor()
  e.applyPaving([2424])
  for(const bad of [[2424,0],[2424,2424],['2424'],[2424.5],[9999],[3761],[null],Array(1),{},null]){
    assert.throws(()=>e.applyPaving(bad))
    assert.deepEqual(e.read(),[2424])
  }
  const copy=e.parsePaving(e.read())
  copy[0]=0
  assert.deepEqual(e.read(),[2424])
})
