// Helpers for the front end and offline metadata export. No signing or network selection.
export const bonusFields = ['growth','firstWater','fertilize','coastGrowth','taming','petAmplifier']
const names = ['Growth','First watering','Fertilizing','Coastal growth','Taming','Pet amplifier']
const conditions = [
  'Added to crop growth rate while equipped',
  'Relative increase to the first watering credit while equipped',
  'Relative increase to the fertilizer credit while equipped',
  'Added to crop growth rate while equipped on a Coast farm',
  'Relative increase to taming chance at feeding while equipped',
  'Relative increase to the sum of held pet bonuses while equipped'
]
const numeric = name => name+' (bps)'
const dynamic = new Set(['Effect','Bonus (bps)','Condition',...names.map(numeric)])
const attribute = (trait_type,value)=>({trait_type,value})

// Read a design, including a registered design with no minted copies.
// Keep all reads at the same block. Revision 0 is the approved template.
export async function talentProfile({AttributeRegistry:reg,TalentBook:book},category,generation,designId,blockTag) {
  const at={blockTag:blockTag ?? await reg.runner.provider.getBlockNumber()}
  const revision=await book.revision(at)
  const base=await reg.profileAt(category,generation,designId,0,at)
  const current=await reg.profileAt(category,generation,designId,revision,at)
  const designKey=await book.designKey(category,generation,designId,at)
  const raceKey=Number(category)===0 ? await book.raceKey(base.variant,at) : null
  const fields=Number(category)===3 ? bonusFields.slice(0,1) : bonusFields
  const talents=await Promise.all(fields.map(async(field,i)=>{
    const [local]=await book.overrideAt(designKey,i+1,revision,at)
    const [race]=raceKey ? await book.overrideAt(raceKey,i+1,revision,at) : [false]
    return {field,effect:i+1,bps:Number(current.bonuses[field]),baseBps:Number(base.bonuses[field]),
      source:local?'design':race?'race':'template'}
  }))
  return {blockTag:at.blockTag,revision,variant:base.variant,talents}
}

// Preserve Studio's appearance, image and motion fields. The summary stays compatible
// with single-effect readers. For multiple talents include each named nonzero value.
export function withTalents(doc,bonuses,pet=false) {
  const active=bonusFields.flatMap((field,i)=>Number(bonuses[field]) ? [[i,Number(bonuses[field])]] : [])
  const [first,bps]=active[0] ?? [-1,0]
  const condition=first===-1?'No active bonus':pet?'Added to crop growth rate while held':conditions[first]
  const entries=[attribute('Effect',names[first] ?? 'None'),attribute('Bonus (bps)',bps),attribute('Condition',condition)]
  if(active.length>1) for(const [i,n] of active) entries.push(attribute(numeric(names[i]),n))
  return {...doc,attributes:[...doc.attributes.filter(a=>!dynamic.has(a.trait_type)),...entries]}
}
