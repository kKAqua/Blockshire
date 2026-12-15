// Blockshire Genesis · Base Sepolia. Display data only. No wallet or RPC calls.
(function (scope) {
  'use strict'
  const deployment = {
    "chainId": 84532,
    "round": "qa-001",
    "contract": "0xf2be27d1C09dB979c2e3529B08408e9e06e4e900",
    "root": "bafybeih2mljqrxud5e2yhyhprthzndo3uko3dspotdxojrurl5ovvw7bfy"
  }
  const characters = [
    {"id":0,"name":"Aster","race":"Human","zh":"人类","sex":"Male","sha256":"02ab9950d8101a5862d9b1af2d23746340b1145db6997d496b359d21bb0ad07f","imageCID":"bafkreiacvomvbwaqdjmgfwnrv4wsg5ddicyrixnwtf6us2zvtuq3wcwqp4","metadataCID":"bafkreidlaep6l22lx3ugkul3lv6srfejrfns3xjd2xrffuavpetl2csxwa"},
    {"id":1,"name":"Elowen","race":"Sylvan","zh":"森灵","sex":"Female","sha256":"53fa52e3ff3ebeec76b04665b03336b86ffb77c287e0ca5654b27a2f7fd07471","imageCID":"bafkreict7jjoh7z6x3whnmcgmwydgnvyn75xpquh4dffmvfspixx7uduoe","metadataCID":"bafkreiexqiyf2m5bayl5zowuslxiiqbbf3eeimywjfyrg4ef3vmvnofxie"},
    {"id":2,"name":"Kael","race":"Drakari","zh":"龙裔","sex":"Male","sha256":"a89b98a0419075f56e795f2f0a4c894d1218c5530f82dc0c39fe31f305e1df21","imageCID":"bafkreifitomkaqmqox2w46k7f4fezckncimmkuypqloayop6ghzqlyo7ee","metadataCID":"bafkreighli6o3nsmflytswjaw3ihuyyoaxrjbqpbwrwsj3nornsrzk5ewu"},
    {"id":3,"name":"Luna","race":"Lunari","zh":"月兔","sex":"Female","sha256":"7453133a70d8584957371b384c2f0c174c7009013d129afb50cb807baa4b27fd","imageCID":"bafkreidukmjtu4gylbevony3hbgc6daxjryasaj5cknpwuglqb52uszh7u","metadataCID":"bafkreifndwiijb47e5twh6nimipl4cstoomcvg5wbn2kdlzgkp7gsuc7c4"},
    {"id":4,"name":"Orion","race":"Astravian","zh":"星翼","sex":"Male","sha256":"cab82560ef972e72a117ca752d3bb7876e3f9cbbe32e6f3d76c2840fe3803044","imageCID":"bafkreigkxaswb34xfzzkcf6kouwtxn4hny7zzo7dfzxt25wcqqh6habqiq","metadataCID":"bafkreif53o352666sjmzhhnvxwg4qgrylatdvdnvnsstovwwg6wgpdiwbq"},
    {"id":5,"name":"Nyx","race":"Noctari","zh":"夜魅","sex":"Female","sha256":"ec8e5ac1c153ec95aa7bc32eb25693b3d7ac9d9ec74a6ca38544df4db3e20143","imageCID":"bafkreihmrznmdqkt5sk2u66df2zfne5t26wj3hwhjjwkhbke35g3hyqbim","metadataCID":"bafkreihl5tbhhkhpmkwzmgj54bqxgrcf53btew35ojybpu6et4duqkrz24"},
    {"id":6,"name":"Flint","race":"Terran","zh":"岩灵","sex":"Male","sha256":"2c4e0d400384622feb414c455cc9a80f0b3c4a91c261a70ff0925e2c652fcff8","imageCID":"bafkreibmjyguaa4emix6wqkmivomtkapbm6eveocmgtq74eslywgkl6p7a","metadataCID":"bafkreiellclhszc2wl2iswsuyz3y24lciwgzvp4ovzllta5vqm56o7lkva"},
    {"id":7,"name":"Marina","race":"Maridian","zh":"海妖","sex":"Female","sha256":"2280e388c9bc52b28c86e9e5735043f9ad19b295b3aff942546e76a806d6810b","imageCID":"bafkreibcqdryrsn4kkzizbxj4vzvaq7zvum3ffntv74uevdoo2uanvubbm","metadataCID":"bafkreiduhcdqhnclcsdek56lv5uzlecyew6hashm7u6rdf5zwi6gppbj5u"},
    {"id":8,"name":"Fenrir","race":"Wildkin","zh":"兽人","sex":"Male","sha256":"d7d82ba105110fc0714f73a09c5a634b47c962f53a322bf82791a6d4bdf4b092","imageCID":"bafkreigx3av2cbirb7ahct3tucofuy2li7ewf5j2giv7qj4ru3kl35fqsi","metadataCID":"bafkreiabgmtks4sdqlesfg6racu24ad3eg5ob5nswhkvfkx55tksobbjoi"},
    {"id":9,"name":"Flora","race":"Floralis","zh":"花精","sex":"Female","sha256":"31d0a6235a02a887f24e2f75218430e4962d2aeed0ea5d2adf030ba9f2194ec6","imageCID":"bafkreibr2ctcgwqcvcd7etrpouqyimhesywsv3wq5josvxydbou7egkoyy","metadataCID":"bafkreiao2ufv47nchvu3asfxhc23gpfzta3v24iaa7y36xryndh7c2lbw4"},
    {"id":10,"name":"Zero","race":"Automata","zh":"机巧","sex":"Male","sha256":"f5037ae0811f6b318b363a8993a8e0e1592afddc2ee3c954a15cd1f016f41345","imageCID":"bafkreihvan5obai7nmyywnr2rgj2ryhblevp3xbo4pevjik42hybn5atiu","metadataCID":"bafkreiee465wavhdycl74mhwgz5waduk7ve3gn24ybug3xml7dv3gvzhey"},
    {"id":11,"name":"Yuki","race":"Nivara","zh":"雪灵","sex":"Female","sha256":"59fd1244bb61f31227db793e4c02ecca9b9f090b6b7ed9e3a4f8989d29911bb3","imageCID":"bafkreicz7ujejo3b6mjcpw3zhzgaf3gktopqsc3lp3m6hjhytcostei3wm","metadataCID":"bafkreiavoemci57bxr4f6votshbv5iaewkzuzqh2ytrda4jwbycfpihw24"},
    {"id":12,"name":"Void","race":"Aetherborn","zh":"虚空","sex":"Male","sha256":"d3e1f810c27f84452d000157d68246847ac23c8b2b327412f524011a545d880b","imageCID":"bafkreigt4h4bbqt7qrcs2aabk7lierueplbdzczlgj2bf5jeaenfixmibm","metadataCID":"bafkreigxehqvyt6izfmd5b5zdjoju7n2h6tqg2kcpkkaqjfqotvdpygnwe"}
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
