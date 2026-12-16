// Only the QA-002 preview uses the estate portraits. Both the album and
// the farm gallery resolve the same art by token ID.
export function portraitURL(id){
  const image=new URL('../../art/estate/'+id+'.webp',import.meta.url)
  if(+id>=1000&&+id<=1002)image.searchParams.set('v',+id===1001?'10':'8')
  return image.href
}

export function applyPreviewPortraits(cards){
  for(const [id,card] of cards)if(card.kind>0)card.url=portraitURL(id)
}
