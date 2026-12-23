import type { CryptoApisHttpClient, RequestMetadata } from "@cryptoapis-io/mcp-shared";

export type DeleteRuleInput = RequestMetadata & {
    referenceId: string;
};

export function deleteRule(client: CryptoApisHttpClient, input: DeleteRuleInput) {
    return client.request<unknown>("DELETE", `/kyt/rules/${encodeURIComponent(input.referenceId)}`, {
        query: { context: input.context },
        host: "aml",
    });
}
