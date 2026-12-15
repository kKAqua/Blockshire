# Blockshire Gameplay Mechanics

[简体中文](MECHANICS.zh-CN.md) · English · [Project overview](PROJECT.en.md)

## Scope and execution

This specification extends the project overview. Proposed values and implementation choices remain adjustable. A wallet identifies a player in the first release. Contracts store assets, permissions, orders and gameplay state. Core reads and writes are available through public ABIs. Clients render scenes and results and submit signed transactions. Indexers can rebuild from events. Block heights drive time, and transactions trigger state changes.

## Admission and treasury

An inactive wallet selects a payment token and approves the exact amount. Admission checks the allowlist, price, activation status and character capacity. Initially each wallet pays 1 USDT or 1 USDC into the official treasury. Collection, reservation, activation, 1,000 SEED and three draw entitlements are atomic. Configure token address, amount in base units and availability independently. Close Genesis payments after 13 slots are reserved. Use mock tokens on testnet. Account for admission revenue separately from buyback budgets.

## Draws and minting

Separate entitlements cover character, house and farm. Proposed states are available, randomness pending, result fixed and minted. Lock the entitlement and bind the request to a versioned pool. Draw characters without replacement and house and farm types by weight. Mint to the original wallet. Store results separately from minting so a failed receiver callback can be retried with the same result. Define timeout recovery for randomness outages and prevent rerolls via cancellation, callback ordering or retries. VRF is a candidate. Animations reveal the recorded result.

## Characters, houses, farms and generations

The first generation of all four categories is Genesis. Each category releases later generations independently. On-chain registries track category, generation, type and caps. Minted assets retain their classification. Characters are ERC-721. Genesis has fixed IDs #0–#12, seven male and six female, one per race. The proposed original roster is Human, Sylvan, Drakari, Lunari, Astravian, Noctari, Terran, Maridian, Wildkin, Floralis, Automata, Nivara and Aetherborn. Later characters share this roster and can vary appearance and talents. Houses and farms are ERC-1155. Wooden Cottage, Country Manor and Mystic Treehouse increase in size and rarity. Proposed house weights are 70/25/5%. The three climates are provisionally weighted roughly equally.

## Equipment and climates

Each wallet may equip one house and one farm, with the ranch bundled into the farm. One equipped character and cross-generation loadouts are proposed. Equipment and production check current ownership. Transferring the last equipped unit removes eligibility. The proposed save model binds progress to players and scenes. Transfers do not convey saves. Resolve active crops and animals before switching farms. Emerald Plains favors wheat, corn, chickens and cows. Sunshore Coast favors sugarcane, bananas, coconuts, ducks and buffalo. Frostpeak Highlands favors potatoes, blueberries, frost flowers, sheep and yaks. Proposed crop duration multipliers are 0.8, 1.0 and 1.5 for favorable, neutral and unfavorable climates. Contracts reject incompatible crops.

## Crops and ranching

Planting consumes a seed and records crop type, start block, maturity threshold and progress. Watering and fertilizing are transactions that check crop state, use limits and costs. Proposed test boosts are 10% and 20% of base maturity progress respectively. Each interval accrues elapsed blocks times the applicable speed. Climate sets the maturity threshold and pet boosts add together. Settle prior intervals before equipment changes. Each mature plot yields inventory once and becomes empty. Ranching is planned to support housing livestock, feeding and block-based production. Capacity, feed and outputs remain open.

## Encounters, taming and pet slots

Eligibility depends on climate, farming milestones, crop mix and optional weather or time windows. Proposed encounters are triggered by transactions, capped at one wild monster per farm and subject to cooldowns. Feeding within the window consumes specified crops. A successful random outcome mints an ERC-721 pet. Each wallet can hold up to three, with capacity reserved during pending taming and enforced on purchases and direct transfers. Official pet sales are excluded. A sale frees a slot at settlement. Proposed official buyback burns the pet for budgeted SEED. Across five tiers from Common to Mythic, proposed single-feed chances are 80/50/30/15/5% and growth boosts are 3/6/10/15/25%. Plan five species per climate, with cross-climate feed for some rare species.

## Shop, buybacks and market

SEED is the game settlement currency, proposed as ERC-20. The shop sells seeds and tools for SEED. Crop buybacks check inventory, published quotes and budget. Insufficient funds or budget revert the transaction. The market supports listings, purchases and cancellations. Verify seller authorization and balances, buyer payment and pet capacity, then settle payment and delivery atomically. Fees, partial fills, budget cycles and prices remain open. Cross-climate ingredients, feeding, crafting and upgrades create crop demand.

## Contracts and acceptance

Proposed contract responsibilities cover admission and treasury, assets and generations, randomness and minting, equipment, crops and ranching, encounters and taming, and shops and trading. Events should identify the actor, asset or order and relevant outcome. Test sold-out admissions, duplicate claims, early harvest, pet capacity, boost changes after transfer, expired feeding and stale listings locally. On Base Sepolia, publish addresses, ABIs and scripts. With the client closed, use two wallets to pay with mock tokens, draw, equip, buy seeds, plant, water, fertilize, harvest, tame, redeem, list and settle a trade. Read inventory, ownership and balances from the chain. The repository currently contains the growth prototype and tests.
