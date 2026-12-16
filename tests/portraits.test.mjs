import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {catalog} from '../web/src/pack/catalog.mjs'
import {resolveCard} from '../web/src/pack/resolve.mjs'
import {previewMetadata} from '../web/src/pack/preview.mjs'
import {applyPreviewPortraits,portraitURL} from '../web/src/estate/portraits.mjs'

test('both house previews share 768-square lossless art across the album, metadata and farm',()=>{
  const original=new Map([...catalog].map(([k,v])=>[k,v.url]))
  try{
    applyPreviewPortraits(catalog)
    for(const [id,card] of catalog){
      if(!card.kind){
        assert.equal(card.url,original.get(id))
        continue
      }
      assert.equal(resolveCard(id,previewMetadata(id)).url,portraitURL(id))
      if(id!==1001&&id!==1002)continue
      const file=new URL(card.url)
      const header=readFileSync(file)
      assert.equal(header.toString('ascii',8,16),'WEBPVP8L')
      const wh=header.readUInt32LE(21)
      assert.deepEqual([1+(wh&16383),1+((wh>>>14)&16383)],[768,768])
    }
    assert.notEqual(portraitURL(1001),portraitURL(1002))
    assert.throws(()=>resolveCard(1002,previewMetadata(1001)))
  }finally{
    for(const [id,url] of original)catalog.get(id).url=url
  }
})
