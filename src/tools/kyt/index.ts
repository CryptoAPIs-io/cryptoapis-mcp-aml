import { CryptoApisError, DESTRUCTIVE_TOOL, formatChecksForDescription } from "@cryptoapis-io/mcp-shared";
import type { CryptoApisHttpClient, McpLogger, RequestResult } from "@cryptoapis-io/mcp-shared";
import type { McpToolDef } from "../types.js";
import { KytToolSchema, type KytToolInput } from "./schema.js";
import { KYT_CHECKS } from "./checks.js";
import { KYT_SOURCE_OF_FUNDS_BLOCKCHAINS, type KytSourceOfFundsBlockchain } from "../../api/kyt-blockchains.js";
import { listRiskCategories } from "../../api/categories/list-risk-categories/index.js";
import { checkTransfer } from "../../api/transfers/check-transfer/index.js";
import { getTransfer } from "../../api/transfers/get-transfer/index.js";
import { listTransfers } from "../../api/transfers/list-transfers/index.js";
import { deleteCustomerData } from "../../api/customers/delete-customer-data/index.js";
import { getCustomer } from "../../api/customers/get-customer/index.js";
import { listCustomers } from "../../api/customers/list-customers/index.js";
import { getSourceOfFunds } from "../../api/source-of-funds/get-source-of-funds/index.js";
import { getSourceOfFundsResult } from "../../api/source-of-funds/get-source-of-funds-result/index.js";
import { listRules } from "../../api/rules/list-rules/index.js";
import { createRule } from "../../api/rules/create-rule/index.js";
import { updateRule } from "../../api/rules/update-rule/index.js";
import { deleteRule } from "../../api/rules/delete-rule/index.js";
import { checkWithdrawalAttempt } from "../../api/withdrawal-attempts/check-withdrawal-attempt/index.js";
import { getWithdrawalAttempt } from "../../api/withdrawal-attempts/get-withdrawal-attempt/index.js";
import { listWithdrawalAttempts } from "../../api/withdrawal-attempts/list-withdrawal-attempts/index.js";
import { listAlerts } from "../../api/alerts/list-alerts/index.js";
import { getAlert } from "../../api/alerts/get-alert/index.js";
import { updateAlert } from "../../api/alerts/update-alert/index.js";
import { createWebhook } from "../../api/webhook/create-webhook/index.js";
import { getWebhook } from "../../api/webhook/get-webhook/index.js";
import { updateWebhook } from "../../api/webhook/update-webhook/index.js";
import { deleteWebhook } from "../../api/webhook/delete-webhook/index.js";

const KYT_DESCRIPTION = `KYT (Know Your Transaction) monitors transfers and withdrawal attempts for AML risk, traces the source of funds behind an address, and manages the rules, alerts, webhook and customer data behind those checks. Calls the AML host and is billed in checks.

Actions:
• list-risk-categories: List the risk categories a transfer, withdrawal or source-of-funds check can be flagged for. Free (0 AML checks).
• check-transfer: Check an incoming or outgoing transfer for AML risk. The result is stored and readable for free via get-transfer and list-transfers. Costs 2 AML checks.
• get-transfer: Read back a previously checked transfer by its referenceId. Free (0 AML checks).
• list-transfers: List checked transfers, filterable by customer, direction, blockchain, counterparty address, alert or time range. Free (0 AML checks).
• delete-customer-data: Permanently delete everything stored for a customerId. Irreversible. Free (0 AML checks).
• get-customer: Get a customer's aggregated KYT risk profile. Free (0 AML checks).
• list-customers: List customers, optionally filtered by risk band. Free (0 AML checks).
• get-source-of-funds: Start a source-of-funds trace for an address. Returns a referenceId; poll get-source-of-funds-result with it until the trace completes. Costs 5 AML checks.
• get-source-of-funds-result: Poll a source-of-funds trace by its referenceId. Free (0 AML checks).
• list-rules: List the rules that raise alerts when a check matches their conditions. Free (0 AML checks).
• create-rule: Create a rule (category, exposure type, direction, risk band, optional thresholds). Free (0 AML checks).
• update-rule: Update an existing rule, including switching it off with isActive. Free (0 AML checks).
• delete-rule: Permanently delete a rule. Irreversible. Free (0 AML checks).
• check-withdrawal-attempt: Check a withdrawal you are about to send for AML risk before broadcasting it. The result is stored and readable for free via get-withdrawal-attempt and list-withdrawal-attempts. Costs 2 AML checks.
• get-withdrawal-attempt: Read back a previously checked withdrawal attempt by its referenceId. Free (0 AML checks).
• list-withdrawal-attempts: List checked withdrawal attempts, filterable by customer and time range. Free (0 AML checks).
• list-alerts: List alerts raised by rule matches, filterable by status, risk band, customer, type and time range. Free (0 AML checks).
• get-alert: Get a single alert by its referenceId. Free (0 AML checks).
• update-alert: Change an alert's status and optionally add a comment. Free (0 AML checks).
• create-webhook: Register the URL that receives KYT alerts. Free (0 AML checks).
• get-webhook: Get the registered KYT webhook. Free (0 AML checks).
• update-webhook: Update the registered webhook's URL, secret or active state. Free (0 AML checks).
• delete-webhook: Permanently delete the registered webhook. Irreversible. Free (0 AML checks).

check-transfer, check-withdrawal-attempt and get-source-of-funds each accept only a subset of chains - see the blockchain parameter description.

${formatChecksForDescription(KYT_CHECKS)}`;

