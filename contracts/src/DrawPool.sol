// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

/// @notice Weighted draws with replacement and guaranteed coverage by the final reservation.
/// The two Fenwick trees support arbitrary design counts with logarithmic work per draw.
library DrawPool {
    struct Node {
        uint128 all;
        uint128 missing;
    }

    struct Prize {
        uint64 weight;
        uint64 drawn;
        uint64 claimed;
    }

    struct Pool {
        uint64 drawLimit;
        uint64 configured;
        uint64 resolved;
        uint64 distinct;
        Node totals;
        mapping(uint256 => Node) tree;
        mapping(uint256 => uint256) design;
        mapping(uint256 => Prize) prizes;
    }

    error InvalidLimit();
    error InvalidWeight();
    error PoolUnavailable();
    error NoReservation();

    function init(Pool storage self, uint64 quantity, uint64 limit) internal {
        if (limit < quantity || quantity == 0 || self.drawLimit != 0) revert InvalidLimit();
        self.drawLimit = limit;
    }

    // At most 2^64-1 designs, each with a positive uint64 weight. Sums fit uint128.
    function add(Pool storage self, uint64 quantity, uint256 typeId, uint64 weight) internal {
        if (self.drawLimit == 0 || self.configured >= quantity || weight == 0 || self.prizes[typeId].weight != 0) {
            revert InvalidWeight();
        }
        uint256 index = ++self.configured;
        self.design[index] = typeId;
        self.prizes[typeId].weight = weight;
        self.totals.all += weight;
        self.totals.missing += weight;
        for (uint256 i = index; i <= quantity; i += i & (~i + 1)) {
            self.tree[i].all += weight;
            self.tree[i].missing += weight;
        }
    }

    function reserve(Pool storage self, uint64 quantity, uint256 word) internal returns (uint256 typeId) {
        if (quantity == 0 || self.configured != quantity || (self.drawLimit != 0 && self.resolved >= self.drawLimit)) {
            revert PoolUnavailable();
        }
        bool forced = self.drawLimit != 0 && self.drawLimit - self.resolved == quantity - self.distinct;
        uint256 target = word % (forced ? self.totals.missing : self.totals.all);
        uint256 cursor;
        uint256 step = 1;
        while (step <= quantity / 2) step <<= 1;
        for (; step != 0; step >>= 1) {
            uint256 next = cursor + step;
            if (next > quantity) continue;
            Node storage node = self.tree[next];
            uint256 sum = forced ? node.missing : node.all;
            if (sum <= target) {
                cursor = next;
                target -= sum;
            }
        }
        uint256 index = cursor + 1;
        typeId = self.design[index];
        Prize storage prize = self.prizes[typeId];
        if (prize.drawn == 0) {
            ++self.distinct;
            uint64 weight = prize.weight;
            self.totals.missing -= weight;
            for (uint256 i = index; i <= quantity; i += i & (~i + 1)) {
                self.tree[i].missing -= weight;
            }
        }
        ++prize.drawn;
        ++self.resolved;
    }

    function consume(Pool storage self, uint256 typeId) internal {
        Prize storage prize = self.prizes[typeId];
        if (prize.claimed >= prize.drawn) revert NoReservation();
        ++prize.claimed;
    }
}
