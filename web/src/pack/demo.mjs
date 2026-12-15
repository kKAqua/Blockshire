// Isolated preview. No wallet, RPC, transaction code or production storage.
import { openPack } from './show.mjs'
const sample = n => Math.floor(Math.random()*n)
function drawExamples(){
  return [sample(13), 1000+sample(3), 2000+sample(3)]
}
openPack({ ids:drawExamples(), nextDemo:drawExamples })
