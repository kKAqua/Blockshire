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

  // Inspect the same inline JSON as a wallet. Equipment belongs to the
  // current owner, while the route and planted beds belong to the token.
  function metadataChecks(name,base) {
    return [`contract ${name}Test is ${base} {`,
      `import {InteractionChecks} from "../assets/InteractionMetadata.t.sol";\n\ncontract ${name}Test is ${base}, InteractionChecks {`]
  }
  edit('economy/MarketAssets',[
    metadataChecks('MarketAssets','MarketScenario'),
    ['uint256 other = 1 << 32;','uint256 other = home.farmKey(don);\n        assert(other == 3 && farms.designOf(other) == 0);'],
    ['home.farmKey(BOB) == 2','home.farmKey(BOB) == 1'],
    ['assert(repaired != sown);',`assert(repaired != sown);
        string memory beforeSale = _decode(farms.tokenURI(0));
        _label(beforeSale, "Equipped", "Yes");
        _label(beforeSale, "Route", "Repaired");
        _number(beforeSale, "Plot 1 Crop ID", 4000);
        uint256 revision = home.farmRevision(0);`],
    ['assert(farms.ownerOf(0) == BOB && sown == keccak256(bytes(farms.tokenURI(0))));',
      `assert(farms.ownerOf(0) == BOB && home.farmKey(BOB) == 1);
        string memory afterSale = _decode(farms.tokenURI(0));
        _label(afterSale, "Token ID", "0");
        _label(afterSale, "Equipped", "No");
        _label(afterSale, "Route", "Repaired");
        _number(afterSale, "Farm Revision", revision);
        _number(afterSale, "Occupied Plots", 1);
        _number(afterSale, "Plot 1 Crop ID", 4000);`]
  ])

  // Distribution, reservations and limits are still keyed by design.
  edit('genesis/Genesis',[['houses.ownerOf(2) == ALICE','houses.ownerOf(0) == ALICE && houses.designOf(0) == 2']])
  edit('genesis/Editions',[
    ['copy != a && uint32(copy) == a','copy == 4 && home.farms().designOf(copy) == a && home.farms().serialOf(copy) == 1']
  ])
  edit('genesis/DrawRelayGas',[
    ['uint256(uint32(house))','uint256(game.houses().designOf(house))'],
    // The 26 paid mints continue at 13 after the 13 starter sets.
    ['assert(state == 4);','assert(state == 4 && id == 12 + i);'],
    ['uint32(id) != 0','game.farms().designOf(id) != 0']
  ])
  // Fail with the exact delivery stage if a capped receiver or starter call is deferred.
  // Keep the wrapper gas limits, callback order and all existing wardrobe assertions.
  edit('genesis/DrawRelayGas',[
    ['assert(game.status(account, Genesis.Category(category)) == Genesis.State.Minted);',
     'require(game.status(account, Genesis.Category(category)) == Genesis.State.Minted, "starter mint deferred");'],
    ['assert(game.characters().ownerOf(character) == account && wardrobe.issued(character));',
     'require(game.characters().ownerOf(character) == account && wardrobe.issued(character), "starter wardrobe");'],
    ['assert(game.houses().ownerOf(house) == account && furniture.issued(house));',
     'require(game.houses().ownerOf(house) == account && furniture.issued(house), "starter furniture");'],
    ['assert(game.farms().ownerOf(farm) == account && home.farmKey(account) == farm);',
     'require(game.farms().ownerOf(farm) == account && home.farmKey(account) == farm, "starter farm equip");'],
    ['assert(home.farmRoster().houseOf(account, farm) == house && furniture.hasBed(house));',
     'require(home.farmRoster().houseOf(account, farm) == house && furniture.hasBed(house), "starter house binding");'],
    ['(bool active,uint256 hero,,,bool housed,bool managed) = home.equipped(account);',
     `(bool active,uint256 hero,uint256 houseDesign,uint256 farmDesign,bool housed,bool managed) = home.equipped(account);
        assert(house == (start - 1) / 3 && farm == house);
        assert(houseDesign == game.houses().designOf(house) && farmDesign == game.farms().designOf(farm));`]
  ])
  edit('assets/Collections',[
    metadataChecks('Collections','FarmScenario'),
    ['home.issueProperty(ALICE, HOUSE, 202);','uint256 first = home.issueProperty(ALICE, HOUSE, 202);\n        assert(first == 3 && home.houses().designOf(first) == 202);'],
    ['home.issueProperty(ALICE, HOUSE, 203);','uint256 next = home.issueProperty(ALICE, HOUSE, 203);\n        assert(next == 204 && home.houses().designOf(next) == 203);'],
    ['home.houses().traits(202)','home.houses().traits(first)'],
    ['home.houses().traits(203)','home.houses().traits(next)'],
    // The optional directory changes only external_url. ERC-721 references
    // use decimal IDs and ERC-1155 references use padded hexadecimal IDs.
    ['home.farms().tokenURI(0), "ipfs://root/'+'0'.repeat(64)+'.json"',
      'logsVm.parseJsonString(_decode(home.farms().tokenURI(0)), ".external_url"), "ipfs://root/0.json"'],
    ['game.setBaseURI(address(home.items()), "ipfs://items/");',`string memory beforeItem = home.items().uri(7000);
        game.setBaseURI(address(home.items()), "ipfs://items/");`],
    ['home.items().uri(7000),','logsVm.parseJsonString(_decode(home.items().uri(7000)), ".external_url"),'],
    ['assert(_eq(home.farms().tokenURI(0), beforeURI));',`assert(_eq(home.farms().tokenURI(0), beforeURI));
        game.setBaseURI(address(home.items()), "");
        assert(_eq(home.items().uri(7000), beforeItem));`]
  ])
  edit('assets/OfficialInventory',[
    ['home.houses().ownerOf(2) == address(shop)','home.houses().ownerOf(0) == address(shop) && home.houses().designOf(0) == 2'],
    ['ctrl.mintStock(FARM, 1, 2) == ((i << 32) | 2)','ctrl.mintStock(FARM, 1, 2) == i && home.farms().designOf(i) == 2']
  ])
  edit('assets/TreasuryExits',[
    ['testSparseSerialWishCannotBeWithdrawnOrDoubleListed','testSecondFarmWishCannotBeWithdrawnOrDoubleListed'],
    ['next == (1 << 32) + first','first == 0 && next == 1 && farms.designOf(first) == 2']
  ])
  // The bounded callback may leave a furnished house awaiting claim. Match
  // the exact wish and token before claiming it, even with two FIFO winners.
  edit('economy/WishingPool',[
    ['1 << 32','1',3],
    ['interface WishVM {',`import {ERC1155Holder} from "@openzeppelin/contracts/token/ERC1155/utils/ERC1155Holder.sol";

interface WishVM {`],
    ['contract WishRecipient {','contract WishRecipient is ERC1155Holder {'],
    ['receiver.enable();',`vm.expectRevert();
        well.claim(id);
        assert(well.assigned(actors, 0) == 1 && home.characters().ownerOf(0) == address(well));
        receiver.enable();`],
    ['assert(home.characters().ownerOf(0) == address(receiver) && well.assigned(actors, 0) == 0);',
      `assert(home.characters().ownerOf(0) == address(receiver) && well.assigned(actors, 0) == 0);
        assert(well.wardrobe().worn(address(receiver), 3) == 1);`],
    ['function _house() private {',`function _receiveHouse(uint256 id, address player, uint256 token) private {
        (address winner,, uint8 state, address asset, uint256 serial,) = well.wishes(id);
        assert(winner == player && asset == houses && serial == token);
        if (state == 2) {
            assert(well.assigned(houses, token) == 1 && home.houses().ownerOf(token) == address(well));
            well.claim(id);
        } else assert(state == 3);
        assert(home.houses().ownerOf(token) == player && well.assigned(houses, token) == 0);
        uint256 copies = home.houses().balanceOf(player);
        assert(well.furniture().worn(player, 1001) == copies && well.furniture().worn(player, 1002) == copies);
    }

    function _house() private {`],
    ['source.deliver(game, FLAG | first, 1e17);',`source.deliver(game, FLAG | first, 1e17);
        assert(well.resolved() == second);
        _receiveHouse(first, ALICE, 0);
        if (well.assigned(actors, 0) == 1) well.claim(second);`],
    ...[
      ['assert(home.houses().balanceOf(ALICE) == 1);','ALICE',0],
      ['assert(home.houses().ownerOf(1) == address(shop)','ALICE',0],
      ['assert(home.houses().balanceOf(BOB) == 1);','BOB',0],
      ['policy.setSpeed(5, 0);','ALICE',0],
      ['assert(well.monthlyTotal(1) == 1 && well.monthlyTotal(2) == 1);','ALICE',1],
      ['id = _submit(ALICE, 5);','ALICE',0],
      ['assert(well.monthlyUsage(1, ALICE) == 2','ALICE',1]
    ].map(([next,player,token])=>{
      const callback='source.deliver(game, FLAG | id, 0);\n        '
      return [callback+next,callback+`_receiveHouse(id, ${player}, ${token});\n        `+next]
    })
  ])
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
