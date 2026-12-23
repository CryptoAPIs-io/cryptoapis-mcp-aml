import { CryptoApisError, formatChecksForDescription, READ_ONLY_TOOL } from "@cryptoapis-io/mcp-shared";
import type { CryptoApisHttpClient, McpLogger, RequestResult } from "@cryptoapis-io/mcp-shared";
import type { McpToolDef } from "../types.js";
import { ACTION_BLOCKCHAINS, AmlToolSchema, type AmlToolInput } from "./schema.js";
import { verifyAddress } from "../../api/addresses/verify-address/index.js";
import { screenTransaction } from "../../api/transactions/screen-transaction/index.js";
import { getAddressExposure } from "../../api/exposure/get-address-exposure/index.js";
import { listAddressExposurePaths } from "../../api/exposure/list-address-exposure-paths/index.js";
import type { AmlExposureBlockchain } from "../../api/exposure/types.js";
import { checks as verifyAddressChecks } from "./verify-address/checks.js";
import { checks as screenTransactionChecks } from "./screen-transaction/checks.js";
import { checks as getAddressExposureChecks } from "./get-address-exposure/checks.js";
import { checks as listAddressExposurePathsChecks } from "./list-address-exposure-paths/checks.js";

const AML_CHECKS = {
    "verify-address": verifyAddressChecks,
    "screen-transaction": screenTransactionChecks,
    "get-address-exposure": getAddressExposureChecks,
    "list-address-exposure-paths": listAddressExposurePathsChecks,
};

/** The per-action unit used when rendering AML_CHECKS into the tool description below. */
export const AML_CHECK_UNITS = {
    "get-address-exposure": "request",
    "list-address-exposure-paths": "page",
};

const AML_DESCRIPTION = `AML (Anti-Money Laundering) risk checks for addresses and transactions. Calls the AML host and is billed in checks.

Actions:
• verify-address: Check if a blockchain address is flagged or associated with fraud, sanctions, ransomware, exploits, darknet markets, or other AML risk categories. Returns risk score, risk band, and the flagging sources.
• screen-transaction: Screen a transaction against AML data. Returns whether the transaction is flagged, its risk score/band, and the flagged participant addresses with their roles, scores, severities and categories.
• get-address-exposure: Get an address's exposure to risky entities/categories across the AML exposure graph. Params: blockchain, address.
• list-address-exposure-paths: List the paths connecting an address to risky entities in the AML exposure graph. Params: blockchain, address; optional rootAddress (only return routes originating from this flagged root address), limit (1-50, defaults to 10), startingAfter (pagination cursor) - pass the response's next cursor back as startingAfter to fetch subsequent pages. Checks are charged per page.

get-address-exposure and list-address-exposure-paths only support a subset of chains - see the blockchain parameter description.

${formatChecksForDescription(AML_CHECKS, AML_CHECK_UNITS)}`;

export const amlTool: McpToolDef<typeof AmlToolSchema> = {
    name: "aml",
    title: "AML address and transaction screening",
    annotations: READ_ONLY_TOOL,
    description: AML_DESCRIPTION,
    checks: AML_CHECKS,
    inputSchema: AmlToolSchema,
    handler:
        (client: CryptoApisHttpClient, logger: McpLogger) =>
        async (input: AmlToolInput) => {
            if (typeof client.supportsHost !== "function" || !client.supportsHost("aml")) {
                throw new CryptoApisError(
                    "This client does not support the AML host; upgrade @cryptoapis-io/mcp-shared.",
                    { code: "unsupported_aml_host" }
                );
            }

            let result: RequestResult<unknown>;
            switch (input.action) {
                case "verify-address":
                    if (!input.address) throw new Error("address is required for verify-address");
                    result = await verifyAddress(client, {
                        address: input.address,
                        context: input.context,
                    });
                    break;
                case "screen-transaction":
                    if (!input.blockchain) throw new Error("blockchain is required for screen-transaction");
                    if (!input.transactionHash) throw new Error("transactionHash is required for screen-transaction");
                    result = await screenTransaction(client, {
                        blockchain: input.blockchain,
                        transactionHash: input.transactionHash,
                        context: input.context,
                    });
                    break;
                case "get-address-exposure":
                    if (!input.address) throw new Error("address is required for get-address-exposure");
                    assertSupportedExposureBlockchain(input.action, input.blockchain);
                    result = await getAddressExposure(client, {
                        blockchain: input.blockchain,
                        address: input.address,
                        context: input.context,
                    });
                    break;
                case "list-address-exposure-paths":
                    if (!input.address) throw new Error("address is required for list-address-exposure-paths");
                    assertSupportedExposureBlockchain(input.action, input.blockchain);
                    result = await listAddressExposurePaths(client, {
                        blockchain: input.blockchain,
                        address: input.address,
                        rootAddress: input.rootAddress,
                        limit: input.limit,
                        startingAfter: input.startingAfter,
                        context: input.context,
                    });
                    break;
                default:
                    throw new Error(`Unknown action: ${(input as { action: string }).action}`);
            }

            logger.logInfo({
                tool: "aml",
                action: input.action,
                checksConsumed: result.checksConsumed,
                checksAvailable: result.checksAvailable,
                responseTime: result.responseTime,
                throughputUsage: result.throughputUsage,
            });

            return {
                content: [
                    {
                        type: "text" as const,
                        text: JSON.stringify({
                            ...(result.data as object),
                            checksConsumed: result.checksConsumed,
                            checksAvailable: result.checksAvailable,
                            responseTime: result.responseTime,
                            throughputUsage: result.throughputUsage,
                        }),
                    },
                ],
            };
        },
};

function assertSupportedExposureBlockchain(
    action: string,
    blockchain: string | undefined
): asserts blockchain is AmlExposureBlockchain {
    if (!blockchain) throw new Error(`blockchain is required for ${action}`);
    const allowed = ACTION_BLOCKCHAINS[action];
    if (allowed && !allowed.includes(blockchain)) {
        throw new Error(`blockchain must be one of: ${allowed.join(", ")} (got "${blockchain}")`);
    }
}
