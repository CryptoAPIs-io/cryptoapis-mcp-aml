/**
 * Blockchains accepted by Check KYT Transfer, Check KYT Withdrawal Attempt, and the blockchain
 * filter of List KYT Transfers - the widest per-operation enum in the KYT API.
 */
export const KYT_CHECK_BLOCKCHAINS = [
    "ethereum",
    "ethereum-classic",
    "binance-smart-chain",
    "bitcoin",
    "bitcoin-cash",
    "dash",
    "dogecoin",
    "litecoin",
    "zcash",
    "xrp",
    "arbitrum",
    "polygon",
    "avalanche",
    "optimism",
    "base",
    "solana",
    "tezos",
    "kaspa",
    "tron",
] as const;

export type KytCheckBlockchain = (typeof KYT_CHECK_BLOCKCHAINS)[number];

/**
 * Blockchains accepted by Get Source of Funds - narrower than KYT_CHECK_BLOCKCHAINS: no xrp,
 * solana, tezos or kaspa.
 */
export const KYT_SOURCE_OF_FUNDS_BLOCKCHAINS = [
    "ethereum",
    "ethereum-classic",
    "binance-smart-chain",
    "polygon",
    "arbitrum",
    "avalanche",
    "base",
    "optimism",
    "tron",
    "bitcoin",
    "bitcoin-cash",
    "litecoin",
    "dogecoin",
    "dash",
    "zcash",
] as const;

export type KytSourceOfFundsBlockchain = (typeof KYT_SOURCE_OF_FUNDS_BLOCKCHAINS)[number];
