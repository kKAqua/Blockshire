// Keep provenance outside the design itself. Only artwork derived by the
// dressing room from this exact Studio revision can reuse the running scene.
const outfits=new WeakMap()
function marked(data){
  const tag=outfits.get(data.cast)
  if(tag&&tag.art===data.art)return tag
}
export function markLook(base,decorated,id){
  const prior=marked(base)
  outfits.set(decorated.cast,{
    art:decorated.art,
    originalCast:prior?.originalCast??base.cast,
    originalArt:prior?.originalArt??base.art,
    ids:new Set(prior?.ids).add(id)
  })
  return decorated
}

export function spriteChange(old,next){
  if(old.project!==next.project||old.hero!==next.hero||!!old.visiting!==!!next.visiting)return
  const source=marked(old),target=marked(next)
  if(!target?.ids.has(next.hero)||
    target.originalCast!==(source?.originalCast??old.cast)||
    target.originalArt!==(source?.originalArt??old.art))return
  const hero=next.hero,actor=next.cast[hero]
  return {type:'look',hero,actor,sheet:next.art[actor.sheet]}
}
