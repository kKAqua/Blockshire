// The board refresh and the ranch must read the same local visual preference.
export const companionKey = (a,account,key) => 'blockshire:ver-005-dev:companion:' + a.Wildlife.toLowerCase() + ':' + account.toLowerCase() + (key===undefined?'':':'+key)
