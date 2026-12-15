// Blockshire Genesis · Base Sepolia. Display data only. No wallet or RPC calls.
(function (scope) {
  'use strict'
  const deployment = {
    "chainId": 84532,
    "round": "qa-001",
    "contract": "0xf2be27d1C09dB979c2e3529B08408e9e06e4e900",
    "root": "bafybeiaj2pfo3zmswyicmx7nxenzipcyonfr6d66vosogtabjo4fzfulp4"
  }
  const characters = [
    {"id":0,"name":"Aster","race":"Human","zh":"人类","sex":"Male","sha256":"d3ee2e594f7bc3fbe7751492dc2ca4d4bc7632e099a059698472e0014da9896c","imageCID":"bafkreigt5yxfst33yp56o5iusloczjguxr3dfyezubmwtbds4aau3kmjnq","metadataCID":"bafkreietzfl2gaaormczp5zrv2rk332lqu5gpzm4bdk5c6xono2w3vbhiy"},
    {"id":1,"name":"Elowen","race":"Sylvan","zh":"森灵","sex":"Female","sha256":"696ae45556990fd9641fcc838e3675e31a3763d2ef65124db1b3680ae8627619","imageCID":"bafkreidjnlsfkvuzb7mwih6mqohdm5pddi3whuxpmuje3mntnafoqytwde","metadataCID":"bafkreiamdxc7m5c2ssb2hkewfgsqyuletqj6lwojkdq7eumawe7fufcroe"},
    {"id":2,"name":"Kael","race":"Drakari","zh":"龙裔","sex":"Male","sha256":"c4d545bbae3265d3462d80156f3184bc31c59e395cd9834573255801459c4354","imageCID":"bafkreige2vc3xlrsmxjumlmacvxtdbf4ghcz4ok43gbuk4zflaaulhcdkq","metadataCID":"bafkreigdyjfe6n2mrfn3j4psrkcp7rgslccapwiiw7qkw3mogskmocrfla"},
    {"id":3,"name":"Luna","race":"Lunari","zh":"月兔","sex":"Female","sha256":"32f3ca2cccaf0189406ddd04a5318bc31eb0e5bd621c0726c166bf2e709ab295","imageCID":"bafkreibs6pfcztfpageua3o5asstdc6dd2yolplcdqdsnqlgx4xhbgvssu","metadataCID":"bafkreih7u2eyrnryxp62gx6qpocuxydkn2ly5fztg73usfnaf6fft2of3q"},
    {"id":4,"name":"Orion","race":"Astravian","zh":"星翼","sex":"Male","sha256":"34a9b7bd166fdde1c75d40416c11f82092bf7ffddcd2a0eebe7384e5f4f1ae3f","imageCID":"bafkreibuvg332ftp3xq4oxkaifwbd6bask7x77o42kqo5pttqts7j4noh4","metadataCID":"bafkreid3jgsqzydk2hjj3wtbohjzxvpf6gl7fkdte7lst3u7kqh3pay4ii"},
    {"id":5,"name":"Nyx","race":"Noctari","zh":"夜魅","sex":"Female","sha256":"ce8667243bf3e530970af9c2a94dd8df568ed4fac3480c3482896945f9d47baf","imageCID":"bafkreigoqztsio7t4uyjocxzykuu3wg7k2hnj6wdjagdjaujnfc7tvd3v4","metadataCID":"bafkreicvju33glkfqokdrdkuusxujn5msyhq3frjpnwaf5p6vx7vdhehka"},
    {"id":6,"name":"Flint","race":"Terran","zh":"岩灵","sex":"Male","sha256":"e07d7b72134931f50d890738cc4da209c4ec9cb2378a69c99babcf058e1ced77","imageCID":"bafkreihapv5xee2jgh2q3cihhdge3iqjytwjzmrxrju4tg5lz4cy4hhno4","metadataCID":"bafkreiger7qbq5dmxvhf7qcvkzuqjgch3qkgpe4sjd5mj7dldoceuenlue"},
    {"id":7,"name":"Marina","race":"Maridian","zh":"海妖","sex":"Female","sha256":"19ef17cc66496e917cae85cf05f9109a73b67bf4d3859fd622cd19c993b720d7","imageCID":"bafkreiaz54l4yzsjn2ixzlufz4c7see2oo3hx5gtqwp5miwndhezhnza24","metadataCID":"bafkreibu5ccnjnm5z7hwqlvmedzshvypu7maqswtzeegocjn64niusyqiq"},
    {"id":8,"name":"Fenrir","race":"Wildkin","zh":"兽人","sex":"Male","sha256":"a9be3ee0de3d8b2c1829a2a57e9706317503de558875757b3bf2ffca7b5817f0","imageCID":"bafkreifjxy7obxr5rmwbqkncuv7jobrroub54vmiov2xwo7s77fhwwax6a","metadataCID":"bafkreicdq7z3g66l2nglibhm7nvqivkmhvvujvqsd5x66jxkfxfi45xvoy"},
    {"id":9,"name":"Flora","race":"Floralis","zh":"花精","sex":"Female","sha256":"11352ce5da24582dc19fcbad8370454f169f66693416d63a667ed6e95256fc23","imageCID":"bafkreiarguwolwrelaw4dh6lvwbxarkpc2pwm2juc3lduzt623uvevx4em","metadataCID":"bafkreic74uqyqqvw2oovoqqopfx22cdxw25thbm6frblxjqebjpk6ovzj4"},
    {"id":10,"name":"Zero","race":"Automata","zh":"机巧","sex":"Male","sha256":"c09f6f6d0c173583eff06f1b982330ca5f395f0db3051a1f43190027ffd1d87f","imageCID":"bafkreigat5xw2daxgwb674dpdomcgmgkl44v6dntaunb6qyzaat77uoyp4","metadataCID":"bafkreif2oukxbz5ecny75d74665d6z2ie2ohpm6bfnu5lekybnogotik7q"},
    {"id":11,"name":"Yuki","race":"Nivara","zh":"雪灵","sex":"Female","sha256":"6e8522ec9a6970aed13a950528ced22805c1c39e5ea0622bbffbb025cdf486a9","imageCID":"bafkreidoqurozgtjocxncouvauum5uriaxa4hhs6ubrcxp73was435egve","metadataCID":"bafkreica54arv7l2sl7qy4aamovdvijmvfi7oxf6pqdiie3fnfiuzwyu7q"},
    {"id":12,"name":"Void","race":"Aetherborn","zh":"虚空","sex":"Male","sha256":"3454c1faa7ded2aee7ab9e56783c3b1026aeef8b29c7643fe9e9cc186224349d","imageCID":"bafkreibukta7vj662kxopk46kz4dyoyqe2xo7czjy5sd72pjzqmgejbutu","metadataCID":"bafkreiggmfvawex6ruktpc24ecjfty5f2jbsmkwq4tsnuzfqno6qwzlcnu"}
  ].map(Object.freeze)
  Object.freeze(characters)
  Object.freeze(deployment)

  // Accept numeric RPC values, bigint, canonical decimal strings and hexadecimal quantities.
  function uint(value) {
    if (typeof value === 'number' && !Number.isSafeInteger(value)) return -1
    if (!['number','string','bigint'].includes(typeof value)) return -1
    if (!/^(0|[1-9][0-9]*|0x[0-9a-f]+)$/i.test(String(value))) return -1
    const n = Number(value)
    return Number.isSafeInteger(n) ? n : -1
  }

  function lookup(input) {
    if (!input || uint(input.chainId) !== deployment.chainId ||
        typeof input.contract !== 'string' ||
        input.contract.toLowerCase() !== deployment.contract.toLowerCase() ||
        (input.round !== undefined && input.round !== deployment.round)) return null
    const id = uint(input.tokenId)
    if (id < 0 || id >= characters.length) return null
    if (input.generation !== undefined && uint(input.generation) !== 1) return null
    if (input.raceId !== undefined && uint(input.raceId) !== id) return null
    const person = characters[id]
    return {
      ...person, image: 'ipfs://' + person.imageCID,
      metadata: 'ipfs://' + deployment.root + '/' + id + '.json',
      path: 'ipfs/' + deployment.root + '/' + id + '.png'
    }
  }

  // A missing or corrupt image never changes gameplay. Revoke a returned blob URL on unmount.
  async function loadImage(input, {gateway, localBase = './assets/', timeout = 4500} = {}) {
    const person = lookup(input)
    if (!person) return null
    const local = {src: localBase.replace(/\/?$/, '/') + person.id + '.png', source: 'local'}
    if (!gateway) return local
    const control = new AbortController()
    const timer = setTimeout(() => control.abort(), timeout)
    try {
      const base = new URL(gateway)
      if (base.protocol !== 'https:' && !(base.protocol === 'http:' &&
          ['localhost','127.0.0.1','[::1]'].includes(base.hostname))) throw Error('Invalid gateway')
      const url = new URL('/' + person.path, base)
      const response = await fetch(url, {signal: control.signal, credentials: 'omit', referrerPolicy: 'no-referrer'})
      if (!response.ok) throw Error('Gateway failure')
      const data = await response.arrayBuffer()
      const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', data))
      const hex = Array.from(hash, x => x.toString(16).padStart(2, '0')).join('')
      if (hex !== person.sha256) throw Error('Unexpected portrait')
      return {src: URL.createObjectURL(new Blob([data], {type: 'image/png'})), source: 'ipfs'}
    } catch {
      return local
    } finally {
      clearTimeout(timer)
    }
  }

  const api = Object.freeze({deployment, characters, lookup, loadImage})
  if (typeof module !== 'undefined' && module.exports) module.exports = api
  else scope.BlockshireGenesis = api
})(globalThis)
