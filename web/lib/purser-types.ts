/**
 * Program IDL in camelCase format in order to be used in JS/TS.
 *
 * Note that this is only a type helper and is not the actual IDL. The original
 * IDL can be found at `target/idl/purser.json`.
 */
export type Purser = {
  "address": "6Qru2ya9JhTRG7afXzZNxcyHuZHmYRB5eAVNP7ohgEtP",
  "metadata": {
    "name": "purser",
    "version": "0.1.0",
    "spec": "0.1.0",
    "description": "Owner signed spending vault for autonomous agents on Solana"
  },
  "instructions": [
    {
      "name": "initVault",
      "docs": [
        "Owner creates a vault and signs its first policy."
      ],
      "discriminator": [
        77,
        79,
        85,
        150,
        33,
        217,
        52,
        106
      ],
      "accounts": [
        {
          "name": "owner",
          "writable": true,
          "signer": true
        },
        {
          "name": "vault",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  118,
                  97,
                  117,
                  108,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "owner"
              },
              {
                "kind": "arg",
                "path": "vaultId"
              }
            ]
          }
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "vaultId",
          "type": "u64"
        },
        {
          "name": "policy",
          "type": {
            "defined": {
              "name": "policy"
            }
          }
        }
      ]
    },
    {
      "name": "openTokenAccount",
      "docs": [
        "Creates the vault token account for a mint. Anyone may pay for it."
      ],
      "discriminator": [
        77,
        240,
        240,
        35,
        150,
        89,
        234,
        157
      ],
      "accounts": [
        {
          "name": "payer",
          "writable": true,
          "signer": true
        },
        {
          "name": "vault",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  118,
                  97,
                  117,
                  108,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "vault.owner",
                "account": "vault"
              },
              {
                "kind": "account",
                "path": "vault.vaultId",
                "account": "vault"
              }
            ]
          }
        },
        {
          "name": "mint"
        },
        {
          "name": "vaultToken",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "account",
                "path": "vault"
              },
              {
                "kind": "account",
                "path": "tokenProgram"
              },
              {
                "kind": "account",
                "path": "mint"
              }
            ],
            "program": {
              "kind": "const",
              "value": [
                140,
                151,
                37,
                143,
                78,
                36,
                137,
                241,
                187,
                61,
                16,
                41,
                20,
                142,
                13,
                131,
                11,
                90,
                19,
                153,
                218,
                255,
                16,
                132,
                4,
                142,
                123,
                216,
                219,
                233,
                248,
                89
              ]
            }
          }
        },
        {
          "name": "tokenProgram",
          "address": "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"
        },
        {
          "name": "associatedTokenProgram",
          "address": "ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL"
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": []
    },
    {
      "name": "pause",
      "discriminator": [
        211,
        22,
        221,
        251,
        74,
        121,
        193,
        47
      ],
      "accounts": [
        {
          "name": "owner",
          "signer": true,
          "relations": [
            "vault"
          ]
        },
        {
          "name": "vault",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  118,
                  97,
                  117,
                  108,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "vault.owner",
                "account": "vault"
              },
              {
                "kind": "account",
                "path": "vault.vaultId",
                "account": "vault"
              }
            ]
          }
        }
      ],
      "args": []
    },
    {
      "name": "recordFill",
      "docs": [
        "Measures what actually came back after a swap and pauses the agent",
        "when the loss versus the reference price is too large."
      ],
      "discriminator": [
        111,
        238,
        183,
        82,
        73,
        168,
        151,
        125
      ],
      "accounts": [
        {
          "name": "reporter",
          "signer": true
        },
        {
          "name": "vault",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  118,
                  97,
                  117,
                  108,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "vault.owner",
                "account": "vault"
              },
              {
                "kind": "account",
                "path": "vault.vaultId",
                "account": "vault"
              }
            ]
          }
        },
        {
          "name": "receipt",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  114,
                  101,
                  99,
                  101,
                  105,
                  112,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "vault"
              },
              {
                "kind": "account",
                "path": "receipt.index",
                "account": "receipt"
              }
            ]
          }
        },
        {
          "name": "fillAccount"
        },
        {
          "name": "outMint"
        }
      ],
      "args": [
        {
          "name": "fill",
          "type": {
            "defined": {
              "name": "fillSnapshot"
            }
          }
        }
      ]
    },
    {
      "name": "setAgent",
      "docs": [
        "Owner registers the agent key. Pass the default key to revoke it."
      ],
      "discriminator": [
        154,
        74,
        121,
        91,
        137,
        19,
        101,
        166
      ],
      "accounts": [
        {
          "name": "owner",
          "signer": true,
          "relations": [
            "vault"
          ]
        },
        {
          "name": "vault",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  118,
                  97,
                  117,
                  108,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "vault.owner",
                "account": "vault"
              },
              {
                "kind": "account",
                "path": "vault.vaultId",
                "account": "vault"
              }
            ]
          }
        }
      ],
      "args": [
        {
          "name": "agent",
          "type": "pubkey"
        }
      ]
    },
    {
      "name": "setPolicy",
      "docs": [
        "Owner signs a new policy. The version goes up and the hash changes."
      ],
      "discriminator": [
        40,
        133,
        12,
        157,
        235,
        202,
        2,
        132
      ],
      "accounts": [
        {
          "name": "owner",
          "signer": true,
          "relations": [
            "vault"
          ]
        },
        {
          "name": "vault",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  118,
                  97,
                  117,
                  108,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "vault.owner",
                "account": "vault"
              },
              {
                "kind": "account",
                "path": "vault.vaultId",
                "account": "vault"
              }
            ]
          }
        }
      ],
      "args": [
        {
          "name": "policy",
          "type": {
            "defined": {
              "name": "policy"
            }
          }
        }
      ]
    },
    {
      "name": "spend",
      "docs": [
        "Agent asks to spend. The vault checks the policy against the snapshot,",
        "writes a receipt either way, and only moves tokens when allowed."
      ],
      "discriminator": [
        242,
        205,
        255,
        87,
        101,
        217,
        245,
        57
      ],
      "accounts": [
        {
          "name": "agent",
          "writable": true,
          "signer": true
        },
        {
          "name": "vault",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  118,
                  97,
                  117,
                  108,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "vault.owner",
                "account": "vault"
              },
              {
                "kind": "account",
                "path": "vault.vaultId",
                "account": "vault"
              }
            ]
          }
        },
        {
          "name": "mint"
        },
        {
          "name": "vaultToken",
          "writable": true
        },
        {
          "name": "destination",
          "writable": true
        },
        {
          "name": "receipt",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  114,
                  101,
                  99,
                  101,
                  105,
                  112,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "vault"
              },
              {
                "kind": "account",
                "path": "vault.receiptCount",
                "account": "vault"
              }
            ]
          }
        },
        {
          "name": "fillAccount",
          "docs": [
            "Optional vault token account where the swap output must land.",
            "When given, the vault holds further spends until the fill is recorded."
          ],
          "optional": true
        },
        {
          "name": "tokenProgram",
          "address": "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"
        },
        {
          "name": "systemProgram",
          "address": "11111111111111111111111111111111"
        }
      ],
      "args": [
        {
          "name": "amount",
          "type": "u64"
        },
        {
          "name": "snapshot",
          "type": {
            "defined": {
              "name": "marketSnapshot"
            }
          }
        }
      ]
    },
    {
      "name": "unpause",
      "docs": [
        "Owner resumes the agent. Clears accumulated drift and any stuck fill."
      ],
      "discriminator": [
        169,
        144,
        4,
        38,
        10,
        141,
        188,
        255
      ],
      "accounts": [
        {
          "name": "owner",
          "signer": true,
          "relations": [
            "vault"
          ]
        },
        {
          "name": "vault",
          "writable": true,
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  118,
                  97,
                  117,
                  108,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "vault.owner",
                "account": "vault"
              },
              {
                "kind": "account",
                "path": "vault.vaultId",
                "account": "vault"
              }
            ]
          }
        }
      ],
      "args": []
    },
    {
      "name": "withdraw",
      "discriminator": [
        183,
        18,
        70,
        156,
        148,
        109,
        161,
        34
      ],
      "accounts": [
        {
          "name": "owner",
          "signer": true,
          "relations": [
            "vault"
          ]
        },
        {
          "name": "vault",
          "pda": {
            "seeds": [
              {
                "kind": "const",
                "value": [
                  118,
                  97,
                  117,
                  108,
                  116
                ]
              },
              {
                "kind": "account",
                "path": "vault.owner",
                "account": "vault"
              },
              {
                "kind": "account",
                "path": "vault.vaultId",
                "account": "vault"
              }
            ]
          }
        },
        {
          "name": "mint"
        },
        {
          "name": "vaultToken",
          "writable": true
        },
        {
          "name": "destination",
          "writable": true
        },
        {
          "name": "tokenProgram",
          "address": "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"
        }
      ],
      "args": [
        {
          "name": "amount",
          "type": "u64"
        }
      ]
    }
  ],
  "accounts": [
    {
      "name": "receipt",
      "discriminator": [
        39,
        154,
        73,
        106,
        80,
        102,
        145,
        153
      ]
    },
    {
      "name": "vault",
      "discriminator": [
        211,
        8,
        232,
        43,
        2,
        152,
        117,
        119
      ]
    }
  ],
  "events": [
    {
      "name": "agentSet",
      "discriminator": [
        205,
        125,
        51,
        16,
        30,
        110,
        117,
        11
      ]
    },
    {
      "name": "fillRecorded",
      "discriminator": [
        242,
        171,
        105,
        186,
        40,
        32,
        92,
        26
      ]
    },
    {
      "name": "policySigned",
      "discriminator": [
        67,
        77,
        46,
        187,
        108,
        85,
        30,
        211
      ]
    },
    {
      "name": "spendDecided",
      "discriminator": [
        27,
        43,
        210,
        190,
        77,
        51,
        135,
        214
      ]
    },
    {
      "name": "vaultPaused",
      "discriminator": [
        198,
        157,
        22,
        151,
        68,
        100,
        162,
        35
      ]
    },
    {
      "name": "vaultResumed",
      "discriminator": [
        208,
        173,
        238,
        64,
        33,
        63,
        226,
        151
      ]
    },
    {
      "name": "withdrawn",
      "discriminator": [
        20,
        89,
        223,
        198,
        194,
        124,
        219,
        13
      ]
    }
  ],
  "errors": [
    {
      "code": 6000,
      "name": "notOwner",
      "msg": "Only the vault owner can do this"
    },
    {
      "code": 6001,
      "name": "notAgent",
      "msg": "Signer is not the registered agent of this vault"
    },
    {
      "code": 6002,
      "name": "notOwnerOrAgent",
      "msg": "Signer is neither the owner nor the agent"
    },
    {
      "code": 6003,
      "name": "tooManyMints",
      "msg": "Policy allows too many mints"
    },
    {
      "code": 6004,
      "name": "duplicateMint",
      "msg": "Policy has a duplicate mint"
    },
    {
      "code": 6005,
      "name": "invalidCaps",
      "msg": "Per transaction cap must be positive and not above the daily cap"
    },
    {
      "code": 6006,
      "name": "invalidBps",
      "msg": "A basis point value is above 10000"
    },
    {
      "code": 6007,
      "name": "invalidSnapshotAge",
      "msg": "Snapshot age limit must be positive"
    },
    {
      "code": 6008,
      "name": "zeroAmount",
      "msg": "Amount must be positive"
    },
    {
      "code": 6009,
      "name": "wrongVaultTokenAccount",
      "msg": "Token account does not belong to this vault"
    },
    {
      "code": 6010,
      "name": "mintMismatch",
      "msg": "Token account mint does not match"
    },
    {
      "code": 6011,
      "name": "receiptVaultMismatch",
      "msg": "Receipt does not belong to this vault"
    },
    {
      "code": 6012,
      "name": "noPendingFill",
      "msg": "This receipt has no pending fill"
    },
    {
      "code": 6013,
      "name": "fillAccountMismatch",
      "msg": "Fill token account does not match the receipt"
    },
    {
      "code": 6014,
      "name": "staleFillSnapshot",
      "msg": "Fill price snapshot is stale or in the future"
    },
    {
      "code": 6015,
      "name": "badFillPrice",
      "msg": "Fill price must be positive"
    },
    {
      "code": 6016,
      "name": "badFillAccount",
      "msg": "Fill account must be a different vault token account"
    },
    {
      "code": 6017,
      "name": "mathOverflow",
      "msg": "Arithmetic overflow"
    }
  ],
  "types": [
    {
      "name": "agentSet",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "vault",
            "type": "pubkey"
          },
          {
            "name": "agent",
            "type": "pubkey"
          }
        ]
      }
    },
    {
      "name": "decision",
      "type": {
        "kind": "enum",
        "variants": [
          {
            "name": "allowed"
          },
          {
            "name": "deniedPaused"
          },
          {
            "name": "deniedMintNotAllowed"
          },
          {
            "name": "deniedStaleSnapshot"
          },
          {
            "name": "deniedBadPrice"
          },
          {
            "name": "deniedPriceDeviation"
          },
          {
            "name": "deniedThinLiquidity"
          },
          {
            "name": "deniedYoungPool"
          },
          {
            "name": "deniedPerTxCap"
          },
          {
            "name": "deniedDailyCap"
          },
          {
            "name": "deniedInsufficientBalance"
          },
          {
            "name": "deniedFillPending"
          }
        ]
      }
    },
    {
      "name": "fillRecorded",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "vault",
            "type": "pubkey"
          },
          {
            "name": "receipt",
            "type": "pubkey"
          },
          {
            "name": "received",
            "type": "u64"
          },
          {
            "name": "outUsd",
            "type": "u64"
          },
          {
            "name": "driftBps",
            "type": "u64"
          },
          {
            "name": "cumulativeDriftBps",
            "type": "u64"
          },
          {
            "name": "paused",
            "type": "bool"
          }
        ]
      }
    },
    {
      "name": "fillSnapshot",
      "docs": [
        "Coingecko price used to value what came back after a swap."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "outPriceUsd",
            "type": "u64"
          },
          {
            "name": "observedAt",
            "type": "i64"
          },
          {
            "name": "sourceHash",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          }
        ]
      }
    },
    {
      "name": "fillStatus",
      "type": {
        "kind": "enum",
        "variants": [
          {
            "name": "notTracked"
          },
          {
            "name": "pending"
          },
          {
            "name": "recorded"
          },
          {
            "name": "waived"
          }
        ]
      }
    },
    {
      "name": "marketSnapshot",
      "docs": [
        "Market data the agent read from Coingecko right before acting.",
        "`source_hash` is the SHA256 of the raw API responses, so anyone holding",
        "the saved responses can prove which data a decision was based on."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "priceUsd",
            "docs": [
              "Coingecko USD price of one whole token, in micro USD."
            ],
            "type": "u64"
          },
          {
            "name": "quotePriceUsd",
            "docs": [
              "USD price implied by the execution quote, in micro USD."
            ],
            "type": "u64"
          },
          {
            "name": "liquidityUsd",
            "docs": [
              "Liquidity of the reference pool, the most traded one, in whole USD."
            ],
            "type": "u64"
          },
          {
            "name": "poolCreatedAt",
            "docs": [
              "Unix time the reference pool was created."
            ],
            "type": "i64"
          },
          {
            "name": "observedAt",
            "docs": [
              "Unix time the data was read."
            ],
            "type": "i64"
          },
          {
            "name": "sourceHash",
            "docs": [
              "SHA256 of the raw Coingecko responses."
            ],
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          }
        ]
      }
    },
    {
      "name": "pauseReason",
      "type": {
        "kind": "enum",
        "variants": [
          {
            "name": "none"
          },
          {
            "name": "owner"
          },
          {
            "name": "fillDrift"
          },
          {
            "name": "cumulativeDrift"
          }
        ]
      }
    },
    {
      "name": "policy",
      "docs": [
        "Rules the owner signs. The agent can never change them."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "dailyCapUsd",
            "docs": [
              "Most the agent may spend in one UTC day, in micro USD."
            ],
            "type": "u64"
          },
          {
            "name": "perTxCapUsd",
            "docs": [
              "Most the agent may spend in one transaction, in micro USD."
            ],
            "type": "u64"
          },
          {
            "name": "maxPriceDeviationBps",
            "docs": [
              "Largest allowed gap between the execution quote and the Coingecko price."
            ],
            "type": "u16"
          },
          {
            "name": "minLiquidityUsd",
            "docs": [
              "Smallest pool liquidity the token must have, in whole USD."
            ],
            "type": "u64"
          },
          {
            "name": "minPoolAgeSecs",
            "docs": [
              "Youngest pool the agent may touch, in seconds."
            ],
            "type": "i64"
          },
          {
            "name": "maxSnapshotAgeSecs",
            "docs": [
              "Oldest market snapshot the vault accepts, in seconds."
            ],
            "type": "i64"
          },
          {
            "name": "maxFillDriftBps",
            "docs": [
              "One fill that loses more than this versus the reference pauses the agent."
            ],
            "type": "u16"
          },
          {
            "name": "maxCumulativeDriftBps",
            "docs": [
              "Accumulated fill loss above this pauses the agent."
            ],
            "type": "u32"
          },
          {
            "name": "allowedMints",
            "docs": [
              "Mints the agent may spend."
            ],
            "type": {
              "vec": "pubkey"
            }
          }
        ]
      }
    },
    {
      "name": "policySigned",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "vault",
            "type": "pubkey"
          },
          {
            "name": "owner",
            "type": "pubkey"
          },
          {
            "name": "version",
            "type": "u32"
          },
          {
            "name": "policyHash",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          }
        ]
      }
    },
    {
      "name": "receipt",
      "docs": [
        "One allow or deny decision, kept onchain for good."
      ],
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "vault",
            "type": "pubkey"
          },
          {
            "name": "index",
            "type": "u64"
          },
          {
            "name": "agent",
            "type": "pubkey"
          },
          {
            "name": "decision",
            "type": {
              "defined": {
                "name": "decision"
              }
            }
          },
          {
            "name": "mint",
            "type": "pubkey"
          },
          {
            "name": "amount",
            "type": "u64"
          },
          {
            "name": "destination",
            "type": "pubkey"
          },
          {
            "name": "usdValue",
            "type": "u64"
          },
          {
            "name": "priceUsd",
            "type": "u64"
          },
          {
            "name": "quotePriceUsd",
            "type": "u64"
          },
          {
            "name": "deviationBps",
            "type": "u64"
          },
          {
            "name": "liquidityUsd",
            "type": "u64"
          },
          {
            "name": "poolCreatedAt",
            "type": "i64"
          },
          {
            "name": "observedAt",
            "type": "i64"
          },
          {
            "name": "sourceHash",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "policyVersion",
            "type": "u32"
          },
          {
            "name": "policyHash",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "decidedAt",
            "type": "i64"
          },
          {
            "name": "slot",
            "type": "u64"
          },
          {
            "name": "fillStatus",
            "type": {
              "defined": {
                "name": "fillStatus"
              }
            }
          },
          {
            "name": "fillAccount",
            "type": "pubkey"
          },
          {
            "name": "fillBalanceBefore",
            "type": "u64"
          },
          {
            "name": "fillReceived",
            "type": "u64"
          },
          {
            "name": "fillOutPriceUsd",
            "type": "u64"
          },
          {
            "name": "fillOutUsd",
            "type": "u64"
          },
          {
            "name": "fillDriftBps",
            "type": "u64"
          },
          {
            "name": "fillSourceHash",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "fillObservedAt",
            "type": "i64"
          },
          {
            "name": "fillRecordedAt",
            "type": "i64"
          },
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "spendDecided",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "vault",
            "type": "pubkey"
          },
          {
            "name": "receipt",
            "type": "pubkey"
          },
          {
            "name": "index",
            "type": "u64"
          },
          {
            "name": "decision",
            "type": {
              "defined": {
                "name": "decision"
              }
            }
          },
          {
            "name": "mint",
            "type": "pubkey"
          },
          {
            "name": "amount",
            "type": "u64"
          },
          {
            "name": "usdValue",
            "type": "u64"
          },
          {
            "name": "deviationBps",
            "type": "u64"
          },
          {
            "name": "sourceHash",
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          }
        ]
      }
    },
    {
      "name": "vault",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "owner",
            "type": "pubkey"
          },
          {
            "name": "vaultId",
            "type": "u64"
          },
          {
            "name": "agent",
            "docs": [
              "Registered agent. The default key means no agent."
            ],
            "type": "pubkey"
          },
          {
            "name": "policy",
            "type": {
              "defined": {
                "name": "policy"
              }
            }
          },
          {
            "name": "policyVersion",
            "type": "u32"
          },
          {
            "name": "policyHash",
            "docs": [
              "SHA256 of the serialized policy, copied into every receipt."
            ],
            "type": {
              "array": [
                "u8",
                32
              ]
            }
          },
          {
            "name": "policySetAt",
            "type": "i64"
          },
          {
            "name": "paused",
            "type": "bool"
          },
          {
            "name": "pauseReason",
            "type": {
              "defined": {
                "name": "pauseReason"
              }
            }
          },
          {
            "name": "dayIndex",
            "type": "i64"
          },
          {
            "name": "spentTodayUsd",
            "type": "u64"
          },
          {
            "name": "totalSpentUsd",
            "type": "u64"
          },
          {
            "name": "receiptCount",
            "type": "u64"
          },
          {
            "name": "allowedCount",
            "type": "u64"
          },
          {
            "name": "deniedCount",
            "type": "u64"
          },
          {
            "name": "cumulativeDriftBps",
            "type": "u64"
          },
          {
            "name": "fillPending",
            "type": "bool"
          },
          {
            "name": "pendingReceipt",
            "type": "u64"
          },
          {
            "name": "bump",
            "type": "u8"
          }
        ]
      }
    },
    {
      "name": "vaultPaused",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "vault",
            "type": "pubkey"
          },
          {
            "name": "reason",
            "type": {
              "defined": {
                "name": "pauseReason"
              }
            }
          },
          {
            "name": "cumulativeDriftBps",
            "type": "u64"
          }
        ]
      }
    },
    {
      "name": "vaultResumed",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "vault",
            "type": "pubkey"
          }
        ]
      }
    },
    {
      "name": "withdrawn",
      "type": {
        "kind": "struct",
        "fields": [
          {
            "name": "vault",
            "type": "pubkey"
          },
          {
            "name": "mint",
            "type": "pubkey"
          },
          {
            "name": "amount",
            "type": "u64"
          }
        ]
      }
    }
  ],
  "constants": [
    {
      "name": "receiptSeed",
      "type": "bytes",
      "value": "[114, 101, 99, 101, 105, 112, 116]"
    },
    {
      "name": "vaultSeed",
      "type": "bytes",
      "value": "[118, 97, 117, 108, 116]"
    }
  ]
};
