// The staged browser copy gets its endpoint during assembly. No API keys.
export const endpoint=''
export const chainId=84532
export const sessionSeconds=86400
export function loginMessage(origin,account,genesis,nonce,issuedAt){
  const domain=new URL(origin).host
  const expires=new Date(Date.parse(issuedAt)+300000).toISOString()
  return [domain+' wants you to sign in with your Ethereum account:',account,'',
    'Sign in to BlockShire Ver. 005 for friends and mail. No transaction or asset permissions.','',
    'URI: '+origin+'/Blockshire/','Version: 1','Chain ID: '+chainId,'Nonce: '+nonce,
    'Issued At: '+issuedAt,'Expiration Time: '+expires,
    'Resources:','- urn:blockshire:ver-005:'+chainId+':'+genesis.toLowerCase()].join('\n')
}
