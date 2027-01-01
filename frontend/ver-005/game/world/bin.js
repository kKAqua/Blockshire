// A barrel from the market cooper, tucked into the turf beside the west lamp.
// The verge and market collision polygon follow the base of the barrel.
globalThis.makePlazaBin=function(){
  const x=1510,y=854
  const ink='#352636',brass='#e9ae55',shine='#fff19c'
  function tile(open){
    const canvas=document.createElement('canvas')
    canvas.width=56;canvas.height=50
    const c=canvas.getContext('2d')
    function rect(u,v,w,h,color){
      c.fillStyle=color
      c.fillRect(28+u,41+v,w,h)
    }
    function oval(u,v,w,h,color){
      for(let j=-h;j<=h;j++){
        const dx=Math.round(w*Math.sqrt(1-(j/(h+.2))**2))
        rect(u-dx,v+j,dx*2+1,1,color)
      }
    }
    // Worn flagstones give way to short grass along the edge of the lane.
    oval(2,1,20,5,'#78383055')
    for(const [u,v,w,h] of [[-12,-2,7,3],[2,-2,10,4],[14,2,6,3],[-6,2,7,2],[5,4,5,2],[-17,2,3,1]]){
      oval(u,v+1,w,h,'#966144')
      oval(u,v,w,h,'#b99163')
      rect(u-w+2,v-h,w-1,1,'#d2b67e')
    }
    oval(1,-1,15,4,'#43243988')
    function grass(u,v,side){
      rect(u-4,v-1,9,2,'#79752f')
      for(const [i,k] of [[-3,2],[2,4],[0,3],[4,2]]){
        rect(u+i,v-k,2,k,'#536c31')
        rect(u+i+side,v-k-1,2,2,'#8faa37')
        rect(u+i+side,v-k-1,1,1,'#cfce54')
      }
    }
    grass(-19,-5,-1);grass(19,-1,1)
    // Oak staves, recessed iron hoops and an enamel waste sign.
    oval(0,-2,13,4,ink)
    rect(-14,-24,29,18,ink)
    rect(-13,-8,27,6,ink)
    for(const [u,w,color,edge] of [[-13,3,'#88503a','#cd7849'],[-9,5,'#b9703f','#f3ad59'],
      [-3,6,'#a76037','#e09247'],[4,5,'#975132','#cd703a'],[10,4,'#613443','#90513b']]){
      rect(u,-22,w,17,color);rect(u,-19,1,14,edge)
    }
    for(const [u,v] of [[-12,-14],[-7,-10],[-7,-18],[9,-13],[12,-19]]){
      rect(u,v,1,3,'#653538')
    }
    for(let u=-13;u<=13;u++){
      const v=-3-Math.round(4*(u/13)**2)
      rect(u,v-1,1,5,ink)
      rect(u,v,1,3,u>8?'#4d3e57':'#726378')
      rect(u,v,1,1,u>8?'#886677':'#b9a291')
      if(u%5===0)rect(u,v+1,1,1,brass)
    }
    rect(-8,-19,17,15,ink);rect(-7,-18,15,13,brass)
    rect(-6,-17,13,11,'#1d514e');rect(-5,-16,11,9,'#23695b')
    for(const [v,row] of ['...###...','#########','.........','.#######.',
      '.#.#.#.#.','.#.#.#.#.','.#.#.#.#.','.#.#.#.#.','.#######.'].entries()){
      for(let i=0;i<row.length;i++)if(row[i]==='#')rect(i-4,v-16,1,1,'#fff6c8')
    }
    oval(0,-23,15,4,ink);oval(0,-24,14,4,'#735043')
    oval(0,-24,12,3,'#241b31')
    // The raised cap opens a dark slot on hover. Both states are prepainted.
    const a=open?-30:-27
    oval(0,a+2,16,5,ink);oval(0,a+1,15,5,'#80523e')
    oval(0,a,15,5,open?shine:brass);oval(0,a-1,14,5,'#1a4249')
    oval(0,a-2,13,4,'#29756b');oval(-2,a-3,10,3,'#49ac89')
    rect(-10,a-4,6,1,'#8ed899');rect(-12,a-2,3,1,'#72cca2')
    rect(6,a-3,4,1,'#378f79');rect(-6,a+4,7,1,shine)
    rect(-5,a-7,11,4,ink);rect(-4,a-8,9,3,ink)
    rect(-4,a-6,2,2,brass);rect(3,a-6,2,2,brass)
    rect(-3,a-7,7,1,shine)
    if(open){rect(-13,a,1,5,shine);rect(-15,a+2,5,1,shine)}
    grass(14,4,1)
    rect(18,-6,2,5,'#fff6c2');rect(16,-5,6,2,'#fffde5')
    rect(18,-5,2,2,'#ffa634')
    return canvas
  }
  const shut=tile(false),raised=tile(true)
  return {
    y,
    near:p=>Math.hypot(p.x-x,p.y-y)<80,
    contains:(u,v)=>Math.abs(u-x)<34&&v>y-76&&v<y+5,
    paint(c,hover){c.drawImage(hover?raised:shut,x-56,y-82,112,100)}
  }
}
