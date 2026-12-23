// Only discover the round market through the verified SEED contract. A new
// session cannot use the earlier fixed-price store for pooled commodities.
const abi=[
  'function kitchen() view returns(uint16 cap,uint16 wheat,uint16 eggs,uint16 milk)',
  'function lastMealDay() view returns(uint256)',
  'function lastMeals() view returns(uint256)',
  'function seed() view returns(address)',
  'function game() view returns(address)',
  'function goods() view returns(address)',
  'function pools(uint256) view returns(uint128 stock,uint128 reserve)',
  'function quote(uint256,bool,uint128) view returns(uint256 gross,uint256 tax,uint256 total)',
  'function trade(uint256,bool,uint128,uint256,uint256)'
]
const cent=10n**16n
const check=(ok,reason='Market quote changed. Review the trade again.')=>{if(!ok)throw Error(reason)}
export const commodity=id=>id>=4000n&&id<=4015n||id>=6000n&&id<=6010n
export async function bindMonetary(c,a,provider,Contract,digest){
  const blockTag=await provider.getBlockNumber()
  const address=await c.Seed.monetary({blockTag})
  check(/^0x[0-9a-f]{40}$/i.test(address)&&BigInt(address)&&(!a.Monetary||a.Monetary===address),'No linked commodity market.')
  const code=await provider.getCode(address,blockTag)
  check(code&&code!=='0x','No commodity market at the published address.')
  const market=new Contract(address,abi,provider)
  const [seed,game,goods]=await Promise.all([market.seed({blockTag}),market.game({blockTag}),market.goods({blockTag})])
  check(seed===a.Seed&&game===a.Genesis&&goods===a.Farm,'Unexpected commodity market binding.')
  c.Monetary=market
  a.Monetary=address
  return {address,codeHash:digest(code)}
}

export async function curveTerms(ctx,id,buy,qty){
  const {c,provider}=ctx
  const at=provider?.getBlockNumber?{blockTag:await provider.getBlockNumber()}:{}
  const [[stock,reserve],[gross,tax,total]]=await Promise.all([c.Monetary.pools(id,at),c.Monetary.quote(id,buy,qty,at)])
  check(stock>0n&&reserve>0n&&qty>0n&&(!buy||qty<stock),'Not enough pool stock.')
  const denominator=buy?stock-qty:stock+qty
  const principal=(reserve*qty+(buy?denominator-1n:0n))/denominator*cent
  check(gross===principal&&tax>=0n&&tax%cent===0n&&total>0n&&total===(buy?gross+tax:gross-tax))
  const impact=qty*10000n/denominator
  const limit=((total/cent*(buy?102n:98n)+(buy?99n:0n))/100n||1n)*cent
  return {gross,tax,total,impact,limit,deadline:BigInt(Math.floor(Date.now()/1000)+120)}
}

// Keep the recipe and the last service count on the same board snapshot.
// Historical usage must not be inferred from a recipe edited after closing.
export async function readKitchen(market,blockTag){
  const at={blockTag}
  const [recipe,day,meals]=await Promise.all([market.kitchen(at),market.lastMealDay(at),market.lastMeals(at)])
  return {kitchen:Array.from(recipe,Number),lastMealDay:day?Number(day):null,lastMeals:Number(meals)}
}
