# Blockshire Project Documentation

[Stamina, satiety decay and sleep](ver-004/MECHANICS.en.md#vitality) · [Genesis 13 results](ver-004/PILOT-BALANCE.zh-CN.md)

**[SEED issuance, commodity markets and public finances](ver-004/MONETARY.en.md)** · Genesis 13 candidate for a fresh deployment. See the [balance study](ver-004/PILOT-BALANCE.zh-CN.md) and [internal review](ver-004/REVIEW.zh-CN.md) in Chinese.

**[Ver. 004 RC4](ver-004/MECHANICS.en.md) · Pending a fresh deployment.** [White paper and diagrams](MECHANICS.en.md#v004) · [Practice in Editor](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004) · [Release checks](ver-004/MECHANICS.en.md#release)

**Ver. 003 RC5** is live on Base Sepolia at an initial 10× speed. A total of 12 transactions completed 18 deployment steps. The [public record](../deployments/84532/ver-003-rc5/manifest.json) lists 37 addresses.

[Play with a wallet](https://kkaqua.github.io/Blockshire/ver-003/player.html) · [Practice in Editor](https://kkaqua.github.io/Blockshire/editor/?view=play) · [Playtest and release](ver-003/MECHANICS.en.md#release)

[简体中文](PROJECT.zh-CN.md) · English

**[Full white paper · Current rules, diagrams, catalogues and historical test records](MECHANICS.en.md)**

**Ver. 002 RC1** is live on Base Sepolia at 1× speed. [View all 21 transactions](../deployments/84532/qa-002/) · [Join the playtest](MECHANICS.en.md#rc1-playtest)

## Ver. 004 overview

Blockshire is a pixel-art, fully on-chain farming game. Players own characters, houses and farms, grow crops, raise animals, tame monsters and trade with other players.

## Acceptance criteria for the next deployment flow

**The user signs once for the entire round.** This is a requirement for a future release. Ver. 004 RC4 retains its current workflow, addresses and checkpoints.

- Before signing, show the network, round ID, contract and configuration digests, final administrator, spending cap and expiration. Limit authorization to the specified actions in this round. The executor cannot redirect control, make arbitrary calls or exceed the cap.
- A deployment service creates, binds and verifies contracts in batches that respect dependencies and gas limits. Execution continues after the page closes. On resume, recover progress by round, reconcile submitted transactions and skip completed actions.
- Check support for the entire plan before sending any transaction. If a single authorization is unavailable, explain why and stop. Never fall back automatically to per-transaction signatures. Distinguish pending inclusion, inclusion, finality and failure.
- Before release, exercise a complete Base Sepolia deployment and count actual signing prompts. Test closing the page, restarting the executor, RPC timeouts and duplicate submissions. Verify no extra signatures, duplicate deployments or duplicate funding, and check final ownership and bindings against the plan.

## On-chain architecture

Contracts are authoritative for rules and saves. Admission, inventory, ownership, randomness requests and results, equipment, production, taming and settlement are accessible through public ABIs. The client renders maps and animations, displays state and prepares wallet transactions. Indexers speed up queries. VRF, if selected, introduces a callback dependency. Scheduled events need explicit on-chain triggers because contracts do not initiate transactions.

## Admission and draws

Activation costs 1 Base Sepolia test USDC by default. Activation and first equip pay no SEED. Each character has one [starter planting allowance](ver-004/MECHANICS.en.md#grant) tied to the first eligible farm. Plains get six wheat plantings, coastal farms get four sugarcane plantings and highland farms get three potato plantings. Transfers preserve prior use. Check founder availability before activating. A founder application unlocks an initial house and farm draw for the same applicant. After allocation of all 13 founders, the administrator may offer remaining houses or farms in limited batches for SEED or test USDC. Each equipped house receives a notice. Every active wallet can open **Genesis draw** from the Wishing Pool, even without a character. [Supply and release rules](ver-004/MECHANICS.en.md#draw)

## Genesis and later generations

The first generation of characters, houses, farms and pets is called Genesis. Each asset category can release generations independently, with permanent generation identities. Genesis has 13 unique ERC-721 characters with IDs 0–12, one for each original race. The [final roster](MECHANICS.en.md#s08) includes five male and six female characters, Void with neutral gender and Zero with only a race component. All future characters belong to these same 13 races. Cross-generation equipment and trading are design targets.

An equipped character with `Name Status = Unnamed` can be named once for free using 1–10 ASCII letters or digits. The status becomes `Named` and `Renamed` changes from `No` to `Yes` even if the name matches the artwork label. Later changes at the plaza noticeboard cost 100 SEED each by default and must differ from the current name. The latest name or unused free choice follows the NFT on sale. [Character grants and names](ver-004/MECHANICS.en.md#grant)

## Houses, farms and ranches

Genesis has 39 ERC-721 houses and 39 ERC-721 farms. Each wallet initially equips up to three farms, one per terrain. Attach a distinct house to each farm and equip one character to manage them. House sizes are fixed. Changing the character or a house keeps farm assignments intact. Farm transfers carry planted crops, plots, pens, feeder unlocks and route repairs. The original wallet keeps its animals, pets and houses. [Equipment diagrams](MECHANICS.en.md#v004-equipment)

## Farming and trading

One day lasts 30 minutes at the default 1× clock. Planted crops progress with elapsed ticks. Bonuses stay local to each farm. Removing a farm restores regional base growth. Three berries can yield twice under the same deadline. Adopted animals keep aging in the bag and remain tradeable after death. Player sales settle payment and delivery together. Supply starts at 77,000 SEED with a 240,000 cap. Eligible pool deficits use recycled receipts before limited issuance. The tavern, public kitchen, village and spoilage consume real inventory in separate entries. Paid expansion starts closed. Treasury owners can withdraw free assets subject to [reservation checks](ver-004/MECHANICS.en.md#vault).

## Wild monsters and pets

Scout using the repaired route on each farm, then feed compatible visitors before the deadline. You can tame the same species repeatedly. The default three-pet limit applies to equipment across the wallet. Each pet supports its assigned farm. [Livestock and pet rules](MECHANICS.en.md#v004-animals)

## Historical milestone checks through qa-001

[White paper v0.10, sections 32–56](MECHANICS.en.md#s32) · [Contracts and reproduction](https://github.com/kKAqua/Blockshire/tree/3b43a649923b267494284aa636d60abc937f8cb2/contracts) · [Development record](https://github.com/kKAqua/Blockshire/pull/1)

1. M1–M3 cover local admission, draws, cross-generation equipment and 16 crops across 48 crop and climate pairs.
2. M4 covers 11 breeds, 15 monster species, timed taming, three slots, transfer checkpoints and buybacks. Six race effects are active. The Mythic replay covers 2,000 wheat harvests, cross-region gifts, M005 taming and transfer.
3. M5 covers the shop, both buybacks and the player market. The test fee is 2% of cumulative order volume. See [sections 44–48](MECHANICS.en.md#s44) for two-wallet settlement.
4. M6 covers [repeat deployments and local fixtures](MECHANICS.en.md#s49). All 11 setup transactions for [Base Sepolia qa-001](../deployments/84532/qa-001/README.md) succeeded. Simulations passed for both mock tokens through draw requests. Live callbacks, claims and client integration remain open. See [sections 53–56](MECHANICS.en.md#s53).

80 Solidity tests, three growth checks and six deployment and wallet tests passed locally with mock assets and chosen random values. The 13-unit house and farm caps, 1 SEED fertilizer, new crop and breed prices, weather and spawn rates are test settings. Missing random responses can still lock a farm and a pet slot.
