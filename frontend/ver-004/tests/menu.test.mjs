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

const read=p=>readFileSync(new URL('../game/'+p,import.meta.url),'utf8')
test('Grove shares one entrance with the wallet, practice farm and Editor',()=>{
  const html=read('index.html')
  const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1])
  assert.equal(new Set(ids).size,ids.length,'overlapping Grove and game IDs')
  for(const id of ['splash','garden','play','network','world','theme','grove-info','audio','full'])assert.ok(ids.includes(id))
  for(const [,target] of html.split('<main id="game"')[0].matchAll(/aria-(?:controls|labelledby)="([^"]+)"/g))assert.ok(ids.includes(target),target)
  assert.match(html,/<button[^>]*id="play" disabled>.*<span/)
  assert.match(html,/class="grove-brand".*sprout\.svg\?v=3/)
  assert.doesNotMatch(html,/plaza\.png|data:image|id="wallet"/)
  assert.match(read('title.mjs'),/play\.click\(\)/)
  for(const p of ['grove.mjs','title.mjs','index.html'])assert.doesNotMatch(read(p),/Demo wallet|WalletConnect|eth_requestAccounts|window\.ethereum|marketAir|mountWorld/)
})
test('Grove styling stays on the welcome screen and exposes all four seasons',()=>{
  const css=read('grove.css')
  assert.match(css,/#splash\[data-theme=night\] \.night/)
  assert.match(css,/@media\s*\(prefers-reduced-motion:\s*reduce\)/)
  assert.doesNotMatch(css,/@font-face|:root|plaza\.png/)
  assert.deepEqual([...read('index.html').matchAll(/data-season="(\d)"/g)].map(m=>m[1]),['0','1','2','3','4'])
})
test('Collection sits beside Play, Explore grove lives in Seasons and the farm keeps its own Collection',()=>{
  const html=read('index.html')
  const [splash,game]=html.split('<main id="game"')
  const actions=splash.match(/<div class="buttons">([\s\S]*?)<\/div>/)[1]
  const seasons=splash.match(/<section[^>]+id="seasons"[^>]*>([\s\S]*?)<\/section>/)[1]
  assert.match(actions,/id="play"[\s\S]*data-open="album"[^>]*>Collection<\/button>/)
  assert.equal(splash.match(/data-open="album"/g)?.length,1)
  assert.match(seasons,/id="explore"[^>]*>Explore grove<\/button>/)
  assert.doesNotMatch(actions,/id="explore"/)
  assert.match(game,/<nav id="dock"[\s\S]*data-open="album"/)
})
test('The Grove skyline overlays the farm without a watermark and leaves onboarding outside the inert game',()=>{
  const html=read('index.html')
  assert.match(html,/href="\.\/arrival\.css/)
  assert.match(html,/class="skyline"[\s\S]*class="sky"[\s\S]*class="night"/)
  assert.doesNotMatch(html,/class="mark"|grove-mark\.svg/)
  const [game,overlays]=html.split('<main id="game"')[1].split('</main>')
  assert.match(game,/id="world"/)
  for(const id of ['admission','draw'])assert.ok(overlays.includes('id="'+id+'"'))
})
