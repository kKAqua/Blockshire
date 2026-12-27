// Apply only to the staged Ver. 005 copies of the shared Decor and Wardrobe suites.
// Unchecking the legacy bit no longer removes a piece. Picking it up does.
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'

export function patchDecorTests(root, tests='contracts/ver-004/test') {
  const folder=join(root,tests,'economy')
  patchSuite(join(folder,'Decor.t.sol'),'// Ver. 005 furniture binds on placement.',decor)
  patchSuite(join(folder,'Wardrobe.t.sol'),'// Ver. 005 wearing an item includes it in delivery.',wardrobe)
}

function patchSuite(path,marker,apply) {
  let source=readFileSync(path,'utf8')
  if(source.includes(marker))return
  function edit(test,changes) {
    const start=source.indexOf('    function '+test+'()')
    const end=source.indexOf('\n    }',start)
    if(start<0||end<0)throw Error('Missing fixture '+test)
    let body=source.slice(start,end)
    for(const [from,to] of changes) {
      if(body.split(from).length!==2)throw Error('Unexpected fixture '+test+' near '+from)
      body=body.replace(from,()=>to)
    }
    source=source.slice(0,start)+body+source.slice(end)
  }

  apply(edit)
  writeFileSync(path,source.trimEnd()+'\n'+marker+'\n')
}

function decor(edit) {
  for(const title of ['testAdminTermsStalePriceSoldOutDelistingAndPause',
      'testVillaAndTreehouseStarterBedsRoomBoundsAndFullHouse']){
    edit(title,[['_bind();','_bind();\n        decor.catalog().register(5,255,3,"Nightstand","");']])
  }

  edit('testCabinZeroRealBoundStarterItemsOnlyOwnerMayArrangeAndNoFreeProps',[
    ['props[0] = BED ^ BOUND;\n        decor.arrange(id, props, 1);',`props[0] = BED ^ BOUND;
        decor.arrange(id, props, 1);
        (, uint32[] memory normalized) = decor.layout(id);
        assert(normalized[0] == BED && normalized[1] == CLOSET);`]
  ])

  // Exercise all 64 items both with and without an explicit flag. The buyer
  // must receive the same layout, and can pick up all items before reselling.
  edit('testEveryPublishedDesignCanBindUnbindAndTravelWithTheHouse',[
    ['testEveryPublishedDesignCanBindUnbindAndTravelWithTheHouse',
     'testEveryPublishedDesignAutoBindsTravelsAndCanBePickedUp'],
    ['decor.arrange(0, props, revision);',`decor.arrange(0, props, revision);
        (revision, shown) = decor.layout(0);
        assert(shown.length == 64);
        for (uint256 i; i < 64; ++i) {
            assert(shown[i] == (props[i] | BOUND));
            _copies(BOB, 1001 + i, 1, 1);
        }
        decor.arrange(0, new uint32[](0), revision);`]
  ])

  edit('testIdenticalSkuPerCopyBindingAndFullHouseIdIsolation',[
    ['testIdenticalSkuPerCopyBindingAndFullHouseIdIsolation',
     'testIdenticalSkuPerCopyPickupAndFullHouseIdIsolation'],
    ['_copies(ALICE, 1003, 2, 2);',`_copies(ALICE, 1003, 2, 2);
        (uint256 current, uint32[] memory placed) = decor.layout(first);
        assert(placed[1] == (props[1] | BOUND));
        uint32[] memory remaining = new uint32[](1);
        remaining[0] = props[0];
        decor.arrange(first, remaining, current);
        _copies(ALICE, 1003, 2, 1);`]
  ])

  // Preserve both stale-order assertions. The second listing loses an actual
  // wardrobe from its delivery, independently of the earlier rotation.
  edit('testLayoutAndBindingIndependentlyInvalidateHouseListing',[
    ['testLayoutAndBindingIndependentlyInvalidateHouseListing',
     'testRotationAndPickupIndependentlyInvalidateHouseListing'],
    ['props[1] ^= BOUND;\n        decor.arrange(0, props, 2);',`uint32[] memory bedOnly = new uint32[](1);
        bedOnly[0] = props[0];
        decor.arrange(0, bedOnly, 2);`]
  ])

  edit('testOwnedButStoredFurnitureDoesNotEnableActionsAndUnboundPlacedItemsDo',[
    ['testOwnedButStoredFurnitureDoesNotEnableActionsAndUnboundPlacedItemsDo',
     'testStoredFurnitureDoesNotEnableActionsAndPlacedItemsAutoBind'],
    ['decor.arrange(0, one, 2);',`decor.arrange(0, one, 2);
        (, uint32[] memory placed) = decor.layout(0);
        assert(placed.length == 1 && placed[0] == props[1]);`],
    ['decor.arrange(0, one, 3);',`decor.arrange(0, one, 3);
        (, placed) = decor.layout(0);
        assert(placed.length == 1 && placed[0] == props[0]);`]
  ])
}

