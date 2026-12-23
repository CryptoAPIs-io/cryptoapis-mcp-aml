import type { CryptoApisHttpClient, RequestMetadata } from "@cryptoapis-io/mcp-shared";
import type { KytSourceOfFundsBlockchain } from "../../kyt-blockchains.js";

export type GetSourceOfFundsInput = RequestMetadata & {
    blockchain: KytSourceOfFundsBlockchain;
    address: string;
};

export function getSourceOfFunds(client: CryptoApisHttpClient, input: GetSourceOfFundsInput) {
    return client.request<unknown>("POST", `/kyt/${encodeURIComponent(input.blockchain)}/source-of-funds`, {
        query: { context: input.context },
        body: { data: { item: { address: input.address } } },
        host: "aml",
    });
}
