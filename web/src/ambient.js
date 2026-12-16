// The lighting, flame, chimney and stream anchors use native plaza pixels.
var drawPlazaAir = (function () {
  'use strict';
  const {sin,cos,floor,round,PI} = Math;
  const frac = x => x - floor(x);
  const pixel = x => round(x / 2) * 2;
  const lanterns = [
    [59,235,34],[222,223,42],[377,357,36],[168,422,58],[278,448,58],[424,448,53],
    [912,449,79],[1033,488,68],[197,712,69],[579,778,81],[1078,696,75]
  ];
  const windows = [[231,455,79],[364,456,65],[466,421,66],[594,357,67],[614,267,38]];
  const candles = [[1015,745],[1338,632]];
  const hearths = [[1068,848,100,37],[1125,316,77,26]];
  // Separated little runs of whitewater skip the bridge, reeds and boulders.
  const stream = [
    [1650,84,1622,119],[1668,119,1606,153],[1623,142,1585,193],
    [1587,200,1603,242],[1617,240,1628,284],[1638,267,1620,307],
    [1609,307,1550,340],[1566,318,1519,348],[1546,340,1558,392],
    [1578,373,1587,413],[1558,384,1547,436],[1618,422,1600,446],
    [1557,543,1524,580],[1495,539,1512,579],[1522,576,1580,620],[1550,598,1573,636]
  ];
  const eddies = [[1583,130],[1607,213],[1614,294],[1545,309],[1587,412],[1505,562],[1566,595],[1634,667]];
  const leaves = [
    [709,81,111,252,8.9],[1398,67,72,243,10.4],[25,321,87,201,11.5],
    [847,74,120,249,12.3],[456,522,113,149,15.6],[1263,392,110,148,14.4]
  ];
  const insects = [[774,339],[760,270],[955,231],[881,146],[1437,405],
    [1468,297],[95,530],[505,565],[449,858],[845,831],[898,793],[941,692],[1249,627]];
  let warmth, spark, nightMap, tint;
  function layer(w,h) {
    if (typeof OffscreenCanvas === 'function') return new OffscreenCanvas(w,h);
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c;
  }
  function soft(c,x,y,r,stops) {
    const g = c.createRadialGradient(x,y,0,x,y,r);
    for(const [k,color] of stops)g.addColorStop(k,color);
    c.fillStyle = g;
    c.fillRect(x-r,y-r,2*r,2*r);
  }
  function glows() {
    warmth = layer(96,96);
    soft(warmth.getContext('2d'),48,48,48,[
      [0,'#ffe69c'],[.11,'#ffb64aa6'],[.36,'#ff943046'],[.66,'#ff792414'],[1,'#ff631700']
    ]);
    spark = layer(24,24);
    soft(spark.getContext('2d'),12,12,12,[[0,'#ffff83'],[.27,'#daff5574'],[1,'#ddff5800']]);
  }
  function light(c,s,x,y,r,a,ry=r) {
    c.globalAlpha = Math.min(1,a);
    c.drawImage(s,round(x-r),round(y-ry),round(r*2),round(ry*2));
  }
  // Bake the cool canopy, lantern pools and moonlit openings once at half size.
  function dusk() {
    nightMap = layer(836,471); tint = layer(836,471);
    const m = nightMap.getContext('2d'), b = tint.getContext('2d');
    for (const c of [m,b]) {
      c.scale(.5,.5);
      const g=c.createLinearGradient(0,0,0,942);
      const a=c===m ? ['#566bb3','#5f79ce','#525fa4'] : ['#172453','#10234a','#161c3a'];
      a.forEach((v,i)=>g.addColorStop(i/2,v));
      c.fillStyle=g; c.fillRect(0,0,1672,942);
    }
    soft(m,775,649,542,[[0,'#9ebdf288'],[1,'#a8d6ff00']]);
    soft(m,1527,358,590,[[0,'#a5c6ff54'],[1,'#a3c4ff00']]);
    for (const [x,y,r] of [...lanterns,...windows,...hearths,...candles.map(([u,v])=>[u,v,44])]) {
      soft(m,x,y,r*1.5,[[0,'#fff2bf'],[.2,'#ffd699d8'],[.65,'#ffaa6c41'],[1,'#ff9b5b00']]);
      light(b,warmth,x,y,r*1.85,.88);
    }
    for (const [x,y,w,h] of [[207,515,144,61],[586,455,159,59],[925,522,115,60],
      [1021,555,126,62],[564,845,131,67],[1063,860,209,96],[1100,380,129,58],[241,810,158,84]]) {
      m.save(); m.translate(x,y); m.scale(1,h/w);
      soft(m,0,0,w,[[0,'#ffb55ece'],[.47,'#ffae5971'],[1,'#ed863c00']]);
      m.restore();
      light(b,warmth,x,y,w,.61,h);
    }
  }
  function glimmer(c,x,y,a) {
    x=round(x); y=round(y);
    c.globalAlpha=a; c.fillStyle='#e8ffff';
    c.fillRect(x-3,y,8,2);
    if (a>.5) c.fillRect(x,y-3,2,8);
    if (a>.82) c.fillRect(x,y-5,2,12);
  }
  function water(c,t,night) {
    for(let i=0;i<42;i++) {
      const [x0,y0,x1,y1]=stream[i%stream.length];
      const f=frac(t*(.53+.32*frac(i*.37))+i*.618);
      const a=sin(PI*f)**2*(night ? .58:.78);
      if(a<.08)continue;
      const x=round(x0+(x1-x0)*f+sin(i*2.34+t*2.1)*6), y=round(y0+(y1-y0)*f);
      c.globalAlpha=a;
      c.fillStyle=i%3?'#a7fff4':'#f1fff6';
      c.fillRect(x,y,3+round(7*a),2);
      if(a>.41)c.fillRect(x+(x1>x0?4:-2),y+2,3,2);
    }
    eddies.forEach(([x,y],i)=>{
      const f=frac(t*(.31+i%4*.057)+i*.719);
      if(f<.35)glimmer(c,x+sin(i+t*.8)*8,y+f*10,Math.pow(sin(f*PI/.35),2)*.94);
    });
  }
  function smoke(c,t,night) {
    // Small stepped puffs drift just clear of the stone flue.
    for(let i=6;i>=0;i--) {
      const f=frac(t*.295+i/7), r=round(3+5*f);
      const x=pixel(566+48*f*f+sin(4*t+f*9)*4), y=pixel(26-f*43);
      if(y+r*2<0)continue;
      c.globalAlpha=(1-f)*.38;
      c.fillStyle=night?'#9a9db8':'#fceada';
      c.fillRect(x-r*2,y-r+1,r*4,r*2);
      c.fillRect(x-r,y-2*r+2,2*r,r);
      c.fillRect(x-r+2,y+r+1,2*r-2,r-1);
    }
  }
  function fires(c,t,night) {
    for (const [x,y,r,height] of hearths) {
      const pulse=.76+.17*sin(t*7.3+x)+.07*sin(t*15.8);
      light(c,warmth,x,y-8,r*1.1,(night ? .83:.41)*pulse);
      for(let i=0;i<7;i++) {
        const f=frac(t*(.91+.22*sin(i*5))+i/7);
        const dx=pixel((i%3-1)*7+sin(f*8+t+i)*3);
        const dy=round(f*height);
        c.fillStyle=f<.26?'#fff088':f<.58?'#ffb128':'#f16319';
        c.globalAlpha=.92*(1-f*f);
        c.fillRect(x+dx-2,y-dy,4,6);
        c.fillRect(x+dx,y-dy-3,2,3);
      }
      for(let i=0;i<9;i++) {
        const f=frac(t*(.58+.14*sin(i))+i*.617);
        const dx=pixel(8*sin(t*2.9+i)+12*f*cos(i*4.3)+f*f*9);
        const dy=pixel(f*height*(x>1100?1.22:2.65));
        c.globalAlpha=(1-f*f)*.95;
        c.fillStyle=i%3?'#ffac31':'#fffaae';
        c.fillRect(x+dx,y-round(height*.48)-dy,2,i%2?4:2);
      }
    }
    candles.forEach(([x,y],i)=>{
      const f=sin(8*t+i*4.6);
      light(c,warmth,x,y,36,(night ? .76:.31)+f*.12);
      c.fillStyle='#ffde8a'; c.globalAlpha=.93;
      c.fillRect(x-1,y-2+round(f*2),2,6);
    });
    lanterns.forEach(([x,y,r],i)=>{
      const f=.75+.12*sin(t*5+i*3.23)+.08*sin(t*12.1+i)+.05*sin(t*2.4+i*.9);
      light(c,warmth,x,y,r,(night ? .83:.32)*f);
      c.fillStyle='#fff5a4'; c.globalAlpha=f*.89;
      c.fillRect(x-2,y-1,3,3+(i>2?round(f*4):0));
    });
    if(night)windows.forEach(([x,y,r],i)=>light(c,warmth,x,y,r,.36+.035*sin(t*3.7+i)));
  }
  function breeze(c,t,night) {
    leaves.forEach(([x,y,dx,dy,duration],i)=>{
      const f=frac(t/duration+i*.619)*2.2;
      if(f>=1)return;
      const u=pixel(x+dx*f+sin(12*f+i)*20),v=pixel(y+dy*f+cos(f*16)*9);
      c.globalAlpha=Math.min(1,sin(f*PI)*3)*(night ? .31:.78);
      c.fillStyle=i%2?'#668331':'#92a34a'; c.fillRect(u-2,v+2,6,2);
      c.fillStyle=i%2?'#b1c94f':'#d6b35c';
      if(cos(22*f)>0)c.fillRect(u,v,6,2);
      else c.fillRect(u-2,v,4,2);
    });
    if(!night)return;
    insects.forEach(([x,y],i)=>{
      const pulse=Math.pow(Math.max(0,sin(t*(1.2+(i%4)*.38)+i*4.8)),1.4);
      if(pulse<.03)return;
      const px=pixel(x+sin(t*.86+i)*17+5*sin(t*2.2)),py=pixel(y+cos(t*1.12+i)*9+4*sin(t*.33+i));
      light(c,spark,px,py,14,.66*pulse);
      c.globalAlpha=pulse; c.fillStyle='#f8ff92'; c.fillRect(px-1,py-1,3,3);
    });
  }
  return function drawPlazaAir(ctx,t,night,reduced) {
    if(!warmth)glows();
    if(night&&!nightMap)dusk();
    t=reduced?1.8:floor((t||0)*15)/15;
    ctx.save();
    ctx.imageSmoothingEnabled=false;
    ctx.globalAlpha=1;
    if(night) {
      ctx.globalCompositeOperation='multiply';
      ctx.drawImage(nightMap,0,0,1672,941);
      ctx.globalCompositeOperation='screen';
      ctx.globalAlpha=.48;
      ctx.drawImage(tint,0,0,1672,941);
    }
    ctx.globalCompositeOperation='source-over';
    water(ctx,t,night);
    smoke(ctx,t,night);
    fires(ctx,t,night);
    if(!reduced)breeze(ctx,t,night);
    ctx.restore();
  };
})();
