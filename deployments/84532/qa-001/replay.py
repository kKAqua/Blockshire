"""Recheck qa-001 receipts and simulate two isolated admissions. No signer, no writes."""
import hashlib
import json
import os
from pathlib import Path
import secrets
import subprocess

ROOT = Path(__file__).resolve().parent
RPC = os.environ.get("BASE_SEPOLIA_RPC_URL", "https://sepolia.base.org")
MANIFEST = json.loads((ROOT / "manifest.json").read_text())
EVIDENCE = json.loads((ROOT / "evidence.json").read_text())
PIN = hex(EVIDENCE["block"])
A = MANIFEST["addresses"]


def check(ok, reason):
    if not ok:
        raise ValueError(reason)


def rpc(method, *params):
    check(method in {"eth_chainId", "eth_getBlockByNumber", "eth_getTransactionReceipt",
                      "eth_simulateV1"}, "Unsupported method")
    payload = dict(jsonrpc="2.0", id=1, method=method, params=params)
    result = subprocess.run(
        ["curl", "-q", "--proto", "=https", "-fsS", "--max-time", "35", "--retry", "2",
         "-H", "Content-Type: application/json", "--data-binary", "@-", "--", RPC],
        input=json.dumps(payload), text=True, stdout=subprocess.PIPE, check=False)
    check(result.returncode == 0, "HTTPS RPC failed")
    reply = json.loads(result.stdout)
    check("result" in reply and reply["result"] is not None,
          f"{method} unavailable. Check archive and eth_simulateV1 support.")
    return reply["result"]


def receipts():
    check(int(rpc("eth_chainId"), 16) == MANIFEST["chainId"] == 84532, "Wrong chain")
    check(rpc("eth_getBlockByNumber", PIN, False)["hash"] == EVIDENCE["blockHash"], "Wrong block")
    digest = hashlib.sha256((ROOT / "abi.json").read_bytes()).hexdigest()
    check(digest == MANIFEST["abiSha256"], "ABI checksum mismatch")
    steps = MANIFEST["receipts"]
    check(len(steps) == len({s["hash"] for s in steps}) == 11, "Incomplete round")
    gas = fees = 0
    for step in steps:
        r = rpc("eth_getTransactionReceipt", step["hash"])
        check(r["transactionHash"] == step["hash"] and int(r["status"], 16) == 1
              and r["blockHash"] == step["blockHash"] and int(r["blockNumber"], 16) == step["block"]
              and int(r["gasUsed"], 16) == int(step["gas"]), step["action"])
        gas += int(r["gasUsed"], 16)
        fees += int(r["gasUsed"], 16) * int(r["effectiveGasPrice"], 16) + int(r["l1Fee"], 16)
    check(gas == EVIDENCE["gasUsed"] and fees == int(EVIDENCE["outerTransactionFeesWei"]), "Fee mismatch")
    print("11/11 receipts and ABI verified at", EVIDENCE["block"], flush=True)


def simulate(symbol):
    user = "0x" + secrets.token_hex(20)  # ephemeral address, no key
    game, token = A["Genesis"], A[symbol]

    def call(to, selector, *args):
        words = "".join(f"{x:064x}" if isinstance(x, int) else x[2:].lower().zfill(64) for x in args)
        return dict(to=to, data="0x" + selector + words, gas=hex(1_500_000),
                    gasPrice=hex(6_000_000), **{"from": user})

    activate = call(game, "938d71d0", token, 1_000_000, 1)
    calls = [
        call(token, "de5f72fd"),                       # faucet()
        call(token, "095ea7b3", game, 1_000_000),     # approve
        activate,                                     # activate(token, price, version)
        call(game, "4ea71327", user),                 # active
        call(A["Seed"], "70a08231", user),            # balanceOf
        call(token, "70a08231", A["Treasury"]),
        *(call(game, "e69d2ca7", i) for i in range(3)),  # requestDraw
        call(game, "5badbe4c"),                       # requestCount
        call(game, "c204233a"),                       # seatsLeft
        activate,                                     # must revert
    ]
    block = dict(calls=calls, stateOverrides={user: {"balance": hex(10**18)}})
    req = dict(blockStateCalls=[block], validation=False, traceTransfers=False)
    results = rpc("eth_simulateV1", req, PIN)[0]["calls"]
    check(len(results) == len(calls), "Incomplete simulation")
    check([int(r["status"], 16) for r in results] == [1] * 11 + [0], "Unexpected call outcome")
    values = [int(r["returnData"][2:] or "0", 16) for r in results[3:11]]
    check(values == [1, 1000 * 10**18, 10**6, 1, 2, 3, 3, 12], "Unexpected game state")
    costs = [int(log["data"], 16) for r in results[6:9] for log in r["logs"]
             if log["address"].lower() == A["RoundRandomness"].lower()]
    check(len(costs) == 3 and all(0 < cost <= int(MANIFEST["maxFeeWei"]) for cost in costs),
          "Unexpected relay quote")
    print(symbol, "simulation passed. Three requests, duplicate activation reverted. Quotes (wei)", costs)


if __name__ == "__main__":
    receipts()
    for name in ("MockUSDC", "MockUSDT"):
        simulate(name)
