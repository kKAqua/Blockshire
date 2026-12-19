// Integrity check for a reviewed handoff. This is not an identity signature.
async function digest(value){
  const bytes=new TextEncoder().encode(JSON.stringify(value))
  const hash=await globalThis.crypto.subtle.digest('SHA-256',bytes)
  return Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('')
}
export async function freezeReview(snapshot,delta){
  if(delta?.source!==snapshot.project.id||!delta.source.startsWith('ver003-')||
    delta.format!=='blockshire-scenes'||delta.version!==1||'review' in delta)
    throw Error('Check the Editor source and re-export from Ver. 003.')
  if(!(Object.keys(delta.scenes).length||delta.flags||delta.media.length||delta.finals.length))
    throw Error('Nothing to publish.')
  const review={release:'ver-003',base:await digest(snapshot),changes:await digest(delta)}
  return {...delta,review}
}
export async function verifyReview(snapshot,payload){
  const {review,...delta}=payload
  if(review?.release!=='ver-003')throw Error('Export a reviewed change set from the Ver. 003 Editor first.')
  const expected=(await freezeReview(snapshot,delta)).review
  if(expected.base!==review.base||expected.changes!==review.changes)
    throw Error('The baseline or the changes have changed since review. Recheck them in Editor.')
  return delta
}