function wardrobe(edit) {
  // Out-of-range slots still fail. An obsolete flag for an empty slot is
  // accepted, normalized, and never creates an item.
  edit('testMissingItemsInvalidSlotsAndApprovalsDoNotGrantStylingRights',[
    ['next.headwear = 0;\n        next.bindHeadwear = true;', 'next.headwear = 6;'],
    ['next.bindHeadwear = false;', 'next.headwear = 0;'],
    ['_stock(ALICE, 3, 1, 1);',`_stock(ALICE, 3, 1, 1);
        next.bindHeadwear = true;
        next.bindOutfit = true;
        vm.startPrank(ALICE);
        room.save(0, next, 0);
        vm.stopPrank();
        assert(!room.look(0).bindHeadwear && !room.look(0).bindOutfit);
        _stock(ALICE, 3, 1, 0);`]
  ])

  edit('testTakingOffHeadwearChangesTokenUriWithoutChangingGameplay',[
    ['next.bindHeadwear = true;', 'next.bindHeadwear = false;'],
    ['next.bindHeadwear = false;\n        room.save(0, next, 1);',
     'next.bindHeadwear = true;\n        room.save(0, next, 1);'],
    ['string memory expected = ',`string memory expected = ',{"trait_type":"Included Outfit","value":"Farmer"}'
            ',{"trait_type":"Included Headwear","value":"None"}'
            ',{"trait_type":"Sale Locked","value":"No"}'
            `]
  ])

  edit('testRestylePreservesEachReservationUntilItsSlotChanges',[
    ['room.save(0, next, 1);',`room.save(0, next, 1);
        assert(room.look(0).bindHeadwear && room.look(0).bindOutfit);`],
    ['room.save(0, next, 3);',`room.save(0, next, 3);
        assert(room.look(0).bindHeadwear && !room.look(0).bindOutfit);`]
  ])

  // Alice leaves both pieces on. Bob takes off the outfit and replaces the
  // hat before transferring back. Only the new hat travels on that return.
  edit('testOnlyBoundSlotsFollowTheCharacterAndUnboundSlotsAreCleared',[
    ['testOnlyBoundSlotsFollowTheCharacterAndUnboundSlotsAreCleared',
     'testWornSlotsFollowTheCharacterAndRemovedPiecesStayWithTheSeller'],
    ['_stock(ALICE, 101, 1, 0);\n        _stock(BOB, 101, 0, 0);',
     '_stock(ALICE, 101, 0, 0);\n        _stock(BOB, 101, 1, 1);'],
    ['next.headwear == 0 && !next.bindHeadwear', 'next.headwear == 1 && next.bindHeadwear'],
    ['next.bindOutfit = false;', 'next.outfit = 0;\n        next.bindOutfit = true;'],
    ['next.bindHeadwear = true;', 'next.bindHeadwear = false;'],
    ['_stock(BOB, 102, 0, 0);',`_stock(BOB, 101, 1, 0);
        _stock(ALICE, 101, 0, 0);
        _stock(BOB, 102, 0, 0);`]
  ])

  edit('testWornCopiesCannotBeSpentTwiceEvenInAnOperatorBatch',[
    ['A worn but unbound garment must still have one physical copy.',
     'A clear legacy flag cannot release the worn garment.'],
    ['room.save(0, next, 0);', 'room.save(0, next, 0);\n        assert(room.look(0).bindOutfit);']
  ])

  edit('testChangingAnOutfitCancelsTheQuoteBeforeSettlement',[
    ['next.bindOutfit = false;', 'next.outfit = 0;'],
    ['next.bindOutfit = true;', 'next.outfit = 3;']
  ])
}
