import type { CryptoApisHttpClient, RequestMetadata } from "@cryptoapis-io/mcp-shared";
import type { KytCheckBlockchain } from "../../kyt-blockchains.js";

export type CheckWithdrawalAttemptInput = RequestMetadata & {
    blockchain: KytCheckBlockchain;
    recipient: string;
    amount: string;
    withdrawalId: string;
    contract?: string;
    customerId?: string;
};

export function checkWithdrawalAttempt(client: CryptoApisHttpClient, input: CheckWithdrawalAttemptInput) {
    return client.request<unknown>("POST", `/kyt/${encodeURIComponent(input.blockchain)}/withdrawal-attempts`, {
        query: { context: input.context },
        body: {
            data: {
                item: {
                    recipient: input.recipient,
                    amount: input.amount,
                    contract: input.contract,
                    customerId: input.customerId,
                    withdrawalId: input.withdrawalId,
                },
            },
        },
        host: "aml",
    });
}
