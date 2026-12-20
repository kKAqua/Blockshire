export default {
  "tag": "ver-004-rc4",
  "buildSha256": "dd015b6aa3a714cc1e8c4f3c739aef73bca486e24c2adc652268dea734e929a6",
  "abiSha256": "7311d2f1af9ee5ba6f55ebb8ce21c9e8aa8eb7d5445bdee4bff7a3f8f91dd1d6",
  "genesisDigest": "0xf5bc64d90daf83ee277ad3700570dec93aa97b9389ee58e510d54791b2625a34",
  "originalDigest": "0x64c331d3871b9d5d8acb0a2cfc6b103dc331cf1979b48579676a202a743323bc",
  "contracts": {
    "BalanceFactory": {
      "source": "src/FarmBalance.sol",
      "contract": "BalanceFactory",
      "sha256": "0x68b447299153b8fac3ffe7c06db832238a069e8a5f01da7db50aa4771c60e987"
    },
    "RoundFactory": {
      "source": "src/Launch.sol",
      "contract": "LaunchFactory",
      "sha256": "0x36e232d319175e45625325ae7292f1b995fd99d1099e116d756181234a8c53e3"
    },
    "RoundRandomness": {
      "source": "src/testnet/RoundRandomness.sol",
      "contract": "RoundRandomness",
      "sha256": "0x6e6729f803268f90e2683247c6f4a01ef63a9823dfad6c8f55f1c80ff97b89c4"
    },
    "Genesis": {
      "source": "src/Genesis.sol",
      "contract": "Genesis",
      "sha256": "0xc1a04b7261f1590000b36b90a5e1bba45e3ea80ecf78c7d0924f0f8cd05d4e10"
    },
    "Homestead": {
      "source": "src/Homestead.sol",
      "contract": "Homestead",
      "sha256": "0xdf753c356bc0ad5b87e2dea7b69f96aecf0c3e5c060b8f18cd3e9f74987f0f06"
    },
    "Wildlife": {
      "source": "src/Wildlife.sol",
      "contract": "Wildlife",
      "sha256": "0x80d33df21e8cfd73e3622f9be21f2101dcc4cecaccbd51c39818154a63719e59"
    },
    "Marketplace": {
      "source": "src/Launch.sol",
      "contract": "LaunchMarket",
      "sha256": "0x822ec767ee85f9fcd86cad42f3e8ba01b7a4f9fb4526763166b77880cc81c182"
    },
    "MintController": {
      "source": "src/MintController.sol",
      "contract": "MintController",
      "sha256": "0xf25e60031374af4cc1dbcee0c3186ff7a092870a085e5f3a9bce0d14928134aa"
    }
  }
}
