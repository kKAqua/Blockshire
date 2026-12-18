// The original design proposals remain separate from the six supported contract effects.
import { bonusFields } from '../scripts/talents.mjs'
import { current, effects, kindNames, races, units } from './model.mjs'

export const proposals = {
  '0-1-2': '热带作物速度 +15%',
  '0-1-3': '5% 概率额外收获 1 份',
  '0-1-4': '遭遇权重 +10%',
  '0-1-5': '夜间作物速度 +15%',
  '0-1-9': '花卉生长速度 +20%',
  '0-1-10': '耐久消耗 −20%',
  '0-1-11': '寒带作物速度 +15%',
}
export const sections = [
  ['道具', [8, 10, 11, 12]],
  ['角色', [0]],
  ['房屋', [1]],
  ['农场', [2]],
  ['宠物', [3]],
  ['种子与作物', [4, 5]],
  ['动物与畜产品', [6, 7]],
  ['建议值', []],
]
export const isSuggested = (r) => r.g === 1 && (Object.hasOwn(proposals, r.key) || r.c === 1 || r.c === 2)
export function presetRows(s, i) {
  const types = sections[i][1]
  return s.rows.filter((r) => r.g === 1 && (types.length ? types.includes(r.c) : isSuggested(r)))
}
const pct = (n) => Number(n) / 100 + '%'
const boost = (base, relative) =>
  pct(Math.min(10000, Math.floor((base * (10000 + Number(relative))) / 10000)))
const grow = (blocks, rate) => (rate ? Math.ceil((blocks * rate) / 10).toLocaleString('en-US') : '不适用')
const regions = ['平原', '海岸', '高地']
const durations = (x, t) =>
  regions.map((n, i) => n + ' ' + grow(t, [x.plains, x.coast, x.highlands][i])).join(' · ')
const tierNames = ['普通', '稀有', '史诗', '传说', '神话']
const petCrops = [0, 1, 6, 15, 15, 7, 8, 9, 10, 10, 2, 12, 13, 14, 14]
const craftInput = { 4000: [2, '饲料'], 4004: [1, '饲料'], 6000: [2, '肥料'], 6001: [1, '肥料'] }
export function provenance(data, s, r, live) {
  if (live) return '链上'
  if (r.g !== 1) return '自定义'
  if (r.c < 4) {
    const matches = (p) => {
      const id = Number(r.id)
      const t = r.c === 3 ? { growth: p.petGrowth[id - 1] } : [p.characters, p.houses, p.farms][r.c][id]
      return (
        !((r.c === 0 && p.races[id] !== r.variant) || (r.c === 2 && p.climates[id] !== r.climate)) &&
        bonusFields.every((k) => Number(current(s, r)[k]) === Number(t[k] ?? 0))
      )
    }
    if (matches(data.original)) return '原定'
    if (matches(data.plan) && isSuggested(r)) return '建议'
    return '已调整'
  }
  const p = s.plan,
    q = data.original,
    i = Number(r.id) % 1000
  const same = (x, y) => Object.keys(y).every((k) => x[k] === y[k])
  const original =
    r.c === 4 || r.c === 5
      ? same(p.crops[i], q.crops[i])
      : r.c === 6 || r.c === 7
        ? same(p.breeds[i], q.breeds[i]) && p.thirst[i] === q.thirst[i]
        : r.c === 8
          ? p.fertilizerBps === q.fertilizerBps
          : r.c === 10
            ? p.feedBps === q.feedBps
            : r.c === 11
              ? same(p.can, q.can) && p.wateringBps === q.wateringBps
              : same(p.bucket, q.bucket)
  return original ? '原定' : '已调整'
}

