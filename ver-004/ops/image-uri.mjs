// ERC-721 token IDs may differ from the design ID. ERC-1155 uses the type ID.
export const imageIds = row => [0,1,2,3].includes(row.c) ? (row.tokens || []).map(String) : [String(row.id)]
export function imageChange(row, token, prior, value) {
  if (!imageIds(row).includes(token)) throw Error('请选择当前款式下已铸造的 Token ID')
  const uri = value.trim()
  if (uri && (uri.length > 512 || !/^(?:ipfs|https):\/\/[^/?#]+/.test(uri) || /[^!-~]|["\\]/.test(uri)))
    throw Error('请填写有效的 https:// 或 ipfs:// 图片地址，最长 512 字节')
  if (prior === uri) throw Error('图片地址未变化')
  return {id:token,uri,diff:[['Token ID',token,token],['图片地址',prior || '默认图',uri || '默认图']]}
}
