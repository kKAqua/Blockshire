// Run only on the audited, configured candidate build. The validation step
// independently compares the three published pins against a fresh compilation.
import {readFileSync} from 'node:fs'
import {isHexString,keccak256} from 'ethers'

const pins=['FarmBalance','AnimalAppraisal','TalentLogic'].map(name=>{
  const artifact=JSON.parse(readFileSync('out/'+name+'.sol/'+name+'.json','utf8'))
  const code=artifact.deployedBytecode.object
  if(!isHexString(code,true)||code==='0x')throw Error('Missing compiled runtime for '+name)
  return keccak256(code)
})
console.log(pins.join(','))
