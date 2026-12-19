// Isolated design preview. One meal, unspent virtual crops and no wallet.
export function rules(bs,id,hero){
  const i=id-1,t=i%5,region=Math.floor(i/5)
  const crop=[0,1,6,15,15,7,8,9,10,10,2,12,13,14,14][i]
  const ingredient=(n,count)=>{
    const {name,image}=bs.get('Farm/1/'+(4000+n))
    return {name,image,count}
  }
  const food=[ingredient(crop,[5,10,15,30,50][t])]
  if(t===4)food.push(ingredient([14,15,10][region],10))
  const ticks=[900,600,450,300,150][t]
  const bonus=['GenesisCharacters/1/'+hero,'Farms/1/'+region]
    .flatMap(key=>bs.talent(key).list)
    .reduce((sum,{name,bps})=>name==='Taming'?sum+Number(bps):sum,0)
  const percent=Math.min(10000,Math.floor([8000,5000,3000,1500,500][t]*(10000+bonus)/10000))/100
  const parts=[[10,50,200,500,2000][t]+'+ harvests',(t+1)+'+ live crop '+(t?'types':'type')]
  if(t>=2)parts.push('06:00–'+['12','10','08'][t-2]+':00')
  if(t===4)parts.push('mature '+food[0].name+' in field','clear today after rain or thunderstorm yesterday')
  return {food,ticks,percent,requirement:parts.join(' · '),tier:['Common','Rare','Epic','Legendary','Mythic'][t]}
}
