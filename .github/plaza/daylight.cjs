const {chromium}=require('playwright-core'),assert=require('node:assert/strict')
;(async()=>{
  const browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',headless:true})
  try{
    const p=await browser.newPage({viewport:{width:1120,height:780},reducedMotion:'reduce'})
    p.setDefaultTimeout(20000)
    const errors=[]
    p.on('pageerror',e=>{errors.push(e.message);console.error(e.stack)})
    for(const route of ['plaza=1','trail=0']){
      const rgb={}
      for(const tick of [225,449,450,675,899,0]){
        await p.goto('http://127.0.0.1:8731/Blockshire/editor/?view=play&version=004&'+route+'&lightTick='+tick)
        const game=p.frameLocator('#play iframe'),scene=game.frameLocator('#world iframe')
        await scene.locator('#cover[hidden]').waitFor({state:'attached'})
        if(route==='plaza=1')await game.locator('.plaza-chat').waitFor()
        // A compositor capture includes the actual light layers, even for cross-origin artwork.
        const shot=await scene.locator('canvas#world').screenshot({type:'png'})
        rgb[tick]=await p.evaluate(async encoded=>{
          const image=new Image()
          image.src='data:image/png;base64,'+encoded
          await image.decode()
          const canvas=document.createElement('canvas')
          canvas.width=80;canvas.height=50
          const ctx=canvas.getContext('2d')
          ctx.drawImage(image,0,0,80,50)
          const pixels=ctx.getImageData(4,10,72,30).data
          return [0,1,2].map(i=>{
            let sum=0
            for(;i<pixels.length;i+=4)sum+=pixels[i]
            return +(sum*4/pixels.length).toFixed(2)
          })
        },shot.toString('base64'))
        console.log('lighting RGB',route,tick,rgb[tick])
      }
      const luma=t=>.213*rgb[t][0]+.715*rgb[t][1]+.072*rgb[t][2]
      assert.ok(luma(225)>luma(675)+15,route+' expected a brighter day than night')
      for(const [a,b] of [[899,0],[449,450]]){
        assert.ok(rgb[a].every((v,i)=>Math.abs(v-rgb[b][i])<6),route+' abrupt shift at '+b)
        assert.ok(luma(b)>luma(675)+3&&luma(b)<luma(225)-3,route+' no twilight at '+b)
      }
    }
    const game=p.frameLocator('#play iframe'), scene=game.frameLocator('#world iframe')
    const map=game.locator('button[data-open=map]')
    for(const place of ['ranch','tavern','market']){
      await map.click()
      await game.locator('.atlas-pin[data-place='+place+']').click()
      await scene.locator('#cover[hidden]').waitFor({state:'attached'})
      await scene.locator('canvas#world').screenshot()
      console.log('Visit',place,await game.locator('#world iframe').getAttribute('title'))
    }
    await game.locator('#clock').click()
    await game.locator('#panel').getByText('Skip to dusk',{exact:false}).click()
    await game.locator('#clock').filter({hasText:'16:00'}).waitFor()
    await game.locator('#dismiss').click()
    await p.waitForTimeout(2300)
    await game.locator('#clock').click()
    await game.locator('#panel').getByText('Skip to dawn',{exact:false}).click()
    await game.locator('#clock').filter({hasText:'04:00'}).waitFor()
    await game.locator('#dismiss').click()
    console.log('Verified both practice time jumps')
    assert.deepEqual(errors,[])
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
