# <img src="../frontend/brand/BlockShire-sprout.svg" width="32" height="32" align="center" alt=""> BlockShire · Gameplay and Economy White Paper

**Ver. 005** · [Scene authoring and client](#v005-frontend) · [Unlock management](#v005-unlock-catalog) · [Game sessions](#v005-game-sessions) · [Admin farm unlocks](#v005-farm-unlocks) · [Stamina and satiety](#v005-vitality) · [NPC task rewards](#v005-quest-budget) · [NFT metadata](#v005-metadata) · [Later designs](#v005-design-catalog) · [Sale contents](#v005-sale-contents) · [Friends, mail and official feedback](#v005-mailbox)

<a id="v005-frontend"></a>
## Ver. 005 scene authoring and client

[简体中文](MECHANICS.zh-CN.md#v005-frontend) · [Editor guide in Chinese](ver-005/SCENES.zh-CN.md)

**River Market.** The [005 editor](https://kkaqua.github.io/Blockshire/editor/005/) starts near the wishing pool and stalls. Select 全景 for both riverbanks or 近景 to return to the market. The original plan keeps 10 buildings, 78 props, 1,054 paving cells and their interaction points. The native 005 editor and wallet-free practice share the roof, timber, foliage, grass verge and earth path rendering. Paving is still stored and erased per cell. Foreground trees and flowers remain editable. The outer forest, banks and bridge remain part of the backdrop.

**Walk and directory.** 人物 toggles scale guides. [Walk mode](https://kkaqua.github.io/Blockshire/editor/005/?view=walk) lets you explore a valid working layout and toggle daylight without saving. Returning to the editor retains changes and undo history. Use 试玩 for practice interactions. The directory (场景目录) has 40 entries covering layout editing, 6 plaza viewpoints, 10 shop floors, 9 farm and house combinations, 3 ranches, 9 home interiors and 2 simulated onboarding screens. Each destination opens a separate wallet-free 005 preview with the bundled design. This neither imports private 004 drafts nor saves the preview as a grid map. Some destinations support preview only.

**Create a scene.** In the [005 editor](https://kkaqua.github.io/Blockshire/editor/005/), New scene (＋ 新建场景) opens the [Plains Farm preview](https://kkaqua.github.io/Blockshire/editor/005/?template=farm) by default. [Blue Tile Market (青瓦街市)](https://kkaqua.github.io/Blockshire/editor/005/?template=village) replaces the Village template. Other choices include a blank map, forest valley, interior and plaza copy. Name the scene. The preview updates when the template, map size or starting terrain for a blank map changes. The plaza gate and return sign option is on by default. Choose Create and start designing (创建并开始设计) to add the map to the project. Try [Blue Tile Market](https://kkaqua.github.io/Blockshire/editor/005/ver-005/scenes/?demo=village) or [Plains Farm](https://kkaqua.github.io/Blockshire/editor/005/ver-005/scenes/?demo=farm) without a wallet. These read-only demos never read or overwrite the local project.

**Terrain and layers.** New Plains Farm, Blue Tile Market, blank, forest valley and plaza copy maps use tiles and individual objects without a fixed forest backdrop. Press G to toggle grid lines. Redraw paths, rivers and planks in Terrain with the brush, line, rectangle or fill tool. In Layers (层级), select an obscured object by name or temporarily hide buildings, facilities, nature or characters. Hiding a group affects only the editor view. Collision and playtesting stay unchanged. Click the time of day in the upper left of either demo to cycle through day, dusk and night. In Select mode, click open ground to inspect its coordinates and change one tile. Converting a backdrop adds scenery only on unoccupied grass or moss. Repeating a conversion does not generate a second set of objects.

**Style and existing projects.** Press Esc to clear the selection. In Scene settings (场景设置), choose Free terrain, Blue Tile Market, Original backdrop or 3D models under Scene style (场景画风). Switching styles preserves terrain, footprints and interactions. The painted forest, stream bank and dock remain fixed in Original backdrop (原画背景). For an older farm, choose Make environment editable (拆分为可编辑环境) in Scene settings. This keeps existing components, switches to Free terrain and rebuilds the forest edge on open ground with individual trees, flowers, grasses and rocks. The editor attempts to add a stream and boardwalk only if the map has no water tiles. The resulting layout and details may differ from the original painting. You can undo the conversion.

**Facades, trees and lighting.** In any of the three outdoor styles, select a cottage, inn or treehouse bookshop with no section cut. Under Building facade (建筑门面), choose Original, Sign or Awning. Trees can appear as mature trees, saplings or ancient trees. These choices preserve the footprint. Set the scene to day, dusk or night. Lamps, campfires, fountains, forges, clock towers and the three buildings above each have four lighting settings (灯光) ranging from Off to Soft, Bright and Intense.

**Planting trees.** Select a tree and choose Continuous planting (连续种树). Drag to place individual trees and undo the entire stroke in one step. Trees can only occupy free grass or moss cells, leaving the spawn and its eight neighbors clear. The editor cancels the whole stroke if it blocks access to a previously reachable conversation, practice panel or scene entrance. Press Esc to finish.

**Reusing a look.** Save as preset (存为预设) stores the component type, palette, tint and any applicable form and lighting under Components → My presets (我的预设). Each project holds up to 64 presets. Presets exclude position, orientation, collision settings, dialogue, practice panels and destinations. The traveler and objects with section cuts cannot serve as preset sources. Apply to same type (同类套用) updates only other unlocked objects of that type on the current map that have no section cuts. Each keeps its position, orientation, collision settings and interactions.

**Rotation and sections.** Outdoor styles combine project artwork with individually drawn sprites for the forge, clock tower, fruit stand and potion stall. Buildings such as the blue-roofed cottage mirror horizontally to show orientation. A quarter turn still swaps the width and depth of a rectangular footprint. Model inspection and section cuts show the corresponding 3D model, so details can differ. Components with missing or unavailable artwork also use 3D models. Playtest to check paths and interactions, then return to editing and choose Save draft (保存草稿). Offline HTML exports bundle the required farm artwork for projects that use an outdoor style.

**Round trips.** Choose Back to plaza (回广场) → Plaza gates (广场入口). Place or move a gate on ground reachable from the plaza spawn, or remove it. Save scenes and gates (保存场景与入口) after changes. Start Playtest (试玩) from the plaza. Click the portal or approach it and press E to enter the destination. Use the return sign near the spawn to come back. Test this route in the 005 plaza preview. The standalone grid preview and offline HTML omit the original plaza.

**River Market.** The original plaza layout starts with the published 10 buildings, 78 props and 1,054 paving stones. The 843 paving records encode changes from the original lanes. World coordinates, meshes, collision shapes, doors and landmark interactions are preserved. Drag, snap, enter coordinates, rotate, add or remove ordinary props, paint roads and inspect exploded models and interiors. The original river, bridge and outer woods remain fixed terrain. Saving checks footprints, entrances, the southern road and bridge access. The game binds services by object identity. Layouts cannot specify transactions or rewards.

**Redrawing the plaza.** Edit terrain (编辑地形) creates a 64 × 64 grid copy from the current layout. Grid components approximate the buildings, props, roads, river, bridge and woods. Positions, models, collision shapes and paving counts can differ. Original object IDs serve only as labels. The copy inherits no merchant or landmark services. Changes stay in the grid project and leave the original plaza intact.

**Existing layouts and practice.** Use the project menu to copy a 004 plaza from this browser or import a v1 or v2 plaza JSON file. Version 1 only stores buildings and uses compatibility defaults for other elements. Imports and restores load editable copies. Saving updates only the local 005 layout, with 20 recent versions and initial original backups. The 004 draft stays intact. Gates are saved with the grid project. Export the plaza layout and grid project as separate JSON files to change devices. Layout links disclose the plaza layout to their recipients. Playtesting runs the wallet-free 005 practice build. The previous Editor and other existing scene entry points remain available.

**Grid projects.** Each local project holds up to 24 maps, including the three initial examples (creek market, inn and mine). The file format supports square maps 12 to 64 cells across with up to 1,200 instances each. Place any of 35 original voxel models on the grid. Rotation changes a model’s footprint. A section cut only changes its appearance. One traveler marks the spawn on each map. Updating the local preview checks footprints, spawn points and paths to interactions on each map. The editor, standalone preview and offline HTML use the same grid models and pathfinding. Scene objects confer no NFT ownership.

**Save scope.** In the 005 grid editor, Save draft (保存草稿) keeps the current project. Choose Playtest (试玩) to check edits directly. After validation, Update local preview (更新本机试玩) updates the [005 grid preview](https://kkaqua.github.io/Blockshire/editor/005/ver-005/scenes/) in this browser only. Reload the page to see that revision. Restoring an earlier revision creates an editable draft. Update the preview again to replace the local playtest version. Export and import project JSON to switch browsers or devices. The private hosted editor scopes history to the signed-in user. Offline HTML includes maps and dialogue, so review it before sharing. These operations incur no SEED fee, send no transaction and leave 004, contracts and the public game unchanged. Existing wallet farms, interiors and the plaza retain their integrated scenes.

**Gameplay interface.** In 005 practice, a component can request a character, bag, collection, tasks, weather, vitals or journal panel. Only preset operations from the active same-origin scene frame are accepted. Content cannot specify contract calls or transaction parameters. The wallet session checks the account, farm request and block height, coalesces matching reads and rejects stale snapshots and concurrent submissions. Recovery checks chain records without automatic resubmission. Repeat admin draws preserve equipment. Change it manually in Collection. The nine-slot hotbar determines the active item or tool.

**Version isolation.** Renaming in 005 practice uses the current round’s fee. Pet follow preferences, Editor draw progress and plaza drafts have separate 005 storage keys. The client leaves 004 preferences and drafts in place without automatically importing them. Contracts still determine pet ownership and bonuses.

**Rules.** Dashboard, Editor and NFT Studio share local test settings for 16 crops and drought loss. Existing plantings retain their original base water, yield and cycle. Drought retention uses the maturity day. Practice estimates do not settle on-chain randomness or rounding. Rain leaves water and damage details visible. The market shares plains weather, while coast and snow follow their respective rules. Awake time, sleep and unlock rules still apply. Crop parameter testing covers candidate source and a private preview. No new contract has been deployed.

<a id="nft-library"></a>
## Shared NFT designs and individual tokens

[简体中文](MECHANICS.zh-CN.md#nft-library) · [All nine collections](../nft/README.md) · [Furniture #1001 template](../nft/Furniture/metadata/1001.json)

**Each design keeps one approved image and template across game releases.** The launch cover for Furniture #1001 lives at `nft/Furniture/images/1001.png`. A future 65th design would use `1065.png` in that folder. Their templates use `nft/Furniture/metadata/1001.json` and `1065.json`. The example does not imply issuance. The initial library contains 187 templates and 176 images across nine collections. Eleven livestock breeds share their adoption voucher art.

NFT Studio and Editor export the design template JSON and item PNG using the same decimal file stem. Keep registration data separate from display attributes. Dashboard reads the same library.

Templates describe designs. Contracts determine ownership, bindings, inventory and changing traits. Once deployed, Ver. 005 reads ERC-721 `tokenURI` by full individual ID and ERC-1155 `uri` by type. Saved character appearances continue to use on-chain SVG. Individual pet images use chain ID, Wildlife address and full token ID. Backups use chain ID, Genesis address and collection. Publishing files does not register designs, mint assets or trigger player transactions.

Existing 004 URLs and saved games remain valid. The 005 contracts, individual image jobs and backup jobs are pending activation. Existing on-chain directory settings retain their original interpretation independently of these templates.

<a id="v005-game-sessions"></a>
## Ver. 005 · Game sessions and wallet confirmation

[中文](MECHANICS.zh-CN.md#v005-game-sessions) · [Deployment, permissions and tests](ver-005/GAME-SESSIONS.md)

**Undeployed candidate.** Players can opt in at entry or from Wallet → Game session. Manual confirmation remains available. The deployed 004 contracts, assets and saves are unchanged.

### Player consent

1. Connect and sync an equipped farm. Select 30 minutes, 2 hours (default), 8 hours or 24 hours of real time. Check the farm ID, permissions, action count, material units and SEED cap. Sign one EIP-712 grant in the main wallet. Signing this message costs no gas. The defaults are 100 actions, 100 material units and 0 SEED, subject to the round limits.
2. The temporary key lives in tab memory. The game signs the actions the player chooses and the sponsor submits them to Base Sepolia. The wallet retains ownership and receives the output. Reloading, leaving, disconnecting or changing accounts stops local signing. Other devices require independent grants with separate counters. Grants do not renew automatically.
3. Wallet shows expiry and remaining limits. A grant cannot follow the player to another farm. Stopping locally leaves submitted requests outstanding. To retire all previous grants across devices, use Revoke all sessions in the main wallet and pay the network fee. Revocation takes effect when mined and preserves settled actions.

| Activity | Confirmation |
| --- | --- |
| Movement, conversations, public reads, layout and clothing drafts | No on-chain write. Friends and regular mail keep their separate off-chain login. |
| Filling tools, planting, watering, fertilizing, harvesting and clearing dead crops, filling troughs, feeding with or without a boost, collecting produce, pet followers, eating, sleeping, waking, brewing, drinking, accepting tasks, recording rain and claiming watering rewards | Four categories selected by default. Only explicit, eligible actions are signed. |
| Buying seeds, feed, fertilizer, tools or meals, scouting, donating, delivering eligible seeds, crops, animal products, feed or fertilizer, crafting supplies | Off by default. Review in game after enabling the relevant permission. Wishes also require a separate donation permission. A new token approval sends the entire plan to the main wallet. |
| USDC, draws, trades, sales, external transfers, approvals, disposal, animal withdrawal, expansion, bridge repairs, character, house and farm loadouts, binding garments or furniture, on-chain communication and administration (including targeted farm unlocks) | Main wallet confirmation. All unlisted writes retain their original flow. |

**Accounting.** Each operation counts once, including within batches. Each planting counts one unit, including starter plots. Fertilizing counts one. Feeding uses the locked pen recipe plus one unit for a boost. Food, brewing, delivery and crafting use input quantities. The original contracts still charge water, tool wear and stamina, with use bounded by the action count. The full signed maximum counts toward SEED usage, including the full donation at request time. Later discounts or waived payments do not replenish this cap. Sessions cannot issue allowances. In-game review is a UI safeguard. Signed scope and cumulative limits are enforced on-chain. Enable sessions only on a trusted device.

### Submission and recovery

Similar farm actions can queue briefly in groups of up to nine. The client shows pending activity and refreshes from confirmed receipts. Expected produce cannot be traded before settlement. A failed operation rolls back the entire batch, counters and nonce. The submitter still pays any network fee incurred. After interruptions the client checks the request digest and transaction hash without resubmitting. If sponsorship is unavailable, reconcile outstanding requests and return to manual mode.

The gateway binds nine modules once per round. It verifies chain, contract, player, farm, time, permissions, usage, grant versions and batch nonce. It accepts specified methods and arguments and builds the farm wrapper itself. The sponsor can observe IP addresses, wallets, signatures and calls. Grants and results become public on-chain. Per-wallet and global UTC-day gas budgets limit sponsorship.

Dashboard → System → Game sessions shows policy, revocation epochs and usage. The owner can change maximum duration, SEED, materials, actions and seven permission categories. Initial ceilings are 24 hours, 100 SEED, 500 units and 500 actions. Any policy change immediately invalidates all prior grants. Clearing all permissions pauses sessions. Administrators cannot grant access for a player. Activation requires a deployed round, verified code and addresses, a funded relay and a matching published client. This candidate has not been independently audited.

The local relay check first confirms the isolated node and network, then uses a test contract to verify that two water draws share one sponsored transaction. It also checks that a rejected signature, a forbidden action, a replay and a revoked grant cannot trigger another payment by the sponsor.

<a id="v005-unlock-catalog"></a>
## Ver. 005 · Region, facility and feature unlocks

[中文](MECHANICS.zh-CN.md#v005-unlock-catalog) · [Contract](../contracts/ver-005/src/UnlockCatalog.sol)

**Candidate feature, pending deployment.** Dashboard → Parameters → Unlock management brings regions, facilities and features together. The Homestead owner uses their primary wallet to register entries, change prices, stop or resume sales, and grant access to a specific player. Players can use the scene entrance or Wallet → Unlocks. Each one-time purchase or free claim requires wallet confirmation. A zero price waives SEED, with network gas still payable. An administrator signs and pays gas for a targeted grant. Game sessions cannot perform these operations.

| Existing route | Permanent key | Eligible farm | Initial price |
| --- | --- | --- | --- |
| Plains bridge | `plains-bridge` | Plains | 100 SEED |
| Coastal skiff | `coast-skiff` | Coast | 100 SEED |
| Highlands bridge | `highlands-bridge` | Highlands | 100 SEED |

Each route has independent terms. Binding the catalog disables writes through the shared repair price, direct repair and legacy route grant. The catalog, scouting checks and NFT metadata share `Habitat.repairedFarm`. A farm keeps its repair without paying again. Built-in routes follow the scouting pause. Registered entries follow the official commerce pause. Repricing and closing a sale preserve existing rights. Closing blocks new purchases, free claims and grants. Each round has its own records. Ver. 004 progress is not imported.

**Connecting a finished scene.** At the entrance call `ctx.enterRegion('mist-island', enterIsland)` with the game's own navigation callback. In Unlock management, register a region with the same key, choose wallet or Farm NFT ownership, set its SEED price and decide when to open it. For a coastal island that requires the repaired skiff, select Farm NFT and prerequisite 2. The game checks the wallet and farm, presents requirements and a quote if locked, then verifies access before entering. Unknown keys stay locked. Once the scene supports this interface, operators can manage it and add more entries of the same type without redeploying contracts.

Keys are unique and consist of 1–32 lowercase ASCII letters, digits or hyphens. Titles allow up to 64 UTF-8 bytes. The key, title, category, scope and prerequisite are permanent. One older entry of the same scope can be required, allowing chains of prerequisites. Editing price or availability advances the revision and invalidates older quotes. The contract checks activation, ownership, climate, pause status, prerequisites and duplicate claims. SEED goes to the round's shop settlement pool. Events distinguish purchases, zero-price claims and grants. Wallet rights remain with the player. Farm rights transfer with the NFT. Unlocking advances its market version and invalidates old in-game listings.

**Installation and toolbox.** The round extension creates a separate catalog during Furniture construction. The client verifies the catalog returned by the current Homestead's `unlockCatalog()`. Furniture has no pricing, payment or grant authority. Confirmed additions and edits sync public terms to Editor and NFT Studio in the same browser. A manual sync is also available. The tools show keys, titles, scope, prerequisites and quotes. Editor previews each native route independently, defaults to 100 SEED before sync and declines prices finer than two decimals. Preview data contains no player entitlements and has no authority over chain state.

Scene assets, interactions and navigation remain in the frontend. New rewards, production and settlement behavior require their own implementation. On-chain consumers must call the round catalog's `requireAccess(key, player, farm)` for the authenticated actor and actual asset, passing 0 for wallet scope. Hiding an entrance cannot protect on-chain rewards.

<a id="v005-farm-unlocks"></a>
## Ver. 005 · Admin farm unlocks

[中文](MECHANICS.zh-CN.md#v005-farm-unlocks)

**Candidate feature, pending deployment.** In Dashboard, open Parameters → Unlock management. Look up a wallet and select one Farm NFT by its full token ID, including unequipped farms. Anyone with a connected wallet can inspect progress. Only the Homestead owner can review and sign a permanent upgrade for the selected farm. The administrator pays network gas. The player signs nothing and spends no SEED, tool durability, stamina or satiety. Previous payments are not refunded.

| Upgrade | Effect |
| --- | --- |
| Plots | Raise the total from its current value to at most nine. Each farm starts with one. |
| Pens | Raise the total from zero or more to at most three. New pens start empty. Existing animals, feed and water stay in place. |
| Automatic feeder | Unlock the shared feeder of one existing pen. The player still supplies food. |
| Route | Restore the plains bridge, highlands bridge or coastal skiff for the farm's region. Scouting conditions, cooldowns and taming rules still apply. |

At execution the contract rechecks the administrator, current holder, pause group and previous progress. Stale ownership or progress, duplicates, decreases and out-of-range requests revert atomically. A successful grant refreshes the selected token's metadata and market version, invalidating prior in-game listings. The upgrade follows the NFT on transfer and appears when the player syncs. Targeted grants leave global prices unchanged. The public event records the administrator, holder, farm ID, upgrade kind, slot and before/after values.

Use the [unlock catalog](#v005-unlock-catalog) for regions and new one-time permissions. Plots, pens and automatic feeders use the same management panel and retain their individual costs, tool wear, capacity and progress checks. The admin path uses `Homestead.grantUnlock` kinds 1–3. Feeder slots are zero-based. Other upgrades use slot zero. The old route kind 4 is available only before catalog installation. Operators cannot choose arbitrary calls or recipients for fees.

<a id="v005-vitality"></a>
## Ver. 005 · Meals and sleep every three awake days

[中文](MECHANICS.zh-CN.md#v005-vitality) · [Parameters, examples and tests in Chinese](ver-005/STAMINA.zh-CN.md)

**Ver. 005 candidate, pending deployment.** Each wallet shares two timers across characters, homes, farms and devices. Both start on first character equip or the first successful work, food or sleep action. A routine day defaults to 1,800 real seconds, matching the game day at 1× speed. Meals and sleep each come due after **3 awake days (90 minutes)**. Time awake counts offline. Both timers pause in bed.

| Due | Default effect | How to reset |
|---|---|---|
| Meal | Awake stamina loss rises from 40 to 50 points per hour. Satiety below 30 has the same effect. At zero satiety the rate is 60. Only the highest multiplier applies. | Eat bag food or a tavern dish with positive satiety recovery. One serving is allowed even at full satiety when due. Beer does not count. |
| Sleep | Work costs 20% more stamina and loses the high-stamina tool discount. Fatigue below 30 stamina applies the same surcharge only once. | Sleep for 60 consecutive real seconds in an equipped home with a bed. Short naps do not add up. Stamina still recovers gradually at the house rate. |

Eating resets only the meal timer. Sleep resets only the rest timer. Low balances can still trigger their own effects. Exhaustion blocks opening new plots and pens only below 10 stamina. Players can continue routine farm care.

**Before logging out.** Awake satiety drops by 20 points per real hour down to 20. Work separately consumes 60% of its base stamina cost as satiety and may take it to zero. Sleep cuts passive loss by 95% to one point per hour, stopping at 60. Going to bed below 60 grants no points. From full satiety, eight hours asleep leaves 92 and a week leaves 60. Reaching full stamina or reconnecting keeps the player asleep. Waking manually, successful work, eating, drinking beer, swapping characters or removing the bed or home in use ends sleep. Sleep never consumes inventory automatically. Crops, animals and weather continue.

**Administration.** Dashboard → Treasury → Vitality exposes 48 settings, including routine day length, separate meal and sleep periods, minimum continuous sleep, awake loss, sleeping percentage, both floors, condition thresholds and multipliers. The routine day does not change the world calendar. Only the round’s monetary policy owner can submit `setVitalityRules` with the current revision and pay network gas. A successful update divides time at the transaction block timestamp, including offline and sleeping wallets. Accrued seconds and fractional loss carry forward. New intervals apply to existing counters without retroactive charges or forced waking. Lower caps clip excess points. Higher caps or floors grant no points. Failed transactions leave state unchanged.

The player reads rules, balances and both timers at one block. Public reads need no signature and expose the queried address to the RPC provider. The Editor can preview both deadlines and applies local Dashboard drafts at save time. Older drafts remain separate. Drafts have no on-chain effect. Activation requires new contracts and a compatible client. Ver. 004 retains its existing rules.

<a id="v005-quest-budget"></a>
## Ver. 005 · NPC task rewards

[简体中文](MECHANICS.zh-CN.md#v005-quest-budget)

**In development, pending deployment.** Binding the monetary policy of a new Ver. 005 round sets daily limits of **78 SEED** worldwide and **72 SEED** per wallet. Existing Ver. 004 rounds and saved settings remain unchanged. A world allowance of 78 covers 13 rewards of 6 SEED. A wallet allowance of 72 covers two rewards of 36 SEED. All players share the world allowance in acceptance order, with no guaranteed individual share.

- **Before accepting.** Tasks and NPC panels read paid, reserved and available amounts for the wallet and world at the same block. When a new reward exceeds the smaller available amount, the card identifies the binding limit and shortfall and hides Talk or Accept for that offer. An exact fit is eligible. Refresh after a failed read or a change of game day. Accepted tasks retain their delivery terms. The Editor illustrates these rules with examples only.
- **Reservations.** Each daily limit covers payments today and all active reservations. Uncommitted funds in the task account also cap world availability. Acceptance reserves the full reward. Delivery moves it to paid, while expiry without delivery frees it. At 00:00 UTC (08:00 Singapore), paid totals reset and live reservations carry over. With 20 paid and 14 held, raising the wallet cap from 36 to 72 increases personal room from 2 to 38 SEED. The maximum remains 5 active tasks per wallet, each lasting 7 game days.
- **Administration and costs.** The Dashboard reads the connected round. Public lookups require no signature and send the queried address to the RPC provider. Only the Homestead owner may call `NpcBoard.setBudgets` in whole SEED, with a world range of 0–5,000 and wallet range of 0–100. A zero limit pauses new acceptances. The change costs network gas only. It neither mints nor transfers SEED and preserves paid and reserved amounts. Acceptance uses the on-chain state at execution.

**Toolbox data.** A new sandbox starts at 78 SEED worldwide and 72 SEED per wallet. The operating snapshot shared with the Editor and Studio excludes task limits, wallet addresses, payments and reservations. Switching tools or restoring a draft leaves on-chain limits unchanged.

**Budget simulation.** The [nine-plot model](../scripts/ver-005/quest-balance.mjs) compares 65 / 36 with 78 / 72. Of the 13 wallets, 7 play 2 hours daily and 6 play 4 hours daily. Across 24 paired runs of 360 real days with matched seeds, the lower median of cumulative world payouts rose from 22,246.31 to 26,096.93 SEED (+17.31%). The task account ran short in 0/24 runs at either setting and in 24/24 at 260 / 72. This comparison retains the original production and stamina assumptions and excludes random offers, travel and overnight reservations. Actual payouts can differ.

<a id="v005-property-ids"></a>
## Ver. 005 · House and farm IDs in mint order

[中文](MECHANICS.zh-CN.md#v005-property-ids)

**Applies only to a new Ver. 005 deployment.** Houses and Farms each start at 0. Within each collection, all designs, generations and issuance paths share one sequence in the order of successful on-chain mints. Reservations, failures and reverts consume no IDs. Transfers, equipment, decoration and trait updates preserve IDs. A wallet may hold only a subset, so its list can have gaps.

Mint Plains, Coast, Plains and Highlands in that order to receive farms #0, #1, #2 and #3. The `Climate` trait records the farm type as `Plains`, `Coast` or `Highlands`. The two Plains farms display #0 and #2. Houses start their own sequence at #0. Collection lists each holding separately. Draws, equipment and Plaza profiles show the full token ID without leading zeros. Unminted previews and cards with unverified IDs omit the number.

For characters, houses, farms, pets and live animals, the on-chain JSON stores `token_id` as a decimal string and uses the same value for the first trait, `Token ID`. Individual traits omit `Design ID` and houses and farms also omit the numeric `Variant`. Contracts still use `designOf(id)` internally for artwork and rules. `Serial Number` records the copy's position within its design. Ownership, equipment and trades use the collection address and token ID. Dashboard searches by token ID. When publishing a house or farm mirror, the service checks the exact JSON against the on-chain response.

Equipment and trades are checked per token. After a farm sale, planted crops keep the farm climate recorded at sowing, bridge repairs persist, and the buyer does not automatically equip the farm. The wishing pool counts inventory by actual ID. If automatic delivery fails, the winner and ID stay fixed. Claiming the award does not mint another token. The internal first-equipment call can use up to 400,000 gas. The external randomness callback limit is unchanged.

Genesis characters 0–12 correspond to specific portraits and can be drawn in any order. Later characters count up from 13. Pets and live animals count up independently from 1. Farm goods, tools and consumables, clothing and furniture use ERC-1155 type IDs with balances per type. Public reads need no signature. RPC providers can see query parameters. Mint permissions, supply caps, fees and equipment rules remain unchanged. Existing 004 assets keep their IDs and saves without migration or reminting.

<a id="v005-metadata"></a>
## Ver. 005 · NFT identity and dynamic metadata

[简体中文](MECHANICS.zh-CN.md#v005-metadata) · [Dashboard](https://kkaqua.github.io/Blockshire/ver-004/#metadata) · [Ver. 004 RC7 on-chain checks](https://kkaqua.github.io/Blockshire/ver-004/nft/) · [Ver. 005 contracts and tests](https://github.com/kKAqua/Blockshire/tree/ver-005/contracts/ver-005/test/assets)

**Ver. 005 is a source candidate. Its contracts, pages and pet image workflow are not live.** Ver. 004 RC7 continues to run on Base Sepolia (chain ID 84532) with its existing contracts and saves. The rules below apply to a new 005 round.

### One way to read metadata, two ways to read images

**All nine NFT collections return metadata directly from their contracts.** The wallet queries the collection and decodes the Base64 payload after `data:application/json;base64,` to obtain the JSON. The `image` field then tells the wallet how to display the artwork. Character portraits come inside the response. Other assets use PNGs downloaded from GitHub Pages. Neither case requires an external JSON file or a dedicated metadata server.

| Assets | Query | Record |
| --- | --- | --- |
| Characters, houses, farmland (Farms), pets and live animals | ERC-721 `tokenURI(fullTokenId)` | Each NFT has its own name, image and attributes |
| Farm goods (Farm), tools and supplies (Items), apparel and furniture | ERC-1155 `uri(typeId)` | A description, image and rules shared by every copy of a type. Query personal balances, remaining durability and stock separately |
| SEED | ERC-20 `balanceOf(address)` | Account balance. Individual currency units have no NFT metadata |

The **chain ID, collection contract address and full token ID** identify an ERC-721 asset throughout its life. The contract generates the JSON from state at the queried block. Calling the same `tokenURI(11)` after changing an outfit can return a different string. There is no `11.json` file to overwrite. Both `token_id` and the `Token ID` attribute use decimal strings to preserve large numbers. Ver. 005 retains OpenZeppelin Contracts 5.4.0.

#### Image method 1 · An on-chain SVG for each character

Before opening a new round for draws, the Genesis owner must install the Studio Genesis artwork once in the linked wardrobe. On Base Sepolia, minting a character with a linked wardrobe reverts if the artwork is missing. The contract draws a 1024 × 1024 pixel art SVG from the current appearance, using one of 13 character rigs, an outfit, headwear, a hairstyle, an RGB dye and an iris color. Decoding the Base64 data after `data:image/svg+xml;base64,` in `image` gives the wallet the complete picture without a download. Zero #10 uses the 005 Studio Automata rig. Zero can change clothes and headwear but has fixed hair and eye settings. This rig differs from the archived 004 portrait.

Suppose Yuki #11 keeps her snowflake and changes her robe to overalls. Her `Outfit` changes from `Snow Robe` to `Overalls` and the SVG in `image` changes with it. In this excerpt from the decoded JSON, the ellipsis in `image` marks a shortened payload. Decoding requires the full value returned by the contract.

```json
{
  "name": "Yuki",
  "token_id": "11",
  "image": "data:image/svg+xml;base64,PHN2ZyB4bWxucz0i...",
  "attributes": [
    {"trait_type": "Token ID", "value": "11"},
    {"trait_type": "Outfit", "value": "Overalls"},
    {"trait_type": "Headwear", "value": "Snowflake"}
  ]
}
```

#### Image method 2 · GitHub Pages PNGs for other assets

The `image` field contains a PNG URL under `https://kkaqua.github.io/Blockshire/`. The wallet fetches the picture over HTTPS. During a Pages outage the contract still returns the JSON and attributes, but the picture may be unavailable.

| Asset | How the image is selected |
| --- | --- |
| Houses and farmland | Each design has an approved Studio cover. Seasons, furniture, planting and watering leave it unchanged |
| Pets | Each individual across the 15 Genesis species has a `nft/Wildlife/tokens/84532/<lowercase Wildlife address>/images/{full decimal token ID}.png` path. Species, coat color and the Shimmer mutation determine the picture. Talent, equipment and follower status are separate |
| Live animals | The 11 breeds share artwork with Farm voucher types 5000–5010. Each animal keeps its own feeding and production records |
| The four ERC-1155 collections | Each item type has its own image. The character records worn clothing and the house records placed furniture |

Plains farms #0 and #2 share a cover. The `0.png` in the URL names the artwork. Planting on #2 changes its `Occupied Plots` from 0 to 1 and leaves #0 untouched. The following excerpt shows the decoded JSON for #2.

```json
{
  "name": "BlockShire Farm #2",
  "token_id": "2",
  "image": "https://kkaqua.github.io/Blockshire/nft/Farms/images/0.png",
  "attributes": [
    {"trait_type": "Token ID", "value": "2"},
    {"trait_type": "Climate", "value": "Plains"},
    {"trait_type": "Serial Number", "value": 2},
    {"trait_type": "Occupied Plots", "value": 1}
  ]
}
```

**Pet portraits publish separately.** After minting, the contract can return the pet’s attributes and intended image URL immediately. The supplied GitHub Actions template requires separate activation after verification of the new round. Once enabled, the job reads a finalized block, generates each pet’s PNG and publishes it to Pages. The default schedule checks every 10 minutes. Finality, queueing, publication and caching can add delays. A missing picture during this interval calls for no further taming, minting or signature. The job publishes images only and has no role in setting a player’s attributes. Later generations can reuse the artwork for known species. An administrator must supply and assign a PNG for a new species.

<a id="v005-design-catalog"></a>
## Ver. 005 · Launch and later NFT designs

[简体中文](MECHANICS.zh-CN.md#v005-design-catalog) · [Registration, images and backups](ver-005/METADATA.zh-CN.md#catalog)

**These rules apply to a new 005 round deployed with this code.** Launch and later clothing share one Apparel collection, one design catalog and the same equipment rules. A character stores its identity and saved appearance. It looks up available designs at use time. Adding a design within the supported slots and layer format requires no contract redeployment, migration or remint. Ver. 004 contracts and saves remain unchanged.

### Dressing an existing character in a later release

Suppose Yuki #11 was minted before outfit 12 and headwear 6 came out.

1. A designer saves a draft in NFT Studio or Editor. An administrator reviews the name, template, pixels and ID, publishes the item's static PNG and registers it through Dashboard with the round owner's wallet. Each ID is permanent. The launch contracts and base artwork supply 11 outfits and 5 headpieces. The same slot interface resolves later designs, which can edit a template or start on a transparent layer.
2. Registration issues no copies. The administrator sets the SEED price, sales cap and availability or uses the existing grant process. A purchase, grant or transfer puts Apparel #12 and #106 in the player's wallet. A headwear item number is 100 plus its slot. Sold-out or delisted items remain wearable.
3. The game reads the round's catalog and balances. The wardrobe uses the layers for a local fitting. Save sends the full character ID, outfit and headwear slots, hair style, RGB dye, iris and expected revision. The contract normalizes legacy binding flags for all occupied slots. The player uploads no image, JSON or image URL.
4. One transaction verifies ownership, a placed wardrobe, available copies, sale lock and revision. It releases removed items, binds the new ones and signals a metadata update. A failed save preserves the entire previous look. Saving costs network gas only. Registering a design leaves Yuki's outfit, image and locked contents unchanged.
5. Reading `tokenURI(11)` now returns JSON containing the saved names, included items and on-chain SVG. The game redraws from the catalog and look. GitHub backups and marketplace caches may update later. Transferring Yuki delivers her saved coat and headpiece together. Removed items stay with the previous owner.

After confirmation, Dashboard shares the verified design with preview tools in the same browser. A conflicting local draft is preserved for review. The design panel loads only on Editor and NFT Studio pages with a toolbar.

On adoption, the contract checks the voucher’s breed through the catalog bound to this round. The animal records the actual voucher ID. Retirement burns only that backing voucher. The lookup requires no wish or additional SEED payment.

### Other collections

| Category | Rules for later designs |
| --- | --- |
| Characters, hair and eyes | Characters use generation and design IDs. A new rig inherits a supported body structure. Hair and irises are appearance options without separate tokens. Zero rigs still change only outfits and headwear |
| Furniture and houses | A piece inherits the template's function, including beds and wardrobes. Saving placements binds them for delivery with the house. New houses inherit a supported floor plan and initial furnishings |
| Farmland, pets and Items | A farm inherits a climate. Pets inherit species habitat rules and retain individual color, mutation and full ID. Items use later-generation issuance. Artwork confers no tool powers |
| Farm goods and livestock | A player can exchange base seeds, crops, products or vouchers for a registered style and back, burning and issuing equal quantities without increasing production. Existing planting and crafting recipes use the base item. Direct redemption of a new voucher preserves the animal's style, breed rules, individual ID and lifespan |

Outfit slots span 1–100. Headwear, hair and iris slots each span 1–255. Zero denotes an empty slot. Furniture designs span 1–255. Registration, issuance, purchases and saves are separate operations. Each on-chain write costs network gas. A new category, slot, larger ID space or gameplay rule requires a separate review of contract and client changes.

<a id="v005-sale-contents"></a>
## Ver. 005 · Decorating, dressing and items included in a sale

[简体中文](MECHANICS.zh-CN.md#v005-sale-contents) · [Contract and cover checks](ver-005/METADATA.zh-CN.md#sale-checks)

**In development, pending deployment.** A buyer receives every piece in the saved house layout or the outfit and headwear worn in the saved character look. Spare inventory stays with the sender. Gifts follow the same transfer rules. Ver. 004 is unchanged.

### Saving binds the items

1. **Edit a draft.** Moving, rotating, placing, storing, trying on and removing items only change a draft. Discarding edits requires no signature. The decorator and wardrobe have no separate binding switch.
2. **Save once.** The house owner submits the whole layout in one transaction, up to 64 pieces. A character owner submits one transaction for the entire look at the wardrobe. Both saves cost network gas and no SEED. The contract checks ownership, revision, available inventory and placement or clothing rules. A rejected signature, failed transaction or stale draft leaves confirmed state intact.
3. **Update the contents.** Every placed or worn item binds on a successful save. Legacy client flags cannot exclude an item. Store, take off or replace an item and save to release it. Reserved copies remain in the owner's ERC-1155 balance and cannot be reused or transferred separately. The contract delivers the items in the same transaction as the house or character. A rejected delivery reverts the entire transfer.

For example, a house contains one bed and two identical chairs. Putting one chair away in a draft still leaves both chairs in the sale. Once the transaction succeeds, the list and delivery both include one bed and one chair.

### What the buyer can check

Each NFT displays a single cover in `image`. Buyers can read the included items in the attributes.

| Asset | Cover | Sale contents |
| --- | --- | --- |
| House | The PNG for its design stays the same when furniture is placed, moved or stored | Layout revision, total pieces, bed status and a count per design with its item ID and published name. Reserved designs use their ID |
| Character | One on-chain SVG portrait of the saved appearance. It updates when an outfit change succeeds | `Included Outfit` and `Included Headwear` identify the two slots. Empty slots read `None` |

The contract returns on-chain JSON through `tokenURI` and emits `MetadataUpdate` on a successful save. Metadata omits `animation_url` and generates no preview link. An explicitly configured collection reference can still appear in `external_url`. Marketplaces may cache older attributes. A house transfer preserves the room, coordinates, orientation and order of each piece.

### Optional sale lock

The owner can open **Sale details** for a house or character in the bag, review the contents and choose 1 hour, 1 day, 7 days or 30 days. The default is 1 day. The deadline shown before signing adds the selected duration to the timestamp of the block used to read the contents. Editing resumes at that exact second. Locking requires a separate transaction with network gas and no SEED charge. Ordinary saves need no lock. An empty list cannot be locked. The contract accepts future deadlines up to 30 days from the block timestamp. Only the owner can lock, even if an operator has transfer approval.

The lock prevents layout and appearance saves, early release and renewal. A successful transfer clears the lock. Editing resumes at expiry. Ownership can change and character names remain editable. Saving or locking invalidates the old in-game listing, so lock before listing. Check `Sale Locked` and `Locked Until` at the latest block. Expiry alone emits no refresh event.

**Settlement.** The game market checks the listing version. The transfer hook checks the contents against any active lock. A compatible Seaport restricted order can commit to the delivery digest and use the project's zone to verify it before and after transfer. An ordinary OpenSea listing does not automatically use this check or cancel when the game changes. Cached attributes cannot guarantee delivery after expiry, a change of owner or without a lock. Ver. 005 has not been tested on OpenSea.

<a id="v005-nft-sync"></a>
### Ver. 005 · From a wardrobe transaction to the wallet display

1. **Try on and save.** The initial grant and later wardrobe changes update the same equipment record. Equipping a design manually requires owning and reserving a copy. Saving binds all worn items. `Discard edits` drops the unsaved preview without requesting a signature or granting items. A character whose starter set was never issued can claim it once.
2. **Confirm the transaction.** A normal wardrobe save takes one signature and costs network gas with no SEED fee. A successful save invalidates existing in-game listings for that character. In Yuki’s case, the character contract emits the ERC-4906 event `MetadataUpdate(11)`. A revert rolls back both the events and state. Changing the name or owner alone leaves the portrait intact. Worn items transfer with the character.
3. **Read back in the game.** The client reads equipment and inventory at the receipt block or later and draws the character itself. Routine refreshes also check block height and hash. A lagging node causes a read retry while the existing view stays visible. The client does not resubmit the transaction. An outfit change requires no file publication, URI update or second signature. The deployer pays the one-time cost of installing the artwork. Wallets pay no on-chain gas for read-only image and attribute queries.
4. **Refresh external displays.** Indexers can query the contract again after a notification. Changes to multiple ERC-721s can emit `BatchMetadataUpdate`. Replacing a house, for instance, affects the farm and both houses. ERC-1155 type changes use the `URI` event. The passage of time triggers no transaction by itself. MetaMask, OpenSea and BaseScan each control network support, SVG display and caching. Their refresh times may differ from the game’s.

OpenSea documents [on-chain JSON](https://docs.opensea.io/docs/metadata-storage), [SVG caching as PNG](https://docs.opensea.io/docs/media-and-traits) and [metadata update events](https://docs.opensea.io/docs/updating-metadata). OpenSea [discontinued testnet support](https://support.opensea.io/en/articles/11833955-farewell-testnets). Base Sepolia can verify contract output, events and images, but cannot establish what OpenSea actually displays. Ver. 005 has yet to be verified in live wallet or marketplace displays.

**Reading the gas measurements.** The 005 tests measure the one-time artwork installation, character #0 changing from Farmer to Overalls, and the subsequent `tokenURI(0)` read separately. Some data has already been accessed in the same call. These figures exclude transaction overhead, input data and Base network data fees. Players do not pay for external platforms to read an image. Use the wallet estimate and transaction receipt for the actual outfit change fee.

**Dashboard checks.** Select the round’s collection and full ID to inspect the block, raw URI, decoded JSON and image. If a transaction has confirmed but the picture fails to load, retry only the read. Dashboard cannot clear third-party caches. Reads and images are public. RPC nodes can see the collection and ID. Clients or indexers request external PNGs from Pages. Farm JSON records the last hydration tick and watering flag for each occupied plot. Current watering needs, weather and stamina come from the gameplay interfaces.

**Permissions.** The on-chain appearance determines each character portrait. Administrators cannot replace it with an external image. The Genesis owner can use `setImageURI` to assign a PNG from this project’s Pages site to a house, farm, pet, farm goods type or tool, or clear the override to restore the default. The change requires an owner transaction and leaves gameplay attributes intact. Apparel, furniture and live animals have no separate override. Changing a voucher image affects its animals. The `setBaseURI` function only affects the optional `external_url` field. The legacy `setMetadataBaseURI` rejects nonempty directories, so it cannot switch metadata to external JSON.

#### Public GitHub backups

All nine collections, including characters, can be backed up. Once enabled, a separate job runs on a 30-minute schedule. Each batch reads contract state at one finalized Base Sepolia block and checks changes alongside a rotating sample. The archive may lag the chain and skip looks worn between checks. The game, MetaMask and OpenSea keep using the same metadata query and two image methods independently of the archive. No wallet private key, player signature, gas or SEED is required.

Each round has its own folder on `gh-pages` at `nft/backups/84532/<lowercase Genesis address>/`. Its `index.json` records the actual collection addresses, snapshot blocks, file SHA-256 hashes and status. Within a collection folder, use the full decimal ERC-721 token ID or ERC-1155 type ID.

| File | Contents |
| --- | --- |
| `metadata/<ID>.json` | The exact decoded contract JSON, with its original `image` value |
| `images/<ID>.png` | A 1024 × 1024 PNG rendered from each character’s on-chain SVG, or a direct copy of the original PNG from `gh-pages` for other assets |
| `images/<ID>.svg` | The original on-chain SVG bytes for characters only |

A missing image sets the status to `waiting`. The last complete JSON and image pair stays together. Without a previous pair, the job saves the JSON first. A confirmed burn sets `burned` and retains any archived files. To recover a prior copy, retrieve the index and files from the same Git commit and verify the hashes. No backup can automatically roll back the chain. The [backup script](../scripts/ver-005/backup-nfts.mjs) is available, but the job has not been enabled and no live-chain assets have been archived.

**Legacy 004 administration.** The 004 static JSON workflow still checks file revisions, previews changes, commits to `gh-pages` and reads the original URLs back. Use an authorized publishing service or short-lived credentials scoped to this repository. Keep credentials out of chat. Before changing a 004 directory, publish and verify the collection, then confirm the network, contracts and owner. Wallets that support atomic batches can sign once. Otherwise confirm each transaction separately. Check published files and receipts before retrying.

**Directory rules in 004 RC7.** [The transaction at block 77,121,421](https://sepolia.basescan.org/tx/0x8bec7a828f6b2558c106bd2ca63fb98e43e2052c1bbbfa80aec2e109d4f593f4) set external JSON directories for 55 Farm types and seven Items types. Filenames use 64 lowercase hexadecimal digits. Characters retain inline JSON. Houses, farms and pets also retain inline metadata because 004 builds their external paths from the design or generation and species. Copies would point to the same document.

<a id="v005-mailbox"></a>
## Ver. 005 · Friends, mail and official feedback

[简体中文](MECHANICS.zh-CN.md#v005-mailbox) · [Friends and sync](#v005-friends) · [Ordinary mail](#v005-mail) · [Sealed letters](#v005-sealed) · [Official feedback](#v005-feedback)

**In development. These features have yet to be deployed.** After meeting a player in the plaza, save their wallet address and use ordinary mail to arrange another visit. For a conversation only the sender and recipient should be able to read, send a sealed letter. To report a problem to the team, go directly to **Mailbox → Feedback**. None of these messages carries assets or grants permission to manage them.

| Mailbox view | Where the data lives | On another device |
| --- | --- | --- |
| Friends, Inbox, Sent | The off-chain social service stores contacts and ordinary mail by wallet. | Sign in with the same wallet on the same network and game deployment to sync friends, incoming and sent mail, and read status. |
| Sealed, Feedback | Ciphertext and delivery records are on-chain. Private messaging keys stay on the device. | Retrieve the on-chain records and decrypt each letter with the matching key version. |
| Notices | Issuance notices are delivered on-chain to a house. | Notices can be retrieved again. Read status stays on the original device. |

The social service and the sealed mail contract are enabled independently. If social sync is unavailable, players can still send sealed letters by address and submit feedback once the contract is configured. Practice mode simulates friends and ordinary mail in memory only.

<a id="v005-friends"></a>
### Adding friends in the plaza and syncing across devices

Open a player's profile in the plaza, check the full wallet address and choose **Add friend**. Alternatively, enter an activated player's address under **Friends**. Names and portraits are visual hints only. Saving or removing a contact is one-way. It requires no consent from the other player and sends them no notification. It grants no access to farms, storage or NFTs.

The first time you use the off-chain service in a browser tab, sign a login message with your wallet. The challenge expires after 5 minutes. A session lasts up to 24 hours. During that session, adding friends, sending ordinary mail and marking messages as read require no further signatures, gas or SEED. Signing out on one device leaves other sessions active.

<a id="v005-mail"></a>
### Ordinary mail and official identity

Activated players can exchange mail and replies with each other and with the administrator without adding each other as friends. In the Dashboard mailbox, the administrator can look up recipients by wallet or character. For a character lookup, Dashboard rechecks the holder before sending and delivers the message to that wallet. Selling a character or house leaves past correspondence with the original wallet. The official badge reflects who held the Genesis administrator role when the message was sent.

- Ordinary mail has no end-to-end encryption. The database operator can read its contents. The game administrator role grants no access to other players' inboxes. Never send a seed phrase, wallet private key or recovery code in any message.
- The client limits subjects to 96 UTF-8 bytes and bodies to 512 UTF-8 bytes across ordinary mail, sealed letters and feedback. The default interval for ordinary player mail is 30 seconds. The administrator can set it to any whole number from 0 to 86,400 seconds in Dashboard. Setting it to 0 disables this limit. Official mail is exempt.

<a id="v005-sealed"></a>
### On-chain sealed letters and key recovery

Both parties register separate messaging public keys under **Sealed → Keys**. Each wallet has one active key at a time. The sender selects a friend or enters a full wallet address. After review, the device encrypts the subject and body. Registering, rotating or revoking a key and sending a letter require transactions and network fees. Reading letters, restoring a backup and removing a local key require no transaction. If encryption fails or a valid key is missing, the client stops without sending ordinary mail.

`SealedPost` implements the ERC-7627 public key and delivery interfaces. BlockShire's v1 envelope uses a fresh content key for each letter. It encrypts the content with AES-256-GCM and uses X25519 and HKDF-SHA-256 to wrap the key separately for the sender and recipient. Each party can decrypt locally with the corresponding private messaging key. Addresses, time, public keys, session ID, ciphertext and its length, official status and the feedback flag are public on-chain. Delivery cannot be undone. The implementation has yet to undergo an independent security audit.

**Before registering each key**, download the encrypted backup and store its recovery code separately. On a new device, open **Restore backup** using the same wallet and game deployment, import the file and enter the code. Keep each version's backup and code. Rotating or revoking a key leaves past ciphertext unchanged. The old key can still decrypt those letters. If every device has lost that key and no usable backup and code remain, a wallet signature cannot recover the letters.

<a id="v005-feedback"></a>
### Sending encrypted feedback to the team

1. Open **Mailbox → Feedback**. The recipient is locked to the administrator wallet returned by this deployment's `Genesis.owner()`. Both wallets need active messaging keys. Check the full address and message before confirming the transaction. **The content is encrypted. Your address and the fact that you submitted feedback are public.**
2. At execution, `sendFeedback` rechecks the administrator address and both key versions. A change prevents delivery to the inbox. Ciphertext in a broadcast transaction may still be public. Sealed letters and feedback share a fixed 30-second interval per player and reject duplicate session IDs from the same sender. The administrator is exempt from the interval. Changing the ordinary mail setting has no effect here.
3. The administrator opens **Dashboard → NPC 与任务 → 玩家信箱 → 玩家反馈** (NPCs and quests → Player mailbox → Player feedback). Only messages delivered successfully through `sendFeedback` enter this folder. Players find submissions under **Sealed → Sent** and encrypted replies under **Sealed → Received**. When the administrator changes, new feedback goes to the new wallet. Previous feedback stays with its original recipient.

[Mailbox and sync guide (Chinese)](ver-005/MAILBOX.zh-CN.md) · [Sealed mail protocol and deployment (Chinese)](ver-005/SEALED.zh-CN.md) · [Changelog](../CHANGELOG.md)

---

[Ver. 004 contract review and gas measurements (Chinese)](ver-004/OPTIMIZATION.zh-CN.md) · Genesis 13 rules and economic settings remain unchanged. The revised storage layout requires a fresh deployment.

[Ver. 004 · Genesis 13 defaults and plot payback (Chinese)](ver-004/RELEASE-ECONOMY.zh-CN.md)

[Stamina, satiety decay and sleep](ver-004/MECHANICS.en.md#vitality) · [Genesis 13 results](ver-004/PILOT-BALANCE.zh-CN.md) · [Wheat Beer](ver-004/MECHANICS.en.md#beer) · [Tavern menu](ver-004/MECHANICS.en.md#menu)

<a id="economy"></a>
## Special chapter · One currency and public finances

**[Genesis 13 monetary rules and diagrams](ver-004/MONETARY.en.md)** · [Opening inventories](ver-004/ECONOMY.zh-CN.md) · [Player guide](ver-004/MECHANICS.en.md)

[Real-world references](ver-004/MONETARY.en.md#real) · [Fund flows](ver-004/MONETARY.en.md#flow) · [Quotes](ver-004/MONETARY.en.md#pool) · [Issuance and burns](ver-004/MONETARY.en.md#mint) · [Taxes and budgets](ver-004/MONETARY.en.md#budget) · [Price index](ver-004/MONETARY.en.md#index) · [Goods and consumption](ver-004/MONETARY.en.md#goods) · [Calibration](ver-004/MONETARY.en.md#release) · [Genesis 13 study](ver-004/PILOT-BALANCE.zh-CN.md) · [Internal review](ver-004/REVIEW.zh-CN.md)

Players earn SEED from sales and receive supplies on first equip. Official quotes follow real inventory and reserves. A daily budget controls new issuance. Taxes and spending move existing SEED. Burns reduce supply. The two tax arrows describe opposite trade directions.

```mermaid
flowchart TD
    I["Central Bank"] -->|Scheduled SEED issuance| M["Official commodity pools"]
    P["Players"] -->|Deliver crops or animal products| M
    M -->|Net sale proceeds| P
    P -->|Purchase principal| M
    M -->|Deliver inventory| P
    M -->|Withhold seller tax| T["Treasury"]
    P -->|Buyer tax or service fees| T
    P -->|Trade freely| X["Player market"]
    X -->|Transaction tax| T
    T -->|Allocate existing SEED| M
    T -->|Quests and public events| P
    T --> R["Strategic reserve"]
    T --> O["Operating expenses"]
    T --> B["Burn SEED"]
    B -.->|Room for future issuance only| I
```

The five tavern dishes use real ingredients. Only the service margin enters fiscal receipts. Public allocations replenish quests, livestock and events at 60%, 30% and 10% respectively. Prices are observed without automatic monetary intervention.

These rules apply to fresh Genesis 13 deployments. Existing rounds keep their contracts and assets.

<a id="v004"></a>
## Ver. 004 Genesis 13 · Multiple farms and asset transfers

**Ver. 004 candidate design notes.** RC7 is live. See [NFT metadata](#v005-metadata) for its asset queries. The numbers below correspond to the original white paper chapters. [Full rules and defaults](ver-004/MECHANICS.en.md) · [简体中文](MECHANICS.zh-CN.md#v004) · [Editor practice](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004)

[Genesis](#v004-draw) · [Equipment](#v004-equipment) · [Crops](#v004-crops) · [Livestock and pets](#v004-animals) · [Treasury and trading](#v004-trade)

<a id="v004-draw"></a>
### 04–05　Activation, initial sets and later releases

Activate with 1 test USDC. First equip enables bound sowing for six wheat, four cane or three potato crops according to the first eligible farm. The character receives no cash.

```mermaid
flowchart TD
  A["Activate wallet"] --> B["Request a founder"]
  A -->|Open batches available| F
  B --> C["Applicant draws one house and one farm"]
  B --> D{"All 13 founders allocated?"}
  D -->|Yes| E["Open batch and notify equipped houses"]
  E --> F["Genesis draw at pool, payment to Treasury"]
  C --> G["Shared Genesis design caps"]
  F --> G
  G --> H["Allocate by stock and weights, then mint"]
```

Genesis has 13 characters, 39 houses (24 / 12 / 3) and 39 farms (13 / 13 / 13). Thirteen complete sets with no other mints leave 26 houses and 26 farms. The administrator can release unreserved inventory in batches. Each batch covers one collection and charges either SEED or test USDC. Any active wallet can choose **Genesis draw** at the Wishing Pool, even without owning or equipping a character. Ordinary wishes award existing assets on a separate quota. [Supply, notices, payments and claims](ver-004/MECHANICS.en.md#draw)

<a id="v004-equipment"></a>
### 06 and 09　Ownership and management

```mermaid
flowchart TD
  W["Wallet"] --> A["Equip one character"]
  A -->|First equip of this ID| R["Enable starter sowing"]
  W --> F["Equip farms, initially up to three"]
  W --> H["Separate houses"]
  H -->|One per farm| F
  F --> P["Land, pens, repairs and crops"]
  W --> T["Pets and numbered livestock"]
  T -->|Assign or stable| F
  F -->|House attached| G["Manage this farm"]
  A -->|Access| G
```

**Character names.** An equipped character with `Name Status = Unnamed` can be named once for free using 1–10 ASCII letters or digits. The status becomes `Named` and `Renamed` changes from `No` to `Yes` even if the name matches the artwork label. Later changes at the plaza noticeboard cost 100 SEED each by default and must differ from the current name. The latest name or unused free choice follows the NFT on sale. [Character rights and claims](ver-004/MECHANICS.en.md#grant)

A character grants management access. An activated wallet can equip a farm first, then attach a house. Each farm needs its own house. Choose another house to change its fixed layout. The wallet shares the same slots across all characters, with one farm per terrain by default. The ranch shares its farm’s map destination. Switching destinations changes only the current focus.

```mermaid
flowchart TD
  A["Remove, replace or transfer"] --> B["Settle prior effects"]
  B --> C{"Which asset?"}
  C -->|Character| D["Manual play pauses without a character"]
  C -->|House| E["Pause manual actions only on that farm"]
  C -->|Farm| F["Free house and pets, return livestock and feed"]
  D --> G["Keep clocks and remaining effects"]
  E --> G
  F --> H["Regional base growth on the detached farm"]
```

A replacement removes the old asset before applying the new one. When replacing a plains farm with a coastal farm, the original crops remain on the plains. Changing a character or house keeps all livestock in place. [Equipment and settlement table](ver-004/MECHANICS.en.md#equipment)

<a id="v004-crops"></a>
### 10 and 13–14　Growth, harvest count and lifespan

At 1× one tick lasts two seconds and a day lasts 900 ticks or 30 minutes. Each farm calculates growth independently. The character contributes separately on each farm. Houses and pets affect only their assigned farm. Changes apply from the moment of settlement. Detached farms still experience maturity, drought, weather and expiry.

```mermaid
flowchart TD
  S["Consume one seed"] --> P["Crop on a farm plot"]
  P --> M["Ripe crop"]
  P -->|Death| X["Dead crop occupies plot"]
  M -->|Expiry| X
  M -->|Sickle harvest| C["Produce enters bag"]
  C --> R{"Another harvest left?"}
  R -->|Yes, keep deadline| P
  R -->|No| E["Empty plot"]
  X -->|Clear with sickle| E
```

Default expiry is 864,000 ticks (20 days) after sowing. Strawberries, blueberries and cranberries can yield twice, with regrowth at 125% of the regional duration. Other crops initially yield once. On sale, planted crops travel with the farm and the seller keeps produce already collected. [Regrowth and cleanup](ver-004/MECHANICS.en.md#cycles)

<a id="v004-animals"></a>
### 15 and 19　Adoption, withdrawal and pet assignments

```mermaid
flowchart TD
  V["Stackable voucher"] -->|Escrow and adopt| A["Stabled ERC-721"]
  A -->|Withdraw or detach farm| B["Owner’s bag"]
  B -->|Restable live animal| A
  A -->|Sale| C["Buyer’s bag, same ID"]
  B -->|Sale| C
  A -->|Death| D["Dead NFT keeps its ID"]
  B -->|Death| D
  D -->|Explicit sale as dead| C
  D -->|Paid disposal| X["Burn animal and voucher"]
```

Adoption starts the clock. Default lifespan is 140 days at 1×. Storage, transfers and moves between pens preserve hunger and lifespan. Withdrawal settles eligible completed products and ends incomplete cycles. Emptying a pen returns leftover feed. Death is permanent. No disposal charge applies to a sale. The Tavern Maid buys only living, idle, unlisted animals and burns both animal and voucher. [Animal care and trading](ver-004/MECHANICS.en.md#care)

Repeated taming is allowed. Each wallet initially equips up to three pets in total. Assign each to one farm. Removing the farm leaves the pets in the original wallet and releases the assignments. [Pet settings](ver-004/MECHANICS.en.md#balance)

<a id="v004-trade"></a>
### 20–22　Balances, stock and settlement

> [Markets, issuance and taxes](ver-004/MONETARY.en.md#pool) · [Opening settings](ver-004/ECONOMY.zh-CN.md)

```mermaid
flowchart TD
  A["Rename and draw receipts in SEED"] --> T["Unallocated income"]
  S["Settled charges and taxes"] --> T
  T --> R["Market funding"]
  T --> J["Separate quest, livestock and event budgets"]
  R --> K["Eligible commodity pools"]
  T --> P["Burn"]
  T --> W["Operations"]
  T --> N["Strategic reserve"]
  N -->|72 hour delay| R
```

Opening supply is 77,000 SEED with a 240,000 cap. Use seven completed UTC days to scale the 0.75% daily rate. Issue at most 1,000 per day for residual deficits after recycling. Official trade tax is 1% and the player market charges the seller 2%.

---

## Earlier releases and original chapters

The following record preserves earlier rules and playtests. Use the [current release rules](ver-004/MECHANICS.en.md) for Ver. 004.

> **Ver. 003 RC5** is live on Base Sepolia at an initial 10× speed. A total of 12 transactions completed 18 deployment steps. The [public record](../deployments/84532/ver-003-rc5/manifest.json) lists 37 addresses.
>
> [Play with a wallet](https://kkaqua.github.io/Blockshire/ver-003/player.html) · [Practice in Editor](https://kkaqua.github.io/Blockshire/editor/?view=play) · [Playtest and release](ver-003/MECHANICS.en.md#release)
>
> [Gameplay](ver-003/MECHANICS.en.md) · [Live settings](ver-003/MECHANICS.en.md#live-nft-rules) · [Economy tables](ver-003/ECONOMY.zh-CN.md) · [Deployment](../contracts/ver-003/ROUNDS.md#english). The sections below describe the Ver. 002 playtest.

> **Ver. 002 RC1 · Release candidate**　[Playtest](#rc1-playtest) · [Daily NPC jobs](#tavern-requests) · [Tool wear and replacement](#well) · [Clock speeds](#world-clock) · [Deployment sequence](#s43) · [Version archive](versions.md)

[简体中文](MECHANICS.zh-CN.md) · English · [Project overview](PROJECT.en.md)

<a id="rc1-playtest"></a>

## Ver. 002 RC1 · Player test

[Player portal](https://kkaqua.github.io/Blockshire/ver-002/play/) · [Admin console](https://kkaqua.github.io/Blockshire/ver-002/) · [Deployment](https://kkaqua.github.io/Blockshire/ver-002/deploy/) · [Toolbox](https://kkaqua.github.io/Blockshire/toolbox/)

**This round is fixed at 1×.** The clock shows **Day ticks** out of 900 per game day (30 minutes). **Base #** shows the actual Base Sepolia block height. Water on three consecutive game days for a watering streak. Crops follow their own growth schedules. Wheat on the plains takes about 44 hours without bonuses. Stock up before taking a timed delivery job. Faster speeds below are for comparison only.

The [deployment record](../deployments/84532/qa-002/) lists the 21 setup transactions confirmed on Base Sepolia on 19 December 2026. [Ver. 001](https://kkaqua.github.io/Blockshire/) keeps its own assets and progress.

1. **Connect a wallet.** Open the game in a wallet-enabled browser and select **Connect Wallet**. Use Base Sepolia (84532) and keep test ETH for gas. The game checks the published deployment and loads your progress. Returning players with a complete loadout enter their homestead directly.
2. **Activate once.** Check the remaining supply in each collection. Claim test tokens if needed, approve the exact payment and pay 1 MockUSDC or MockUSDT for 1,000 SEED. Activation reserves no NFT.
3. **Draw and equip.** Draw a character, house and farm individually or together. Wait for randomness, open each pack and claim any reserved delivery. Equipping all three unlocks farming once `Homestead.canPlay` returns true. Use **BlockShire → Player market** on the pack screen to trade for missing equipment. After entering the game, use **Map → Player market**.
4. **Explore.** Plant a seed, claim a watering can from the **Workshop** owner in the Market, fill it at your farm **Well**, then return to the plot and select **Water plot**. Watering stays disabled if you lack a can or the can is empty. To fertilize, select a plot from **Bag → Use fertilizer**. Accept requests from residents and track their deadlines under **Tasks**. Use **Map** to visit the ranch, market and tavern. Check farming, animals, stock, pets and job outcomes against contract reads and transaction receipts.

5. **Check your collection and forecast.** The **Collection** button opens six groups with 92 designs. The game highlights designs you currently hold, including live animals in pens. Locked designs open in full color with their attributes. The **Album** on the pack screen covers the 19 Genesis character, house and farm designs. Select the clock in the top left for today and the next six days on your equipped farm. Select a date to see its effects. The forecast updates at 06:00 in game.

**Wallet requests.** Wallets with [EIP-5792](https://eips.ethereum.org/EIPS/eip-5792) atomic support can combine the faucet, exact approval and activation into one request. Draws, equipment and tools form separate groups. Newly drawn assets must arrive before you equip them. A wallet may offer a smart account upgrade. Individual confirmations remain available. The game never automatically retries a declined batch and checks completed steps on reconnect.

**Artwork.** The game loads published Editor scenes and finalized NFT Studio artwork. Changes can sync in the same browser before publication. Artwork does not change ownership, attributes, rewards or progress on-chain.

**Evidence.** Record chain ID, round, transaction hashes and before-and-after readings. Check pending wallet transactions before retrying. The [RC1 guide](../contracts/ver-002/RC1.zh-CN.md) covers recovery and pauses. Keep local results separate from testnet observations.

## Design references and prior tests

White paper v0.10 recorded the first round on 15 December 2026. The sections below retain earlier evidence. Where rules differ, use the RC1 specification and contracts for the selected round.

**Ver. 002 · 19 December 2026 · Admin console**　[Setup and permissions](#admin-dashboard) · [Presets](#dashboard-presets) · [Management interfaces](#s43) · [Tests](#qa002-tests)

**Ver. 002 · 19 December 2026 · Talent management**　[Pre-mint setup](#live-talents) · [Race and design example](#talent-example) · [Player effects](#onchain-traits) · [13 talents](#s31) · [Day and night growth](#night-growth)

**Ver. 002 · Genesis character designs, 19 December 2026**　[All 13 founders](#s08) · [Hair and face](#genesis-appearance) · [Equipment and backgrounds](#genesis-equipment) · [Portraits and motion assets](../nft/ver-002/characters/genesis/README.md)

**Ver. 002 · River Market**　[Buildings and NPCs](#river-market) · [Daily NPC jobs](#tavern-requests) · [SEED issuance](#s20) · [Regular buyback budgets](#s21) · [Player market](#s22) · [Recipes](#genesis-inventory) · [Companions](#s19)

**Ver. 002 · Mechanics supplement, 17 December 2026 (local test record)**　[Farm and Items](#genesis-inventory) · [Well](#well) · [Six collections](#collections) · [Generations](#generation) · [Finite draws](#draw-coverage) · [On-chain traits](#onchain-traits) · [Day, night and seasons](#world-clock) · [Regional weather](#regional-weather) · [Crop cycles](#s11) · [Watering](#watering) · [Yield and mortality](#production) · [Feeding](#feeding) · [Scouting](#s40) · [Test results](#qa002-tests) · [Official store and buybacks](#s21)

**Ver. 002 · Visual design approved 16 December 2026**　[Packs](#s05) · [NFT art and traits](#s06) · [Homes and rooms](#s09) · [Farms](#s10) · [Ranch entrance](#ranch-gate) · [Controls](#s24) · [Art library](../frontend/ARTWORK.md)

**Ver. 002 · Ranch rules, 16 December 2026**　[Three animals per pen](#s15) · [Staggered feeding](#s39) · [Contract calls](#s43) · [Source and tests](https://github.com/kKAqua/Blockshire/blob/732a49b2290f82f4587dcc773847277c89b1c077/contracts/QA-002.md)

[First-round source](https://github.com/kKAqua/Blockshire/tree/3b43a649923b267494284aa636d60abc937f8cb2/contracts) · [Deployment and checks](#s53) · [qa-001](../deployments/84532/qa-001/README.md) · [Contents](#s02)

<a id="s01"></a>

## 01　Three choices for one harvest

[简体中文](MECHANICS.zh-CN.md#s01)

A player harvests wheat on Emerald Plains. To exchange wheat for SEED, first check [today’s requests](#tavern-requests), then compare the [regular buyback](#s21) quote and available budget. Feeding a visiting Sprout Slime could unlock a lasting growth bonus. Listing the wheat invites an entirely different question. Will a coastal farmer pay more for the ingredients?

### How players run a farm

Blockshire places characters, houses, farms and pets in player wallets. Each cycle, players choose crops, time interventions and find buyers based on local climate, maturity blocks and inventory. Players can tame Genesis pets and hold up to three pets per wallet.

### Three hypotheses for investors

| Hypothesis | Observed behavior | Counterevidence |
|---|---|---|
| Climate drives trade | Cross-region purchases for feeding | Buybacks dominate |
| Encounters bring players back | Players save crops and return to feed | Most encounters expire |
| Portable game state | A script reconstructs the same farm | A private API is required |

> Round qa-001 is deployed on Base Sepolia. Sections 53–56 distinguish on-chain results, simulations and open playtests. Demand, liquidity and retention remain unmeasured.

### Scope of the pilot

In a local replay a Plains grower buys frost flowers from a Highlands grower, tames Gaia Dragon and sells it to the same grower. This tests settlement. A public pilot must establish whether players choose to trade repeatedly.

<a id="s02"></a>

## 02　How to read this edition

[简体中文](MECHANICS.zh-CN.md#s02)

Players can start with the first session and use the catalogues to plan crops. Investors can start with the economy and validation plan, then trace assumptions to the production rules. Both editions share section numbers.

- [01　Three choices for one harvest](#s01)
- [02　How to read this edition](#s02)
- [03　Your first session](#s03)
- [04　Admission and treasury](#s04)
- [05　Draws, randomness and minting](#s05)
- [06　Ownership and asset utility](#s06)
- [07　Genesis and future generations](#s07)
- [08　The thirteen founders and talents](#s08)
- [09　Houses and equipment changes](#s09)
- [10　Farm climates, world time and weather](#s10)
- [11　Crop catalogue and climate factors](#s11)
- [12　Seed costs and harvest quotes](#s12)
- [13　Tools and growth settlement](#s13)
- [14　From planting to harvest](#s14)
- [15　Ranch animals and products](#s15)
- [16　When monsters appear](#s16)
- [17　Taming and probability](#s17)
- [18　Genesis bestiary](#s18)
- [19　Gaia Dragon and the three slots](#s19)
- [20　How SEED moves](#s20)
- [21　Buybacks and budget pressure](#s21)
- [22　How the player market settles](#s22)
- [23　River Market, daily requests and crafting](#s23)
- [24　What players see](#s24)
- [25　How the protocol runs independently](#s25)
- [26　Client-independent acceptance test](#s26)
- [27　What the first cohort can establish](#s27)
- [28　What the pilot can measure](#s28)
- [29　Delivery gates and open questions](#s29)
- [30　Implementation reference](#s30)
- [31　Talent names and effect boundaries](#s31)
- [32　What the local contracts do](#s32)
- [33　From payment to three assets](#s33)
- [34　Cross-generation equipment](#s34)
- [35　The first seven crops](#s35)
- [36　Two-wallet replay and results](#s36)
- [37　Permissions and reproduction](#s37)
- [38　Nine additional regional crops](#s38)
- [39　Ranch costs and production](#s39)
- [40　Encounter timing and rarity](#s40)
- [41　Pet reservations and delivery](#s41)
- [42　A two-wallet Gaia Dragon replay](#s42)
- [43　Integration and verification](#s43)
- [44　Trading and receiving assets](#s44)
- [45　Order states and cancellation](#s45)
- [46　Partial fills and reconciliation](#s46)
- [47　Trading frost flowers and Gaia Dragon](#s47)
- [48　Trading without a frontend](#s48)
- [49　When to start a fresh farm](#s49)
- [50　Finding the right farm](#s50)
- [51　Randomness for draws and taming](#s51)
- [52　Two rounds with the same wallet](#s52)
- [53　What the first deployment proves](#s53)
- [54　Which contracts belong to this round](#s54)
- [55　Deployment costs and reserves](#s55)
- [56　The first player test](#s56)

### Status of rules and values

Design commitments describe intended product rules. Tables and formulas marked proposed or illustrative are inputs for balance testing. Open decisions require calibration. Sections 32–56 identify tested functions and conditions.

For RC1, use the [current contracts](../contracts/ver-002/src/) and [test cases](../contracts/ver-002/test/). Sections 53–56 document [Ver. 001](#s53). Earlier examples pinned to specific commits describe those revisions.

> **Timing.** In earlier production and care examples, read “blocks” as RC1 game ticks and durations as 1× values. Divide those durations by the speed of a 10× or 100× round. Listing deadlines and block-based mint restrictions still use real blocks. [Clock rules](#world-clock)

<a id="s03"></a>

## 03　Your first session

[简体中文](MECHANICS.zh-CN.md#s03)

Check activation and the three Genesis inventories before paying. Activation grants starter funds and mint eligibility. Each draw reserves stock separately. Activated wallets may trade. Farming requires an equipped character, house and farm.

```mermaid
flowchart TD
    A["Connect and check stock"] --> B{"Activated?"}
    B -->|No| C["Pay 1 MockUSDT or MockUSDC and receive 1,000 SEED"]
    B -->|Yes| D["Load assets and draw history"]
    C --> D
    D --> E["Request a free draw if available"]
    D --> F["Trade on the market"]
    E --> G["Automatic mint attempt on fulfillment"]
    G --> H{"All three slots equipped?"}
    F --> H
    H -->|Yes| I["Start farming"]
    H -->|No| J["Obtain and equip missing assets"]
```

### Ver. 002 · The first wheat crop

Spend 5 SEED to sow wheat on Emerald Plains. The balance falls from 1,000 to 995. With no boosts or tools, the Plains reduce the 99,000-tick base to **79,200 ticks, about 44 hours at 1×, 4 h 24 min at 10× or 26 min 24 sec at 100×**. Wheat starts hydrated. Its first drought threshold is 72 hours of effective dryness, so even without rain or manual watering this crop matures before drought can damage it.

Assume wheat buybacks are enabled and funded. A clear finish yields three units. Redeeming them at 2 SEED each leaves 1,001 SEED. A rainy finish yields three or four units, leaving 1,001 or 1,003. The reserve must cover the redemption. Network fees are separate. See [weather settlement in §13](#production).

### On the next visit

Read the equipped assets, remaining blocks per plot, available inventory and pending draws. If a crop is growing, use its maturity block to decide whether to wait offline or spend fertilizer now.

In Ver. 002, care timers keep running while you are away. Check [crop moisture](#watering) and [animal hunger](#feeding) on return. Ripe crops can wait. Animals with a product ready can still starve.

<a id="s04"></a>

## 04　Admission and treasury

[简体中文](MECHANICS.zh-CN.md#s04)

Each wallet activates once per round, including an administrator playing with that wallet. Pay 1 enabled MockUSDT or MockUSDC. Once the treasury receives the full test payment the wallet receives 1,000 SEED. Switching tokens cannot repeat the grant. These tokens belong to the test round.

| Step | Contract action | Failure behavior |
|---|---|---|
| Quote | Display token address, amount, version and remaining stock per category | Refresh stale quotes |
| Approval | Approve amount in token base units | Approval reserves no seat |
| Activation | Verify inactive wallet, amount, version and exact receipt | Revert on any mismatch |
| Grant | 1,000 SEED and eligibility for three categories subject to stock | No repeat grants |
| Resume | Read entitlements, pending draws and equipment | Resume after disconnect |

### Who gets the last Genesis asset?

**Activation has no headcount cap.** Each activated wallet gets one free attempt per Genesis category, with no repeat draws. The first successful request takes the last available slot. Wallet 14 still receives 1,000 SEED and can request any remaining category. Separate pools do not guarantee complete sets for the first 13 activations.

> Per category, minted copies including admin stock + unresolved reservations + fixed outcomes awaiting delivery ≤ 13.

The admin may enable or disable the two six-decimal tokens. Activation costs 1,000,000 base units. Stale versions revert. Genesis requests cost no additional SEED. Network fees still apply.

<a id="s05"></a>

## 05　Draws, randomness and minting

[简体中文](MECHANICS.zh-CN.md#s05)

**One draw-and-mint action requests one asset.** The wallet sends a request that reserves stock. When verifiable randomness arrives asynchronously, the contract fixes the outcome and attempts to mint directly to the requesting wallet. Normal delivery needs no claim signature.

**Ver. 002 browser preview**　Characters use gold packs, Cottages silver and Farms blue. Start with any collection. Sixteen matching packs turn in a circle, slowing over the first two seconds and then moving at a steady pace. Each pack turns to face the player as it reaches the centre. Drag or pause the carousel to choose a pack.

**Open Pack** and **Reveal Card** control the browser preview. A connected client should reveal the recorded outcome. Replaying the animation never requests a new draw.

| State | Recorded state | Next action |
|---|---|---|
| LOCKED | Inactive wallet or no unreserved stock | Check activation and inventory |
| AVAILABLE | Unused wallet and category eligibility | Submit and reserve one slot |
| PENDING | Request ID, applicant and reserved slot | Await randomness and character queue order |
| FULFILLED | Fixed character ID or property design | Attempt automatic minting, retry delivery if needed |
| MINTED | Asset ID, amount, event | Read balance and restore UI |

### How the pools allocate assets

Characters are sampled uniformly without replacement. Different wallets may receive the same property design. A full design drops out of the pool. The remaining weights keep their original ratio. Once the treehouse is gone, the other houses use 70 to 25. See [fixed supply](#draw-coverage).

### When delivery is deferred

Characters settle in request order. A missing earlier word can block later characters. Properties settle in callback order. If the receiver rejects the transfer or callback gas runs low, the fixed result remains FULFILLED. The player or admin can retry delivery only to the original wallet. No redirection, reroll or duplicate mint is possible.

> The testnet adapter uses Chainlink VRF v2.5. Section 51 covers delivery and retries. Live fulfillment still needs validation.

<a id="s06"></a>

## 06　Ownership and asset utility

[简体中文](MECHANICS.zh-CN.md#s06)

> **This section records Ver. 002.** In Ver. 004 RC7 and Ver. 005, houses and farms each use ERC-721 and the full token ID. [See current and upcoming rules](#v005-metadata)

Characters and pets move as individual identities. Houses, farms, crops and items of the same type use quantity balances. Asset type, generation and unique identity are distinct fields.

| Asset | Standard | Origin | Primary use |
|---|---|---|---|
| Admission | Wallet record | Activation | Minting and trading. Farming also requires three equipped assets. |
| SEED | ERC-20 | Minted on activation and NPC job delivery, transferred on buybacks and trades | [Settlement](#s20) |
| Character | ERC-721 | Genesis draw, later mint or trade | Identity, talent |
| House | ERC-1155 | Genesis draw, later mint or trade | Interior, storage |
| Farm | ERC-1155 | Genesis draw, later mint or trade | Climate, ranch and scouting area |
| Pet | ERC-721 | Genesis taming, later mint or trade | Growth boost |
| Seeds and livestock | Farm · ERC-1155 | Purchase or live animal return | Consume on planting or stabling. Track each plot or animal position separately. |
| Crops and animal products | Farm · ERC-1155 | Harvest or collect | Trade, fill [NPC job requests](#tavern-requests), feed animals or craft from eligible inputs |
| Fertilizer and feed | Items · ERC-1155 | Craft only | Consume once per cycle to accelerate production |
| Watering can and bucket | Items · ERC-1155 | One free claim each after activation | Refill at the well to water plots or top up a trough. Reusable. |

SEED is the currency. Seeds and harvested goods use distinct IDs. A wild monster starts as an encounter record. Successful feeding reserves a claim. Only a successful [claimPet() transaction in §41](#s41) mints the pet. Two Gaia Dragons can share species M005 while having separate token IDs.

<a id="collections"></a>

### Ver. 002 · Six NFT collections

| Contract | IDs in this round | Gallery view |
|---|---|---|
| GenesisCharacters · ERC-721 | 0–12 | [Portraits and traits of all 13 founders](#s08) |
| Houses · ERC-1155 | 0–2 | Wooden Cottage, Country Manor, Mystic Treehouse |
| Farms · ERC-1155 | 0–2 | Emerald Plains, Sunshore Coast, Frostpeak Highlands |
| [Farm · ERC-1155](#genesis-inventory) | Seeds 3000–3015, crops 4000–4015, livestock 5000–5010, products 6000–6010 | 54 production designs |
| [Items · ERC-1155](#well) | Fertilizer 7000, feed 7001, watering can 7002, bucket 7003 | 4 Genesis tools and supplies. Later designs start at #7004. |
| Wildlife · ERC-721 | Sequential from 1 at claim | Generation and design ID select the artwork. Token ID identifies the individual. |

Within a chain and round, identify an asset by **collection address and token ID**. Houses #0 is a Wooden Cottage. Farms #0 is Emerald Plains. They have independent balances, approvals and listings. Approving the market for houses grants no access to farms.

**Farms holds equippable land. Farm holds production goods.** Resolve land, production goods and tools via `Homestead.farms()`, `farmGoods()` and `items()`. Each has its own approvals and BaseURI.

The [Ver. 002 catalog](../nft/ver-002/) has 92 display files, including 15 shared descriptions for Genesis pet designs. An entry makes no claim about ownership or issuance. The [Ver. 001 archive](../nft/ver-001/) keeps the earlier IDs. Its IPFS paths were never set on the first deployment.

### Ver. 002 · How a card gets its traits

Character Studio supplies the [final portraits and traits](#s08) for all 13 founders. The [art manifest](../nft/ver-002/manifest.json) also lists portraits of three houses and three farms. The preview uses local examples for its card labels. Updating the files leaves minting, on-chain display paths and gameplay bonuses unchanged.

After integration, verify the round addresses and mint result. Read `tokenURI(id)` for characters and pets or `uri(id)` for houses, farms and inventory. Cards can show the JSON image and attribute list. If loading fails, retain the address and ID and let the player retry. Use the on-chain queries below for trading, equipment and yield decisions.

<a id="onchain-traits"></a>

### Ver. 002 · Which traits affect play?

**What does this asset grant?** Call `traits(tokenId)` on its collection or `Genesis.assetTraits(collection, tokenId)` on the game. The result contains category, generation number and label, design ID, variant and climate. Read `bonuses` for growth, first watering, fertilizing, coastal growth, taming and pet amplification. Read `special` in order for tropical growth, lucky harvest, encounter rate, night growth, flower growth, wear reduction and cold growth. For characters, houses, farms and pets, `effect` and `bonusBps` preview the first nonzero effect. 1,000 bps equals 10%. Unminted or burned ERC-721 IDs revert. Registered ERC-1155 types remain queryable at zero supply.

**What is active for this player?** `Homestead.activeEffects(player)` returns growth rate, the pet contribution already included in it, first watering credit, fertilizer credit and taming multiplier in basis points. Growth and taming include the 10,000 baseline. Check `inspect` for individual plot eligibility. Marina has a 1,200 bps coastal growth bonus. Without pets or other modifiers, equipping her gives 10,000 on the Plains and 11,200 on the Coast.

Get the resolver from `Homestead.talentLogic()`. Use `activeAt(player,revision)` for the seven totals and `ratesAt(player,crop,revision)` for day and night rates including the baseline, equipment, pets and crop tags. Pass the current `TalentBook.revision()` for a new planting or the bed’s `talentVersion` for an existing crop. Use `inspect` for actual progress and maturity.

| Attribute | On-chain source |
|---|---|
| Character identity, generation, race and loadout | `GenesisCharacters.identity`, `Homestead.raceName`, `equipped` and `raceOf`. The 13 Genesis characters have [13 active talents](#s31). |
| House or farm, generation and climate | `Homestead.propertyInfo(kind, id)`. Farm climate determines crop and breed eligibility. |
| Seed price, maturity, water interval, feed and production cycle | `Homestead.crops`, `duration`, `waterInterval`, and `Wildlife.breeds`, `cycle`, `feedInterval`. |
| Water and tools | Seed and livestock traits include `waterCapacity` and `waterPerBlock`. Tools expose `wellCostBps` and `usesPerFill`. Read live balances from [Workshop](#well). |
| Pet species, generation, original tamer and bonus | `AttributeRegistry.petDesignOf(id)`, `Wildlife.pets` and the wallet’s aggregate `boost`. |

### Reading bonuses in JSON

These values describe the initial catalog. Check the active on-chain configuration for gameplay.

[Aqua](../nft/ver-002/metadata/GenesisCharacters/0.json) shows `Growth` and 500 under `Bonus (bps)`, adding 5% to crop growth while equipped. [Elowen](../nft/ver-002/metadata/GenesisCharacters/1.json) adds 2,000 bps relative to the first watering credit, taking it from 10% to 12%. A held [Gaia Dragon](../nft/ver-002/metadata/Wildlife/1/5.json) contributes 25%. Equipping Void raises that contribution to 27.5%. The dragon’s file keeps its intrinsic 25%. Genesis characters without an implemented talent and Genesis houses display None and 0. Farms carry a climate. Seeds and livestock list durations by climate.

In Ver. 002, the Genesis owner can use `setBaseURI(collection, uri)` to update one display directory at a time. Characters use decimal IDs, pets use generation and design ID, and ERC-1155 files use 64 lowercase hexadecimal digits. An empty path gives on-chain JSON by default. Clearing a path restores it. **A changed or unavailable file can mislead a wallet or hide a card. Settlement continues to use the on-chain records.**

> The game tracks harvests by wallet and farm ID and assigns ranch pens by wallet. Selling a farm transfers one unit. Harvest history, room layout and orders stay with the seller.

<a id="s07"></a>

## 07　Genesis and future generations

[简体中文](MECHANICS.zh-CN.md#s07)

<a id="generation"></a>

### Generation identity and eligibility

Each collection keeps its contract across generations. Verify the chain and deployment round, then read `Genesis.generationOf(collection,id)` for the permanent generation number and display label. The on-chain `uint32 generation` starts at 1. Transfers, equipment changes, new artwork, BaseURI edits and later releases preserve this identity.

| On-chain number and JSON `Generation ID` | Wallet and client `Generation` label |
|---:|---|
| 1 | Genesis |
| 2 | 2 |
| 3 | 3 |
| 4 and above | Decimal string of the number |

Display the label and use the number for eligibility. To check current ownership of a particular Genesis house, call `Genesis.holdsGeneration(player,houses,id,1)`. ERC-721 checks the current owner and ERC-1155 checks for a positive balance. Registered house designs can have readable traits at zero supply. Any benefit must specify eligible collections and track claims separately. The [54 Farm and 4 Items designs](#genesis-inventory) also carry the Genesis label. The [NPC job board](#tavern-requests) chooses from predefined templates independently of past mints.

### Independent generations

Characters, houses, farms, pets and custom items start at generation 1 and advance independently. The administrator selects a higher number with `setGeneration` and sets design capacity with `setDesignCapacity`. Each new generation starts at zero capacity. Capacity cannot fall below the registered count. **There is no automatic rollover or sellout prerequisite.**

Genesis production goods and all four tools and supplies are fixed at generation 1, displayed as `Genesis`. Advancing the custom item generation preserves existing designs, recipes and claim records.

Each design uses one registration slot. Talents remain editable after the first mint. Further copies count toward lifetime supply. Each character or pet receives its own ERC-721 ID. Property IDs advance independently. For example, 200 new houses in generation 2 take Houses #3–202 while the next farm remains Farms #3. Advancing a generation leaves existing NFTs and enabled recipes intact.

<a id="live-talents"></a>

### Configure attributes before opening minting

All generations start with administrator-approved initial values. A new Genesis round starts with a blank draft. The owner can review the [example plan](https://github.com/kKAqua/Blockshire/blob/308d2d9e79bde342933e20e26b80451f261a8147/contracts/config/genesis.example.json), including races, equipment bonuses, farm climates, pet growth, production, water use and tool effects. Confirmation binds the digest of the entire plan. Later generations register individual designs before opening issuance.

**The administrator can add, reduce or disable talents after minting. Changes apply to existing NFTs.** Ownership, generation, design, race, supply limits and permitted issuance routes stay intact. Buyers can check the current profile and edit history. A pending draw retains its assigned design and uses the current talents on delivery.

<a id="talent-example"></a>

### Adding a second Human talent

Genesis design #0, Aqua, starts with 5% faster crop growth in the example. Fertilizer normally credits 20% of the target. The following hypothetical edits assume no other fertilizer modifiers.

| Admin action in sequence | Aqua’s fertilizer credit | Human credit in other generations |
|---|---:|---:|
| Start with the example and no fertilizer bonuses | 20% | 20% |
| Give all Humans 20% stronger fertilizer | 24% | 24% |
| Give Genesis character design #0 a 30% modifier | 26% | 24% |
| Set that design’s modifier to zero | 20% | 24% |
| Clear the override to restore inheritance | 24% | 24% |

Resolve each effect independently. **A design override takes priority, followed by a race override and then the registered value.** Only one value applies per effect. Aqua keeps her growth bonus throughout. A design targets every copy with the same collection, generation and design ID. Race settings cover existing and future characters of that race.

Current profiles and equipped effects update after confirmation. Passive growth uses the talent revision at planting for the entire crop cycle. Equipment and pet changes settle elapsed blocks under the prior loadout. First watering, fertilizing and taming use the settings at action time. A pending feeding request keeps its original chance. Sowing commits the lucky roll. Scouting locks the encounter chance. Successful tool use incurs wear at the current rate.

[Section 31](#s31) describes the 13 supported effects. A new settlement rule requires contract logic. Built-in JSON reflects the current settings. Republish external files after edits. See the [admin and client guide](https://github.com/kKAqua/Blockshire/blob/308d2d9e79bde342933e20e26b80451f261a8147/contracts/TALENTS.md).

<a id="admin-dashboard"></a>

### Standalone console and administrator permissions

[Source and setup](https://github.com/kKAqua/Blockshire/blob/308d2d9e79bde342933e20e26b80451f261a8147/contracts/admin/README.md) · [简体中文](MECHANICS.zh-CN.md#admin-dashboard) · [Contract interfaces](#s43)

The console runs separately from the player interface. It opens in a local sandbox with 92 Genesis designs across six collections and sample balances. Reloading the page discards simulated changes. Players can interact with the contracts even when the console is offline.

<a id="dashboard-presets"></a>

**Dashboard defaults**　The sandbox and draft editor use the [dashboard plan](https://github.com/kKAqua/Blockshire/blob/308d2d9e79bde342933e20e26b80451f261a8147/contracts/config/genesis.dashboard.json). Both plans contain all 13 [original talents](#s31) and the same crop tags. Of 92 designs, 86 share their initial values. The six suggestions cover houses and farms. Edit initial values and seed tags in the Genesis draft. For later generations, register the design, configure race or design effects in talent management, review them and open minting.

| Assets | Effects in this plan |
|---|---|
| Wooden Cottage, Country Manor, Mystic Treehouse | Respectively increase the first watering credit, fertilizer credit and combined pet bonus by 5% each |
| Emerald Plains, Sunshore Coast, Frostpeak Highlands | Respectively increase fertilizer credit by 5%, coastal crop speed by 2% and relative taming probability by 5% |
| [Fertilizer, feed, watering can and bucket](#genesis-inventory) | Unchanged. Fertilizer adds 20% progress, feed cuts the production cycle by 20%, the can spends 10% of the well on three plots and the bucket spends 20% on one trough |

The cottage alone increases a 10% first watering credit to 10.5%. The draft editor can also restore the [original fixture](https://github.com/kKAqua/Blockshire/blob/308d2d9e79bde342933e20e26b80451f261a8147/contracts/config/genesis.example.json). Both plans use the same issuance rules. The [six suggested display files](../nft/ver-002/presets/dashboard.json) are stored separately. Live mode reads the finalized plan and current talent settings of the selected round.

**Before opening** the administrator can edit initial talents, climates, production cycles, water use and tool settings, check the digest and export genesis.json. The Genesis owner submits and finalizes the plan during deployment. A finalized plan can be copied into a new round. In an open round, [live talents](#live-talents) govern bonus updates.

**During operation** the administrator reviews the current value, proposed value and scope of a change before confirming the transaction in a wallet. The contracts enforce ownership. One wallet can hold all three roles.

| Owner | Action | Effect on players |
|---|---|---|
| Homestead | Advance character, house, farm, pet or custom item generations, set capacity, register designs and configure caps, triggers and payment | Public minting starts disabled. Recipe changes require a new player quote. Genesis draws and production assets retain their authorized mint routes |
| Homestead | Edit race or design talents and review affected designs and existing copies | Existing copies share the update. A design override takes priority. Clearing restores inheritance. An explicit zero disables the effect |
| Homestead | Set retail and buyback prices, listings, daily budgets and recipe vault transfers | Listings use actual token IDs. Recipe vaults can forward SEED only to the reserve and NFTs only to official stock |
| Genesis | Enable or disable each test payment token and update each collection’s BaseURI | Existing activations remain valid. Display JSON cannot change settlement |
| Treasury | Withdraw from the main treasury to a specified address | The buyback pool is separate and has no discretionary withdrawal control |

**Issuance example.** To add a second-generation farm, advance Farms to generation 2, set its design capacity and register the new design. The owner could then require summer, set a lifetime cap and charge 100 SEED, 25 wheat and 25 wool per mint before enabling public issuance. These example amounts do not set a live price. Design capacity, lifetime issuance and per-wallet limits are independent.

**Verification.** Live mode requires a completed manifest for the selected round. The console checks the chain, contract addresses, runtime code hashes and finalized plan digest. It reads a block snapshot and exposes transaction hashes for review. Operators can compare individual JSON files or export a batch. Publishing the display files remains a separate step. Existing rounds retain their original interfaces.

<a id="draw-coverage"></a>

### Fixed Genesis supply

| Collection | Designs and lifetime caps | Total | Initial selection |
|---|---|---:|---|
| Characters | #0–12, 1 each | 13 | Uniform without replacement |
| Houses | Wooden Cottage 8, Country Manor 4, Mystic Treehouse 1 | 13 | 70 / 25 / 5 |
| Farms | Emerald Plains 5, Sunshore Coast 4, Frostpeak Highlands 4 | 13 | 34 / 33 / 33 |

**One free request per activated wallet per category. No paid repeats. Transferring an NFT never restores the draw.** Each category has independent inventory. The request reserves a slot. The callback selects a design. Full designs drop out and surviving weights stay proportional. Requests stop when all slots are taken. Network fees still apply.

For the three categories above, the administrator can mint unreserved stock to the official store without activation, triggers or payment. Genesis limits are fixed in the contract. Administrative issuance pauses for a category while assignments are pending. Fixed outcomes remain reserved until delivered. Buybacks and transfers never replenish issuance limits.

The three pools above have a combined ceiling of **39 copies**. Administrators can use `MintController.mintStock` to mint registered designs from all six collections into official inventory, including 15 Genesis pet designs, 54 production goods and four items. Applicable caps and reservations still hold. Players can also [scout and tame pets](#s40).

### Configuring a design from generation 2 onward

| Step | Administrator settings | Defaults and limits |
|---|---|---|
| Designs and bonuses | `GenesisPlan` and `AttributeRegistry` store initial values. `TalentBook` manages race and design changes | Characters, houses and farms support all 13 effects. Pets support growth and the seven conditional effects. Edits apply to existing NFTs. |
| Issuance | `MintController.configure` sets availability, lifetime and per-wallet limits and an optional lifetime supply freeze | Public issuance starts disabled. A 0 limit means unlimited. Frozen supply cannot change. |
| Triggers | Block range, world day, activation age, cooldown, season, time, weather, climate, equipment generation, race, harvests, crops, animals, designated pets and balances | `TriggerRegistry` requires every enabled check. Unset conditions pass. Any allowed choice in a single mask can match. |
| Recipe per mint | SEED and round NFTs, up to 16 entries | Empty recipes are free. Any failed payment reverts the transaction. |

For example, a summer-only generation 2 farm could require 100 SEED, 25 wheat (#4000) and 25 wool (#6002). After granting approvals, a player calls `mint` with the expected configuration version. The contract verifies eligibility and supply, transfers materials to the farm recipe vault and mints the farm. SEED can go directly to the reserve. Vaults can only forward NFTs to store inventory and SEED to the reserve. This is an illustrative recipe.

An inventory condition includes a collection address, ID and minimum quantity. For example, wheat is Farm #4000 and crafted feed is Items #7001. A mismatched address and ID cannot be saved.

[Issuance and administration](https://github.com/kKAqua/Blockshire/blob/308d2d9e79bde342933e20e26b80451f261a8147/contracts/GENERATIONS.md) · [Client reads](https://github.com/kKAqua/Blockshire/blob/308d2d9e79bde342933e20e26b80451f261a8147/contracts/scripts/generations.mjs)

> A player can equip Genesis character #2, a generation 2 house, a Genesis Plains farm and three pets from different generations.

<a id="s08"></a>

## 08　The thirteen founders and talents

[简体中文](MECHANICS.zh-CN.md#s08)

The 13 founders include five men, six women, Void and Zero. Void has the Neutral gender trait. Zero uses only the Automata race component and has no gender field. Select a founder’s name to open their NFT metadata.

![Final portraits of Genesis characters #0–12 with their chosen backgrounds](../nft/ver-002/characters/genesis/Genesis-Portraits.png)

[Full-size portraits](../nft/ver-002/characters/genesis/Genesis-Portraits.png) · [Four directions](../nft/ver-002/characters/genesis/Genesis-Views.png) · [Character assets and motion](../nft/ver-002/characters/genesis/README.md)

### Identity and talents

All 13 characters belong to the `GenesisCharacters` ERC-721 collection. They share `Genesis` as their `Generation`, `1` as their `Generation ID` and `Character` as their `Category`. Each character’s `Design ID` and `Variant` match the ID below. Studio numbers race components separately. For example, Aqua is character #0 and Human is component `RACE-01`.

| ID | Founder | Race | Gender | Skin Tone | Talent effect | Ver. 002 |
|---|---|---|---|---|---|---|
| 0 | [Aqua](../nft/ver-002/metadata/GenesisCharacters/0.json) | Human | Male | Petal | All crops +5% speed | Implemented |
| 1 | [Elowen](../nft/ver-002/metadata/GenesisCharacters/1.json) | Elf | Female | Petal | First watering credit +20% | Implemented |
| 2 | [Kael](../nft/ver-002/metadata/GenesisCharacters/2.json) | Drakari | Male | Ember | Tropical crops +15% | Implemented |
| 3 | [Luna](../nft/ver-002/metadata/GenesisCharacters/3.json) | Lunari | Female | Petal | 5% chance of one extra unit | Implemented |
| 4 | [Orion](../nft/ver-002/metadata/GenesisCharacters/4.json) | Flugel | Female | Petal | Encounter chance ×1.10 | Implemented |
| 5 | [Nyx](../nft/ver-002/metadata/GenesisCharacters/5.json) | Vampire | Male | Petal | Night speed +15% | Implemented |
| 6 | [Flint](../nft/ver-002/metadata/GenesisCharacters/6.json) | Dwarf | Male | Peach bloom | Fertilizer effect +20% | Implemented |
| 7 | [Marina](../nft/ver-002/metadata/GenesisCharacters/7.json) | Maridian | Female | Petal | Crop growth +12% on the Coast only | Implemented |
| 8 | [Fenrir](../nft/ver-002/metadata/GenesisCharacters/8.json) | Wildkin | Male | Dusty rose | Taming chance ×1.15 | Implemented |
| 9 | [Flora](../nft/ver-002/metadata/GenesisCharacters/9.json) | Floralis | Female | Petal | Flowers +20% speed | Implemented |
| 10 | [Zero](../nft/ver-002/metadata/GenesisCharacters/10.json) | Automata | — | — | Tool wear −20% | Implemented |
| 11 | [Yuki](../nft/ver-002/metadata/GenesisCharacters/11.json) | Nivara | Female | Petal | Cold crops +15% | Implemented |
| 12 | [Void](../nft/ver-002/metadata/GenesisCharacters/12.json) | Aetherborn | Neutral | Pure Black | Pet effects ×1.10 | Implemented |

All 13 talents in the [initial example](#live-talents) are implemented in local Ver. 002 contracts. Each character JSON retains its artwork and motion along with the effect. On-chain settings determine gameplay. See [section 31](#s31).

> Apply relative modifiers multiplicatively. Fenrir raises a 5% taming chance to 5.75%. Void turns a combined 34% pet boost into 37.4%.

<a id="genesis-appearance"></a>

### Hair and face

The tables use the exact values saved in Character Studio. Eyes, eye color and mouth are separate traits. For a `Custom` hair color, the hex value gives the chosen shade. Void retains a saved color even with the Bald hairstyle.

| ID | Founder | Hairstyle | Hair Color | Hair Color Hex | Eyes | Eye Color | Mouth |
|---|---|---|---|---|---|---|---|
| 0 | Aqua | Side Bangs | Chestnut | `#8d4d36` | Blank | Midnight | Flat |
| 1 | Elowen | Long Blunt Bangs | Gold | `#f2c05b` | Cute | Emerald | Dot |
| 2 | Kael | Buzz Cut | Pewter | `#817895` | Angry | Amber | Wicked |
| 3 | Luna | Short Bob | Orchid | `#ac79c6` | Cute | Violet | Bunny Teeth |
| 4 | Orion | Long Blunt Bangs | Custom | `#ed8cbd` | Cute | Ruby | Dot |
| 5 | Nyx | Side Bangs | Custom | `#713c64` | Angry | Ruby | Twin Fangs |
| 6 | Flint | Full Beard | Silver White | `#e5e4e0` | Blank | Olive | Flat |
| 7 | Marina | Long Curls | Custom | `#d96771` | Cute | Emerald | Dot |
| 8 | Fenrir | Side Bangs | Silver White | `#e5e4e0` | Cute | Midnight | Dot |
| 9 | Flora | Short Bob | Jade | `#57ae86` | Cute | Emerald | Drool |
| 10 | Zero | — | — | — | — | — | — |
| 11 | Yuki | Short Bob | Frost | `#d4f6ff` | Cute | Sapphire | Dot |
| 12 | Void | Bald | Black plum | `#372944` | Glowing Eyes | Violet | Dot |

<a id="genesis-equipment"></a>

### Equipment and background colors

Outfit and Headwear can each be removed. `None` means the slot is empty. A dash means the character has no such slot. Zero still has a portrait background color. The Studio revision identifies the saved design for each character. All 13 belong to generation 1.

| ID | Founder | Outfit | Headwear | Background Color | Studio revision |
|---|---|---|---|---|---|
| 0 | Aqua | Farmer | None | `#3c5776` | 2 |
| 1 | Elowen | Fairy Dress | None | `#8ba589` | 1 |
| 2 | Kael | Dragonscale Armor | None | `#cd7774` | 1 |
| 3 | Luna | Maid Dress | Crescent | `#a88aba` | 2 |
| 4 | Orion | Moon Silk | Halo | `#f4b8b8` | 2 |
| 5 | Nyx | High Collar Cloak | None | `#352d4d` | 2 |
| 6 | Flint | Overalls | None | `#233d4a` | 1 |
| 7 | Marina | Shell Bikini | None | `#8ac1ce` | 5 |
| 8 | Fenrir | Overalls | None | `#e4e8da` | 2 |
| 9 | Flora | Leaf Dress | Flower Crown | `#244639` | 1 |
| 10 | Zero | — | — | `#212641` | 2 |
| 11 | Yuki | Snow Robe | Snowflake | `#a6e3e1` | 1 |
| 12 | Void | Grand Robe | None | `#332e4b` | 2 |

The race component carries each species’ defining features. For instance, Yuki’s pointed ears belong to Nivara. Her snowflake is removable headwear. Portraits and motion sheets use the same finalized components. Appearance has no effect on [gameplay bonuses](#onchain-traits).

<a id="s09"></a>

## 09　Houses and equipment changes

[简体中文](MECHANICS.zh-CN.md#s09)

### Ver. 002 · From packs to the farm

**Open one pack in each collection, in any order. Each pack gives you one card.** Once you have revealed a character, a house and a farm, select **Visit Farm** on the results screen. Drawing Flora (9), the Country Manor (#1) and Emerald Plains (#0) puts you beside the stone path below.

**ID mapping**　The browser preview and artwork keep keys 1000–1002 and 2000–2002, mapped to Houses #0–2 and Farms #0–2 respectively. Use the new IDs below for contract reads and transactions.

![Flora between the two-storey Country Manor and nine plots on Emerald Plains. Vines trail from the balcony and a striped awning shelters supplies.](../frontend/preview/1001-2000.webp)

The house card determines the building and its floor plan. The farm card sets the landscape. Three houses and three farms give [nine exterior views](../frontend/ARTWORK.md#exteriors). On each farm, the path stays in place and every front door meets it. Moving a house to a different farm changes the vegetation, lighting and snow cover while preserving its rooms and storage capacity.

### Three homes and nine walkable rooms

| House | ID | Floors | Rooms | Genesis starting weight | Proposed storage slots | Genesis cap |
|---|---|---:|---:|---:|---:| ---: |
| [Wooden Cottage](../nft/ver-002/estate/1000.webp) | #0 | 1 | 1 | 70% | 30 | 8 |
| [Country Manor](../nft/ver-002/estate/1001.webp) | #1 | 2 | 3 | 25% | 60 | 4 |
| [Mystic Treehouse](../nft/ver-002/estate/1002.webp) | #2 | 3 | 5 | 5% | 120 | 1 |

**Wooden Cottage**　The front door opens into the Hearth Room. Leave through the same door to return to the stone path.

**Country Manor**　The red door opens into the Grand Hall on 1F. The right arch leads to the Harvest Kitchen. The stairs in the hall lead to the Canopy Suite on 2F. To go upstairs from the kitchen, walk back through the hall.

**Mystic Treehouse**　Enter the Root Hall on 1F through the front door. Both the indoor stairs and the wooden steps along the root outside lead to the Alchemy Study on 2F. Walk through the arch to the Garden Loft, then climb to the Bough Bedroom on 3F. The Observatory is next door. The study’s exterior door takes you back to the foot of the root steps.

| Cottage · Hearth Room | Manor · Grand Hall | Treehouse · Observatory |
|---|---|---|
| ![Hearth Room](../frontend/web/art/estate/hearth-room.webp) | ![Grand Hall](../frontend/web/art/estate/great-room.webp) | ![Observatory](../frontend/web/art/estate/observatory.webp) |

[All nine rooms and their connections](../frontend/ARTWORK.md#rooms) · Walk to a gold marker at a door or stairway to change rooms. Characters keep the same on-screen height indoors and outdoors. At default zoom on a typical widescreen display, about 80% of the room is visible on entry. The camera follows the character to reveal the rest.

The preview draws all three house types with equal probability. Storage slots are a proposal for organising displays and shortcuts. On-chain balances determine wallet holdings. The [original sample rooms](../frontend/web/art/preview/House-Interiors.webp) remain in the v1 library.

### House cards and farm views

| #0 · Wooden Cottage | #1 · Country Manor | #2 · Mystic Treehouse |
|---|---|---|
| ![Wooden Cottage portrait](../nft/ver-002/estate/1000.webp) | ![Country Manor portrait](../nft/ver-002/estate/1001.webp) | ![Mystic Treehouse portrait](../nft/ver-002/estate/1002.webp) |

The album and farm gallery share dedicated portraits of each building. Farm scenes use the same angle and scale doors, steps and storeys to the character. The cottage’s blue-grey roof fits in the frame. Vines spill over the manor balcony. Two trunks surround the treehouse landing and the canopy extends beyond the screen. Each house retains one asset ID across all three landscapes.

**Preview scope**　The browser preview runs a local growth timer. Reloading clears crops and harvested produce. The preview uses no wallet and sends none of the equipment transactions described below. Ver. 001 contracts, NFT metadata, growth times and yields remain unchanged.

### On-chain equipment · One farm determines three scenes

The game shows only the equipped farm and its associated ranch and scouting area. All three use the same farm NFT. A player who owns both the Plains and the Highlands and equips #2 sees only Frostpeak Highlands, Snowpine Ranch and Aurora Ruins.

| Equipped farm ID | Farm | Ranch | Scouting area |
|---|---|---|---|
| #0 | Emerald Plains | Windmill Ranch | Firefly Forest |
| #1 | Sunshore Coast | Palm Breeze Ranch | Tidal Cavern |
| #2 | Frostpeak Highlands | Snowpine Ranch | Aurora Ruins |

To equip a farm, the player calls [`Homestead.equip(2, farmId)`](https://github.com/kKAqua/Blockshire/blob/308d2d9e79bde342933e20e26b80451f261a8147/contracts/src/Equipment.sol). The contract checks wallet activation, the farm asset type and a positive balance for that ID. Switching farms also requires the [current farm to be free](#s34).

On entry, wallet change, confirmation or a `SlotChanged(player, kind, occupied, id)` event for this wallet, read `Homestead.equipped(player)`. Check `hasFarm` before reading `farm`. ID 0 selects Emerald Plains. Close all three entrances if the slot is empty. Offer a retry if the read fails.

### Transfer and switching rules · proposed

| Action | Outcome |
|---|---|
| Change house | Save the layout and load displays up to the new capacity. |
| Switch farms | Harvest, empty all pens and settle or clear the visit. |
| Send final unit | Lock the last active farm unit during production. Unequip it when transferred idle. |
| Transfer a booster | Settle prior progress on both sides before changing future rates. |

> Slots are shared across generations. Market settlement and direct transfers must run the same checks.

<a id="s10"></a>

## 10　Farm climates, world time and weather

[简体中文](MECHANICS.zh-CN.md#s10)

With all three slots equipped, every Genesis farm provides **9 crop slots and 9 animal slots** in [3 pens of 3](#s15). Climate affects production times and eligible animals.

| Attribute | Emerald Plains | Sunshore Coast | Frostpeak Highlands |
|---|---|---|---|
| Type ID | #0 | #1 | #2 |
| Initial weight | 34% | 33% | 33% |
| Genesis cap | 5 | 4 | 4 |
| Landscape | Woodland valley | Palms and coves | Snow and pines |
| Crop plots | 9 | 9 | 9 |
| Livestock slots (Ver. 002) | 3 pens × 3 | 3 pens × 3 | 3 pens × 3 |
| Specialty | Clover | Coconut | Frost flower |
| Mythic species | Gaia Dragon | Leviathan Cub | Glacial Dragon |
| Imported feed | Frost flower | Clover | Coconut |

| #0 · Emerald Plains | #1 · Sunshore Coast | #2 · Frostpeak Highlands |
|---|---|---|
| ![Cottage on the Plains](../frontend/preview/1000-2000.webp) | ![Manor on the Coast](../frontend/preview/1001-2001.webp) | ![Treehouse in the Highlands](../frontend/preview/1002-2002.webp) |

These Ver. 002 scenes show one combination per farm. Each farm supports [all three houses](#s09). Buildings and crops in the [farm portraits](../frontend/ARTWORK.md#portraits) illustrate the setting. The house card determines the building in play.

<a id="ranch-gate"></a>

### From farm to ranch

Follow the water along the right edge of the farm. Walk through the wooden gate in the upper right to reach [the ranch for that farm](#s15). Beyond the gate, a narrow path follows the bank and fades into the trees. Tap the gate or the path to walk there automatically.

| Emerald Plains | Sunshore Coast | Frostpeak Highlands |
|---|---|---|
| [![Emerald Plains riverside gate and woodland path](../frontend/preview/gate-2000.webp)](../frontend/preview/gate-2000.webp) | [![Sunshore Coast riverside gate and woodland path](../frontend/preview/gate-2001.webp)](../frontend/preview/gate-2001.webp) | [![Frostpeak Highlands riverside gate and woodland path](../frontend/preview/gate-2002.webp)](../frontend/preview/gate-2002.webp) |

The Ver. 001 browser demo waters all thirsty seedlings with one click. In the Ver. 002 contracts, crops and livestock share a [well](#well). One can waters 3 plots. One bucket tops up 1 pen. A house change preserves the water balance.

**Preview and contracts**　The preview starts clear on the Plains and Coast and snowy in the Highlands. Its weather and lighting changes are visual only. In Ver. 002 contracts, climate sets [crop eligibility](#s11) and seasons set the weather distribution. Weather affects moisture, yield, survival and Mythic encounters. Seasons add no planting restrictions or direct speed changes.

<a id="world-clock"></a>

### Ver. 002 · The day starts at 06:00

[RoundPolicy](../contracts/ver-002/src/RoundPolicy.sol) records the round start time and a fixed speed. The calendar starts at 06:00 on spring day one. Dates, weather and [NPC jobs](#tavern-requests) roll over at dawn. A day lasts 900 ticks, or **30 minutes, 3 minutes or 18 seconds** at 1×, 10× or 100×.

| Unit | In-game duration | Ticks | Real time at 1× |
|---|---|---:|---:|
| Phase | 2 hours | 75 | 2 min 30 sec |
| Daylight / night | 12 hours each | 450 each | 15 min each |
| Day | 12 phases | 900 | 30 min |
| Season | 90 days | 81,000 | 45 hours |
| Year | 360 days across spring, summer, autumn and winter | 324,000 | 7.5 days |

`gameTick = epochBlock + floor((block.timestamp − start) × speed / 2)`. The day index is `floor((gameTick − epochBlock) / 900)`. Offsets 0–449 are day and 450–899 are night. Production, care, well refills, wildlife timers and tasks use game ticks. Activation age, mint windows, cooldowns and listing deadlines use actual blocks. Budgets use UTC days.

<a id="night-growth"></a>

**Day and night growth**　Count elapsed ticks from the previous settlement inclusive to the new height exclusive. Apply the daytime rate to the entire interval, then the night premium to night ticks only. With Nyx alone, offsets 400 to 500 include 50 daylight and 50 night ticks, giving 50 + 50 × 1.15 = 107.5 base ticks of progress. A full day gives 967.5, an average 7.5% increase. No transaction is required at sunset or dawn. Weather and hydration use the first tick that reaches maturity.

<a id="regional-weather"></a>

### Ver. 002 · Daily weather by farm

Each climate has one weather state per day, shared by every farm in that climate. Each row sums to 100%. Farm NFT draw weights are separate.

| Farm | Season | Clear | Rain | Thunderstorm | Snow |
|---|---|---:|---:|---:|---:|
| #0 Emerald Plains | Spring, autumn | 80% | 20% | 0% | 0% |
| #0 Emerald Plains | Summer | 70% | 20% | 10% | 0% |
| #0 Emerald Plains | Winter | 55% | 20% | 0% | 25% |
| #1 Sunshore Coast | Spring, autumn, winter | 80% | 20% | 0% | 0% |
| #1 Sunshore Coast | Summer | 70% | 20% | 10% | 0% |
| #2 Frostpeak Highlands | All seasons | 50% | 20% | 0% | 30% |

The [world clock](https://github.com/kKAqua/Blockshire/blob/308d2d9e79bde342933e20e26b80451f261a8147/contracts/src/WorldClock.sol) computes `keccak256(abi.encode(address(this), block.chainid, climate, dayIndex)) % 100` and assigns ranges in the order rain, thunderstorm, snow and clear. Players can check the forecast in advance. Moisture updates at [dawn](#watering), production uses the [finish block](#production) and scouting checks for [clear skies after rain](#s40).

### How a cross-region order forms

One Gaia Dragon meal requires 50 clover and ten frost flowers grown only in the Highlands. A player can buy the missing materials on the market. Section 47 traces the SEED balances.

> With [fixed limits](#draw-coverage), 13 completed Genesis farm mints include all three climates. Regional materials still depend on owners equipping farms and producing goods.

<a id="s11"></a>

## 11　Crop catalogue and climate factors

[简体中文](MECHANICS.zh-CN.md#s11)

Ver. 002 uses real crop cycles as a guide for base game days, with first harvest as the reference for perennials. Frost flower is fictional. **Base ticks = game days × 900**. Multiply by the climate factor and round up for the unboosted target. A factor of 0.8 is favorable, 1.0 neutral and 1.5 adverse. A dash excludes planting.

| ID and crop | Base game days | Base blocks | Plains | Coast | Highlands |
| --- | --- | --- | --- | --- | --- |
| 0 Wheat | 110 | 99,000 | 0.8 | 1.0 | 1.5 |
| 1 Carrot | 65 | 58,500 | 0.8 | 1.5 | 1.0 |
| 2 Potato | 90 | 81,000 | 1.0 | 1.5 | 0.8 |
| 3 Tomato | 100 | 90,000 | 0.8 | 1.0 | 1.5 |
| 4 Corn | 80 | 72,000 | 0.8 | 1.0 | 1.5 |
| 5 Pumpkin | 100 | 90,000 | 1.0 | 1.5 | 0.8 |
| 6 Strawberry | 120 | 108,000 | 1.0 | 1.0 | 0.8 |
| 7 Sugarcane | 360 | 324,000 | 1.0 | 0.8 | — |
| 8 Banana | 360 | 324,000 | 1.5 | 0.8 | — |
| 9 Pineapple | 480 | 432,000 | 1.5 | 0.8 | — |
| 10 Coconut | 1,800 | 1,620,000 | — | 0.8 | — |
| 11 Coffee | 1,080 | 972,000 | 1.5 | 0.8 | — |
| 12 Blueberry | 720 | 648,000 | 1.0 | 1.5 | 0.8 |
| 13 Cranberry | 720 | 648,000 | 1.5 | — | 0.8 |
| 14 Frost flower | 60 | 54,000 | — | — | 0.8 |
| 15 Clover | 60 | 54,000 | 0.8 | — | — |

**Crop tags**　The administrator sets `GenesisPlan.cropTags(crop)` before finalization. Tropical is 1 for sugarcane, banana, pineapple, coconut and coffee. Flower is 2 for frost flower. Cold is 4 for blueberry, cranberry and frost flower. Frost flower has both bits, giving 6. All other crops default to 0. Tags keep planting restrictions intact. Kael accelerates Plains sugarcane but has no effect on Coast wheat.

> Wheat takes 79,200 blocks on the Plains (about 44 hours), 99,000 on the Coast (55 hours) and 148,500 in the Highlands (82.5 hours). Highland wheat takes 1.875 times as long as Plains wheat. For all regional targets see [§35](#s35) and [§38](#s38).

[View crop icons in §13](#s13-icons)

<a id="s12"></a>

## 12　Seed costs and harvest quotes

[简体中文](MECHANICS.zh-CN.md#s12)

The table uses Ver. 002 base durations before climate adjustments and assumes a clear finish with no drought damage. Prices are in SEED. Actual margin equals [settled units](#production) times the buyback price minus seed cost. Network fees and fertilizer are extra.

| Crop | Base blocks | Real time (approx.) | Seed | Base units | Unit price | Base margin |
| --- | --- | --- | --- | --- | --- | --- |
| Wheat | 99,000 | 55 h | 5 | 3 | 2 | 1 |
| Carrot | 58,500 | 32.5 h | 10 | 3 | 5 | 5 |
| Potato | 81,000 | 45 h | 20 | 4 | 8 | 12 |
| Tomato | 90,000 | 50 h | 40 | 5 | 14 | 30 |
| Corn | 72,000 | 40 h | 100 | 5 | 35 | 75 |
| Pumpkin | 90,000 | 50 h | 200 | 3 | 120 | 160 |
| Strawberry | 108,000 | 60 h | 400 | 8 | 100 | 400 |

See [§38](#s38) for the other nine crops. Grapes remain an [early pricing example](https://github.com/kKAqua/Blockshire/blob/44f4e2bd2272e05474af19202722dbff4d1bc206/docs/MECHANICS.en.md#s12) and cannot be planted.

### Comparing the use of one plot

Plains tomatoes mature in about 40 hours (72,000 blocks) with a base margin of 30 SEED. Plains wheat takes about 44 hours and leaves 1 SEED. Wheat costs only 5 SEED to plant and can feed chickens or sheep directly. Compare plot time, seed cost and feed needs together.

> The next balance pass should compare output per 1,000 blocks, transactions per cycle and working capital.

<a id="s13"></a>

## 13　Tools and growth settlement

[简体中文](MECHANICS.zh-CN.md#s13)

<a id="genesis-inventory"></a>

### How Genesis production goods and tools enter circulation

The table lists player acquisition routes for [Farm](../nft/ver-002/metadata/Farm/) and [Items](../nft/ver-002/metadata/Items/). Administrators may also mint registered designs into official stock.

| Collection and ID | Issuance or return | Use |
|---|---|---|
| Farm #3000–3015 · Seeds | Purchase through `Homestead.buy` | Planting consumes 1. Each plot tracks variety, progress, moisture and damage. |
| Farm #4000–4015 · Crops | Actual yield at `harvest` | Trade, feed animals, tame pets or craft feed from eligible crops |
| Farm #5000–5010 · Livestock | `Wildlife.buyAnimal` or live return | Stabling consumes 1. Each position tracks feeding, hunger, readiness and survival. |
| Farm #6000–6010 · Products | Actual yield at `collectAt` | Trade or use eligible products to craft fertilizer |
| Items #7000 · Fertilizer | 2 eggs #6000 or 1 milk #6001 | Spend 1 per plot, once per planting |
| Items #7001 · Feed | 2 wheat #4000 or 1 corn #4004 | Spend 1 with base food, once per animal cycle |
| Items #7002 · Watering can | 1 free claim per activated wallet | Refill and water crops repeatedly |
| Items #7003 · Bucket | 1 free claim per activated wallet | Refill and top up pen troughs repeatedly |

Use `Workshop.craftAt(npcId,inputId)` at an authorized NPC to burn the inputs and receive one finished unit. Crafting, production and drawing water require all three assets equipped. Activation alone unlocks separate free claims via `claimToolAt(npcId,id)`. Tool crafting is unavailable.

<a id="well"></a>

### Sharing the well between crops and livestock

Each wallet starts with a full **43,200**-unit well. It recovers one unit per game tick, taking 24 hours at 1× to refill from empty. Changing houses preserves the balance. Both tools share the well.

| Fill action | Well cost | Capacity per fill |
|---|---|---|
| `drawWater(7002)` | 10% · 4,320 | Water 3 plots individually or in batches of 1–3 with `waterPlots` |
| `drawWater(7003)` | 20% · 8,640 | Use `fillTrough` to top up 1 non-full [pen trough](#troughs) |

Ignoring recharge between actions, watering 9 plots and filling 3 troughs takes 3 cans and 3 buckets. This spends 90% and leaves 4,320 units. Each wallet holds one active fill per tool type. Use it up before refilling. Sending out or burning a tool of the same type clears the corresponding charges. Water stays out of transfers.

Insufficient well water, an empty tool, duplicate plots or an invalid target revert the entire failed action. Well, plot and trough capacities use separate units. Only filling a tool spends well water.

**Durability**　Each tool lasts 100 standard uses. Watering one plot or filling one trough costs a use. Drawing water costs none. Zero’s default cost of 0.8 allows 125 uses. Identical tools transfer first in, first out. Wear follows the unit, while stored water clears. The last action succeeds and burns that unit. Use invalidates earlier listings.

**Replacement**　Each wallet gets one free claim per tool per round. Transfer, sale and breakage never reset it. Approve Workshop for the posted SEED amount and submit a maximum payment and quote version to `buyToolAt`. The default is 1 SEED per tool and proceeds go to the buyback pool. Check remaining durability when buying from another player.

### Accelerating production

Planting locks the variety and climate target. Growth and moisture settle before tending. Living, immature plants can be watered repeatedly.

| Item | Cost per use | Base effect | Talent |
|---|---|---|---|
| Seed | One matching seed | Fills an empty plot | Check climate |
| Water | 1 watering can use | Restore moisture, plus 10% of target on first watering | Elowen → 12% |
| Fertilizer | One fertilizer | +20% of target | Flint → 24% |
| Accelerated feeding | Base food + 1 crafted feed | Shorten this production cycle by 20%, rounding blocks up | Hunger interval unchanged |
| Taming | Species recipe | One attempt | Fenrir → 1.15p |

<a id="s13-icons"></a>

### Item icons

![25 game icons for crops, tools, supplies, currency, exploration and ranch products](../frontend/web/art/preview/Item-Icons.png)

[Open the full-size item chart](../frontend/web/art/preview/Item-Icons.png) · The 25 original icons are grouped by use. Each original sprite measures 16 × 16 pixels. Labels `i0` through `i24` identify graphics in the frontend. On-chain token IDs follow a separate numbering scheme.

See the [Items catalog](../nft/ver-002/) for current IDs, images and display attributes.

### Local calculation order

Each plot shows **current progress / maturity target** and **estimated minutes left**. The target D is the base tick count times the climate factor, rounded up. Progress X already includes past growth, first watering and fertilizer credits.

The [game](../frontend/ver-002/game/growth.mjs) reads day and night rates for the talent revision saved at planting. It finds the smallest number of game ticks T over which daytime and nighttime growth together reach D − X. At 1×, the estimate in minutes is `ceil(T / 30)`. Plains wheat at 7,920 / 79,200 with no other boosts has about 2,376 minutes left. The game checks `Homestead.inspect` before enabling harvest.

> Care uses climate-adjusted duration D. Pet transfers and burns settle prior growth at the old speed first.

<a id="watering"></a>

### Ver. 002 · When to water

Growth and care use game ticks. At 1×, one real hour is 1,800 ticks. One real day is 43,200 ticks, or 48 game days. Both thresholds below take effect as soon as **effective time without water** reaches the stated value.

| Crops | Damage after | Ticks | Death after | Ticks |
|---|---:|---:|---:|---:|
| Carrot, tomato, strawberry, banana | 2 days | 86,400 | 4 days | 172,800 |
| Wheat, potato, corn, pumpkin, sugarcane, blueberry, cranberry | 3 days | 129,600 | 6 days | 259,200 |
| Coffee, frost flower, clover | 4 days | 172,800 | 8 days | 345,600 |
| Pineapple, coconut | 7 days | 302,400 | 14 days | 604,800 |

Seed NFTs use a full moisture capacity of 3,628,800 units. Varieties with intervals of 2, 3, 4 or 7 days use 42, 28, 21 or 12 units per game tick respectively. Read capacity and rate from `Farm.traits(seedId)` and the live plot from `Homestead.inspect`.

- **Planting and watering**　Crops start fully hydrated. Watering sets `hydratedAt` to the current game tick. Repeated watering in that tick reverts. Later watering only refills moisture. Fertilizer adds no water.
- **At dawn**　At each 06:00 boundary after planting, the contract checks the gap since `hydratedAt` before applying precipitation. Rain does not speed up growth. Ordinary rain offsets 1,800 ticks of dryness and thunderstorms offset 3,600, capped at full hydration at dawn. Clear skies and snow add no moisture.
- **Damage and death**　One interval locks in a yield penalty for the cycle. Water can prevent further drying but cannot reverse damage. At two intervals the crop dies permanently, even if rain or watering follows. Moisture accounting stops at first maturity.

For example, unboosted Highland wheat takes 82.5 hours. Without rain, watering before hour 72 avoids drought damage. At exactly hour 72, the contract records damage before applying water.

<a id="production"></a>

### Ver. 002 · How weather affects crops and livestock

**Crops use the first maturity tick `matureAt`. Animals use the first collection tick `ready`.** Each cycle samples weather once at that tick. Accelerating growth can change the finish weather. Waiting for clear skies to collect cannot change it. Animals remain subject to [hunger](#feeding) while waiting.

| Conditions at completion | Yield multiplier if alive | Weather mortality |
|---|---:|---:|
| Clear | 100% | 0% |
| Rain | 120% | 0% |
| Thunderstorm | 70% | 5% |
| Highland snow, favorable (factor 0.8) | 120% | 0% |
| Highland snow, other eligible varieties or breeds | 75% | 3% |
| Winter snow on the Plains | 60% | 8% |

The contract checks mortality first. For survivors, **expected units = base units × weather multiplier × care factor**. The care factor is 1 normally and 0.75 with drought damage or hunger. The integer portion is paid in full. The fraction gives the chance of one extra unit. Rainy wheat yields 3 × 1.2 = 3.6, giving four units 60% of the time and three otherwise. A well-fed chicken that survives a thunderstorm still has a 30% chance of yielding no egg.

The wallet, position, crop or breed and planting or feeding block determine a cycle key. Separate hash tags govern mortality and rounding. Both outcomes are reproducible without a VRF request. Death clears only the affected position, pays no product and returns no dead animal. Clearing a crop killed by drought or weather with `harvest` adds no harvest credit.

<a id="s14"></a>

## 14　From planting to harvest

[简体中文](MECHANICS.zh-CN.md#s14)

```mermaid
flowchart TD
    N0["Choose plot"]
    N1["Valid crop and seed?"]
    N2["Keep seed, revert"]
    N3["Plant and grow"]
    N4["Tend or wait"]
    N5["Check maturity and survival"]
    N6["Collect settled yield"]
    N7["Clear dead crop"]
    N0 --> N1
    N1 -->|No| N2
    N1 -->|Yes| N3
    N3 --> N4
    N4 --> N5
    N5 -->|Growing| N4
    N5 -->|Ripe and alive| N6
    N5 -->|Dead| N7
```

### Ver. 002 · A pet joins mid-cycle

Plant Plains wheat at block N with a target of 79,200 points. Start without a character bonus or pet. All offsets below count from planting.

| Block | Event | Calculation | Progress |
|---|---|---|---:|
| N | Plant | 0 | 0 |
| N+7,200 | First water | 7,200 + 79,200 × 10% | 15,120 |
| N+14,400 | Gain a +25% pet | 15,120 + 7,200 | 22,320 |
| N+21,600 | Fertilize | 22,320 + 7,200 × 1.25 + 79,200 × 20% | 47,160 |
| N+47,231 | Still growing | 47,160 + 25,631 × 1.25 | 79,198.75 |
| N+47,232 | First maturity | 47,160 + 25,632 × 1.25 | 79,200 |

Harvesting one block early reverts. If it rains at N+47,232, the crop still yields three or four wheat even if collected on a clear day. Settlement clears the plot and prevents a second claim.

<a id="s15"></a>

## 15　Ranch animals and products

[简体中文](MECHANICS.zh-CN.md#s15)

**In Ver. 002 each wallet has three pens with three independent positions each, for up to nine animals.** Owning more farms or copies leaves this capacity unchanged. The [equipped farm’s climate](#s09) determines which animals can enter a pen and how long production takes after feeding.

The first animal sets the breed for its pen. A pen with one sheep can take two more sheep. To switch breeds, remove every sheep first. Different pens can hold the same breed or different breeds.

> This rule is included in the [Ver. 002 playtest](../deployments/84532/qa-002/). The deployed Ver. 001 round keeps one animal per pen.

### Ver. 002 · The three ranches

| #0 · Emerald Plains → Windmill Ranch | #1 · Sunshore Coast → Palm Breeze Ranch | #2 · Frostpeak Highlands → Snowpine Ranch |
|---|---|---|
| [![Windmill Ranch](../frontend/preview/ranch-2000.webp)](../frontend/preview/ranch-2000.webp) | [![Palm Breeze Ranch](../frontend/preview/ranch-2001.webp)](../frontend/preview/ranch-2001.webp) | [![Snowpine Ranch](../frontend/preview/ranch-2002.webp)](../frontend/preview/ranch-2002.webp) |

Each pen in the preview shows one animal to illustrate its breed and product. The Ver. 002 rules allow three animals of the same breed per pen, each with its own timer. Enter through the [riverside gate](#ranch-gate) and take the south path back. The character returns to the farm side of the gate.

[Entrances, ranch views and backgrounds](../frontend/ARTWORK.md#ranches) · [v1 offline demo for comparison](../frontend/web/art/preview/Ranch-Views.webp)

### Animal suitability by climate

A, B and C indicate high, medium and low suitability. A dash excludes a breed. [Section 39](#s39) lists feed, prices and cycles.

| Animal | Plains | Coast | Highlands | Output |
|---|---|---|---|---|
| Chicken | A | A | B | Egg |
| Cow | A | B | B | Milk |
| Sheep | B | C | A | Wool |
| Pig | A | B | C | Truffle |
| Duck | B | A | C | Duck egg |
| Bee | A | B | — | Honey |
| Peacock | C | A | — | Plume |
| Buffalo | B | A | — | Buffalo milk |
| Alpaca | B | — | A | Alpaca fleece |
| Yak | — | — | A | Yak milk |
| Reindeer | — | — | A | Antler |

### Each animal has its own cycle

Animals have independent clocks. Regular feeding spends the required crop. Accelerated feeding also spends one crafted feed. Resolve the cycle before feeding a survivor again or taking it out. Other positions stay independent.

One pen can contain an idle animal, one still producing and one ready for collection. Removing an idle animal leaves a vacancy. A new animal of the same breed starts unfed in that position. Other animals keep their positions and progress.

> The nine crop plots, nine livestock positions and three companion pet slots can all be in use at the same time.

<a id="troughs"></a>

### Three pens and three troughs

The three positions in each pen share one initially empty trough of **1,036,800** units. Fill a bucket at the [well](#well) and select pen 0, 1 or 2. A full trough rejects a top-up. Stabled animals consume water even while waiting for food or collection. Empty pens consume none. Any change in occupancy settles the previous population first.

| Water per animal per block | Breeds |
|---:|---|
| 2 | Bee |
| 3 | Chicken |
| 4 | Duck, peacock |
| 5 | Sheep, alpaca |
| 6 | Pig, reindeer |
| 8 | Cow, yak |
| 9 | Buffalo |

These rates are QA parameters. Three chickens together use 9 units per block. A full trough lasts 115,200 blocks, about 64 hours. Three cows use 24 per block, about 24 hours per trough. `Workshop.trough(player, pen)` returns volume and current total rate.

**Check water at feeding.** The contract checks the cycle duration in blocks × individual rate × 3 to cover later arrivals. Actual consumption follows occupancy. Low water blocks feeding without spending ingredients. An empty trough alone does not kill animals. Hunger continues to advance.

<a id="feeding"></a>

### Ver. 002 · Feeding intervals and hunger

The [production cycle](#s39) determines when collection opens. The feeding interval determines when hunger begins. Both run from feeding. For an animal that has never been fed, the hunger timer starts at placement. Animals in inventory have no timer.

| Animals | Hungry after (real time) | Blocks | Death after (real time) | Blocks |
|---|---:|---:|---:|---:|
| Chicken, cow, sheep, pig, duck, peacock, buffalo, alpaca, yak, reindeer | 24 hours | 43,200 | 72 hours | 129,600 |
| Bee | 48 hours | 86,400 | 144 hours | 259,200 |

- **Idle**　Feeding after one interval resets the timer but flags the new cycle as underfed. Multiply the [weather rate](#production) by 0.75.
- **Awaiting collection**　Collection leaves the feeding clock running. Hunger at collection also reduces that cycle’s yield. Hunger at both feeding and collection applies the 0.75 factor only once per cycle.
- **Three intervals**　The animal dies of starvation even when idle or awaiting collection. Feeding, collecting or removing it then clears only that position and returns neither livestock nor goods. Weather deaths settle on collection.

A Plains chicken eats one wheat and is ready after 240 blocks (about eight minutes). With rain at completion and timely care, its expected yield is 1.2 eggs, an 80% chance of one and a 20% chance of two. Waiting 24 hours from feeding to collect reduces the expected yield to 0.9 eggs.

[View ranch product icons in §13](#s13-icons)

<a id="s16"></a>

## 16　When monsters appear

[简体中文](MECHANICS.zh-CN.md#s16)

An activated wallet needs an equipped farm, a free pet slot and no open encounter. At scouting, the contract checks the farm’s harvest count, distinct living crops, phase and weather. The table shows when each tier enters the draw.

| Ver. 002 gate | Common | Rare | Epic | Legendary | Mythic |
|---|---|---|---|---|---|
| Level at minimum harvest count | 1 | 3 | 9 | 15 | 15 |
| Harvests | 10 | 50 | 200 | 500 | 2,000 |
| Crop types | 1 | 2 | 3 | 4 | 5 |
| Weather | Any | Any | Any | Any | Clear after rain or a thunderstorm |
| Game time (end excluded) | All day | All day | 06:00–12:00 | 06:00–10:00 | 06:00–08:00 |
| Window blocks | 900 | 600 | 450 | 300 | 150 |
| Minutes | 30 | 20 | 15 | 10 | 5 |
| Feed limit | 3 | 3 | 3 | 3 | 3 |

Level follows from harvest count without a separate level check. Mythic also requires a living, ripe, unharvested regional specialty. See [§40](#s40).

### Where to scout

![Firefly Forest, Tidal Cavern and Aurora Ruins with five local species per area](../frontend/web/art/preview/Encounter-Maps.webp)

[View scouting areas](../frontend/web/art/preview/Encounter-Maps.webp) · In the game preview, players scout Firefly Forest from Emerald Plains, Tidal Cavern from Sunshore Coast and Aurora Ruins from Frostpeak Highlands. Each map shows the five local species listed in the [bestiary](#s18).

### Trigger and expiry

Movement in the scouting area requires no transaction. A player can call `Wildlife.scout()` at most once per period. The contract uses the equipped farm to determine the region and checks eligibility, cooldown and available pet slots. Each wallet has one active visit at a time. The window starts on the arrival callback and excludes the deadline block.

> Scouting periods last 300 blocks. Phases advance every 75 blocks and weather updates every 900. Refreshing the page or transferring assets cannot reset the cooldown.

<a id="s17"></a>

## 17　Taming and probability

[简体中文](MECHANICS.zh-CN.md#s17)

```mermaid
flowchart TD
    N0["Encounter"]
    N1["Feed in time"]
    N2["Success?"]
    N3["Claim and apply"]
    N4["Can retry?"]
    N5["Escape, cooldown"]
    N0 --> N1
    N1 --> N2
    N2 -->|Yes| N3
    N2 -->|No| N4
    N4 -->|No| N5
    N4 -->|Yes| N1
```

| Tier | Weight | One try | Up to 3 tries | Speed |
|---|---|---|---|---|
| Common | 60% | 80% | 99.20% | +3% |
| Rare | 25% | 50% | 87.50% | +6% |
| Epic | 10% | 30% | 65.70% | +10% |
| Legendary | 4% | 15% | 38.59% | +15% |
| Mythic | 1% | 5% | 14.26% | +25% |

    Pr(success in ≤ 3 tries) = 1 − (1 − p)³

Weights assume an encounter has triggered and all tiers qualify. If only Common and Rare qualify, use 60/85 and 25/85. Each attempt costs one recipe. Cumulative odds assume independent rolls and time for all three attempts.

> Use the inclusion block of the feeding transaction for eligibility. Keep the slot and claim rights for an accepted request even if its callback arrives late.

<a id="s18"></a>

## 18　Genesis bestiary

[简体中文](MECHANICS.zh-CN.md#s18)

The local roster covers 15 species, one per tier in each region. Each row gives the cost per meal. Only successful taming enables a pet NFT claim.

![Front, left profile and back views of all 15 Genesis monsters, grouped by region](../frontend/web/art/preview/Monster-Views.png)

[Open the full-size bestiary](../frontend/web/art/preview/Monster-Views.png) · The three columns correspond to the regions below. Each monster appears from the front, left side and back. The 24 × 24 sprites share the species IDs M001–M015 used in the feeding tables.

### Emerald Plains

| ID | Species | Tier | Feed per attempt |
|---|---|---|---|
| M001 | Sprout Slime | Common | Wheat ×5 |
| M002 | Clover Bunny | Rare | Carrot ×10 |
| M003 | Honey Bear | Epic | Strawberry ×15 |
| M004 | Emerald Stag | Legendary | Clover ×30 |
| M005 | Gaia Dragon | Mythic | Clover ×50, frost flower ×10 |

### Sunshore Coast

| ID | Species | Tier | Feed per attempt |
|---|---|---|---|
| M006 | Coconut Crab | Common | Sugarcane ×5 |
| M007 | Mango Parrot | Rare | Banana ×10 |
| M008 | Bubble Turtle | Epic | Pineapple ×15 |
| M009 | Coral Phoenix | Legendary | Coconut ×30 |
| M010 | Leviathan Cub | Mythic | Coconut ×50, clover ×10 |

### Frostpeak Highlands

| ID | Species | Tier | Feed per attempt |
|---|---|---|---|
| M011 | Snow Puff | Common | Potato ×5 |
| M012 | Frost Fox | Rare | Blueberry ×10 |
| M013 | Aurora Owl | Epic | Cranberry ×15 |
| M014 | Crystal Wolf | Legendary | Frost flower ×30 |
| M015 | Glacial Dragon | Mythic | Frost flower ×50, coconut ×10 |

<a id="s19"></a>

## 19　Gaia Dragon and the three slots

[简体中文](MECHANICS.zh-CN.md#s19)

For M005, record at least 2,000 successful Plains harvests and keep five or more distinct living crops in the field, including ripe clover. To have a chance of finding Gaia Dragon, scout from 06:00 until just before 08:00 on a clear day following rain or a thunderstorm.

Within 150 blocks, feed up to three times. Three failures consume 150 clover and 30 frost flowers. With a 5% chance each time, all three fail 85.7375% of the time. Record species, generation, birth block, boost and original tamer permanently.

| Pet trio | Boost | Blocks | Saved |
|---|---|---|---|
| Common ×3 | 9% | 918 | 82 |
| Rare ×3 | 18% | 848 | 152 |
| Epic ×3 | 30% | 770 | 230 |
| Legendary ×3 | 45% | 690 | 310 |
| Mythic ×3 | 75% | 572 | 428 |
| Common, Rare, Mythic | 34% | 747 | 253 |

The table assumes a 1,000-block target, continuous ownership and no other effects. Three Mythic pets multiply speed by 1.75, cutting elapsed time by about 42.8%.

> Enforce held pets plus reserved claims ≤ 3 per wallet on transfers, purchases and taming. Release a slot at settlement or redemption. One person can own several wallets.

[Caravan Camp](#river-market) changes the visible companion only. The same pets stay in the wallet and their combined contribution stays unchanged. Check [`Homestead.activeEffects(player)`](#onchain-traits) for the active bonus.

<a id="s20"></a>

## 20　How SEED moves

[简体中文](MECHANICS.zh-CN.md#s20)

**RC1 SEED issuance**　First activation grants 1,000 SEED. Delivering an [NPC job](#tavern-requests) mints its reserved reward. Ordinary buybacks and peer trades use existing balances.

```mermaid
flowchart TD
    N0["Starter SEED"]
    N1["Shop for seeds"]
    N2["Grow and harvest"]
    N3["Buyback if enabled and funded"]
    N4["Player market"]
    N5["Feed and craft"]
    N6["Deliver goods, burn them and mint SEED"]
    N0 --> N1
    N1 --> N2
    N2 --> N3
    N2 --> N4
    N2 --> N5
    N2 --> N6
```

| Route | Player balance | System effect |
|---|---|---|
| Starter grant | +1,000 SEED | Mint on first activation of each wallet |
| NPC job | Deliver goods or complete the watering streak | Inventory jobs burn goods. Both types mint rewards. |
| Farm shop | Spend SEED on supplies | Operations treasury |
| Official NFT store | Spend SEED on listed inventory | 100% to buyback reserve |
| Regular buyback | Sell at the posted buyback price | Pay from the reserve. SEED supply stays unchanged. |
| Peer trade | Swap assets between players | Transfer balances and fees |
| Taming, craft | Consume ingredients | Reduce material supply |

> Starting from zero, **SEED supply = 1,000 × activated wallets + paid NPC rewards**. Accepting a job only reserves budget.

<a id="s21"></a>

## 21　Buybacks and budget pressure

[简体中文](MECHANICS.zh-CN.md#s21)

### Official store and buyback reserve

Only the administrator can list or delist official inventory. Buyers submit a price version and maximum payment. All proceeds flow to `BuybackTreasury`. Peer trades continue on the separate player market with a 2% fee.

Sale and buyback prices are managed by category, generation and design. Both default to 1 SEED except for the existing Genesis crop and pet quotes. The administrator may update both prices. Regular buyback quotes cannot exceed the sale price. **Regular buybacks start disabled.** Enabling them requires per-design daily units and spending limits plus a daily category budget. Days follow UTC.

For regular buybacks, sellers read `OfficialStore.quote` and submit a version and minimum payout. Stale terms, exhausted limits or insufficient funds revert the transaction. The store burns purchased Farm and Items units on buyback. Characters, houses, farms and pets return to unlisted inventory. Pets free a player slot on transfer and official inventory provides no boosts.

### Three initial official counters

[Three NPCs](#river-market) share OfficialStore. The administrator assigns categories and services. Official trades use `buyAt` and `sellAt` and remain subject to stock, quotes and budgets.

Regular buybacks pay `quantity × buyback price`, subject to design and category limits that reset at 00:00 UTC. They fail if disabled or underfunded.

[NPC jobs](#tavern-requests) have separate budgets. A paused or empty buyback pool does not prevent settlement of accepted jobs.

### Pet buyback prices

| Pet tier | Test SEED | Starter grants equivalent |
|---|---|---|
| Common | 100 | 0.1 |
| Rare | 500 | 0.5 |
| Epic | 2,000 | 2 |
| Legendary | 10,000 | 10 |
| Mythic | 50,000 | 50 |

### Can a Mythic quote clear?

A mythic pet has an initial quote of 50,000 SEED. Even when enabled, a purchase needs sufficient design units, design and category budgets, and actual funds. The following example is a stress test.

### Stress case · hypothetical 20,000 SEED pool

Two Legendary redemptions exhaust this pool. If crop buybacks already cost 1,000 SEED, the second Legendary redemption must revert, preserving pet ownership and slot usage.

> Report opening budget, top-ups, payouts, rejected value and closing balance per period. Make funded capacity queryable together with prices.

<a id="s22"></a>

## 22　How the player market settles

[简体中文](MECHANICS.zh-CN.md#s22)

Local orders have a fixed SEED unit price. Sellers approve the market and specify collection, token ID, quantity, price and expiry. Buyers set quantity, payment cap and recipient. Sellers can cancel the unfilled balance.

```mermaid
flowchart TD
    N0["List asset"]
    N1["Submit purchase"]
    N2["Order valid?"]
    N3["Check slots, funds"]
    N4["Atomic exchange"]
    N5["Revert purchase"]
    N0 --> N1
    N1 --> N2
    N2 -->|Yes| N3
    N3 --> N4
    N2 -->|No| N5
```

### Partial wheat sale in the local replay

A seller lists 100 wheat at 3 SEED each. A buyer pays 120 SEED for 40. At the local 2% rate, 117.6 goes to the seller and 2.4 to the treasury. The order has 60 left.

If wheat buybacks are enabled and funded, those 40 wheat redeem for 80 SEED at the standard price of 2 SEED each. The seller earned 37.6 more in the simulation. Whether players would accept that price remains open.

> ERC-721 orders sell one asset. ERC-1155 allows partial fills. Assets stay with sellers. Settlement checks ownership, approval, farm locks and the recipient’s pet slots.

### Order history

Filled records the order ID, counterparties, recipient, quantity, payment, fee and remainder. Orders support on-chain pagination.

<a id="s23"></a>

## 23　River Market, daily requests and crafting

[简体中文](MECHANICS.zh-CN.md#s23)

<a id="river-market"></a>

### Ver. 002 · River Market

These are the initial RC1 assignments. The Homestead owner can add, edit or remove residents in [NpcBoard](../contracts/ver-002/src/NpcBoard.sol) and set an art key, status, asset classes and services. Removed IDs stay retired. Save scene edits separately.

![River Market with the blue-roofed tavern, produce stall, player market, workshop and riverside camp](../frontend/web/art/plaza/plaza.png)

| NPC ID and role | Initial services |
|---|---|
| 1 · Tavern Maid | Official sales and buybacks of animal products #6000–6010 |
| 2 · Workshop Master | Item sales, buybacks, crafting, starter tools and replacements |
| 3 · Produce Vendor | Official sales and buybacks of crops #4000–4015 |

The [player market](#s22) handles listings, trades and cancellations separately. Travel paths and camp interactions are scene features.

The preview starts with three equipped pets. When connected, the client must also verify current ownership of the equipped token. Switching companions at camp requires no transfer and leaves ownership, slots and [growth bonuses](#s19) unchanged.

The [preview client](../frontend/web/market.html) starts with simulated stock, orders and blocks. A separate simulated buyer can test fills on the player market. The contract rules apply to Ver. 002 rounds using the updated SEED contract. The deployed Ver. 001 round is unchanged.

<a id="tavern-requests"></a>

### One offer per NPC per game day

Each active NPC refreshes one public offer at 06:00 game time. All players in the round see the same offer. The rotation uses chain ID, board address, NPC ID and game day, so offers are predictable. A job may require goods yet to be produced. Cans and buckets are excluded.

| Stage | Rule |
| --- | --- |
| Accept | With all three assets equipped, read `dailyTask(npcId)` and call `accept(npcId,expectedDay)`. Each wallet can accept once per NPC per game day and hold up to five active jobs. |
| In progress | `activeTasks(player)` lists unexpired jobs. Acceptance locks the goal, quantity, reward and deadline. A job taken on day D disappears at dawn on D+7 if undelivered. |
| Inventory | Delivering five wheat pays 15.00–15.99 SEED and burns all five in the same transaction. |
| Watering | Water manually on three consecutive game days after accepting to earn 12.00–12.99 SEED. Multiple plots count once per day. Missing a day restarts the streak on the next watering. Completed streaks stay ready until expiry. |
| Deliver | Keep the loadout equipped and call `deliver(npcId,acceptedDay)`. Success pays the reward and clears the job. Existing jobs remain deliverable after an NPC closes, is removed or new acceptance pauses. |

Acceptance reserves the full reward. The default caps are 5,000 SEED globally and 100 SEED per wallet. Each cap includes that UTC day’s payments and all unexpired reservations. Midnight UTC resets paid totals while reservations carry over. Ordinary buybacks use separate funds.

<details>
<summary>Historical design · Three tavern requests and first-mint selection, disabled once RC1 binds NpcBoard</summary>

The following material is for replaying the earlier revision only.

**When the board refreshes.** At 06:00 each game day, the tavern draws three distinct targets from the round’s shared issuance history. Everyone in that round sees the same board. Each activated wallet may deliver each slot once per game day. Other players’ deliveries leave your attempts intact. Unfilled requests expire at the next dawn. Lighting changes, reloads and character switches leave the board unchanged.

**Eligible items.** The contract records each `(collection address, item ID)` in first-mint order. Only previously minted [Farm goods and Items](#genesis-inventory) enter the draw. Later issues increase the cumulative quantity without adding a second entry. Designs with only registrations or metadata remain ineligible. Even when all copies burn, the design keeps its issuance history. A requested item may temporarily have no holders.

| Collection | Eligible goods | Before delivery |
|---|---|---|
| Farm | Seeds #3000–3015, harvested crops #4000–4015, livestock #5000–5010 and ranch products #6000–6010 | Only available wallet balances count. Planted seeds, stabled animals and unclaimed output are unavailable. |
| Items | Fertilizer #7000, feed #7001, watering cans #7002, buckets #7003 and minted items from later generations | Delivering a tool clears its stored water uses. A spent [free claim](#well) stays spent. If you deliver your last tool, you will need to obtain another. |

#### Dawn snapshot and vacant slots

The [world clock](#world-clock) computes `day = floor((block.number − epochBlock) / 900)`. Dawn is block `H = epochBlock + 900 × day`. The next refresh is at `H + 900`. Let n be the number of distinct IDs first minted before H, in first-mint order. Slots run from 0 to 2.

- **At least three IDs.** Each slot draws from the remaining IDs without replacement. New IDs join the next day’s draw.
- **Fewer than three IDs.** Draw the existing IDs first. Fill vacant slots in order of first mint during the day. Existing requests stay fixed. Empty slots cannot be delivered.
- **Quantity snapshot.** Existing IDs use the cumulative quantity issued before dawn. A new ID filling a vacancy uses the quantity in its first mint. Further mints that day leave posted rewards unchanged. Lifetime issuance includes returned live animals. Burns leave the count intact.

The [selection logic](https://github.com/kKAqua/Blockshire/blob/9530687116d88b7606361050a63d0a82fc55c100/contracts/src/Tavern.sol) computes `r = uint256(keccak256(abi.encode(block.chainid, address(seed), uint256(H), uint8(slot))))` for each slot. If `slot < n`, remove previously drawn IDs in the original list and select zero-based index `r % (n − slot)` among those remaining. Other slots follow first-mint order. The current block determines the dawn block, keeping posted prices fixed throughout the game day. This public pseudorandom schedule is predictable for a given issuance history. Draws and taming continue to use [randomness callbacks](#s51).

#### Difficulty, rarity and total reward

The base difficulty B reflects production inputs, growth time and regional restrictions. Values in each row follow ascending ID order. The rarity factor R uses cumulative issuance at the snapshot. Current circulating stock can differ sharply. For instance, minting 100 units and burning 99 leaves one in circulation, but R still uses 100. Together they give the request score `S = B × R`.

| Item | Base difficulty B |
|---|---|
| Seeds and livestock | Original in-game purchase price divided by 5, rounded down |
| Harvested crops #4000–4015 | 3, 6, 9, 15, 36, 120, 100, 8, 12, 16, 55, 36, 17, 23, 26, 26 |
| Ranch products #6000–6010 | 3, 18, 5, 14, 4, 105, 18, 16, 13, 45, 60 |
| Items #7000–7003 | 8, 6, 15, 24 |
| Later-generation items | `25 + 5 × min(generation, 15)` |

| Units ever minted | 1 | 2–9 | 10–99 | ≥100 |
|---|---:|---:|---:|---:|
| Rarity factor R | 4 | 3 | 2 | 1 |

- **Required units.** The quantity limit K is 4 for S below 20, 2 for scores of 20 to 99, and 1 for scores of 100 or more. The request takes `1 + ((r >> 64) % min(5 − R, K))` units.
- **Total reward.** `S + ((r >> 128) % 100) / 100` SEED. The block-derived fraction ranges from 0 to 0.99 SEED. A higher score always earns more. The displayed amount covers the entire request, regardless of quantity.

**Preview example.** The initial simulation has issued 47 units of fertilizer, Items #7000. Its base is 8, its rarity factor is 2 and the score is 16. The first game day asks for 1 unit and adds a block-derived fraction of 0.15. Delivery adds **16.15 SEED** to both the player’s balance and total supply. The regular buyback reserve stays unchanged. Once issuance reaches 100 units before dawn, future fertilizer requests will pay 8 to 8.99 SEED.

#### Delivery and verification

1. Call the round’s [`Seed.tavernBoard(account)`](https://github.com/kKAqua/Blockshire/blob/9530687116d88b7606361050a63d0a82fc55c100/contracts/src/GenesisAssets.sol) for the day index, refresh block, wallet completion mask and three requests. An empty slot has zeroes in every field. A valid request includes the collection address `asset`, item ID `item`, quantity `units` and total `reward`. Divide base units by `10^18` for display.
2. Check the collection, ID and quantity. The delivering wallet calls `Seed.deliver(expectedDay, slot)`. The player supplies only the day and slot. The contract recomputes the target, quantity and reward. Delivery requires no ERC-1155 operator approval. Neither players nor administrators can specify a custom mint amount.
3. The contract burns the full quantity from the caller, mints SEED directly to that wallet, sets the slot’s bit in `completedMask` and records `Delivered`. Check the goods burn, the SEED transfer from the zero address and the change in `totalSupply()`. Inactive wallets, stale days, repeats, empty slots and insufficient stock all revert.

</details>

### Workshop and player listings

The [workshop](https://github.com/kKAqua/Blockshire/blob/9530687116d88b7606361050a63d0a82fc55c100/contracts/src/Workshop.sol) uses the [four recipes in §13](#genesis-inventory). Each craft consumes one type of ingredient and yields one unit. The player must be active and have a character, house and farm equipped. Sellers retain listed assets. Spending the same item ID on crafting, a request or a store buyback [invalidates the unfilled listing](#s45), even if the seller later replenishes it.

### Proposed recipes

These recipes illustrate demand for imported products. Ingredient quantities, processing times, utility and failure rules still require calibration. Test whether the combinations cause real market demand.

| Candidate good | Ingredients | Supply pattern |
|---|---|---|
| Cream cake | Wheat, sugarcane, milk | Plains and Coast |
| Berry ice cream | Strawberries, cane, milk | Three-way sourcing |
| Fine sweater | Alpaca fleece, clover dye | Highlands and Plains |
| Tropical juice | Pineapple, coconut, blueberry | Coast and Highlands |
| Magic potion | Frost flower, clover, coconut | Three local specialties |

### Demand mechanisms to test

Compare how often players restock for requests and recipes. Measure the shares supplied by inventory, official purchases and player trades. Home upgrades, land expansion, seed breeding, seasonal collections and furniture remain proposals.

> If buybacks consistently dominate player sales, inspect buyer utility, ingredient availability and quoted prices. Repeat purchases provide stronger evidence than transaction counts alone.

<a id="s24"></a>

## 24　What players see

[简体中文](MECHANICS.zh-CN.md#s24)

### Ver. 002 · Visiting River Market

In [River Market](#river-market), press **M** to pick a destination on the map, **E** to talk to a nearby NPC or **B** to check inventory. Press **P** to go straight to camp and **F** to return home. **N** changes the lighting without affecting the [world clock](#world-clock).

In the preview, visit the tavern, open **Requests** and expand **Where do rewards come from?** to check the math. Choose **Deliver** to review the goods that will burn, then **Confirm delivery**. Select **Next demo day** under Help to preview a refresh in this tab.

### Ver. 002 · Exploring the farm, rooms and ranch

The preview uses English labels, pixel fonts and a three-quarter view. The camera follows the character and stops at the map edge. Move the pointer to turn the character. Leaves and shrubs sway and waves break along the shore.

| Goal | Controls |
|---|---|
| Move | Tap, drag, use WASD or the arrow keys. Hold Shift to run. |
| Work the nine plots | Tap a plot to approach it and use the selected tool. Keys 1–4 select Tend, Seed, Water and Harvest. |
| Enter and change rooms | Tap the steps or walk to an entrance. Follow gold markers indoors. In the manor and treehouse, R also opens **Rooms**. |
| Leave the house | Walk to the exit, press Esc or select **Leave house** to return to the front door. |
| Visit the ranch | Walk through the [riverside gate](#ranch-gate) in the upper right, or tap the gate or woodland path. |
| Inspect a pen | Tap a pen, choose one under **Pens** or press 1–3. The animal and its product appear when the character reaches the pen. |
| Leave the ranch | Walk south along the path, press Esc or select **Back to farm** to return to the farm side of the gate. |

### v1 offline demo and ranch controls

Simulate equipping a farm and choose a house in the [offline demo](../frontend/web/art/preview/Blockshire-Dragons.html). Open “NFT 图鉴” to browse complete houses, farms, inventory items, characters and pet species. Click the house or press E at the door to enter. Walk with WASD or the arrow keys, or click the floor. Press E at the south exit or Esc anywhere to return to the front door. Fields, inventory and pets retain their state through the visit. The demo sends no transactions.

Enter the [ranch](#s15) from the farm. Click a fence or press 1, 2 or 3 to walk to its gate. Press E to stable an animal, feed it or collect a product, B to inspect inventory and Esc to return to the farm. On-chain actions enforce pen, feed, climate and production requirements.

![Three farms on the left and their scouting areas on the right, shown in the offline preview](../frontend/web/art/preview/Scene-Overview.webp)

[Compare farms and scouting areas](../frontend/web/art/preview/Scene-Overview.webp) · Each row pairs a farm on the left with its scouting area on the right. These screenshots from the Chinese-language offline preview show a mythic encounter in each region for illustration. Actual encounters follow the [rules in §16](#s16).

### Planned game screens and on-chain actions

| View | Visible information | Player action |
|---|---|---|
| Entry | Network, activation status, price, stock by category | Connect, approve, activate |
| Draws | Three pools, request and delivery status | Draw and mint, inspect or retry delivery |
| Home | Regional exterior, rooms, floors and exits | Enter, use arches and stairs, return to the farm |
| World time (Ver. 002) | Year, season, day of season, clock, daylight and current weather | Check forecasts and scouting windows |
| Field | Progress, moisture, drought damage, maturity block and settled yield | Plant, water, fertilize, harvest or clear |
| Ranch (Ver. 002) | 3 pens × 3 positions. Trough level and drain per pen, breed, food, readiness, hunger and survival per animal | Refill, stable, feed normally or with a boost, collect or remove |
| Toolbar and well | Well level, can and bucket charges, seeds, fertilizer, feed and balance | Claim, refill, craft, water and fertilize |
| Encounter | Species, deadline, cost, odds | Feed and check result |
| Pet profile | Series, birth block, tamer | Inspect, list or redeem |
| NPC jobs | Objective, reward, progress and deadline | Accept, deliver and check inventory and SEED |
| Tavern and stall counters | Store stock, price versions, buyback switch and budget | Buy or sell ranch products and harvested crops |
| Player market | Price, expiry, remaining quantity, order status and fee | List, buy, fill partially or cancel |

A pet can already follow the player in River Market. Future animations may include roaming, sleeping and click responses. Common pets use base sprites, Rare a blue glow, Epic a violet trail, Legendary a gold halo and Mythic an ambient effect.

> Keep the current view if a signature is declined. Show the hash after broadcast and restore state from the chain on return.

<a id="s25"></a>

## 25　How the protocol runs independently

[简体中文](MECHANICS.zh-CN.md#s25)

The design requires players to finish the game using a network, contract addresses and ABIs. Clients provide art, movement, sound and transaction prompts. Indexers help with search. Public interfaces expose the state behind output, rarity and trades.

| Proposed module | State changes | Readable state |
|---|---|---|
| Admission / Treasury | Activate, receive payment and grant SEED | Tokens, state, balances |
| Generation / Assets | Series and minting | IDs, races, supply |
| Gacha / Randomness | Lock request and result | Claims, callbacks |
| Equipment / Growth | Equip and settle rates | Loadout, blocks left |
| Farm / Ranch | Plant, tend, produce | Plots, animal cycles |
| WorldClock / Encounters | Derive calendar and weather from block height, snapshot eligibility at scouting | Season, daylight, weather, eligible tiers and deadline |
| Taming / Pets | Feed and tame | Slots, origin, boosts |
| OfficialStore / BuybackTreasury | List, sell and settle regular buybacks | Price version, budgets and reserve |
| NpcBoard / Seed | Daily offers, progress, delivery and rewards | Active jobs, budgets and SEED supply |
| Workshop | Craft feed and fertilizer, claim tools and draw water | Recipes, claims, charges, well and trough levels |
| Marketplace | List, settle, cancel | Fills, fees, status |

> With the client and indexer offline, use the addresses and ABIs of the selected round. The market supports on-chain pagination. See section 50 for identity checks.

<a id="s26"></a>

## 26　Client-independent acceptance test

[简体中文](MECHANICS.zh-CN.md#s26)

Use two fresh wallets on Base Sepolia with public addresses, ABIs and scripts. Fixtures may preset levels and random test conditions. Record every step that depends on them.

| Step | Action | Acceptance criterion |
|---|---|---|
| 01 | Activate A and B using mocks | Three grants and 1,000 SEED each |
| 02 | Interrupt and resume draws | Fixed results and unique characters |
| 03 | Equip, buy seed and plant | One seed consumed, start recorded |
| 04 | Water, fertilize, receive or transfer a pet | Apply boosts prospectively |
| 05 | Early, valid, repeated harvest | Only one credited harvest |
| 06 | Feed, fail and tame | Deduct feed, enforce three slots |
| 07 | A lists, B purchases | Balances, title and fills agree |
| 08 | Redeem, cancel, exhaust budget | Failed operations are atomic |
| 09 | Repeat reads without indexer | Rebuild the same state on-chain |

**Ver. 002 market checks**　Check first mints on Farm and Items. Read the same day’s board with two wallets. With regular buybacks disabled and the reserve empty, have A deliver. A’s inventory must fall, and A’s SEED balance and total SEED supply must rise equally. The reserve and B’s completion mask stay unchanged. Test inactive wallets, stale days, duplicates, empty slots and missing inventory. All failures must leave goods, completion and supply intact.

**Additional Ver. 002 checks**　Compare two farms in one climate across nightfall, season boundaries and the new year. Check first versus later watering and delayed crop harvest versus delayed livestock collection. After changing display paths, verify that identity, growth target and weather stay the same.

> Publish chain ID, addresses, source version, ABIs, receipts, before/after balances and failure reasons. Document randomness dependencies and admin privileges.

<a id="s27"></a>

## 27　What the first cohort can establish

[简体中文](MECHANICS.zh-CN.md#s27)

Activation is uncapped. Track activation, requests, delivery, equipment and first harvest separately. Separate stockouts from voluntary exits and report both numerator and denominator. One person may control multiple wallets.

| Metric | Definition | Decision |
|---|---|---|
| Activation | Activated / attempted wallets | Signing friction |
| First harvest | First harvest in 24h / eligible wallets | Onboarding |
| Day 7 return | Day 7 farming wallets / mature cohort | Repeat play |
| Peer share | Peer crop value / all crop sale value | Buyback reliance |
| Feeding rate | Fed encounters / closed encounters | Window and feed |
| Network cost | Median transactions and gas to first harvest | Need for batching |
| Regular buyback coverage | Available balance / daily regular buyback payments | Runway in days |
| NPC job issuance share | NPC job SEED minted / total SEED minted in the period | Contribution of requests to supply growth |

**Reading Ver. 002 results**　The 24-hour first-harvest metric belongs to the original pilot. Unboosted Plains wheat takes about 44 hours. For Ver. 002, separate time to maturity, delay from maturity to harvest and mortality by crop and climate to distinguish growth time from player drop-off.

> Report empty denominators as unavailable. Separate self-trades, scripted tests and operator wallets. There are no reported adoption, revenue, funding or trading results in this edition.

<a id="s28"></a>

## 28　What the pilot can measure

[简体中文](MECHANICS.zh-CN.md#s28)

Track the two initial flows in their native units. Admission uses the selected payment token, while in-game settlement uses SEED. Peer trading volume is the base for a possible fee. Only the fee portion would accrue to the protocol.

**Production pace in Ver. 002**　Consider the 2,000 harvests required for Mythic eligibility. Nine plots growing only unboosted Plains wheat take 223 cycles, about 409 real days, assuming every crop survives and replanting is immediate. Other crops, care and pets change this estimate. Feed supply and the Mythic threshold need fresh balance testing.

### How NPC deliveries affect SEED supply

Suppose ten wallets each deliver five wheat for 15.15 SEED. The jobs burn 50 wheat and add 151.50 SEED to supply without drawing from the buyback pool.

**Price differences and supply growth.** Request rewards are independent of official prices and player offers. A player can earn the difference if the full basket costs less than the posted reward. A store purchase sends existing SEED to the reserve. A subsequent delivery mints new SEED. Both the reserve balance and total supply can rise across these two transactions.

Both global and wallet caps constrain acceptance. A later cap reduction preserves existing promises. Track daily payouts and unexpired reservations separately.

### Illustrative scenarios for one test period

| Variable | Early | Middle | Active |
|---|---|---|---|
| Activations | 4 | 9 | 13 |
| Starter SEED | 4,000 | 9,000 | 13,000 |
| Peer volume¹ | 0 | 2,500 | 10,000 |
| Example fee | 2% | 2% | 2% |
| Fees in SEED | 0 | 50 | 200 |
| Regular buybacks | 800 | 4,000 | 12,000 |
| Fee coverage | 0% | 1.25% | 1.67% |

¹ The figures use SEED and model only regular buybacks. Fee coverage divides fees by regular buyback spending. Track newly minted NPC job rewards separately.

### Decision for the next generation

The active scenario generates only 200 SEED of fees against 12,000 of payouts. Funding that amount solely from a 2% fee would take 600,000 SEED in volume. Measure voluntary demand and shop spending before sizing future budgets. This comparison is illustrative. Player market fees go to the operations treasury. Official store sales fund the buyback reserve automatically.

> This sensitivity analysis uses game units. Willingness to pay, acquisition costs and external valuations remain unmeasured.

<a id="s29"></a>

## 29　Delivery gates and open questions

[简体中文](MECHANICS.zh-CN.md#s29)

Local tests cover admission, equipment, farming, taming, buybacks and trade. The first deployment is on Base Sepolia. Milestone numbers are independent of document versions.

| Stage | Scope | Evidence |
|---|---|---|
| v0.1–0.3 | Admission, draws and series | Capacity and recovery tests |
| v0.4–0.5 | Equipment and scenes | Reload from wallet |
| v0.6–0.7 | Farming, ranch and pets | Timing and probability tests |
| v0.8–0.9 | Buybacks and market | Trade and stress tests |
| v1.0 | Public testnet | Addresses, ABIs, replay |

### Before deploying Ver. 002

Measure request-to-delivery time and cost for each Genesis category in a new round. Use a second wallet to verify store proceeds reaching the reserve, enabled buybacks, stale quotes and insufficient-budget rollback.

### Further exploration

Future explorations include furnishing, land expansion, fishing, mining, visits, a shared town, race reputation and guild governance. Each extension preserves the thirteen races and cross-generation compatibility.

> Code and revision history  ·  github.com/kKAqua/Blockshire

<a id="s30"></a>

## 30　Implementation reference

[简体中文](MECHANICS.zh-CN.md#s30)

The proposed module names below describe boundaries. Published source, deployment manifests and ABIs will specify actual interfaces. Extra harvest rolls and weather changes require reproducible event records.

| Candidate components | Responsibilities and constraints |
|---|---|
| Admission / Treasury | Token setup, one activation and exact receipt |
| GenesisPlan / AttributeRegistry / TalentBook / TalentLogic / DrawPool | Initial plan, identity, race and design talent revisions, Genesis stock |
| MintController / TriggerRegistry | Release switch, triggers, recipes and supply caps |
| GameEngine / GenesisCharacters | Settle on-chain modifiers and bind character identities to designs |
| SeedToken / GameAssets | SEED, fungible item units, batch reads |
| GachaManager / RandomnessProvider | Request IDs, immutable results, retries |
| EquipmentManager / Housing | Slot limits, layouts, transfers |
| Farming / GrowthCalculator / Livestock | Crops, interval rates and ranch output |
| MonsterRegistry / WeatherSystem / EncounterManager | Species, weather, gates and deadlines |
| Wildlife / OfficialStore | Pet provenance, capacity, inventory and buybacks |
| Seed / OfficialStore / Marketplace / Workshop | NPC job mints, regular buybacks, player trades and crafting |

The local build uses Solidity and Foundry. The proposed client uses Phaser, TypeScript, Next.js, Wagmi, Viem and RainbowKit. Optional Ponder and PostgreSQL support indexing. GitHub hosts development.

> Growth check from the repository root  ·  node --test contracts/growth.test.mjs

<a id="s31"></a>

## 31　Talent names and effect boundaries

[简体中文](MECHANICS.zh-CN.md#s31)

The [console](#admin-dashboard) can edit the talents of all 13 characters. Later generations can combine the same effects. See the [Human example](#talent-example). Add contributions to the same effect before applying it once. Pet amplification applies to the sum of basic growth from held pets. Watering credit, fertilizer credit and final probabilities cap at 100%.

| Character | Talent | Scope |
|---|---|---|
| Aqua | Diligence | +5% speed for planted crops |
| Elowen | Forest Blessing | Multiply the first watering credit by 1.20. The water interval stays unchanged. |
| Kael | Dragon’s Breath | +15% for tropical crop tags |
| Luna | Lucky Harvest | 5% chance of one extra unit |
| Orion | Celestial Light | Scout encounter chance ×1.10, from 20% to 22%, capped at 100% |
| Nyx | Night Whisper | +15% during night blocks |
| Flint | Fertile Earth | Multiply fertilizer credit by 1.20 |
| Marina | Ocean’s Gift | +12% growth speed on the Coast only |
| Fenrir | Beast Master | Chance ×1.15, capped at 100% |
| Flora | Bloom | +20% for flower tags |
| Zero | Automation | Wear ×0.80, retain fractional wear |
| Yuki | Frost Blessing | +15% for cold crop tags |
| Void | Resonance | Combined pet bonus ×1.10 |

**Composition and inheritance**　Effects 1–6 are the basic fields. IDs 7 and 8 belong to fertilizer and feed. IDs 9–15 are tropical growth, lucky harvest, encounter rate, night growth, flower growth, wear reduction and cold growth in order. Each inherits independently. Lucky harvest and wear reduction cap at 10,000 bps, including after stacking. Other fields accept up to 65,535 bps each.

For example, give a generation 2 house +15% cold growth and equip Flora. Frost flower matches both tags and gains 35% speed. A night premium applies only to [elapsed night blocks](#night-growth).

**Lucky harvest**　Sowing commits a single result at the current chance. Only a surviving crop with positive yield after weather and care can receive one extra unit. Equipment changes, delayed harvesting and repeated reads keep the result. Ver. 002 hashes the block’s `prevrandao`, Homestead address, wallet and sequence number, then compares the remainder modulo 10,000 with the chance in bps. `HarvestRoll` logs the sequence, probability and roll. Block builders may anticipate this result. Use a verifiable source before introducing high-value rewards.

<a id="s32"></a>

## 32　What the local contracts do

[简体中文](MECHANICS.zh-CN.md#s32)

The original local replay used GitHub commit 3b43a64. Two wallets activated, drew and equipped assets and bought seeds. One player then grew, harvested and redeemed wheat. The tests used mock tokens and controlled random values.

| Module | Implemented locally | Open work |
|---|---|---|
| Admission | Token quotes, exact receipt, 13 seats | Later admission rounds |
| Issuance | Three grants, unique founders, claim retry | Live callback and outage risk |
| Equipment | Series, shared slots, transfer checks | House interiors |
| Farms | 16 crops, 11 animals | Product uses |
| Races and pets | 13 talents, 15 species, three slots | Verifiable randomness for high-value bonus harvests |
| Economy | Shop, both buybacks and market | Liquidity and fees |

### What local verification means

These are local runs. One-off demos discard state, while persistent nodes retain farms across rounds. Sections 53–56 cover the public deployment and simulations.

> See §§38–43 for ranching and pets, §§44–48 for trading and §§49–52 for test rounds.

<a id="qa002-tests"></a>

### Ver. 002 · Contract tests and scope

**RC1 player flow · Offline replay**　Separate JavaScript EVM runs at 1×, 10× and 100× used dashboard presets and simulated randomness. They covered activation, all three draws and equipment slots, both tool claims, rejection of a repeat claim after transfer, paid replacement, watering and delivery. A sample player harvested nine wheat, delivered five and watered on three consecutive game days. Both payouts and expiry of an undelivered job were checked. Network gas, actual wallet signing and live VRF callbacks still require testnet validation.

> The following results apply to the cited historical revisions. For RC1 offline coverage, environment limits and outstanding checks, see the [RC1 test record](../contracts/ver-002/RC1.zh-CN.md#本次离线验证记录).

**Conditional talents and day/night settlement**　[Revision 308d2d9](https://github.com/kKAqua/Blockshire/blob/308d2d9e79bde342933e20e26b80451f261a8147/contracts/test/ConditionalTalents.t.sol) passed 170 local Solidity tests across 31 suites, including 256 comparisons against per-block growth and first maturity. [Six console tests](https://github.com/kKAqua/Blockshire/blob/308d2d9e79bde342933e20e26b80451f261a8147/contracts/admin/session.test.mjs) covered 92 presets, the plan digest and generation 2 reads and writes on Anvil. This revision has no public-chain deployment.

**Admin console revision**　[Ver. 002 7ef906c](https://github.com/kKAqua/Blockshire/blob/7ef906ca05866d6aba6e10c17f645d6171cabaf3/contracts/test/Admin.t.sol) passed 161 Solidity tests in 30 suites and [five console tests](https://github.com/kKAqua/Blockshire/blob/7ef906ca05866d6aba6e10c17f645d6171cabaf3/contracts/admin/session.test.mjs). An isolated Anvil round covered wallet permissions, stale settings, design registration, talents, issuance, stock, budgets and display directories. The checked fields matched all 92 Genesis JSON files in the example configuration. This revision has not been deployed to Base Sepolia.

**Talent management revision**　[Ver. 002 e62e218](https://github.com/kKAqua/Blockshire/blob/e62e21894a5862bbe506e4b0127574bfba862ae2/contracts/TALENTS.md) passed 158 local Solidity tests in 29 suites, three growth checks and seven integrations. [Plan and talent tests](https://github.com/kKAqua/Blockshire/blob/e62e21894a5862bbe506e4b0127574bfba862ae2/contracts/test/Talents.t.sol) cover empty drafts, stale digests, cross-generation inheritance, overrides, clearing, pet transfers and planting revisions. Ver. 001 remains on the testnet.

**River Market revision**　Ver. 002 passed 153 local Solidity tests across 27 suites. Nine tavern tests cover first mints, vacant slots, the 58 Genesis inventory designs, later items, rarity thresholds, late and duplicate deliveries, permissions, rollback, tool consumption and a harvest listed before delivery. The daily board test ran 256 randomized inputs. Run `forge test --match-path test/Tavern.t.sol` in the `contracts` directory at historical commit `9530687` for the [tavern tests](https://github.com/kKAqua/Blockshire/blob/9530687116d88b7606361050a63d0a82fc55c100/contracts/test/Tavern.t.sol). The counts below refer to the earlier snapshot.

[Commit 892f1ac](https://github.com/kKAqua/Blockshire/tree/892f1ac7e79130c99daefadf0319ec6887c38571/contracts) passed 144 Solidity tests across 26 suites, 3 growth checks and 7 deployment, wallet and catalog integration tests locally. Isolated fixtures retain historical behavior. Tests with the economy bound cover current issuance and buybacks.

| Coverage | Method |
|---|---|
| [Six collections](https://github.com/kKAqua/Blockshire/blob/892f1ac7e79130c99daefadf0319ec6887c38571/contracts/test/Collections.t.sol) and [display files](https://github.com/kKAqua/Blockshire/blob/892f1ac7e79130c99daefadf0319ec6887c38571/contracts/scripts/rounds.test.mjs) | Tests cover independent identical IDs, 200 new designs and equipment across generations. Changing the JSON bonus for character #0 from 500 to 9,999 bps leaves the contract at 500. From identical starting states both trials yield 105 normal blocks of progress after 100 blocks. |
| [Farm and Items](https://github.com/kKAqua/Blockshire/blob/892f1ac7e79130c99daefadf0319ec6887c38571/contracts/test/Workshop.t.sol) | Tests cover 58 designs, claims, recipes, recharge, transfers, atomic watering, shared drain, one boost per cycle, buyback and collection limits. |
| [Activation, issuance and commerce](https://github.com/kKAqua/Blockshire/blob/7ef906ca05866d6aba6e10c17f645d6171cabaf3/contracts/test/Economy.t.sol) | More than 13 activations, 39 identical random words, 13 reversed character callbacks, no redraw after transfer, rejected delivery, shared stock, recipe and buyback rollback. |
| [Identity and traits](https://github.com/kKAqua/Blockshire/blob/7ef906ca05866d6aba6e10c17f645d6171cabaf3/contracts/test/Generations.t.sol) and [issuance](https://github.com/kKAqua/Blockshire/blob/7ef906ca05866d6aba6e10c17f645d6171cabaf3/contracts/test/Economy.t.sol) | Labels, ownership, bonuses, manual generations, frozen supply and pet inventory isolation. See also [live talents after minting](https://github.com/kKAqua/Blockshire/blob/7ef906ca05866d6aba6e10c17f645d6171cabaf3/contracts/test/Talents.t.sol). |
| [World time and metadata](https://github.com/kKAqua/Blockshire/blob/892f1ac7e79130c99daefadf0319ec6887c38571/contracts/test/WorldClock.t.sol) | Check nightfall, seasons, year rollover, regional weights, shared weather and unchanged identity, weather and growth parameters after display path updates. |
| [Weather and care](https://github.com/kKAqua/Blockshire/blob/892f1ac7e79130c99daefadf0319ec6887c38571/contracts/test/ProductionWeather.t.sol) | Use the contract calendar for rain credits, yield changes, storm mortality, delayed harvest and hunger. A separate dry scenario checks drought boundaries. |
| [Ranch](https://github.com/kKAqua/Blockshire/blob/892f1ac7e79130c99daefadf0319ec6887c38571/contracts/test/Ranch.t.sol) and [Mythic encounters](https://github.com/kKAqua/Blockshire/blob/892f1ac7e79130c99daefadf0319ec6887c38571/contracts/test/Mythic.t.sol) | Check individual positions, ingredient costs and the clearing-after-rain gate. Some accounting tests use [fixed yields and alternating clear and rainy days](https://github.com/kKAqua/Blockshire/blob/892f1ac7e79130c99daefadf0319ec6887c38571/contracts/test/Fixtures.sol) to isolate weather effects. |

These results cover local contract logic. [All 21 Ver. 002 setup transactions](../deployments/84532/qa-002/) are confirmed on Base Sepolia. Live player actions, randomness callbacks and long-term balance need separate verification.

<a id="s33"></a>

## 33　From payment to three assets

[简体中文](MECHANICS.zh-CN.md#s33)

### Admission is atomic

Read quotes for token, price in base units and version. Approve and call activate. A zero price disables the token. Every update increments the version, so restoring a prior price still invalidates old quotes. The contract checks the actual treasury balance change.

Payment tokens have 6 decimals, with 1,000,000 base units per token. SEED has 18 decimals. Successful activation issues 1,000 SEED once. Duplicate activation, stale quotes, insufficient approval or short receipt revert. The three inventories are separate from admission.

| Call | State change |
|---|---|
| requestDraw | 0 character, 1 house, 2 farm. One request each per activated wallet. Reserve before requesting randomness. |
| fulfill | Only the bound random source can submit a result. Apply [pool rules](#draw-coverage) and attempt safe minting. |
| settleCharacters | Callbacks process consecutive ready requests in order. Anyone can also advance the queue. |
| claim / deliverReserved | Only for fixed, undelivered results. Player or admin can retry only to the original wallet. |

> An earlier missing callback can block later founders. The relay can redeliver a stored result. It cannot supply a missing one.

<a id="s34"></a>

## 34　Cross-generation equipment

[简体中文](MECHANICS.zh-CN.md#s34)

The administrator sets [generations independently](#generation). Characters, houses and farms each have 13 Genesis assets. On-chain registrations determine later IDs and bonuses.

Each slot accepts #0. Check `hasCharacter`, `hasHouse` and `hasFarm` for occupancy. Later characters start at #13 and use race IDs 0–12. Replacing Genesis Houses #0 with second-generation Houses #3 leaves the character and farm equipped.

| Player action | Outcome |
|---|---|
| Transfer active character | Settle up to nine plots at the old rate, then clear the slot. |
| Transfer one duplicate | Keep the slot and production if another identical unit remains. |
| Switch farms, unequip or transfer the last equipped unit | Crops in the field, occupied pens and visits in Scouting, Visiting or Feeding block the change. A Won encounter awaiting claim leaves the farm unlocked. |
| Send last idle property | Clear that slot. The recipient can equip it separately. |
| Operator batch transfer | Check final balances even for repeated IDs in the batch. |

In Ver. 002, reading a death result leaves the position occupied. Settle dead crops and animals by transaction and check all positions before switching farms.

> Advancing a generation preserves activation, draw history and existing inventory.

<a id="s35"></a>

## 35　The first seven crops

[简体中文](MECHANICS.zh-CN.md#s35)

Ver. 002 plot indices run from 0 to 8. Approve SEED to Homestead and use `buy` for seeds. Obtain fertilizer through [crafting](#genesis-inventory). This table and [§38](#s38) show unboosted blocks to maturity. Seed costs and buyback prices use SEED. Units are the baseline before [weather and care](#production).

| ID and crop | Seed / item ID | Plains | Coast | Highlands | Seed cost / base units / buyback |
| --- | --- | --- | --- | --- | --- |
| 0 Wheat | 3000 / 4000 | 79,200 | 99,000 | 148,500 | 5 / 3 / 2 |
| 1 Carrot | 3001 / 4001 | 46,800 | 87,750 | 58,500 | 10 / 3 / 5 |
| 2 Potato | 3002 / 4002 | 81,000 | 121,500 | 64,800 | 20 / 4 / 8 |
| 3 Tomato | 3003 / 4003 | 72,000 | 90,000 | 135,000 | 40 / 5 / 14 |
| 4 Corn | 3004 / 4004 | 57,600 | 72,000 | 108,000 | 100 / 5 / 35 |
| 5 Pumpkin | 3005 / 4005 | 90,000 | 135,000 | 72,000 | 200 / 3 / 120 |
| 6 Strawberry | 3006 / 4006 | 108,000 | 108,000 | 86,400 | 400 / 8 / 100 |

### When modifiers apply

Aqua adds 5% speed. Marina adds 12% only on the Coast. Each applies during equipped intervals. Elowen raises watering credit from 10% to 12%, and Flint raises fertilizer from 20% to 24%. Care reads the current race at use, so both effects can apply in one cycle by changing characters.

> Manual watering spends 1 watering can charge. Only the first watering adds progress. Fertilizing spends one Items #7000 per planting. Progress stops at maturity. See [moisture and drought](#watering).

<a id="s36"></a>

## 36　Two-wallet replay and results

[简体中文](MECHANICS.zh-CN.md#s36)

**Original local replay**　The following ledger preserves the earlier 120-block target. Ver. 002 durations appear at the end of this section.

Two wallets activate with different mock tokens, claim and equip three NFTs each and spend 5 SEED each on wheat seed. The treasury sends 6 SEED to Homestead. Alice equips character #0 (originally Aster, now Aqua) on the Plains, waits 115 blocks and redeems three wheat.

| SEED ledger | Alice | Bob | Treasury | Reserve |
|---|---|---|---|---|
| Activated | 1,000 | 1,000 | 0 | 0 |
| Seeds bought | 995 | 995 | 10 | 0 |
| Reserve funded | 995 | 995 | 4 | 6 |
| Redeemed | 1,001 | 995 | 4 | 0 |

This first-round replay uses only activation grants and transfers, so supply stays at 2,000 SEED. Ver. 002 also counts [minted NPC job rewards](#s20). Insufficient reserves revert redemption and preserve the crops. The script advances blocks locally in Foundry.

### Three timelines for Plains wheat

    120 / 1.00 = 120       ceil(120 / 1.05) = 115       120 × (1 − 0.10 − 0.20) = 84

The cases are baseline, character #0 alone, and both care actions at planting with no character bonus.

> The original local results cover 80 Solidity tests, three growth checks and six deployment and wallet tests. Four fuzz tests ran 256 inputs each.

### Ver. 002 · The same actions under the new calendar

| Plains wheat | Original blocks | Ver. 002 blocks | Approximate Ver. 002 real time |
|---|---:|---:|---:|
| No boosts | 120 | 79,200 | 44 hours |
| Aqua equipped throughout | 115 | 75,429 | 41 h 54 min |
| Water and fertilize at planting, no character bonus | 84 | 55,440 | 30 h 48 min |

The rows use the full target, the target divided by 1.05 rounded up and 70% of the target, respectively. Each crop settles using weather at its own first maturity block.

<a id="s37"></a>

## 37　Permissions and reproduction

[简体中文](MECHANICS.zh-CN.md#s37)

The local build uses Foundry 1.7.1, Solidity 0.8.30 and OpenZeppelin Contracts 5.4.0. Run the commands in the contracts directory of the code snapshot. The script simulates block progression on chain 31337 without private keys.

    npm ci --ignore-scripts     →     npm test     →     npm run demo

| Actor or interface | Scope |
|---|---|
| Genesis | Admin enables payment tokens, sets [display paths](#onchain-traits) and retries delivery to original wallets. Players activate, request and retry. |
| Treasury | The owner can withdraw tokens and fund the reserve. |
| Homestead owner | Manages future generations, bonuses, mint conditions, store inventory, prices and buyback budgets. |
| equip / equipped | Equip or inspect character, house and farm slots. |
| plant / inspect / cropOutcome | In Ver. 002, read progress, hydration block, damage and death. Check `resolved` in `cropOutcome` before using the weather, quantity and death result. |
| water / waterPlots / fertilize | Spend one can charge per plot in an atomic batch. Check fertilizer balance and one application per planting. |
| harvest / OfficialStore.sell | Issue ERC-1155 units for actual harvests. Check price version, minimum payment, budgets and balance on buyback. |

The three listed roles start with one address and allow separate two-step transfers. Section 51 covers relay permissions. Tests include reverse callbacks, receiver retries, repeated batch IDs and 48 crop and climate pairs.

> Contract code and test notes  ·  github.com/kKAqua/Blockshire/pull/1

<a id="s38"></a>

## 38　Nine additional regional crops

[简体中文](MECHANICS.zh-CN.md#s38)

Continued from [§35](#s35). Ver. 002 adds the crop ID to 3000 for seeds and 4000 for harvested stock. Regional columns show blocks. A dash excludes planting. See [§11](#s11) for base game days and blocks.

| ID and crop | Seed / item ID | Plains | Coast | Highlands | Seed cost / base units / buyback |
| --- | --- | --- | --- | --- | --- |
| 7 Sugarcane | 3007 / 4007 | 324,000 | 259,200 | — | 8 / 4 / 3 |
| 8 Banana | 3008 / 4008 | 486,000 | 259,200 | — | 12 / 4 / 5 |
| 9 Pineapple | 3009 / 4009 | 648,000 | 345,600 | — | 24 / 4 / 9 |
| 10 Coconut | 3010 / 4010 | — | 1,296,000 | — | 40 / 5 / 14 |
| 11 Coffee | 3011 / 4011 | 1,458,000 | 777,600 | — | 60 / 5 / 20 |
| 12 Blueberry | 3012 / 4012 | 648,000 | 972,000 | 518,400 | 12 / 4 / 5 |
| 13 Cranberry | 3013 / 4013 | 972,000 | — | 518,400 | 24 / 4 / 9 |
| 14 Frost flower | 3014 / 4014 | — | — | 43,200 | 40 / 5 / 14 |
| 15 Clover | 3015 / 4015 | 43,200 | — | — | 40 / 5 / 14 |

### Why growers need other regions

Gaia Dragon needs 50 Plains clover and 10 Highlands frost flowers per meal. Leviathan Cub needs Plains clover and Glacial Dragon needs Coast coconuts. No single climate supplies a complete Mythic recipe.

> These prices, periods and yields are local test settings. Players may gift ERC-1155 goods or trade them for SEED on the market.

<a id="s39"></a>

## 39　Ranch costs and production

[简体中文](MECHANICS.zh-CN.md#s39)

Prices, base rations and cycles apply to one animal. Add the breed number to 5000 for animals or 6000 for products. Multiply base blocks by 0.8, 1.0 or 1.5 for A, B or C in §15 and round up. In Ver. 002 the base is one unit. [Weather](#production) and [hunger](#feeding) determine the actual zero, one or two units.

| ID and breed | SEED | Base food | Units | Blocks |
|---|---|---|---|---|
| 0 Chicken | 20 | Wheat | 1 | 300 |
| 1 Cow | 60 | Corn | 2 | 900 |
| 2 Sheep | 45 | Wheat | 2 | 750 |
| 3 Pig | 40 | Potato | 2 | 600 |
| 4 Duck | 25 | Wheat | 1 | 300 |
| 5 Bee | 35 | Strawberry | 1 | 600 |
| 6 Peacock | 50 | Corn | 2 | 900 |
| 7 Buffalo | 70 | Sugarcane | 2 | 1,200 |
| 8 Alpaca | 55 | Carrot | 2 | 900 |
| 9 Yak | 80 | Potato | 2 | 1,200 |
| 10 Reindeer | 90 | Blueberry | 2 | 1,500 |

Approve Wildlife to buy animals. Stabling consumes 1 animal and live removal returns it. Fill the [trough](#troughs) first. A Plains chicken takes 1 wheat and 240 blocks normally. Accelerated feeding also costs 1 Items #7001 and takes **192 blocks**. Either method yields 1 egg under clear skies at maturity without hunger. Acceleration leaves base yield unchanged.

### Ver. 002 · Three sheep in one pen

Assume clear weather at each finish and no hunger penalty. Each Plains sheep eats two wheat and yields one wool after 750 blocks. The first sheep is fed at block N.

| Position in pen | Fed at block | First collection block | State at N+750 |
|---|---|---|---|
| 1 | N | N+750 | One wool ready |
| 2 | N+10 | N+760 | 10 blocks remaining |
| 3 | N+20 | N+770 | 20 blocks remaining |

The first sheep can be fed again immediately after collection. The other two collection blocks stay the same.

> If the animals finish on different game days, each uses the weather on its own finish day. Empty all three pens before switching farms.

<a id="s40"></a>

## 40　Encounter timing and rarity

[简体中文](MECHANICS.zh-CN.md#s40)

Ver. 002 records one successful harvest per living plot collected, keyed by wallet and farm type ID. Level is `min(15, 1 + floor(harvests / 25))`. `Wildlife.conditions` counts distinct living crops, including ripe ones left standing. Crops killed by drought or weather are excluded.

Scouting periods and phases both use game ticks. Phase zero starts at dawn on the round’s [world clock](#world-clock).

- `period = floor(gameTick() / 300)`
- `phase = floor(((gameTick() − epochBlock) mod 900) / 75)`

| Highest tier | Eligible phases | Tick within day | Additional conditions |
|---|---|---|---|
| Common, Rare | 0–11 | 0–899 | Harvest and diversity gates in [§16](#s16) |
| Epic | 0–2 | 0–224 | Any weather |
| Legendary | 0–1 | 0–149 | Any weather |
| Mythic | 0 | 0–74 | Clear today, rain or thunderstorm yesterday, ripe local specialty present |

Day one cannot qualify as clear after rain because it has no preceding day. The ripe specialty must be Plains clover, coastal coconut or Highland frost flower. Each qualifying dawn gives about two minutes and 30 seconds to scout with Mythic eligibility. Encounter and taming outcomes still require separate random draws.

One scout per wallet per period. The request locks the base 20% encounter rate multiplied by one plus the relative bonus, capped at 100%. Successful encounters use the original relative weights of eligible tiers. With all five open, Mythic has 1% of the weight, giving 0.2% per scout normally and 0.22% with Orion alone. Taming odds are independent.

> Scouting locks the region, highest eligible tier and active roster when the transaction is included. A miss, escape, expiry cleanup or successful tame starts a 300-block cooldown.

<a id="s41"></a>

## 41　Pet reservations and delivery

[简体中文](MECHANICS.zh-CN.md#s41)

A wallet has three slots. Scouting reserves one through random delivery and claim. Transfers by owners and approved operators check the recipient’s remaining capacity.

| Stage | Call | Effect and constraint |
|---|---|---|
| Idle | scout | Freeze region, eligible tier and active roster. |
| Scouting | fulfill | Release on a miss or start the visit timer. |
| Visiting | feed / expire | Feed before expiry. Anyone may clear an expired visit. |
| Feeding | fulfill | Food spent. Retry a loss only within both limits. |
| Won | claimPet | The original wallet can retry rejected delivery. |

The original wallet retains the right to claim the pet. The client keeps a separate `claimPet()` entry outside the farm scenes, even after the player switches farms or transfers the last farm unit.

### Late delivery

Feeding accepted before expiry can settle later. After 600 blocks, retry references the original request without new materials or a new random word. Genesis pets retain the original scouting and taming roster. Later pets use registered designs, triggers and recipes.

> Anyone can call deliver if the game failed to accept a stored result. A missing oracle response may keep the farm and pet slot locked indefinitely.

<a id="s42"></a>

## 42　A two-wallet Gaia Dragon replay

[简体中文](MECHANICS.zh-CN.md#s42)

**Replay conditions**　The original script used the earlier durations. The [Ver. 002 test](https://github.com/kKAqua/Blockshire/blob/892f1ac7e79130c99daefadf0319ec6887c38571/contracts/test/Mythic.t.sol) advances blocks using the new durations and finds a clear dawn after rain under alternating weather and fixed yields. The quantities below check the ledger. The number of plantings can vary under regional weather. This isolated replay uses the legacy redemption fixture.

The Plains grower equips Fenrir and the Highlands grower equips Void. The test buys, plants and harvests through normal interfaces without editing counters or balances.

| Step | Verified outcome |
|---|---|
| Grow | Twenty batches of 100 wheat harvests cost 500 SEED per batch. |
| Fund | The treasury funds 500 SEED per batch to redeem 250 wheat. |
| Qualify | Harvest clover ten times. Keep five crops planted, including ripe clover. |
| Shortfall | Missing ten frost flowers leaves all 50 clover and attempts intact. |
| Feed | Highlands sends ten frost flowers. The meal locks a 5.75% chance. |
| Transfer | Claim the pet of species M005 and transfer it to Highlands. |

    Fenrir   5% × 1.15 = 5.75%        Void   25% × 1.10 = 27.5%

Highland wheat gains 127.5 points over 100 blocks. The original target was 225 and the Ver. 002 target is 148,500. The sender loses the bonus and the recipient gains it from the transfer block onward.

> A chosen successful random input exercises the full path. This run cannot estimate live taming frequency.

<a id="s43"></a>

## 43　Integration and verification

[简体中文](MECHANICS.zh-CN.md#s43)

[RC1 public deployment](../contracts/ver-002/ROUNDS.md) calls for 21 transactions. Step 5 creates Genesis. Steps 6–7 stage and lock the plan, followed by production, trading and economy setup. Steps 16–18 install RoundPolicy and NpcBoard and bind the round. Step 19 funds VRF. The last two enable MockUSDC and MockUSDT. Verify chain, addresses, code, owners, speed, plan digest and receipts before enabling player access.

The [admin console](#admin-dashboard) checks permissions and simulates each write before signing. The Checked methods below also verify the reviewed version or previous value at execution. A mismatch requires a fresh review. Earlier administrative methods remain available and their state can change after simulation.

| Calls | Purpose |
|---|---|
| MintController.issuance / configureChecked | Read a later design’s version, issuance count, limits, triggers and recipe. Require the reviewed version on update. |
| TalentBook.editRaceChecked / editDesignChecked | Check the talent revision before setting or clearing one race or design effect. |
| OfficialStore.pricing / setPriceChecked / setBudgetChecked | Read quotes, category budget and daily UTC use. Check the price version or previous budget on update. |
| OfficialStore.stock / listChecked | Read stock, listed units and design key by collection address and token ID. Check the previous listing and price version on update. |
| GenesisPlan.read / digest / finalized | Check the starting plan, digest and confirmation status. |
| AttributeRegistry.talents / profileAt | Resolve TalentBook and a design at a given revision. Revision 0 returns initial values. |
| Homestead.talentLogic / TalentLogic.specialAt | Get the resolver and seven conditional fields at a revision. Zero returns the template. |
| TalentLogic.activeAt / ratesAt | Read player totals or query day and night rates by player, crop and revision. |
| TalentLogic.encounterBps / wear | Read current encounter probability or cost of the next tool use. |
| Workshop.wear / claimToolAt / buyToolAt | Check wear, claim eligibility and the replacement quote. |
| TalentBook.setRaceTalent / setTalent | The Homestead owner can edit a race or design by effect. Clear an override to restore inheritance. |
| buyAnimal / stableAnimal | Buy an animal or place it in the first vacant position of the selected pen. |
| feedAnimal / collect / removeAnimal | Ver. 001 actions. Ver. 002 accepts these calls only when the pen holds exactly one animal. |
| penCount / animalAt (Ver. 002) | Read the pen count or the breed, occupancy and ready block of a specific position. |
| stableAnimalAt / feedAnimalAt / collectAt / removeAnimalAt (Ver. 002) | Select a pen and position to act on one animal. |
| conditions / encounter | Read eligibility, request and deadline. |
| recipe / stats / slotsUsed | Check materials, odds and pet slots. Read official prices from OfficialStore.quote. |
| OfficialStore.quote / listed / buy / sell | Read terms and stock and trade at the quoted version. Buybacks return pets to inventory and burn harvested crops and ranch products. Bound rounds disable legacy redemption. |
| NpcBoard.dailyTask / accept / activeTasks / deliver | Read, accept, track and deliver jobs by acceptance day. |
| NpcBoard.budget / availability | Read caps, paid totals, reservations and remaining budget. |
| setGeneration / setDesignCapacity / registerPet | Select a generation, design capacity, species and growth bonus. |

**Ver. 002 integration**　Pen and position indices both run from 0 to 2. Read each position with `animalAt` and refresh it on `AnimalSlotChanged`. Check occupancy before reading the breed and timer. Breed 0 means chicken. With multiple animals, the legacy `pens` getter returns a zero ready block regardless of individual progress. See the [contract calls and tests](https://github.com/kKAqua/Blockshire/blob/308d2d9e79bde342933e20e26b80451f261a8147/contracts/QA-002.md).

### Ver. 002 · Reading the world and production results

| Query | Calls and interpretation |
|---|---|
| Intrinsic traits | `Genesis.assetTraits(collection,id)` or `traits(id)`. See [section 6](#onchain-traits). |
| Generation and ownership | `Genesis.generationOf` and `holdsGeneration`. See [section 7](#generation). |
| Issuance | `latest` and `edition` expose generation, capacity, registrations and mints. `Genesis.seatsLeft` covers characters only. `genesisAvailability` reports property caps, admin issues, pending and net availability. `drawPrize` shows player selections and deliveries. |
| Farm and Items issuance | Read `mintRoute(id)`, `issued(id)`, `genesisDesignsMinted()` and `genesisMints()` on each inventory. Gross issues include live returns and never decrease on burn. |
| Active effects | `Homestead.activeEffects(player)`. Growth already includes the pet contribution. |
| World time | Read `RoundPolicy.speed()` and `Homestead.gameTick()` with `epochBlock()` for the game calendar. |
| Weather | `weatherWeights(climate,season)` and `weatherForDay(climate,dayIndex)`. Climates 1–3 are Plains, Coast and Highlands. Seasons 0–3 run from spring to winter. Weather 0–3 is clear, rain, thunderstorm and snow. |
| Crops | In [`Homestead`](https://github.com/kKAqua/Blockshire/blob/308d2d9e79bde342933e20e26b80451f261a8147/contracts/src/Homestead.sol), `inspect` returns growth, moisture and maturity. `cropOutcome` and `CropResolved` report death and actual units. |
| [Well and crafting](https://github.com/kKAqua/Blockshire/blob/308d2d9e79bde342933e20e26b80451f261a8147/contracts/INVENTORY.md) | Resolve `Wildlife.workshop()`. Read `claimed`, `usesLeft`, `wellLevel` and `trough`. Preview `recipe` and call `craft`. |
| Tools and water | Use `claimTool`, `drawWater` and `fillTrough`. Select `feedAnimalAt` or `feedAcceleratedAt` at feeding. |
| Livestock | In the [ranch interface inherited by `Wildlife`](https://github.com/kKAqua/Blockshire/blob/308d2d9e79bde342933e20e26b80451f261a8147/contracts/src/Ranch.sol), `feedInterval` gives the care interval. `animalOutcome(player,slot,position)` returns the last feeding or placement block, hunger, resolution, weather, units and death. Confirm settlement with `AnimalResolved`. |

Read calls leave balances unchanged. While `resolved` is false, weather and quantity are placeholders. Use `harvest` for crops and `collectAt` for livestock to settle a cycle. The clear-weather code also serves as a placeholder for fatal drought or starvation. No per-block transaction is required.

Ver. 001 uses separate crop and pet reserves in Homestead and Wildlife. Bound Ver. 002 rounds settle regular buybacks through OfficialStore and BuybackTreasury. Seed independently mints the reward for an NPC job delivery. Public testing still needs randomness, outage recovery, permission and budget checks.

    npm test                 npm run demo                 npm run demo:mythic

> Section 42 uses gifts. Section 47 trades both ingredients and the pet under the same farming and taming conditions. Both replays use controlled randomness.

<a id="s44"></a>

## 44　Trading and receiving assets

[简体中文](MECHANICS.zh-CN.md#s44)

> The table below records approvals and partial fills in Ver. 002. In Ver. 004 RC7 and Ver. 005, houses and farms trade as [individual ERC-721 tokens](#v005-metadata).

Sellers and payers must be active. A buyer can receive the asset or name another wallet. The seller cannot pay for or receive the same order. Receipt grants no admission. Buyers equip a house, farm or character separately.

| Asset | Approval | Checks at delivery |
|---|---|---|
| Character | ERC-721 | One ID. Settle growth at the old rate and clear the equipped slot. |
| Pet | ERC-721 | Recipient needs a slot after reservations. Settle both farms first. |
| Houses and farms | Separate ERC-1155 approvals | Separate listings with partial fills. Keep the last active farm while crops, livestock or unresolved encounters lock it. |
| Farm and Items | Separate ERC-1155 approvals | Settle by contract, ID and quantity. Outgoing tools clear matching charges. Buyers refill at their own well. |

### Listings leave assets in the wallet

One live listing per seller, collection and ID. ERC-721 supports approval for a single ID. ERC-1155 operator approval covers the collection. Buyers approve the required SEED to Marketplace.

> Delivery enforces the same pet and property rules as a transfer. Sellers may use listed assets, but spending or transferring them invalidates the remainder.

<a id="s45"></a>

## 45　Order states and cancellation

[简体中文](MECHANICS.zh-CN.md#s45)

IDs begin at one. Price and expiry are fixed. Cancel and relist to change a price. The expiry block is excluded. The order of execution on-chain determines whether a cancellation or purchase lands first.

| Status | Meaning and action |
|---|---|
| Unknown | This ID has never been assigned. |
| Open | Quotable. Funds, approvals, locks and delivery still matter. |
| Filled | No units remain. The order cannot fill again. |
| Cancelled | The seller cancelled the remainder. Earlier fills stand. |
| Expired | The deadline was reached. Unfilled units remain in the record. |
| Moved | An external departure, use or burn invalidated the order. Restocking cannot revive it. |
| Unapproved | Approval is missing. Renewal can resume trading. The seller can still cancel. |

### When a remainder becomes invalid

A counter tracks departures per wallet and ID. Partial fills advance the corresponding order. Deposits, transfers to self and zero amounts leave it intact. Even spending surplus units of the same ID invalidates the remainder.

> Call cancel to withdraw a listing permanently. Renewing an approval cannot revive a cancelled order.

<a id="s46"></a>

## 46　Partial fills and reconciliation

[简体中文](MECHANICS.zh-CN.md#s46)

A Plains grower spends 170 SEED on 34 seeds and harvests 102 wheat. The seller lists 100 at 3 SEED per unit. The buyer takes 40 and the seller cancels the rest. Amounts are in SEED.

This example assumes three units per harvest. In Ver. 002, check the actual inventory balance before listing.

| Step | Seller | Buyer | Treasury | Open units |
|---|---|---|---|---|
| Start | 1,000 | 1,000 | 0 | 0 |
| Listed | 830 | 1,000 | 170 | 100 |
| Filled 40 | 947.6 | 880 | 172.4 | 60 |
| Cancelled | 947.6 | 880 | 172.4 | 0 |

The seller keeps 62 units, including 60 from the cancelled remainder and two never listed. The buyer holds 40. Marketplace retains no wheat or payment. The 2.4 SEED treasury fee does not automatically fund either buyback pool.

### Rounding across an order

    F(x) = floor(x × 200 / 10,000)        fee = F(G + q × p) − F(G)

G is prior gross volume on this order, q is the new quantity and p is unit price. Rounding uses whole base units with 10¹⁸ units per SEED. Net proceeds equal gross payment minus the incremental fee.

> The local rate is fixed at 2%. Splitting one order into fills leaves its total fee unchanged. Separate orders round independently.

<a id="s47"></a>

## 47　Trading frost flowers and Gaia Dragon

[简体中文](MECHANICS.zh-CN.md#s47)

The Highlands grower from section 42 raises ten frost flowers. In this replay the grower sells them to the Plains player and later buys the tamed pet. The ledger starts after farming and ends before the next seed purchase.

| SEED ledger | Plains | Highlands | Treasury |
|---|---|---|---|
| Before trade | 485 | 920 | 595 |
| Flower sale | 305 | 1,096.4 | 598.6 |
| Dragon sale | 795 | 596.4 | 608.6 |

### First trade · ingredients

Plains pays 180 SEED for ten flowers at 18 each. Highlands receives 176.4 and the treasury takes 3.6. Plains feeds ten flowers and 50 clover. The test uses a successful taming result.

### Second trade · pet

Highlands buys Gaia Dragon for 500 SEED. Plains receives 490 and frees a pet slot. The treasury takes 10. With Void equipped, the new owner earns 127.5 growth points over 100 blocks.

> Total volume is 680 SEED and fees are 13.6. Scripted prices and controlled randomness test settlement. They provide no evidence of market value or realized revenue.

<a id="s48"></a>

## 48　Trading without a frontend

[简体中文](MECHANICS.zh-CN.md#s48)

Deploy Marketplace(genesis) after linking Wildlife in section 43. It reads the treasury, SEED and six asset addresses from the game. It exposes no administrator price editing or withdrawal function.

| Call | Purpose |
|---|---|
| list | Set collection, ID, quantity, unit price and expiry block. |
| orderCount / page | Start at ID one. Read up to 50 records including history. |
| order / latest / status | Look up the record by ID or seller and asset, then check status. |
| quote | Read payment, fee and seller proceeds. |
| buy | Set order ID, units, maximum payment and recipient. |
| cancel | The seller permanently cancels unfilled units. |

### Replay in the contracts directory

    npm run demo:market                          npm run demo:trade

Tests cover insufficient allowance, expiry, locked farms, rejected delivery and full pet slots. Payment, fee, delivery and the order update all revert together on failure.

> All four local replays passed. Section 52 covers wallet, inventory, order and request checks across local deployments.

<a id="s49"></a>

## 49　When to start a fresh farm

[简体中文](MECHANICS.zh-CN.md#s49)

One tester wants to repeat the opening draw while another waits for wheat. A second deployment lets the first start over while the second keeps playing. Each round has its own 13 founder seats.

| What changes | Action | Player impact |
|---|---|---|
| Art or translation | Keep the round | Keep inventory and approvals. |
| First session | Deploy a round | Same wallet can activate again. |
| Contract logic | Build and deploy | New addresses run the revision. |
| Prior issue | Verify and select | Read its current state. |

### Test rounds and asset generations

Each deployment has independent Genesis inventory, 13 copies per category and uncapped activation. Its first generation is still labeled Genesis. Test assets carry no promise of migration.

> Rounds on one chain share its block height. Wheat keeps growing and orders and feeding windows expire. Restoring a local farm requires saved chain state as well as its addresses.

Each round uses its own `RoundPolicy.start()` and speed. Switching rounds leaves crop and animal timers running.

<a id="s50"></a>

## 50　Finding the right farm

[简体中文](MECHANICS.zh-CN.md#s50)

A wallet and contract address can point to different farms after a local reset. Replaying deployment nonces can reproduce addresses. A fresh 32-byte identifier is stored on-chain for each round.

```mermaid
flowchart TD
    N0["Pick round"]
    N1["Read manifest"]
    N2["Checks pass?"]
    N3["Keep prior config"]
    N4["Stop switch"]
    N5["Load farm"]
    N0 --> N1
    N1 --> N2
    N2 -->|Yes| N5
    N2 -->|No| N4
    N4 --> N3
```

| Check | What to compare |
|---|---|
| chainId / roundId | Match the wallet network and on-chain roundId() to the manifest. |
| abiPath / abiSha256 | Keep and verify the ABI file for that round. |
| addresses / codeHashes | Check runtime bytecode and links between contracts. |
| receipts | Record transaction hashes, blocks and gas used. |

Selection updates a local manifest. Clients should separate balances by chain, round and wallet and discard stale subscriptions and unsigned transactions. Players can also use the round ABI directly.

> An interruption preserves the old selection and a transaction log. Confirmed actions stand. Checksums verify consistency. Obtain the manifest from a trusted source.

<a id="s51"></a>

## 51　Randomness for draws and taming

[简体中文](MECHANICS.zh-CN.md#s51)

Draws and encounters can both use local ID 1. The relay pairs the calling contract with its ID to find the provider request. Only the bound Genesis and Wildlife contracts can request a word. Only the configured wrapper can return it.

Ver. 002 computes daily weather, production deaths and fractional rounding through [on-chain rules](#production). They consume no relay requests and are unaffected by callback retries.

| State | Meaning | Next step |
|---|---|---|
| Pending | No word yet. | Wait with the slot reserved. |
| Ready | Stored but not delivered. | Anyone can deliver the same word. |
| Delivered | Game accepted the original word. | Check the character queue and automatic mint status. Retry only fixed but undelivered results. |

### Funding each round

The Base Sepolia design uses Chainlink VRF v2.5 with native test ETH, 1 word and 3 confirmations per request. Callback limits are 2,250,000 gas for characters, 700,000 for properties and 350,000 for pets. An excessive fee or insufficient budget reverts the request and its reservation.

Anyone can fund the relay. The admin can recover unused test ETH but cannot change a result. Buybacks use a separate SEED treasury with design and category limits.

> After 600 blocks, retry only signals the existing request. Missing results can block a founder queue, farm or pet slot indefinitely. Live fulfillment and costs remain unverified.

<a id="s52"></a>

## 52　Two rounds with the same wallet

[简体中文](MECHANICS.zh-CN.md#s52)

**Historical record**　The following counts and balances belong to the original multi-round script. For Ver. 002’s separate contract creation steps see the [round notes](https://github.com/kKAqua/Blockshire/blob/308d2d9e79bde342933e20e26b80451f261a8147/contracts/QA-002.md#deployment-bootstrap) and [test scope in §32](#qa002-tests).

**Ver. 002 local replay**　The grower spends 25 SEED on 5 wheat seeds and 40 SEED on 2 chickens, leaving 935 SEED. After filling the trough, the grower feeds both chickens, collects 2 eggs, crafts fertilizer and applies it. Of 3 wheat listed, 1 sells. The grower holds 937.94 SEED and the treasury has received 65.06 SEED including a 0.06 SEED fee.

**Historical replay. RC1 disables this older request path.** The [tavern replay](https://github.com/kKAqua/Blockshire/blob/9530687116d88b7606361050a63d0a82fc55c100/contracts/scripts/rounds.test.mjs) continues after that fill with regular buybacks off and the reserve empty. Harvest again to reach 6 wheat and advance the local chain to a day with a wheat request. If it takes Q wheat and pays P SEED, delivery should leave `6 − Q` wheat and a wallet balance of `937.94 + P`. SEED supply rises by P, the reserve remains empty and a second delivery must fail.

On local Anvil, round A left one draw pending. The same wallet activated in round B and finished its draw first. The local simulator supplied both words.

| Observation | ui-001 · A | ui-002 · B |
|---|---|---|
| Setup transactions | 12 | 12 |
| Admission | 1 MockUSDC | 1 MockUSDT |
| Starter grant | 1,000 SEED | 1,000 SEED |
| Founder ID | 0 | 12 |
| Wheat after A harvest | 3 | 0 |

### A separate two-wallet fixture

**Ver. 001 historical example**　A farmer spends 21 SEED on four seeds and one fertilizer, then lists three wheat. Another wallet buys one for 3 SEED. The farmer goes from 979 to 981.94 SEED. The treasury receives a 0.06 SEED fee. Two wheat remain for sale.

    npm run test:rounds

Tests rejected duplicate tags, incomplete deployments, corrupted ABIs, changed runtime code and reused addresses after a reset. Each rejection preserved the active selection.

> Both fixtures ran locally. The next section covers the 11 confirmed Base Sepolia setup transactions. Revenue and retention remain unmeasured.

<a id="s53"></a>

## 53　What the first deployment proves

[简体中文](MECHANICS.zh-CN.md#s53)

Blockshire deployed qa-001 on Base Sepolia on 15 December 2026. Setup spanned blocks 72,032,833 to 72,037,210. The snapshot below uses block 72,037,525 at 10:09:33 UTC.

| Check | Observed on-chain |
|---|---|
| Setup | All six deployments and five configuration calls succeeded. |
| Admission | 13 of 13 seats available, zero activations. |
| Price | 1 MockUSDC or 1 MockUSDT, both at version 1. |
| Randomness | Zero draw and wildlife requests. |
| Economy | Zero SEED supply, orders and buyback reserves. |

### Simulating the first minute

Two independent simulations started from the same snapshot. Each claimed a faucet token, approved the exact price and activated. Treasury received one token. The player received 1,000 SEED and requested three draws. A second activation reverted.

> Each simulation reduced seats to 12 in temporary state only. No transactions were sent. Live randomness, NFT claims and the first trade remain open.

<a id="s54"></a>

## 54　Which contracts belong to this round

[简体中文](MECHANICS.zh-CN.md#s54)

Chain ID 84532, source commit 3b43a64. These are the 12 project contracts and one external wrapper. Use full addresses and the ABI from the registry for calls.

| Contract | Address | Role |
|---|---|---|
| Genesis | 0x2108f4…5c0fFE | Admission and draws |
| Seed | 0x34db85…134437 | SEED currency |
| Treasury | 0x1B0c2f…DCaC91 | Payments and fees |
| GenesisCharacters | 0xf2be27…e4e900 | Founder NFTs |
| GenesisProperties | 0x54fD07…CC8f87 | Houses and farms |
| Homestead | 0x927639…3b2176 | Farming and buybacks |
| FarmItems | 0x69Cb80…92D0E9 | Items and produce |
| Wildlife | 0xD27f9F…dA1DC9 | Ranch and pets |
| Marketplace | 0xB4eE67…6a642C | Listings and trades |
| MockUSDC | 0xFa5b7C…5c8864 | Test faucet |
| MockUSDT | 0xe0b04D…53B583 | Test faucet |
| RoundRandomness | 0x80B06a…d95F7E | Request routing |
| Wrapper | 0x7a1BaC…A5ebed | External VRF service |

### Public evidence

    github.com/kKAqua/Blockshire/tree/master/deployments/84532/qa-001

> Runtime hashes and contract links matched the deployment record. An independent audit and explorer source verification are separate checks.

<a id="s55"></a>

## 55　Deployment costs and reserves

[简体中文](MECHANICS.zh-CN.md#s55)

The 11 outer transactions used 18,129,335 gas. Gas measures work. The figures below separate setup charges in test ETH from resources available to run the game.

| Steps | Action | Gas |
|---|---|---|
| 1–5 | Relay, faucets, Genesis and Wildlife | 15,437,125 |
| 6–8 | Bind modules and deploy market | 2,031,987 |
| 9 | Fund the relay | 190,070 |
| 10–11 | Open both quotes | 470,153 |

### Checking the receipts

    Σ (gasUsed × effectiveGasPrice + l1Fee) = 104,090,301,999,167 wei

The receipt fields total about 0.00010409 test ETH. Relayed calls may have different payers. The relay separately holds 0.001 test ETH with a cap of 0.0001 per request.

### Who funds buybacks

Homestead pays for crops and Wildlife pays for pets. Both held 0 SEED. Transfer existing SEED to each reserve separately and compare its balance with the quoted payout for the quantity offered.

> Request quotes vary. Live callback costs and player spending need separate measurements during play.

<a id="s56"></a>

## 56　The first player test

[简体中文](MECHANICS.zh-CN.md#s56)

Start with one test wallet. Verify claims before inviting a second wallet to trade. Each activation consumes one seat. Use the round’s mock tokens and record transaction hashes, blocks and balances.

| Stage | Action and evidence |
|---|---|
| 01  Activate | Use one faucet. Read seats and quote. Approve the exact amount for Genesis, activate, then check active and 1,000 SEED. |
| 02  Founder | Call requestDraw(0). Record the local ID and the matching VRF key. |
| 03  Delivery | Wait while Pending. If Ready, use deliver for the same word. After Delivered, call settleCharacters. |
| 04  Claim | Claim when Fulfilled. Verify ownership. Request and claim the house and farm separately using categories 1 and 2. |
| 05  Harvest | Equip, buy seed, plant and harvest. Check the maturity block and inventory. Trade with a second wallet. |

### If a draw stalls

Inspect the original request. If a callback is missing, log both IDs and the elapsed blocks. Pause further founder requests because later assignments wait for the earlier result.

> Run python3 replay.py for a read-only check without signing or taking a seat. For live testing, follow the registry in §54.
