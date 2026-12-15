# Blockshire Project Documentation

[简体中文](PROJECT.zh-CN.md) · English

**[Read the full white paper · 31 sections covering gameplay, diagrams, catalogues and economics](MECHANICS.en.md)**

## Overview

Blockshire is a pixel-art, fully on-chain farming game. Players own characters, houses and farms, grow crops, raise animals, tame monsters and trade with other players.

## On-chain architecture

Contracts are authoritative for rules and saves. Admission, inventory, ownership, randomness requests and results, equipment, production, taming and settlement are accessible through public ABIs. The client renders maps and animations, displays state and prepares wallet transactions. Indexers speed up queries. VRF, if selected, introduces a callback dependency. Scheduled events need explicit on-chain triggers because contracts do not initiate transactions.

## Admission and draws

Pay 1 USDT or 1 USDC into the official treasury contract. Accepted tokens and prices are configurable. Each activated wallet receives 1,000 SEED and one character, house and farm draw each. Reserve character capacity before accepting payment and close Genesis admissions when capacity is exhausted. Store draw outcomes on-chain and mint assets directly to player wallets. Prevent duplicate grants, duplicate mints and rerolls. Use mock payment tokens on testnet.

## Genesis and later generations

The first generation of characters, houses, farms and pets is called Genesis. Each asset category can release generations independently, with permanent generation identities. Genesis has 13 unique ERC-721 characters with IDs 0–12, seven male and six female, one for each original race. All future characters belong to these same 13 races. Cross-generation equipment and trading are design targets.

## Houses, farms and ranches

Houses and farms are ERC-1155 assets. Players may equip one house and one farm at a time. The ranch is part of the farm. Genesis houses progress from Wooden Cottage to Country Manor to Mystic Treehouse in size and rarity, each with its own scene. Proposed Genesis farms are Emerald Plains, Sunshore Coast and Frostpeak Highlands, favoring grains and common livestock, tropical fruits and waterfowl, and cold-hardy crops and highland animals respectively.

## Farming and trading

Planting, watering, fertilizing and harvesting are on-chain transactions. Crops advance based on elapsed blocks and growth modifiers without per-block transactions. When pets change, settle prior progress before applying the new rate to future blocks. Harvested crops enter inventory and can be sold to the official buyback contract or listed on the player market. The market needs listing, purchase and cancellation, with atomic payment and delivery.

## Wild monsters and pets

Wild encounters are possible only in compatible climates after strict farming conditions are met. Players feed specified crops within a deadline for a chance to tame the monster. Pets originate through player taming. The official game does not sell pets. Farm mascots boost crop growth, with higher rarity providing larger bonuses. Each player can keep up to three pets. A sale or official buyback frees a slot. The proposed testnet implementation enforces the cap per wallet and reserves slots during pending taming requests.

## Roadmap and acceptance

1. Implement and test the treasury, admission, generation registry, draws and equipment.
2. Implement farming, inventory, official buybacks and the player market.
3. Implement climates, encounters, taming and growth settlement, then connect the pixel-art client.
4. Publish contract addresses, ABIs and scripts on Base Sepolia. With the official client closed, use scripts and two wallets to activate, draw, equip, plant through harvest, tame, redeem and trade. Reconstruct player state from the chain.

## Status and open decisions

The JavaScript crop growth prototype and tests are in the repository. Run `node --test growth.test.mjs`. Contracts, the full client and testnet deployment are pending. Race and character names, artwork, draw odds, randomness provider, buyback prices and budgets, crop and animal parameters, and future generation supply remain open.
