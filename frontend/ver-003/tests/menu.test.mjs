import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {lettering,menuKey} from '../game/title.mjs'

test('the main menu cycles and native buttons own confirmation',()=>{
  assert.equal(menuKey('ArrowUp',0,3),2)
  assert.equal(menuKey('ArrowDown',2,3),0)
  assert.equal(menuKey('ArrowDown',-1,3),0)
  assert.equal(menuKey('ArrowLeft',-1,3),2)
  assert.equal(menuKey('Home',2,3),0)
  assert.equal(menuKey('End',0,3),2)
  assert.equal(menuKey('Enter',1,3),-1)
  assert.equal(menuKey('Escape',1,3),-1)
})
test('the sign fits its canvas and drawing is deterministic',()=>{
  const sign=()=>{
    let checksum=0
    const ctx={fillRect(x,y,w,h){
      assert.ok(x>=0&&y>=0&&x+w<=canvas.width&&y+h<=canvas.height)
      checksum=(Math.imul(checksum,31)+x+y+w+h+this.fillStyle.length)>>>0
    }}
    const canvas={getContext:()=>ctx}
    lettering(canvas)
    return checksum
  }
  assert.equal(sign(),sign())
})
test('the title screen loads the plain market painting without the game cast',()=>{
  const read=p=>readFileSync(new URL('../game/'+p,import.meta.url),'utf8')
  for(const p of ['index.html','menu.css'])assert.match(read(p),/editor\/art\/plaza\/plaza\.png/)
  for(const p of ['market-air.mjs','title.mjs'])assert.doesNotMatch(read(p),/paintLocals|loadCast|mountWorld|requestAccounts/)
})
