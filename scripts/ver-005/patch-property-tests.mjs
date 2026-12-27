// Adapt the inherited fixtures only in the 005 build. The 004 contracts and
// their tests still use packed property IDs. Check each anchor for drift.
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'

export function patchPropertyTests(root) {
  function edit(file,changes) {
    const path=join(root,'contracts/ver-004/test',file+'.t.sol')
    let source=readFileSync(path,'utf8')
    for(const [from,to,n=1] of changes) {
      if(source.split(from).length!==n+1)throw Error('Review property fixture '+file+' near '+from)
      source=source.replaceAll(from,()=>to)
    }
    writeFileSync(path,source)
  }

  // Being first in the collection is independent of the rolled climate.
  for(const suite of ['assets/ConditionalTalents','genesis/CharacterRights']){
    edit(suite,[['home.equip(AssetRegistry.Kind.Farm, region);',
      'assert(game.farms().designOf(0) == region);\n        home.equip(AssetRegistry.Kind.Farm, 0);']])
  }
  edit('genesis/CharacterRights',[
    ['draw.usePlanting(ALICE, region,','draw.usePlanting(ALICE, 0,'],
    ['draw.resolvePlanting(ALICE, region,','draw.resolvePlanting(ALICE, 0,'],
    ['farm == region','farm == 0']
  ])
  edit('farming/Homestead',[
    ['home.issueProperty(ALICE, HOUSE, 3);','uint256 token = home.issueProperty(ALICE, HOUSE, 3);\n        assert(token == 13 && houses.designOf(token) == 3);'],
    ['home.equip(HOUSE, 3);','home.equip(HOUSE, token);'],
    ['houses.safeTransferFrom(ALICE, BOB, 3);','houses.safeTransferFrom(ALICE, BOB, token);'],
    ['home.issueProperty(ALICE, FARM, 3);\n        uint256 copy', 'uint256 first = home.issueProperty(ALICE, FARM, 3);\n        uint256 copy'],
    ['assert(copy == (1 << 32) + 3);','assert(first == 13 && copy == 14 && farms.designOf(first) == 3 && farms.designOf(copy) == 3);'],
    ['home.issueProperty(ALICE, FARM, 3);\n        vm.startPrank(ALICE);','uint256 first = home.issueProperty(ALICE, FARM, 3);\n        vm.startPrank(ALICE);'],
    ['home.equip(FARM, 3);','home.equip(FARM, first);',3],
    ['farms.safeTransferFrom(ALICE, BOB, 3);','farms.safeTransferFrom(ALICE, BOB, first);'],
    ['home.plantedOn(3)','home.plantedOn(first)'],
    ['home.equip(FARM, 2);','home.equip(FARM, 1);',2],
    ['home.harvests(BOB, 2) == 1 && home.harvests(ALICE, 2) == 1 && home.harvests(ALICE, 1) == 0',
     'home.harvests(BOB, 1) == 1 && home.harvests(ALICE, 1) == 1 && home.harvests(ALICE, 2) == 0']
  ])

  // FarmScenario draws Plains, Highlands, Coast in that order.
  edit('farming/Estates',[
    ['transferFrom(BOB, ALICE, 2)','transferFrom(BOB, ALICE, 1)'],
    ['transferFrom(CAROL, ALICE, 1)','transferFrom(CAROL, ALICE, 2)']
  ])
  edit('wildlife/MultiFarmPets',[
    ['safeTransferFrom(BOB, ALICE, 2)','safeTransferFrom(BOB, ALICE, 1)'],
    ['addFarm(2)','addFarm(1)'],['select(2)','select(1)',4],
    ['camp.atFarm(2,','camp.atFarm(1,'],['camp.petFarm(pet) == 2','camp.petFarm(pet) == 1']
  ])
  edit('wildlife/Repair',[
    ['safeTransferFrom(CAROL, ALICE, 1)','safeTransferFrom(CAROL, ALICE, 2)'],
    ['home.equip(AssetRegistry.Kind.Farm, 1)','home.equip(AssetRegistry.Kind.Farm, 2)'],
    ['gate.repairedFarm(1) && !gate.repairedFarm(2)','gate.repairedFarm(2) && !gate.repairedFarm(1)']
  ])
  edit('ranch/Feeder',[
    ['safeTransferFrom(BOB, ALICE, 2)','safeTransferFrom(BOB, ALICE, 1)'],
    ['home.equip(AssetRegistry.Kind.Farm, 2)','home.equip(AssetRegistry.Kind.Farm, 1)']
  ])
  edit('ranch/MultiPens',[['1 << 32','1',3]])
  edit('economy/MarketAssets',[
    ['uint256 other = 1 << 32;','uint256 other = home.farmKey(don);\n        assert(other == 3 && farms.designOf(other) == 0);'],
    ['home.farmKey(BOB) == 2','home.farmKey(BOB) == 1']
  ])

  // Distribution, reservations and limits are still keyed by design.
  edit('genesis/Genesis',[['houses.ownerOf(2) == ALICE','houses.ownerOf(0) == ALICE && houses.designOf(0) == 2']])
  edit('genesis/Editions',[
    ['copy != a && uint32(copy) == a','copy == 4 && home.farms().designOf(copy) == a && home.farms().serialOf(copy) == 1']
  ])
  edit('genesis/DrawRelayGas',[
    ['uint256(uint32(house))','uint256(game.houses().designOf(house))'],
    ['uint32(id) != 0','game.farms().designOf(id) != 0']
  ])
  edit('assets/Collections',[
    ['home.issueProperty(ALICE, HOUSE, 202);','uint256 first = home.issueProperty(ALICE, HOUSE, 202);\n        assert(first == 3 && home.houses().designOf(first) == 202);'],
    ['home.issueProperty(ALICE, HOUSE, 203);','uint256 next = home.issueProperty(ALICE, HOUSE, 203);\n        assert(next == 204 && home.houses().designOf(next) == 203);'],
    ['home.houses().traits(202)','home.houses().traits(first)'],
    ['home.houses().traits(203)','home.houses().traits(next)']
  ])
  edit('assets/OfficialInventory',[
    ['home.houses().ownerOf(2) == address(shop)','home.houses().ownerOf(0) == address(shop) && home.houses().designOf(0) == 2'],
    ['ctrl.mintStock(FARM, 1, 2) == ((i << 32) | 2)','ctrl.mintStock(FARM, 1, 2) == i && home.farms().designOf(i) == 2']
  ])
  edit('assets/TreasuryExits',[['next == (1 << 32) + first','next == 1 + first']])
  edit('economy/WishingPool',[['1 << 32','1',3]])
  edit('economy/Decor',[
    ['villa == 1 && tree == 2','villa == 0 && tree == 1 && game.houses().designOf(villa) == 1 && game.houses().designOf(tree) == 2'],
    ['second == 1 << 32','second == 1 && game.houses().designOf(second) == 0']
  ])
  edit('economy/Economy',[
    ['game.houses().ownerOf((11 << 32) | 1) == target','game.houses().ownerOf(14) == target && game.houses().designOf(14) == 1 && game.houses().serialOf(14) == 11'],
    ['shop.sell(h, 1 << 32,','shop.sell(h, 1,'],
    ['game.farms().ownerOf(id) == ALICE','game.farms().ownerOf(0) == ALICE && game.farms().designOf(0) == id'],
    ['game.farms().traits(id).bonuses','game.farms().traits(0).bonuses',2],
    ['game.farms().ownerOf((1 << 32) | id) == address(shop)','game.farms().ownerOf(1) == address(shop) && game.farms().designOf(1) == id']
  ])

  const house=(id,who,design=2)=>'game.houses().ownerOf('+id+') == '+who+' && game.houses().designOf('+id+') == '+design
  edit('genesis/PaidDraw',[
    ['!game.houses().ownedBy(ALICE, 2)','game.houses().ownerOf(0) == ALICE && game.houses().designOf(0) != 2'],
    ['game.houses().ownerOf(2) == ALICE);\n        assert(draw.starterLeft',house(1,'ALICE')+');\n        assert(draw.starterLeft'],
    ['game.houses().ownerOf(2) == ALICE',house(0,'ALICE'),2],
    ['game.houses().ownerOf((1 << 32) | 2) == BOB',house(2,'BOB')],
    ['game.houses().ownerOf((2 << 32) | 2) == ALICE);\n        assert(reg.drawPrize',house(3,'ALICE')+');\n        assert(reg.drawPrize'],
    ['game.houses().ownerOf((2 << 32) | 2) == ALICE',house(2,'ALICE')],
    ['game.houses().ownerOf(1) == BOB',house(3,'BOB',1)],
    ['game.farms().ownerOf(12 << 32)','game.farms().ownerOf(12)'],
    ['mailCount(ALICE, 2)','mailCount(ALICE, 0)',2],['mailAt(ALICE, 2, 0)','mailAt(ALICE, 0, 0)'],
    ['safeTransferFrom(ALICE, address(vault), 2)','safeTransferFrom(ALICE, address(vault), 0)'],
    ...['ALICE','address(0)','BOB'].map(w=>['withdraw721(houses, '+w+', 2)','withdraw721(houses, '+w+', 0)']),
    ['game.houses().ownerOf(2) == BOB);',house(0,'BOB')+');']
  ])
}
