// Only run on the staged copy of the Ver. 004 fixtures. Scope edits to the
// individual tests so that unrelated scenarios keep their original weather.
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'

export function patchWaterTests(root) {
  function edit(file,test,changes) {
    const path=join(root,'contracts/ver-004/test',file+'.t.sol')
    const source=readFileSync(path,'utf8')
    const start=source.indexOf('    function '+test+'()')
    const end=source.indexOf('\n    }',start)
    if(start<0||end<0)throw Error('Missing fixture '+test)
    let body=source.slice(start,end)
    for(const [from,to] of changes){
      if(body.split(from).length!==2)throw Error('Unexpected fixture '+test+' near '+from)
      body=body.replace(from,()=>to)
    }
    writeFileSync(path,source.slice(0,start)+body+source.slice(end))
  }

  // BaselineHomestead is wet on odd days. Start the affected scenarios on
  // the following clear day while preserving each growth segment.
  const dryStart='uint256 start = home.epochBlock() + 1800;\n        vm.roll(start);\n        '
  edit('farming/Estates','testZeroDoesNotAliasAnEmptyWalletAndDormantClockNeverBackfills',[
    ['_founders();','vm.roll(home.epochBlock() + 1800);\n        _founders();']
  ])
  edit('genesis/Generations','testCharacterBindingAndSameRaceDifferentTalents',[
    ['_sow(ALICE, 0, 0);',dryStart+'_sow(ALICE, 0, 0);'],
    ['vm.roll(1010);','vm.roll(start + 10);'],['vm.roll(1020);','vm.roll(start + 20);']
  ])
  edit('farming/Homestead','testCareAndHarvestOnce',[
    ['_startWheat();',dryStart+'_startWheat();'],
    ['1000 + target * 7 / 10 - 1','start + target * 7 / 10 - 1'],
    ['1000 + target * 7 / 10);','start + target * 7 / 10);']
  ])
  edit('farming/Homestead','testCareTalentsAndFailedFertilizerUse',[
    ['_startWheat();','vm.roll(home.epochBlock() + 1800);\n        _startWheat();']
  ])

  // The old high-bit round trip fell on a rainy day. Keep progress above
  // uint32 and shift only the first manual watering of the second crop.
  edit('farming/PlotStorage','testRegrowthKeepsFullProgressAndLockedTermsAcrossWordBoundaries',[
    ['vm.roll(start + 324_000 + 400_000);','vm.roll(start + 324_000 + 400_900);'],
    ['(400_000 + 64_800)','(400_900 + 64_800)']
  ])
  // A third refill would outlast maturity. The rejected call must preserve
  // the previous timestamp, harvest time and the yield of the cared-for plot.
  edit('farming/CropCare','testFirstWaterCreditsOnceAndRepeatedWaterIsUseful',[
    ['vm.roll(start + i * 19_800);','vm.roll(start + i * 19_800);\n            if (i == 3) vm.expectRevert(Homestead.AlreadyTended.selector);'],
    ['bed.hydratedAt == home.gameTick()', 'bed.hydratedAt == (i == 3 ? start + 39_600 : home.gameTick())']
  ])
  // In the short, 2250-tick pricing scenario, both paid refills must fall
  // in a useful window. Keep the final read at the same tick as before.
  edit('farming/FarmBalance','testLiveSeedQuoteAndSnapshotSurviveTuning',[
    ['_advance(900);\n        station.drawWater(7002);','_advance(600);\n        station.drawWater(7002);'],
    ['_advance(450);','_advance(750);']
  ])
  for(const [file,test] of [
    ['workshop/Workshop','testWateringConsumesThreeChargesAndNoReroll'],
    ['workshop/ItemBalance','testReducedDurabilityDoesNotStrandAnAlreadyWornCan']
  ])edit(file,test,[['_advance(1);','_advance(19_800); // First wheat refill window.']])
  edit('world/GameTime','testRapidBlocksDoNotGrantAnotherWatering',[
    ['clock.warp(start + 2);',`clock.warp(start + 2);
        vm.expectRevert(Homestead.AlreadyTended.selector);
        home.water(0);
        assert(station.usesLeft(ALICE, 7002) == 2);
        clock.warp(start + 2 * 19_800);`],
    ['before.hydratedAt + 1','before.hydratedAt + 19_800'],
    ['before.clock.progress + 10_500','before.clock.progress + 19_800 * 10_500']
  ])

  // Keep the actual 125 tool uses and the real quest day boundaries. The
  // short care intervals are private to these accounting scenarios.
  edit('ranch/RanchBalance','testRefillChargesOnlyMissingWaterAndPreservesExistingVolume',[
    ['_open();',`_open();
        home.balanceRules().setCropCare(0, 1, 5000, 7500, 0, home.balanceRules().balanceRevision());`],
    ['_advance(1);','_advance(8);']
  ])
  edit('assets/ConditionalTalents','testReducedWearBreaksOnUse125AndPaidReplacementStartsFresh',[
    ['_play(10, 0);',`_play(10, 0);
        home.balanceRules().setCropCare(7, 40, 100, 7500, 1, home.balanceRules().balanceRevision());`],
    ['_advance(1);','_advance(1500);']
  ])
  edit('economy/NpcBoard','testRealWateringStreakCountsDaysAndSurvivesNpcDisable',[
    ['_expandFarm(3, 0);',`_expandFarm(3, 0);
        home.balanceRules().setCropCare(9, 80, 5000, 7500, 1, home.balanceRules().balanceRevision());`]
  ])

  const weather='world/ProductionWeather'
  edit(weather,'testRainAndRepeatedWaterHydrateButOnlyFirstCreditsGrowth',[
    ['vm.roll(dawn - 1);',`home.balanceRules().setCropCare(0, 1, 5000, 7500, 0, home.balanceRules().balanceRevision());
        vm.roll(dawn - 1);`],
    ['vm.startPrank(ALICE);',`vm.startPrank(ALICE);
        vm.expectRevert(Homestead.AlreadyTended.selector);
        home.water(0);
        (bed,) = home.inspect(ALICE, 0);
        assert(!bed.watered && bed.hydratedAt == dawn);
        uint256 clear = _day(AssetRegistry.Climate.Plains, WorldClock.Weather.Clear, day + 1);
        uint256 first = home.epochBlock() + clear * 900 + 1;
        vm.roll(first);`],
    ['vm.roll(dawn + 901);',`assert(bed.watered && p == (first - dawn + 1 + 7920) * 10_000);
        vm.roll(first + 8);`],
    ['p + 901 * 10_000 && bed.hydratedAt == dawn + 901','p + 8 * 10_000 && bed.hydratedAt == first + 8']
  ])
  // Choose a real forecast in which the first manual boost is available.
  // Require the desired weather at maturity, not at planting or harvesting.
  edit(weather,'testMaturityWeatherLockedThroughLateHarvest',[
    ['    function testMaturityWeatherLockedThroughLateHarvest()',`    function _wheatDay(WorldClock.Weather target, uint256 lead) private view returns (uint256) {
        AssetRegistry.Climate region = AssetRegistry.Climate.Plains;
        for (uint256 day = 100; day < 820; ++day) {
            if (home.weatherForDay(region, day) == target &&
                home.weatherForDay(region, (day * 900 + 100 - lead) / 900) == WorldClock.Weather.Clear) return day;
        }
        revert("no dry watering window");
    }

    function testMaturityWeatherLockedThroughLateHarvest()`],
    ['_day(AssetRegistry.Climate.Plains, WorldClock.Weather.Rain, 100)','_wheatDay(WorldClock.Weather.Rain, growth)'],
    ['if (bed.hydratedAt < at) home.water(0);',`if (bed.hydratedAt + duration / 4 <= at && bed.hydratedAt + duration / 2 <= due) home.water(0);`]
  ])
  edit(weather,'testRanchWeatherBonusAndMortalitySettleActualInventory',[
    ['_day(plains, WorldClock.Weather.Clear, 100)','_wheatDay(WorldClock.Weather.Clear, duration * 9 / 20)']
  ])
}
