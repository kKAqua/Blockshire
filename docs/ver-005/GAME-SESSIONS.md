# Ver. 005 game sessions

[中文白皮书](../MECHANICS.zh-CN.md#v005-game-sessions) · [English white paper](../MECHANICS.en.md#v005-game-sessions)

## Build and operator checklist

The default build runs in manual mode on public networks. The local Foundry fixture on chain 31337 is isolated from Base Sepolia. No private keys, public relay URL or new deployment are supplied with this candidate.

1. From the repository root, run `node scripts/ver-005/stage.mjs`. In the printed directory under `contracts/ver-005`, use the locked dependencies with `npm ci --ignore-scripts`, run `node scripts/vrf-deps.mjs` and build with Foundry. Deploy a fresh, unbound `GameSessions(administrator)` for the new round. Verify its deployment transaction, constructor, source, administrator and deployed runtime against that artifact. Do not use a proxy. The address becomes a trusted caller on the gameplay contracts.
2. Set the gateway, hash and relay inputs together, then stage and rebuild the round with those values. After reviewing the build, run `node scripts/session-pins.mjs` in the staged contract package. Export its output as `BLOCKSHIRE_SESSION_LOGIC_HASHES` and rerun the full check from the repository root with all four inputs. The gateway address changes compiler metadata in three linked runtimes. Use the reviewed build as the source of these pins. The initial build without matching pins cannot pass the release checks. Keep the gateway, its runtime hash and the round artifacts together. The compiled targets, player and Dashboard must pin the same deployment. A different gateway requires a new build and deployment. Retest the configured build before launching. No credentials should be present in the public inputs.
3. Once the new round is verified and all modules are live, the administrator calls `bind(address[9])` once on the gateway, using the ordered, distinct addresses below from the same verified round. Check owners, bytecodes, immutable links and every `modules(i)` before distributing any client or accepting requests. Binding cannot be edited. A wrong binding requires a new deployment. The current Homestead owner controls subsequent policy changes.
4. Run one relay process per dedicated, funded sponsor wallet and durable ledger. Protect RPC credentials, the sponsor key and ledger with private OS permissions. Run `node scripts/session-relay.mjs` in the staged contract package using Node 22.13 or newer. Put its loopback listener on port 8787 behind an HTTPS reverse proxy with body limits, throttling and no request-body logging. Expose only the session endpoint. Avoid sharing the sponsor with other writers.
5. Verify a restricted farm operation, a rejected transfer, receipt recovery, revocation, manual fallback and Dashboard readback in the matching test round before releasing the client. The Editor uses local simulation. Publishing static assets alone cannot turn on the feature.

| Public build input | Value |
| --- | --- |
| BLOCKSHIRE_SESSION_GATEWAY | Verified GameSessions address for this round |
| BLOCKSHIRE_SESSION_HASH | Lowercase 0x-prefixed Keccak-256 of the live runtime including immutables |
| BLOCKSHIRE_SESSION_RELAY | HTTPS endpoint on the relay host ending in /session |
| BLOCKSHIRE_SESSION_LOGIC_HASHES | Comma-separated runtime digests of FarmBalance, AnimalAppraisal and TalentLogic in that order |

| Index | Module | Allowed calls |
| --- | --- | --- |
| 0 | Homestead | plant, water, harvest, fertilize, buyAtPrice for one seed |
| 1 | Workshop | drawWater, fillTrough, craftAtCost, buyToolAt |
| 2 | Wildlife | feedAnimalAt, feedAcceleratedAt, collectAt, scout |
| 3 | Habitat | setEquipped for this farm |
| 4 | VillageEconomy | eat, sleep in the assigned house, wake, brew, drinkBeer |
| 5 | NpcBoard | acceptAtTerms, recordRain, deliver for eligible jobs |
| 6 | MonetaryPolicy | buyMeal |
| 7 | WishingPool | wish |
| 8 | OfficialStore | buyAt for seeds, feed and fertilizer only |

The mask uses 1 for fields, 2 for animal care, 4 for daily activities, 8 for tasks, 16 for purchases and scouting, 32 for donations and 64 for inventory delivery or processing. Donations also require 16. The gateway accepts no arbitrary target, allowance or farm wrapper. Each fixed-length inner call is checked before a wrapper can be constructed. Both frames carry the same verified player. A player with an existing token allowance can authorize bounded purchases. No session expands an allowance. A submitted wish reserves its nominal payment even if the pool collects it later. The in-game review is not a second cryptographic signature. A compromised tab could spend its remaining delegated limits.

## Sponsor operations

All server environment names below start with `BLOCKSHIRE_RELAY_`. They do not belong in the game client, Dashboard, repository or public build. The relay only processes Base Sepolia chain 84532.

| Suffix | Meaning or default |
| --- | --- |
| RPC | Private HTTPS RPC endpoint |
| KEY | Dedicated sponsor key in the service secret store |
| GATEWAY, HASH | Same verified gateway and runtime digest as the client |
| ORIGIN | Exact HTTPS game origin without a path or trailing slash |
| STATE | Absolute path to a private writable ledger outside the web root |
| WALLET_GAS, DAILY_GAS | 30,000,000 per player and 300,000,000 globally per UTC day |
| MAX_GAS, COOLDOWN_MS, MAX_FEE_WEI | 4,000,000 per request, 1,000 ms between requests per player and 1,000,000,000 wei per gas |

The relay estimates gas with a 20% reserve. Gas units do not cap L1 data costs. A sponsor outage, fee spike or exhausted quota never switches the request to a paid player transaction. Check pending receipts and return to manual mode explicitly. Origin checks support browser isolation. On-chain authorization, simulation, rate limits and spending caps still apply to non-browser clients.

POST /session accepts a JSON object with only the gateway calldata in `data`. GET /session?id=… takes the Keccak-256 of that calldata. The response contains a request digest and transaction hash. A reservation can precede broadcast. Always verify the on-chain result. The ledger keeps addresses, digests, timestamps, gas reservations and transaction hashes for the current and previous UTC day, pruning on the next accepted request. If broadcast is uncertain, the writer stops advancing the sponsor nonce. Reconcile the saved hash, pending nonce and signed deadline before restoring service. Do not discard the ledger or replay a player request.

## Regression tests

Run `node scripts/check-repository.mjs` and `node scripts/ver-005/check.mjs` at the repository root with Foundry and Node available. The latter stages a disposable 005 tree and runs the player, administrator, relay, Solidity, bytecode and preview checks. The Anvil relay test uses only a temporary loopback chain and ephemeral test wallets. The farm tests use the assembled game contracts. These checks do not publish a site or contact a live wallet.
