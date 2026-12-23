import type { CryptoApisHttpClient, RequestMetadata } from "@cryptoapis-io/mcp-shared";
import type { KytCheckBlockchain } from "../../kyt-blockchains.js";

export type CheckTransferInput = RequestMetadata & {
    blockchain: KytCheckBlockchain;
    transactionHash: string;
    recipient: string;
    direction: "incoming" | "outgoing";
    contract?: string;
    amount?: string;
    customerId?: string;
    withdrawalId?: string;
};

export function checkTransfer(client: CryptoApisHttpClient, input: CheckTransferInput) {
    return client.request<unknown>("POST", `/kyt/${encodeURIComponent(input.blockchain)}/transfers`, {
        query: { context: input.context },
        body: {
            data: {
                item: {
                    transactionHash: input.transactionHash,
                    recipient: input.recipient,
                    direction: input.direction,
                    contract: input.contract,
                    amount: input.amount,
                    customerId: input.customerId,
                    withdrawalId: input.withdrawalId,
                },
            },
        },
        host: "aml",
    });
}
