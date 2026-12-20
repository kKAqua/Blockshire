# Blockshire Project Documentation

**[Ver. 004 RC4](ver-004/MECHANICS.en.md) · Pending deployment.** Players may spend 120 SEED to unlock an automatic feeder for all three spots in a pen. The pen holds 48 meals in total. Earlier deadlines take priority, with rotating priority when tied animals compete for the last meals. The feeder uses a stored meal at the hunger threshold until you collect, then only at the critical threshold while idle. Start each cycle and collect by hand. Official produce buybacks still restock the shop. [Try feeding in Editor](https://kkaqua.github.io/Blockshire/editor/?view=play&version=004).

**Ver. 003 RC5** is live on Base Sepolia at an initial 10× speed. A total of 12 transactions completed 18 deployment steps. The [public record](../deployments/84532/ver-003-rc5/manifest.json) lists 37 addresses.

[Play with a wallet](https://kkaqua.github.io/Blockshire/ver-003/player.html) · [Practice in Editor](https://kkaqua.github.io/Blockshire/editor/?view=play) · [Playtest and release](ver-003/MECHANICS.en.md#release)

[简体中文](PROJECT.zh-CN.md) · English

**[Read the full white paper · 48 sections covering gameplay, diagrams, catalogues and economics](MECHANICS.en.md)**

**Ver. 002 RC1** is live on Base Sepolia at 1× speed. [View all 21 transactions](../deployments/84532/qa-002/) · [Join the playtest](MECHANICS.en.md#rc1-playtest)

## Overview

Blockshire is a pixel-art, fully on-chain farming game. Players own characters, houses and farms, grow crops, raise animals, tame monsters and trade with other players.

## On-chain architecture

Contracts are authoritative for rules and saves. Admission, inventory, ownership, randomness requests and results, equipment, production, taming and settlement are accessible through public ABIs. The client renders maps and animations, displays state and prepares wallet transactions. Indexers speed up queries. VRF, if selected, introduces a callback dependency. Scheduled events need explicit on-chain triggers because contracts do not initiate transactions.

## Admission and draws

The proposed production price is 1 USDT or 1 USDC, payable to the treasury. Round qa-001 accepts only 1 MockUSDC or 1 MockUSDT. Accepted tokens and prices are configurable. Each activated wallet receives 1,000 SEED and one character, house and farm draw each. On the Ver. 002 testnet, a draw request reserves capacity. Check supply before activation. Store draw outcomes on-chain and mint assets directly to player wallets. Prevent duplicate grants, duplicate mints and rerolls. Use mock payment tokens on testnet.

## Genesis and later generations

The first generation of characters, houses, farms and pets is called Genesis. Each asset category can release generations independently, with permanent generation identities. Genesis has 13 unique ERC-721 characters with IDs 0–12, one for each original race. The [final roster](MECHANICS.en.md#s08) includes five male and six female characters, Void with neutral gender and Zero with only a race component. All future characters belong to these same 13 races. Cross-generation equipment and trading are design targets.

## Houses, farms and ranches

Houses and farms are ERC-1155 assets. Players may equip one house and one farm at a time. The ranch is part of the farm. Genesis houses progress from Wooden Cottage to Country Manor to Mystic Treehouse in size and rarity, each with its own scene. Proposed Genesis farms are Emerald Plains, Sunshore Coast and Frostpeak Highlands, favoring grains and common livestock, tropical fruits and waterfowl, and cold-hardy crops and highland animals respectively.

## Farming and trading

Planting, watering, fertilizing and harvesting are on-chain transactions. Crops advance based on elapsed blocks and growth modifiers without per-block transactions. When pets change, settle prior progress before applying the new rate to future blocks. Harvested crops enter inventory and can be sold to the official buyback contract or listed on the player market. The market supports non-custodial listings, purchases, cancellations and on-chain pagination. ERC-1155 allows partial fills. ERC-721 sells one unit per order. Payment and delivery settle atomically.

## Wild monsters and pets

Wild encounters are possible only in compatible climates after strict farming conditions are met. Players feed specified crops within a deadline for a chance to tame the monster. Pets originate through player taming. The official game does not sell pets. Farm mascots boost crop growth, with higher rarity providing larger bonuses. Each player can keep up to three pets. A sale or official buyback frees a slot. The local build enforces the wallet cap and reserves a slot from scouting through claim.

## Progress and acceptance

[White paper v0.10, sections 32–56](MECHANICS.en.md#s32) · [Contracts and reproduction](https://github.com/kKAqua/Blockshire/tree/3b43a649923b267494284aa636d60abc937f8cb2/contracts) · [Development record](https://github.com/kKAqua/Blockshire/pull/1)

1. M1–M3 cover local admission, draws, cross-generation equipment and 16 crops across 48 crop and climate pairs.
2. M4 covers 11 breeds, 15 monster species, timed taming, three slots, transfer checkpoints and buybacks. Six race effects are active. The Mythic replay covers 2,000 wheat harvests, cross-region gifts, M005 taming and transfer.
3. M5 covers the shop, both buybacks and the player market. The test fee is 2% of cumulative order volume. See [sections 44–48](MECHANICS.en.md#s44) for two-wallet settlement.
4. M6 covers [repeat deployments and local fixtures](MECHANICS.en.md#s49). All 11 setup transactions for [Base Sepolia qa-001](../deployments/84532/qa-001/README.md) succeeded. Simulations passed for both mock tokens through draw requests. Live callbacks, claims and client integration remain open. See [sections 53–56](MECHANICS.en.md#s53).

80 Solidity tests, three growth checks and six deployment and wallet tests passed locally with mock assets and chosen random values. The 13-unit house and farm caps, 1 SEED fertilizer, new crop and breed prices, weather and spawn rates are test settings. Missing random responses can still lock a farm and a pet slot.
