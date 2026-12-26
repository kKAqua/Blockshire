// Helpers for the front end and offline metadata export. No signing or network selection.
export const bonusFields = ['growth', 'firstWater', 'fertilize', 'coastGrowth', 'taming', 'petAmplifier']
export const specialFields = [
  'tropicalGrowth',
  'luckyHarvest',
  'encounter',
  'nightGrowth',
  'flowerGrowth',
  'wearReduction',
  'coldGrowth',
]
export const allFields = [...bonusFields, ...specialFields,'plainsGrowth','highlandGrowth']
export const effectIds = [1, 2, 3, 4, 5, 6, 9, 10, 11, 12, 13, 14, 15, 16, 17]
export const supports = (category, i) => category === 3 || i < 13
export const flatten = (v) => Object.fromEntries(specialFields.map((k, i) => [k, Number(v[i])]))
export const specialRow = (c, id) => [0, 13, 16, 18][c] + Number(id)
export const tagNames = (mask, names = ['Tropical', 'Flower', 'Cold']) =>
  names.filter((_, i) => mask & (1 << i)).join(' / ')
export const specialNames = [
  'Tropical growth',
  'Lucky harvest',
  'Encounter',
  'Night growth',
  'Flower growth',
  'Wear reduction',
  'Cold growth',
]
const names = [
  'Growth',
  'First watering',
  'Fertilizing',
  'Coastal growth',
  'Taming',
  'Pet amplifier',
  ...specialNames,'Plains growth','Highlands growth',
]
export const conditions = [
  'Added to crop growth rate while equipped',
  'Relative increase to the first watering credit while equipped',
  'Relative increase to the fertilizer credit while equipped',
  'Added to crop growth rate while equipped on a Coast farm',
  'Relative increase to taming chance at feeding while equipped',
  'Relative increase to the sum of equipped pet bonuses while equipped',
  'Added to growth of tropical crops',
  'Chance of one extra unit from a surviving harvest, locked at sowing',
  'Relative increase to encounter probability at scouting',
  'Added to growth during night blocks only',
  'Added to growth of flower crops',
  'Reduction of tool wear per successful use',
  'Added to growth of cold crops','Added to growth on Plains farms','Added to growth on Highlands farms',
]
export const petPrimary=['growth','growth','fertilize','growth','plainsGrowth','growth','growth','firstWater','coastGrowth','taming','growth','growth','growth','petAmplifier','highlandGrowth']
export const petBase=(p,id)=>({...Object.fromEntries(allFields.map(k=>[k,0])),[petPrimary[id-1]]:p.petGrowth[id-1]})
export const talentNames=names
const numeric = (name) => name + ' (bps)'
const dynamic = new Set(['Effect', 'Bonus (bps)', 'Condition', ...names.map(numeric)])
const attribute = (trait_type, value) => ({ trait_type, value })

// Read a design, including a registered design with no minted copies.
// Keep all reads at the same block. Revision 0 is the approved template.
export async function talentProfile(
  { AttributeRegistry: reg, TalentBook: book, TalentLogic: logic, Habitat: camp },
  category,
  generation,
  designId,
  blockTag,
) {
  const at = { blockTag: blockTag ?? (await reg.runner.provider.getBlockNumber()) }
  const revision = await book.revision(at)
  const base = await reg.profileAt(category, generation, designId, 0, at)
  const current = await reg.profileAt(category, generation, designId, revision, at)
  const designKey = await book.designKey(category, generation, designId, at)
  const raceKey = Number(category) === 0 ? await book.raceKey(base.variant, at) : null
  const extra = flatten(await logic.specialAt(category, generation, designId, revision, at))
  const original = flatten(await logic.specialAt(category, generation, designId, 0, at))
  const fields = allFields.filter((_, i) => supports(Number(category), i))
  const talents = await Promise.all(
    fields.map(async (field) => {
      const effect = effectIds[allFields.indexOf(field)]
      const [local,value] = await book.overrideAt(designKey, effect, revision, at)
      const [race] = raceKey ? await book.overrideAt(raceKey, effect, revision, at) : [false]
      if(category==3&&effect>=16){
        const initial=camp?Number(await camp.terrain(generation,designId,0,effect===16?1:3,at)):0
        return {field,effect,bps:local?Number(value):initial,baseBps:initial,source:local?'design':'template'}
      }
      return {
        field,
        effect,
        bps: Number(current.bonuses[field] ?? extra[field]),
        baseBps: Number(base.bonuses[field] ?? original[field]),
        source: local ? 'design' : race ? 'race' : 'template',
      }
    }),
  )
  return { blockTag: at.blockTag, revision, variant: base.variant, talents }
}

// Preserve Studio's appearance, image and motion fields. The summary stays compatible
// with single-effect readers. For multiple talents include each named nonzero value.
export function withTalents(doc, bonuses, pet = false) {
  const active = allFields.flatMap((field, i) =>
    Number(bonuses[field]) ? [[i, Number(bonuses[field])]] : [],
  )
  const [first, bps] = active[0] ?? [-1, 0]
  const condition =
    first === -1
      ? 'No active bonus'
      : pet && first === 0
        ? 'Added to crop growth rate while equipped'
        : conditions[first]
  const entries = [
    attribute('Effect', names[first] ?? 'None'),
    attribute('Bonus (bps)', bps),
    attribute('Condition', condition),
  ]
  if (active.length > 1) for (const [i, n] of active) entries.push(attribute(numeric(names[i]), n))
  return { ...doc, attributes: [...doc.attributes.filter((a) => !dynamic.has(a.trait_type)), ...entries] }
}
