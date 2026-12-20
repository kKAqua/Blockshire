// Match PetMetadata. Keep the original pixels, pose, bounds and frame order.
export function individual(seed,factor=100){
  const n=BigInt(seed),tone=Number((n>>8n)%100n),shimmer=(n>>16n)%100n<2n
  const color=tone<80?'Original':tone<90?'Dawn':'Dusk'
  const gender=n%2n?'Male':'Female',personality=['Calm','Brave','Curious','Playful'][Number(n>>1n&3n)]
  const size=['Small','Medium','Large'][Number((n>>3n)%3n)]
  const potential=Number(factor)===110?'S':Number(factor)===105?'A':'B'
  const filter=[color==='Dawn'?'hue-rotate(-24deg) saturate(1.15)':color==='Dusk'?'hue-rotate(32deg)':'',
    shimmer?'brightness(1.12) drop-shadow(0 0 3px #ffe699)':''].filter(Boolean).join(' ')||'none'
  return {gender,personality,size,color,shimmer,potential,filter,
    text:[gender,personality,size,color,shimmer?'Shimmer':'','Potential '+potential].filter(Boolean).join(' · ')}
}
