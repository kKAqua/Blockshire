import {getAddress,verifyMessage,Interface} from 'npm:ethers@6.17.0'
import {createHandler} from './handler.mjs'
import {database,permissions} from './services.mjs'

function required(key:string){
  const value=Deno.env.get(key)?.trim()
  if(!value)throw new Error('Missing service setting '+key)
  return value
}
const genesis=required('BLOCKSHIRE_GENESIS').toLowerCase()
const rpc=required('BLOCKSHIRE_RPC_URL')
const url=required('SUPABASE_URL')
if(![rpc,url].every(u=>new URL(u).protocol==='https:'))throw Error('HTTPS required')
const ethers={getAddress,verifyMessage,Interface}
const db=database(url,Deno.env.get('BLOCKSHIRE_SECRET_KEY')||required('SUPABASE_SERVICE_ROLE_KEY'))
Deno.serve(createHandler({origin:required('BLOCKSHIRE_ORIGIN'),genesis,db,
  roles:permissions(rpc,genesis,ethers),ethers}))