export const kytTool: McpToolDef<typeof KytToolSchema> = {
    name: "kyt",
    title: "KYT transfer monitoring",
    annotations: DESTRUCTIVE_TOOL,
    description: KYT_DESCRIPTION,
    checks: KYT_CHECKS,
    inputSchema: KytToolSchema,
    handler:
        (client: CryptoApisHttpClient, logger: McpLogger) =>
        async (input: KytToolInput) => {
            if (typeof client.supportsHost !== "function" || !client.supportsHost("aml")) {
                throw new CryptoApisError(
                    "This client does not support the AML host; upgrade @cryptoapis-io/mcp-shared.",
                    { code: "unsupported_aml_host" }
                );
            }

            let result: RequestResult<unknown>;
            switch (input.action) {
                case "list-risk-categories":
                    result = await listRiskCategories(client, {
                        limit: input.limit,
                        startingAfter: input.startingAfter,
                        context: input.context,
                    });
                    break;
                case "check-transfer": {
                    if (!input.blockchain) throw new Error("blockchain is required for check-transfer");
                    if (!input.transactionHash) throw new Error("transactionHash is required for check-transfer");
                    if (!input.recipient) throw new Error("recipient is required for check-transfer");
                    if (!input.direction) throw new Error("direction is required for check-transfer");
                    if (input.direction === "both") {
                        throw new Error('direction must be "incoming" or "outgoing" for check-transfer');
                    }
                    result = await checkTransfer(client, {
                        blockchain: input.blockchain,
                        transactionHash: input.transactionHash,
                        recipient: input.recipient,
                        direction: input.direction,
                        contract: input.contract,
                        amount: input.amount,
                        customerId: input.customerId,
                        withdrawalId: input.withdrawalId,
                        context: input.context,
                    });
                    break;
                }
                case "get-transfer":
                    if (!input.referenceId) throw new Error("referenceId is required for get-transfer");
                    result = await getTransfer(client, { referenceId: input.referenceId, context: input.context });
                    break;
                case "list-transfers":
                    if (input.direction === "both") {
                        throw new Error('direction must be "incoming" or "outgoing" for list-transfers');
                    }
                    result = await listTransfers(client, {
                        customerId: input.customerId,
                        direction: input.direction,
                        blockchain: input.blockchain,
                        counterpartyAddress: input.counterpartyAddress,
                        alertReferenceId: input.alertReferenceId,
                        fromTimestamp: input.fromTimestamp,
                        toTimestamp: input.toTimestamp,
                        limit: input.limit,
                        startingAfter: input.startingAfter,
                        context: input.context,
                    });
                    break;
                case "delete-customer-data":
                    if (!input.customerId) throw new Error("customerId is required for delete-customer-data");
                    result = await deleteCustomerData(client, { customerId: input.customerId, context: input.context });
                    break;
                case "get-customer":
                    if (!input.customerId) throw new Error("customerId is required for get-customer");
                    result = await getCustomer(client, { customerId: input.customerId, context: input.context });
                    break;
                case "list-customers":
                    result = await listCustomers(client, {
                        riskBand: input.riskBand,
                        limit: input.limit,
                        startingAfter: input.startingAfter,
                        context: input.context,
                    });
                    break;
                case "get-source-of-funds": {
                    if (!input.blockchain) throw new Error("blockchain is required for get-source-of-funds");
                    if (!input.address) throw new Error("address is required for get-source-of-funds");
                    assertSourceOfFundsBlockchain(input.blockchain);
                    result = await getSourceOfFunds(client, {
                        blockchain: input.blockchain,
                        address: input.address,
                        context: input.context,
                    });
                    break;
                }
                case "get-source-of-funds-result":
                    if (!input.referenceId) throw new Error("referenceId is required for get-source-of-funds-result");
                    result = await getSourceOfFundsResult(client, {
                        referenceId: input.referenceId,
                        context: input.context,
                    });
                    break;
                case "list-rules":
                    result = await listRules(client, { limit: input.limit, startingAfter: input.startingAfter, context: input.context });
                    break;
                case "create-rule":
                    if (!input.category) throw new Error("category is required for create-rule");
                    if (!input.exposureType) throw new Error("exposureType is required for create-rule");
                    if (!input.direction) throw new Error("direction is required for create-rule");
                    if (!input.riskBand) throw new Error("riskBand is required for create-rule");
                    result = await createRule(client, {
                        category: input.category,
                        exposureType: input.exposureType,
                        direction: input.direction,
                        riskBand: input.riskBand,
                        amountThreshold: input.amountThreshold,
                        exposureThreshold: input.exposureThreshold,
                        isActive: input.isActive,
                        context: input.context,
                    });
                    break;
                case "update-rule":
                    if (!input.referenceId) throw new Error("referenceId is required for update-rule");
                    result = await updateRule(client, {
                        referenceId: input.referenceId,
                        category: input.category,
                        exposureType: input.exposureType,
                        direction: input.direction,
                        amountThreshold: input.amountThreshold,
                        exposureThreshold: input.exposureThreshold,
                        riskBand: input.riskBand,
                        isActive: input.isActive,
                        context: input.context,
                    });
                    break;
                case "delete-rule":
                    if (!input.referenceId) throw new Error("referenceId is required for delete-rule");
                    result = await deleteRule(client, { referenceId: input.referenceId, context: input.context });
                    break;
                case "check-withdrawal-attempt":
                    if (!input.blockchain) throw new Error("blockchain is required for check-withdrawal-attempt");
                    if (!input.recipient) throw new Error("recipient is required for check-withdrawal-attempt");
                    if (!input.amount) throw new Error("amount is required for check-withdrawal-attempt");
                    if (!input.withdrawalId) throw new Error("withdrawalId is required for check-withdrawal-attempt");
                    result = await checkWithdrawalAttempt(client, {
                        blockchain: input.blockchain,
                        recipient: input.recipient,
                        amount: input.amount,
                        withdrawalId: input.withdrawalId,
                        contract: input.contract,
                        customerId: input.customerId,
                        context: input.context,
                    });
                    break;
                case "get-withdrawal-attempt":
                    if (!input.referenceId) throw new Error("referenceId is required for get-withdrawal-attempt");
                    result = await getWithdrawalAttempt(client, { referenceId: input.referenceId, context: input.context });
                    break;
                case "list-withdrawal-attempts":
                    result = await listWithdrawalAttempts(client, {
                        customerId: input.customerId,
                        fromTimestamp: input.fromTimestamp,
                        toTimestamp: input.toTimestamp,
                        limit: input.limit,
                        startingAfter: input.startingAfter,
                        context: input.context,
                    });
                    break;
                case "list-alerts":
                    result = await listAlerts(client, {
                        status: input.status,
                        riskBand: input.riskBand,
                        customerId: input.customerId,
                        alertType: input.alertType,
                        fromTimestamp: input.fromTimestamp,
                        toTimestamp: input.toTimestamp,
                        limit: input.limit,
                        startingAfter: input.startingAfter,
                        context: input.context,
                    });
                    break;
                case "get-alert":
                    if (!input.referenceId) throw new Error("referenceId is required for get-alert");
                    result = await getAlert(client, { referenceId: input.referenceId, context: input.context });
                    break;
                case "update-alert":
                    if (!input.referenceId) throw new Error("referenceId is required for update-alert");
                    if (!input.status) throw new Error("status is required for update-alert");
                    result = await updateAlert(client, {
                        referenceId: input.referenceId,
                        status: input.status,
                        comment: input.comment,
                        context: input.context,
                    });
                    break;
                case "create-webhook":
                    if (!input.callbackUrl) throw new Error("callbackUrl is required for create-webhook");
                    result = await createWebhook(client, {
                        callbackUrl: input.callbackUrl,
                        callbackSecretKey: input.callbackSecretKey,
                        isActive: input.isActive,
                        context: input.context,
                    });
                    break;
                case "get-webhook":
                    result = await getWebhook(client, { context: input.context });
                    break;
                case "update-webhook":
                    if (
                        input.callbackUrl === undefined &&
                        input.callbackSecretKey === undefined &&
                        input.isActive === undefined
                    ) {
                        throw new Error(
                            "at least one of callbackUrl, callbackSecretKey or isActive is required for update-webhook"
                        );
                    }
                    result = await updateWebhook(client, {
                        callbackUrl: input.callbackUrl,
                        callbackSecretKey: input.callbackSecretKey,
                        isActive: input.isActive,
                        context: input.context,
                    });
                    break;
                case "delete-webhook":
                    result = await deleteWebhook(client, { context: input.context });
                    break;
                default:
                    throw new Error(`Unknown action: ${(input as { action: string }).action}`);
            }

            logger.logInfo({
                tool: "kyt",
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

function assertSourceOfFundsBlockchain(blockchain: string): asserts blockchain is KytSourceOfFundsBlockchain {
    if (!(KYT_SOURCE_OF_FUNDS_BLOCKCHAINS as readonly string[]).includes(blockchain)) {
        throw new Error(`blockchain must be one of: ${KYT_SOURCE_OF_FUNDS_BLOCKCHAINS.join(", ")} (got "${blockchain}")`);
    }
}
