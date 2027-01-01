// A single inventory supplies both the grouped settings and keyboard search.
// Each action opens the existing validated editor. Never create a call from search input.
export const categories = [
  ['时间与激活','time','游戏速度、免费播种、激活费用'],
  ['种植与灌溉','sprout','农场装配、作物生长、缺水、农田开拓、水井'],
  ['养殖与喂食','layers','自动喂食槽、照料、耗水、牧栏解锁'],
  ['宠物与秘境','star','个体生成、装配、跟随、侦察与驯服'],
  ['天气与产量','sprout','四季天气、地形、增减产与死亡率'],
  ['道具与合成','box','耐久、取水、加速、原料配方'],
  ['市场与任务','shop','许愿池、交易费、商城、回购、NPC 与委托'],
]
const bands = [
  ['speed','starterCounts'],
  ['wellRecovery','cropCare'],
  ['feederPrice','troughRule','disposalRule','animalCare'],
  ['equipLimit','petTuning','repairPrice','scoutCooldown','encounterRate'],
  ['productionRates','weights'],
  ['actionWear'],
  ['FEE_BPS','wishLimits','questScale','questTerms'],
]
const synonyms = {
  speed:'时间 时钟 倍速 一天 昼夜',starterCounts:'激活 人物 首次装配 新手 免费播种 次数 平原 海岸 高地',
  feederPrice:'储粮 价格 解锁费用 共享 自动喂食槽价格',animalCare:'自动喂食槽 喂食槽容量 喂食槽上限 食物 粮食 喂食间隔 餐数 容量 共享 储粮上限 停产 死亡时限',
  petTuning:'个体 潜力 色彩 颜色 变异 闪光 性别 性格 体型 叠加上限 跟随 Gender Color Mutation Shimmer',
  equipLimit:'装配 宠物上限 上阵 栏位 数量 配额 Camp equip slots',
  maxLifespan:'极限寿命 生命期限 Maximum Lifespan 游戏刻',
  cropCare:'浇水间隔 枯萎 生长',repairPrice:'桥 船 码头 修理 修桥 修船 通行费',
  scoutCooldown:'Scout 探索',encounterRate:'出现概率 刷新率 怪物',
  weights:'气候 春夏秋冬 雪地',FEE_BPS:'交易费 手续费 市场费率',
  wishLimits:'广场 许愿池 次数 每月 月度 福利预算 份数 额度 奖池 捐赠 金库 Wishing Pool',
  questTerms:'NPC 任务 酒馆 每日请求',questScale:'NPC 任务 酒馆 奖励',
}
export function bandOf(rule) {
  if (rule.getter==='maxLifespan') return rule.params[0]<5000 ? 1 : 2
  if (rule.getter==='expansion') return rule.params[0]?2:1
  const index=bands.findIndex(list=>list.includes(rule.getter))
  if(index<0) throw Error('参数尚未归类 '+rule.id)
  return index
}
const action=(label,act,v='',tags='')=>({label,act,v:String(v),tags})
const route=(label,v,tags)=>action(label,'route',v,tags)
const assetWords=r=>[r.name,r.zh,r.category,r.collection,'#'+r.id,'第'+r.g+'代',r.studioName].join(' ')
export function directory(scope,rules) {
  const {s}=scope
  const rows=[]
  const add=(group,name,note,actions,tags='')=>rows.push({group,name,note,actions,tags})
  const types=s.rows.filter(r=>r.g===1)
  const byId=new Map(types.filter(r=>r.c>=4).map(r=>[Number(r.id),r]))
  if(s.farmLimits)add(1,'农场装配上限','每位玩家 '+s.farmLimits[0]+' 个 · 同款 '+s.farmLimits[1]+' 个',[
    action(scope.live&&s.owners.Homestead!==s.account?'查看':'调整','farmLimits','','FarmRoster.setLimits 同种 同款 同类型 栏位 多农场'),
    action('地图配置','farmMap','','新增农场 地标 名称 气候 火山 Editor Studio'),
  ])
  for(const {x,text,allowed} of rules) {
    if(scope.live?.contracts?.UnlockCatalog&&x.id==='repairPrice')continue
    const group=bandOf(x)
    const care=x.getter==='animalCare'||x.getter==='cropCare'
    const lifespan=x.getter==='maxLifespan'
    const r=lifespan?byId.get(x.params[0]):care?byId.get((group===2?5000:3000)+x.params[0]):null
    const area=x.getter==='weights'?x.group.split(' · ')[1]+' · ':''
    const name=r?r.zh+(lifespan&&group===2?'领养券':'')+' #'+r.id:area+x.title
    const actions=[action(care?'照料':allowed?'调整':'查看','worldEdit',x.id+(r?'|'+r.key:''),
      [x.title,x.group,x.id,x.method,x.target,synonyms[x.getter],...x.fields.map(f=>f.name)].join(' '))]
    if(x.id==='equipLimit'||x.id==='petTuning')actions.push(action('同步到 Editor','sendLimit','','装配试算'))
    if(x.id==='wishLimits')actions.push(action('同步到 Editor','sendWish','','许愿试算'),route('补充库存','store','金库 许愿池 官方投放 入库 mintStock'))
    if(care && r) actions.push(action('生产','farmEdit',r.key,'生长 周期 基础产量 价格 成本 气候 地形 耗水 投喂 食材 数量 '+(group===2?'setBreedRule':'setCropRule')))
    if(x.getter==='cropCare'&&r&&s.regrowth)actions.push(action('采收与再生','regrowth',r.key,'多次收获 上限 再生周期 FarmRoster.setRegrowth'))
    add(group,name,text,actions,r?assetWords(r):'')
  }
  if(s.starterWeights)add(0,'Genesis 抽卡',s.batch?.open?'第 '+s.batch.id+' 批 · '+s.batch.price+' '+s.batch.currency+' / 抽':'付费抽卡未开放',[
    action('发行管理','drawSettings','','首抽 权重 付费 SEED USDC 供应量 批次 许愿池 openBatch closeBatch PaidDraw.setWeights')])
  if(s.renameFee!=null)add(0,'人物改名费用',s.renameFee?s.renameFee+' SEED':'已关闭付费改名',[
    action(scope.live&&s.owners.Genesis!==s.account?'查看':'调整','renameFee','','公告牌 付费改名 姓名 Name Status PaidDraw.setRenameFee')])
  const price=Number(s.quotes?.USDC??0)/1e6
  add(0,'USDC 激活单价',price?price+' USDC':'已关闭',[
    action(scope.live&&s.owners.Genesis!==s.account?'只读':'调整','quote','USDC','Genesis.setPrice 激活费')])
  for(const r of types) {
    const id=Number(r.id)
    if(r.c===3) {
      const pet=s.petRules[r.variant], spawn=s.spawnRules[r.variant]
      const code='M'+String(r.variant).padStart(3,'0')
      add(3,r.zh+' · '+code,(spawn.enabled?'权重 '+spawn.weight:'已暂停')+' · 驯服率 '+pet.chance/100+'% · 最多 '+spawn.maxFeeds+' 餐',[
        action('侦察','spawnRule',r.key,'最大投喂次数 条件 收获 时段 权重 天气 季节 成熟 雨后 开放 setSpawnRule'),
        action('颜色','palette',r.key,'色板 颜色概率 Color setPalette'),
        action('基础天赋','talent',r.key,'加成类型 基础值 Base Value Talent'),
        action('驯服','petRule',r.key,'来访期限 概率 回收 配方 食物 食材 投喂 setPetRule'),
        action('试算','petLab',r.variant,'本机 Editor 模拟 遭遇草稿'),
      ],assetWords(r))
    }
    if(r.collection==='Items') {
      const controls=[]
      if(id>=7000&&id<=7002) controls.push(action('效果','itemEdit','setEffectBps|'+r.key,'施肥 首浇 加速 缩短 基点'))
      if(id===7002||id===7003) controls.push(action('取水','itemEdit','setFill|'+r.key,'容量 水井 满装 比例'))
      if(s.durability[id]) controls.push(action('耐久','itemEdit','setDurability|'+r.key,'上限 损耗'))
      if(id===7000||id===7001) controls.push(action('配方','recipeList',r.key,'合成 原料'))
      if(controls.length) add(5,r.zh+' #'+id,s.durability[id]?'耐久 '+s.durability[id]+' 点':'消耗品',controls,assetWords(r))
    }
    if(r.c===5||r.c===7) add(5,r.zh+' #'+id,(r.c===5?'饲料':'肥料')+' · '+(s.materialCost[id]?s.materialCost[id]+' 份原料':'已关闭'),
      [action('配方','itemEdit','setMaterialCost|'+r.key,'合成 配方成本')],assetWords(r))
  }
  add(6,'官方商城','售价、回购、上架与销毁',[route('管理','store','库存'),action('分类预算','budget','5','setBudgetChecked 每日回购预算')])
  add(6,'玩家信箱','链下同步与玩家发信间隔',[
    route('管理','npcs','定向邮件 通知 冷却 官方 玩家 Mailbox Friends')])
  add(6,'NPC 与任务','服务、类别、全服和单钱包限额',[route('管理','npcs','新增 移除 编辑'),action('奖励预算','questBudget','','setBudgets 委托')])
  return rows
}
export function searchable(scope,rows) {
  const {s}=scope
  const items=[...rows]
  const add=(name,note,actions,tags='')=>items.push({name,note,actions,tags})
  if(scope.live)add('解锁管理','农场设施、区域与功能',[
    action('管理','unlockManager','','UnlockCatalog 付费解锁 免费授予 新增区域 价格 停售 玩家农场解锁 Homestead.grantUnlock 一键开满 全解锁 开地 开垦 农田 地块 钱包 牧场 牧栏 喂食槽 修桥 修船'),
  ])
  add('发行与世代','系列管理',[action('世代与容量','edition','','setGeneration setDesignCapacity 款式上限'),action('新增款式','register','','登记 发行 注册')])
  if(!scope.live||s.fiscal?.village?.vitality)add('人物状态','体力、饱腹、睡眠与进食',
    [action('人物状态','vitality','','体力 饱腹 睡眠 进食 疲劳 饥饿 工具减损 餐点 小屋 自然消耗下限 离线 每小时 衰减 耐力 清醒消耗 熬夜 空腹 睡眠恢复 饱腹度 疲劳度 作息 进食周期 休息周期 连续睡眠 stamina awake drain satiety sleep routine food offline decay setVitalityRules')])
  if(!scope.live||s.fiscal?.village?.demandRules)add('村庄委托与补池','库存缓冲、成交量与日结复核',
    [action('查看门槛','demandPreview','','村庄订单 新单 补池 预警 库存缓冲 成交量 需求试算 setDemandRules')])
  if(!scope.live||s.fiscal?.village?.menu)add('酒馆付费菜单','配方、限时效果、餐费与销量',
    [action('餐点设置','menuPreview','','付费菜单 小麦面包 煎蛋 牛奶面包 莓果派 草莓派 盛宴 即时恢复 加价 营业额 毛利 销量 bread omelette milk bun berry pie feast setMeal')])
  if(!scope.live||s.fiscal?.village?.beer)add('小麦啤酒 #6100','酒馆酿造、饮用与统计',
    [action('酿造参数','beer','','小麦 酒馆 配方 冷却 恢复 交易 Wheat Beer brew setBeerRules')])
  add('天赋','生效加成',[action('种族天赋','race',0,'editRaceChecked'),route('款式天赋','talents','editDesignChecked')])
  add('元数据','展示与导出',[route('系列目录','metadata','BaseURI 元数据 URI'),action('批量导出','batch','','JSON')])
  add('游戏会话','系统',[route('管理','sessions','自动签名 临时密钥 授权 撤销 时限 额度 Gas 代付 session key setPolicy')])
  add('轮次与部署','系统',[route('轮次控制','policy','暂停 恢复 模块 setPaused'),route('初始配置','genesis','Genesis 部署 草稿 导入 导出 种族 气候'),route('机制预设','presets','建议')])
  add('资金与记录','系统',[route('资金金库','treasury','转出 提款 提取 流水 ERC721 ERC1155 SEED withdraw withdraw721 withdraw1155'),route('操作记录','history','变更 历史')])
  for(const npc of s.npcs||[]) add(npc.name,'NPC #'+npc.id,[action('编辑','npc',npc.id,'editNpc 任务 权限 服务')],npc.art)
  for(const r of s.rows) {
    const actions=[action('详情','linkedAsset',r.key,'属性 Studio'),action('定价','price',r.key,'setPriceChecked 售价 回购 日限量 预算'),
      action('库存','stock',r.key,'mintStock 上架 下架 铸入 在售 listChecked '+([5,7].includes(r.c)?'销毁 burnProduce':'')),
      action('发行','issue',r.key,'铸造 供应量 上限 '+(r.g>1?'配方 触发条件 configureChecked 冻结':'')),
      action('单件图片','imageUri',r.key,'图片地址 Token ID setImageURI 元数据')]
    if(r.c===6&&r.g===1&&s.animalTerms)actions.push(action('活体收购','animalTerms',r.key,'动物收购 牧场 回购 健康 饥饿 停产 濒死 每日限量 日预算 setAnimalTerms'))
    if(r.c<4)actions.push(action('天赋','talent',r.key,'加成 editDesignChecked '+(scope.effects||[]).join(' ')))
    if(r.c===2&&r.g>1&&s.farmLimits)actions.push(action('地图名称','nameFarm',r.key,'FarmRoster.nameFarm '+(r.mapName||'')))
    add(r.zh+' #'+r.id,r.collection+' · '+(r.g===1?'Genesis':'第 '+r.g+' 代'),actions,assetWords(r))
  }
  return items
}
const normalize=v=>String(v).normalize('NFKC').toLowerCase()
export function search(items,input) {
  const words=normalize(input).trim().split(/\s+/).filter(Boolean)
  const result=[]
  for(const item of items) {
    const name=normalize(item.name)
    const group=categories[item.group]?.[0]||''
    const common=normalize([name,group,item.tags].join(' '))
    const controls=item.actions.filter(a=>{
      const corpus=common+' '+normalize([a.label,a.tags,a.v.includes('|')?a.v.split('|')[0]:''].join(' '))
      return words.every(w=>corpus.includes(w))
    })
    if(!controls.length)continue
    const score=words.reduce((sum,w)=>sum+(name.includes(w)?5:controls.some(a=>normalize(a.label).includes(w))?3:common.includes(w)?1:0),0)
    result.push({...item,actions:controls,score})
  }
  return result.sort((a,b)=>b.score-a.score)
}
export function renderRows(scope,rows) {
  const {esc,btn}=scope
  return rows.map(row=>'<div class="setting"><div><b>'+esc(row.name)+'</b><small>'+esc(row.note)+'</small></div><div class="tools">'+
    row.actions.map(a=>btn(a.act,esc(a.label),'mini',a.v)).join('')+'</div></div>').join('')
}
