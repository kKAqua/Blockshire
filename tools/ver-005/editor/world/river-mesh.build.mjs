// Compile only the BlockShire workshop's outdoor solids and depth rasteriser.
// Preserve the edit handles on mesh groups without publishing the Studio UI.
import {readFileSync} from 'node:fs'
function section(name,begin,end){
 const code=readFileSync(new URL('../../../toolbox/studio/buildings/'+name+'.js',import.meta.url),'utf8')
 const a=begin?code.indexOf(begin):0,b=end?code.indexOf(end,a):code.length
 if(a<0||b<a)throw Error('Check river mesh source '+name)
 return code.slice(a,b)
}
function patch(source,find,replace){
 if(source.split(find).length!==2)throw Error('Review river mesh hook '+find)
 return source.replace(find,()=>replace)
}
export function buildRiverMesh(){
 let core=section('core','const cross=', '  g.item=' )+'  return g\n}\n'+section('core','function projectModel(', '// At azimuth ')
 core=patch(core,'off=k=>explode*lift(k,opt.small)','off=()=>0')
 core=patch(core,'function group(k){kind=k}',`let slot
  function group(k){kind=k}
  function detail(key,fn,...args){
    const prior=slot
    slot=key
    try{return fn(...args)}finally{slot=prior}
  }`)
 core=patch(core,'r,s,kind])','r,s,kind,slot||active?.name])')
 core=patch(core,'n,kind,active?.name])','n,kind,slot||active?.name])')
 core=patch(core,'const g={group,poly','const g={detail,group,poly')
 let heritage=section('heritage')
 // Assign an independent handle as each subassembly is drawn. The inner
 // mesh builders still consume their procedural seeds when a part is hidden.
 for(const [key,names] of Object.entries({
  lanterns:['lantern'],windows:['opening'],chimney:['chimney'],entry:['door'],
  kegs:['tapCask'],terrace:['terrace'],crests:['flag','swag'],kiln:['kiln'],
  tools:['smithyard'],fishing:['fishSign','coiledLine','fishingYard']
 })){
  for(const name of names)
   heritage=patch(heritage,'function '+name+'(',`function ${name}(...args){return g.detail('${key}',${name}Mesh,...args)}
  function ${name}Mesh(`)
 }
 heritage=patch(heritage,'tankard(2,65,D+18,14.8,25.5)',"g.detail('crests',tankard,2,65,D+18,14.8,25.5)")
 heritage=patch(heritage,'const x=W+17\n      cyl',"g.detail('table',()=>{\n      const x=W+17\n      cyl")
 heritage=patch(heritage,'      group(\'frame\')\n    }\n    opening', "      })\n      group('frame')\n    }\n    opening")
 // Broad staggered scales, a lip turned down at both shoulders and a narrow
 // top light. Even small roof pitches read independently at 1:1 zoom.
 heritage=patch(heritage,'small?6.5:8)),span=half/rows,run=small?10:12','small?7.5:10)),span=half/rows,run=small?11:15')
 heritage=patch(heritage,'const t=1.4+rand()*.63','const t=1.85+rand()*.65')
 heritage=patch(heritage,'V(z-.86,b,t-.17),V(z,b-.92,t),V(z,a+.92,t),V(z-.86,a,t-.17)',
    'V(z-1.6,b,t-.32),V(z,b-1.9,t),V(z,a+1.9,t),V(z-1.6,a,t-.32)')
 // Leave the gable timber exposed. The visible faces have independent
 // chamfered shoulders, a broad lower lip and occasional worn ridges.
 heritage=patch(heritage,'const x=span*j,z=x+span+(rand()-.5)*.66','const x=span*j,z=x+span+(rand()-.5)*1.36')
 heritage=patch(heritage,'if(b-a>4&&rand()>.23)','if(b-a>4&&rand()>.68)')
 heritage=patch(heritage,'if(rand()>.35)poly([p(a+dw','if(rand()>.77)poly([p(a+dw')
 heritage=patch(heritage,'Math.ceil((end-start)/7)','Math.ceil((end-start)/9)')
 heritage=patch(heritage,'*v)/11.5','*v)/14')
 heritage=patch(heritage,'const f=[p(a,t,.34),p(b,t,.34),p(b,v,1.8),p(a,v,1.8)]',
  'const lip=Math.min(.14/cols,(b-a)/4),f=[p(a,t,.34),p(b,t,.34),p(b,v-.18/rows,1.6),p(b-lip,v,1.8),p(a+lip,v,1.8),p(a,v-.18/rows,1.6)]')
 heritage=patch(heritage,'for(let k=-2;k<=2;k++)','for(let k=-1;k<=1;k++)')
 heritage=patch(heritage,'const off=.4*k','const off=.56*k')
 let shops=section('shops',null,'function fittedHall(')
 shops=patch(shops,'small?5:6.6','small?6.4:9')
 shops=patch(shops,'&&a%2?4:small?6:8','&&a%2?6:small?9:13')
 shops=patch(shops,'const Q=[v1,v2,v3,v4]',`const shoulder=Math.min(wz*.22,1.75)
       const Q=[v1,v2,V(end-i*1.52,1.2,z2),V(end,1.43,z2-shoulder),V(end,1.43,z+shoulder),V(end-i*1.52,1.2,z)]`)
 shops=patch(shops,'V(end,1.5,z2-.36),V(end,1.5,z+.27)],R()>.57?reflection:c)',
  'V(end,1.5,z2-shoulder),V(end,1.5,z+shoulder)],R()>.81?reflection:c)')
 const stalls=section('stalls'),smith=section('smithyard')
 return [core,shops,heritage,stalls,smith,'export {modelKit,projectModel,shopDetails,shopStructure,heritage,marketStructure,smithyard}'].join('\n')
}
