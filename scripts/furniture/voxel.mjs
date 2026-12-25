// Orthographic pixel renderer. A unit is one room pixel along a ground axis.
// Work at 2× so half-pixel steps and fine trim survive at gameplay zoom.
export function model(A,B){
  const X=A*2,Y=B*2,Z=256,stride=X*Y,field=new Uint32Array(stride*Z)
  let high=0
  function fill(x,y,z,w,d,h,color,inside){
    if(!/^#[0-9a-f]{6}$/i.test(color))throw Error('Unknown pigment '+color)
    const c=parseInt(color.slice(1),16)|0x1000000
    const x1=Math.max(0,Math.round(x*2)),x2=Math.min(X,Math.max(x1+1,Math.round((x+w)*2)))
    const y1=Math.max(0,Math.round(y*2)),y2=Math.min(Y,Math.max(y1+1,Math.round((y+d)*2)))
    const z1=Math.max(0,Math.round(z*2)),z2=Math.round((z+h)*2)
    if(z2>Z)throw RangeError('Model exceeds room height')
    high=Math.max(high,z2)
    for(let k=z1;k<z2;k++)for(let j=y1;j<y2;j++){
      const base=j*X+k*stride
      if(!inside)field.fill(c,base+x1,base+x2)
      else for(let i=x1;i<x2;i++)if(inside(i*.5+.25,j*.5+.25,k*.5+.25))field[base+i]=c
    }
  }
  const box=(...args)=>fill(...args)
  const ball=(x,y,z,a,b,c,color)=>fill(x-a,y-b,z-c,a*2,b*2,c*2,color,
    (u,v,w)=>((u-x)/a)**2+((v-y)/b)**2+((w-z)/c)**2<=1)
  const cyl=(x,y,z,a,b,h,color)=>fill(x-a,y-b,z,a*2,b*2,h,color,
    (u,v)=>((u-x)/a)**2+((v-y)/b)**2<=1)
  function line(x,y,z,x1,y1,z1,r,color){
    const a=x1-x,b=y1-y,c=z1-z,m=a*a+b*b+c*c||1
    fill(Math.min(x,x1)-r,Math.min(y,y1)-r,Math.min(z,z1)-r,
      Math.abs(a)+2*r,Math.abs(b)+2*r,Math.abs(c)+2*r,color,(u,v,w)=>{
        u-=x;v-=y;w-=z
        const t=Math.max(0,Math.min(1,(u*a+v*b+w*c)/m))
        return (u-t*a)**2+(v-t*b)**2+(w-t*c)**2<=r*r
      })
  }

  // For fixed screen (s,t) in voxel units the viewing ray is
  // (u,v,z) = (t+s/2, t-s/2, 0) + z(1,1,1). Sample once per crossed face.
  function render(turn){
    const U=turn%2?Y:X,V=turn%2?X:Y
    const dx=[1,-X,-1,X][turn],dy=[X,1,-X,-1][turn],start=[0,(Y-1)*X,stride-1,X-1][turn]
    const width=U+V+4,height=(U+V)/2+high+3
    const bytes=Buffer.alloc(width*height*4),depth=new Int16Array(width*height).fill(-999)
    const occupied=(i,j,k)=>i>=0&&i<U&&j>=0&&j<V&&k>=0&&k<high&&!!field[start+i*dx+j*dy+k*stride]
    for(let row=0;row<height;row++)for(let col=2;col<width-2;col++){
      const s=col-V-2+.5,t=row-high-3+.5,u=t+s*.5,v=t-s*.5
      const end=Math.max(-u,-v,0)
      let zz=Math.min(U-u,V-v,high)
      while(zz>end){
        const i=Math.floor(u+zz-.125),j=Math.floor(v+zz-.125),k=Math.floor(zz-.125)
        const c=field[start+i*dx+j*dy+k*stride]
        if(c){
          const top=zz===k+1,right=zz+u===i+1
          const nu=+right,nv=+(!top&&!right),nz=+top
          const corner=occupied(i+nu-1,j+nv,k+nz)+occupied(i+nu,j+nv-1,k+nz)+
            occupied(i+nu+1,j+nv,k+nz)+occupied(i+nu,j+nv+1,k+nz)+occupied(i+nu,j+nv,k+nz+1)
          const occlusion=corner-Number(!top)
          const rim=top&&(!occupied(i+1,j,k)||!occupied(i,j+1,k))
          const f=(top?1.09:right?.78:.975)*(1-.082*Math.min(3,occlusion))*(.89+.11*Math.min(1,k/25))
          const p=row*width+col,n=p*4
          bytes[n]=Math.min(255,(c>>16&255)*f+(rim?17:0))
          bytes[n+1]=Math.min(255,(c>>8&255)*f+(rim?13:0))
          bytes[n+2]=Math.min(255,(c&255)*f+(right?8:rim?5:1))
          bytes[n+3]=255;depth[p]=k
          break
        }
        zz=Math.max(i-u,j-v,k)
      }
    }
    let first=height
    for(let p=width;p<depth.length-width;p++){
      if(depth[p]===-999)continue
      first=Math.min(first,Math.floor(p/width)-1)
      for(const q of [p-width,p-1,p+1,p+width]){
        if(depth[q]===-999)bytes.writeUInt32BE(0x371c2bff,q*4)
        else if(depth[q]+6<depth[p]){
          for(let b=0;b<3;b++)bytes[q*4+b]*=.76
        }
      }
    }
    if(first>=height)throw Error('Empty model')
    first-=((height-first)&1)
    return {width,height:height-first,data:bytes.subarray(first*width*4)}
  }
  return {box,ball,cyl,line,A,B,render}
}