// Values come from the active plan and talent overlays. Fixed recipes mirror
// Workshop.recipe and Bestiary.recipe. SEED prices are not treated as bonuses.
export function mechanics(s, r) {
  const p = s.plan,
    id = Number(r.id),
    i = id % 1000
  const name = (n) => s.rows.find((x) => x.collection === 'Farm' && x.id === String(n))?.zh ?? '#' + n
  const crop = (k) => name(4000 + k)
  const price = units(r.price.buyback) + ' SEED' + (r.price.enabled ? ' · 受日预算限制' : ' · 回购关闭')
  if (r.c < 4) {
    const b = current(s, r)
    const active = bonusFields.flatMap((k, j) => (Number(b[k]) ? [effects[j] + ' +' + pct(b[k])] : []))
    const facts = []
    if (r.c === 0) facts.push(['种族', races[r.variant]])
    if (r.c === 1) facts.push(['房型', [1, 3, 5][id] + ' 个室内场景'])
    if (r.c === 2) facts.push(['气候', regions[r.climate - 1] + ' · 9 格土地 · 3 栏共 9 位'])
    if (r.c === 3) {
      const tier = (id - 1) % 5
      const extra = tier !== 4 ? '' : ' + ' + crop(id === 5 ? 14 : id === 10 ? 15 : 10) + ' × 10'
      facts.push(
        ['栖息地', regions[Math.floor((id - 1) / 5)] + ' · ' + tierNames[tier]],
        ['驯服材料', crop(petCrops[id - 1]) + ' × ' + [5, 10, 15, 30, 50][tier] + extra],
        ['基础驯服率', [80, 50, 30, 15, 5][tier] + '% · ' + [900, 600, 450, 300, 150][tier] + ' 区块内投喂'],
        ['生效方式', '持有即生效，跟随选择不影响加成'],
        ['官方回购价', price],
      )
    }
    if (b.firstWater)
      facts.push(['首次浇水', pct(p.wateringBps) + ' → ' + boost(p.wateringBps, b.firstWater) + ' 进度'])
    if (b.fertilize)
      facts.push(['施肥进度', pct(p.fertilizerBps) + ' → ' + boost(p.fertilizerBps, b.fertilize)])
    if (b.taming) facts.push(['驯服示例', '基础 5% → ' + boost(500, b.taming)])
    if (b.petAmplifier)
      facts.push([
        '宠物示例',
        '合计 +20% → +' + pct(Math.floor((2000 * (10000 + Number(b.petAmplifier))) / 10000)),
      ])
    if (b.coastGrowth) facts.push(['海岸生长', '在海岸共 +' + pct(Number(b.growth) + Number(b.coastGrowth))])
    if (r.c < 3) facts.push(['领取方式', '激活后每类免费抽一次，受余量限制'])
    return { value: active.join(' · ') || '无额外加成', facts }
  }
  if (r.c === 4) {
    const x = p.crops[i]
    return {
      value: '基础收获 ' + x.units + ' 份' + crop(i),
      facts: [
        ['购买', x.seedCost + ' SEED / 份'],
        ['供水', x.waterDays * 24 + ' 小时 · 每区块消耗 ' + 84 / x.waterDays],
        ['基础周期', x.baseBlocks.toLocaleString('en-US') + ' 区块'],
        ['地区区块数', durations(x, x.baseBlocks)],
      ],
    }
  }
  if (r.c === 6) {
    const x = p.breeds[i]
    return {
      value: '产出' + name(id + 1000) + ' · 基础 1 份',
      facts: [
        ['购买', x.cost + ' SEED / 只'],
        ['基础投喂', crop(x.food) + ' × ' + x.amount + ' · ' + x.feedHours + ' 小时照料间隔'],
        ['水槽耗水', '每只每区块 ' + p.thirst[i]],
        ['地区区块数', durations(x, x.blocks)],
      ],
    }
  }
  if (r.c === 5 || r.c === 7) {
    const craft = craftInput[id]
    const animals =
      r.c === 5 ? p.breeds.flatMap((b, j) => (b.food === i ? [name(5000 + j) + ' × ' + b.amount] : [])) : []
    const facts = [['来源', name(id - 1000) + (r.c === 5 ? ' · 采收' : ' · 收取畜产品')]]
    if (animals.length) facts.push(['基础投喂', animals.join('、') + '（每次用量）'])
    if (r.c === 5 && petCrops.includes(i)) facts.push(['额外用途', '宠物驯服材料'])
    facts.push(['官方回购价', price])
    return {
      value: craft
        ? craft[0] + ' 份可合成 1 份' + craft[1]
        : animals.length
          ? '牧场基础食物'
          : r.c === 5 && petCrops.includes(i)
            ? '宠物驯服材料'
            : '可交易的' + kindNames[r.c],
      facts,
    }
  }
  if (r.c === 8 || r.c === 10) {
    const fert = r.c === 8
    return {
      value: fert ? '增加 ' + pct(p.fertilizerBps) + ' 作物进度' : '缩短 ' + pct(p.feedBps) + ' 生产周期',
      facts: [
        ['合成配方', fert ? '鸡蛋 × 2 或牛奶 × 1' : '小麦 × 2 或玉米 × 1'],
        ['使用限制', fert ? '每次种植限用 1 份' : '每轮限用 1 份，仍需基础投喂'],
        ['获取方式', '仅限加工铺合成，每次产出 1 份'],
      ],
    }
  }
  if (r.c === 11 || r.c === 12) {
    const can = r.c === 11,
      x = can ? p.can : p.bucket
    return {
      value:
        '取水 ' +
        pct(x.costBps) +
        (can ? ' · 可浇 ' + x.uses + ' 格土地' : ' · 可补满 ' + x.uses + ' 个水槽'),
      facts: [
        [
          can ? '首次浇水' : '蓄水方式',
          can ? '增加 ' + pct(p.wateringBps) + ' 作物进度' : '每栏共用 1 槽，共 3 槽',
        ],
        ['使用限制', '剩余次数用完后可再次取水'],
        ['获取方式', '每个激活钱包免费领 1 次，可重复使用'],
      ],
    }
  }
  return { value: '自定义道具', facts: [] }
}
