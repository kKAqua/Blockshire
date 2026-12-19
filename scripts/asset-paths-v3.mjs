// The Ver. 003 catalog owns metadata and two expansion icons. The scene,
// motion and portrait files keep their published Ver. 002 locations.
import { assetPath as sharedPath } from './asset-paths.mjs'

const candidate = /^ver-003\/nft\/(?:icons\/700[45]\.svg|(?:manifest|index)\.json|presets\/dashboard\.json|metadata\/(?:GenesisCharacters|Houses|Farms|Farm|Items|Wildlife\/\d+)\/[a-f0-9]+\.json)$/
export function assetPath(path) {
  if (candidate.test(path)) return 'nft/ver-003/' + path.slice('ver-003/nft/'.length)
  if (path === 'ver-003/manifest.json') return 'nft/ver-003/manifest.json'
  if (/^ver-003\/(?:characters|estate|preview|plaza)\//.test(path))
    return sharedPath('qa-002/' + path.slice('ver-003/'.length))
  return sharedPath(path)
}
