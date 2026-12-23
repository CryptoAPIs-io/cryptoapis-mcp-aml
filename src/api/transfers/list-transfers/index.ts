import type { CryptoApisHttpClient, RequestMetadata } from "@cryptoapis-io/mcp-shared";
import type { KytCheckBlockchain } from "../../kyt-blockchains.js";

export type ListTransfersInput = RequestMetadata & {
    customerId?: string;
    direction?: "incoming" | "outgoing";
    blockchain?: KytCheckBlockchain;
    counterpartyAddress?: string;
    alertReferenceId?: string;
    fromTimestamp?: number;
    toTimestamp?: number;
    limit?: number;
    startingAfter?: string;
};

export function listTransfers(client: CryptoApisHttpClient, input: ListTransfersInput) {
    return client.request<unknown>("GET", "/kyt/transfers", {
        query: {
            context: input.context,
            customerId: input.customerId,
            direction: input.direction,
            blockchain: input.blockchain,
            counterpartyAddress: input.counterpartyAddress,
            alertReferenceId: input.alertReferenceId,
            fromTimestamp: input.fromTimestamp,
            toTimestamp: input.toTimestamp,
            limit: input.limit,
            startingAfter: input.startingAfter,
        },
        host: "aml",
    });
}
