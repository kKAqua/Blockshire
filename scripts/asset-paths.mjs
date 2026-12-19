// Resolve published catalog paths without rewriting metadata, CIDs or external URLs.
export function assetPath(path) {
  if (!path || path.startsWith('/') || path.includes('\\') || path.split('/').some(p => p === '.' || p === '..'))
    throw new Error('Invalid asset path ' + path)
  if (path === 'qa-002/README.md') return 'frontend/ARTWORK.md'
  if (path.startsWith('brand/')) return 'frontend/' + path
  if (path.startsWith('qa-002/preview/')) return 'frontend/' + path.slice(7)
  if (/^qa-002\/estate\/[12]00[0-2]\.webp$/.test(path)) return 'nft/ver-002/' + path.slice(7)
  if (/^qa-002\/(estate|plaza)\//.test(path)) return 'frontend/web/art/' + path.slice(7)
  if (path.startsWith('qa-002/')) return 'nft/ver-002/' + path.slice(7).replace(/^nft\//, '')
  if (path === 'game-v1/items/tools/watering-can.png') return 'nft/shared/items/watering-can.png'
  if (path.startsWith('game-v1/characters/genesis/')) return path.replace('game-v1/characters/genesis/', 'nft/ver-001/characters/')
  if (/^game-v1\/nft\/(items|pets)\//.test(path)) return 'nft/shared/' + path.slice(12)
  if (path.startsWith('game-v1/nft/')) return 'nft/ver-001/' + path.slice(12)
  if (path.startsWith('game-v1/')) return 'frontend/web/art/' + path.slice(8)
  throw new Error('Unknown asset path ' + path)
}
