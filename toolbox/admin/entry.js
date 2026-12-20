// Preserve asset links and fragments on old bookmarks. Legacy data stays in its own store.
const destination=new URL('../../ver-004/', location.href)
destination.search=location.search
destination.hash=location.hash==='#studio'?'#nfts':location.hash
location.replace(destination.href)
