import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { CryptoApisError, DESTRUCTIVE_TOOL, McpLogger } from "@cryptoapis-io/mcp-shared";
import { kytTool } from "../dist/tools/kyt/index.js";
import { KytAction, KytToolSchema } from "../dist/tools/kyt/schema.js";
import { KYT_CHECKS } from "../dist/tools/kyt/checks.js";
import { KYT_CHECK_BLOCKCHAINS, KYT_SOURCE_OF_FUNDS_BLOCKCHAINS } from "../dist/api/kyt-blockchains.js";
import { formatAmlCapabilities, supportedCapabilities } from "../dist/resources/supported-capabilities.js";
import { escapeRegex } from "./checks-render.mjs";

const readmePath = fileURLToPath(new URL("../README.md", import.meta.url));
const readme = readFileSync(readmePath, "utf8");

const noopLogger = new McpLogger(async () => {}, "test");

function makeFakeClient(response) {
    return {
        calls: [],
        supportsHost(host) {
            return host === "aml";
        },
        async request(method, path, opts) {
            this.calls.push({ method, path, query: opts?.query, body: opts?.body, host: opts?.host });
            return (
                response ?? { data: { ok: true }, checksConsumed: 1, checksAvailable: 100, responseTime: 1, throughputUsage: 1 }
            );
        },
    };
}

function makeRejectingClient(error) {
    return {
        calls: [],
        supportsHost(host) {
            return host === "aml";
        },
        async request(method, path, opts) {
            this.calls.push({ method, path, query: opts?.query, body: opts?.body, host: opts?.host });
            throw error;
        },
    };
}

/**
 * One entry per kyt action: a full valid input, plus the request the handler must issue for it.
 * Shared across the per-action request-shape tests and the missing-required-field tests below.
 */
const ACTION_CASES = [
    {
        action: "list-risk-categories",
        input: { action: "list-risk-categories", limit: 5, startingAfter: "cur1", context: "ctx" },
        required: [],
        expect: {
            method: "GET",
            path: "/kyt/categories",
            query: { context: "ctx", limit: 5, startingAfter: "cur1" },
        },
    },
    {
        action: "check-transfer",
        input: {
            action: "check-transfer",
            blockchain: "ethereum",
            transactionHash: "0xhash",
            recipient: "0xrecipient",
            direction: "incoming",
            contract: "0xcontract",
            amount: "5",
            customerId: "cust-1",
            withdrawalId: "wd-1",
            context: "ctx",
        },
        required: ["blockchain", "transactionHash", "recipient", "direction"],
        expect: {
            method: "POST",
            path: "/kyt/ethereum/transfers",
            query: { context: "ctx" },
            body: {
                data: {
                    item: {
                        transactionHash: "0xhash",
                        recipient: "0xrecipient",
                        direction: "incoming",
                        contract: "0xcontract",
                        amount: "5",
                        customerId: "cust-1",
                        withdrawalId: "wd-1",
                    },
                },
            },
        },
    },
    {
        action: "get-transfer",
        input: { action: "get-transfer", referenceId: "ref-1", context: "ctx" },
        required: ["referenceId"],
        expect: { method: "GET", path: "/kyt/transfers/ref-1", query: { context: "ctx" } },
    },
    {
        action: "list-transfers",
        input: {
            action: "list-transfers",
            customerId: "cust-1",
            direction: "incoming",
            blockchain: "bitcoin",
            counterpartyAddress: "addr-x",
            alertReferenceId: "alert-1",
            fromTimestamp: 100,
            toTimestamp: 200,
            limit: 5,
            startingAfter: "cur1",
            context: "ctx",
        },
        required: [],
        expect: {
            method: "GET",
            path: "/kyt/transfers",
            query: {
                context: "ctx",
                customerId: "cust-1",
                direction: "incoming",
                blockchain: "bitcoin",
                counterpartyAddress: "addr-x",
                alertReferenceId: "alert-1",
                fromTimestamp: 100,
                toTimestamp: 200,
                limit: 5,
                startingAfter: "cur1",
            },
        },
    },
    {
        action: "delete-customer-data",
        input: { action: "delete-customer-data", customerId: "cust-1", context: "ctx" },
        required: ["customerId"],
        expect: { method: "DELETE", path: "/kyt/customers/cust-1", query: { context: "ctx" } },
    },
    {
        action: "get-customer",
        input: { action: "get-customer", customerId: "cust-1", context: "ctx" },
        required: ["customerId"],
        expect: { method: "GET", path: "/kyt/customers/cust-1", query: { context: "ctx" } },
    },
    {
        action: "list-customers",
        input: { action: "list-customers", riskBand: "high", limit: 5, startingAfter: "cur1", context: "ctx" },
        required: [],
        expect: {
            method: "GET",
            path: "/kyt/customers",
            query: { context: "ctx", riskBand: "high", limit: 5, startingAfter: "cur1" },
        },
    },
    {
        action: "get-source-of-funds",
        input: { action: "get-source-of-funds", blockchain: "ethereum", address: "0xaddr", context: "ctx" },
        required: ["blockchain", "address"],
        expect: {
            method: "POST",
            path: "/kyt/ethereum/source-of-funds",
            query: { context: "ctx" },
            body: { data: { item: { address: "0xaddr" } } },
        },
    },
    {
        action: "get-source-of-funds-result",
        input: { action: "get-source-of-funds-result", referenceId: "ref-1", context: "ctx" },
        required: ["referenceId"],
        expect: { method: "GET", path: "/kyt/source-of-funds/ref-1", query: { context: "ctx" } },
    },
    {
        action: "list-rules",
        input: { action: "list-rules", limit: 5, startingAfter: "cur1", context: "ctx" },
        required: [],
        expect: { method: "GET", path: "/kyt/rules", query: { context: "ctx", limit: 5, startingAfter: "cur1" } },
    },
    {
        action: "create-rule",
        input: {
            action: "create-rule",
            category: "sanctions",
            exposureType: "direct",
            direction: "both",
            riskBand: "high",
            amountThreshold: "100",
            exposureThreshold: "0.5",
            isActive: true,
            context: "ctx",
        },
        required: ["category", "exposureType", "direction", "riskBand"],
        expect: {
            method: "POST",
            path: "/kyt/rules",
            query: { context: "ctx" },
            body: {
                data: {
                    item: {
                        category: "sanctions",
                        exposureType: "direct",
                        direction: "both",
                        amountThreshold: "100",
                        exposureThreshold: "0.5",
                        riskBand: "high",
                        isActive: true,
                    },
                },
            },
        },
    },
    {
        action: "update-rule",
        input: {
            action: "update-rule",
            referenceId: "ref-1",
            category: "sanctions",
            exposureType: "indirect",
            direction: "outgoing",
            amountThreshold: "50",
            exposureThreshold: "0.2",
            riskBand: "low",
            isActive: false,
            context: "ctx",
        },
        required: ["referenceId"],
        expect: {
            method: "PATCH",
            path: "/kyt/rules/ref-1",
            query: { context: "ctx" },
            body: {
                data: {
                    item: {
                        category: "sanctions",
                        exposureType: "indirect",
                        direction: "outgoing",
                        amountThreshold: "50",
                        exposureThreshold: "0.2",
                        riskBand: "low",
                        isActive: false,
                    },
                },
            },
        },
    },
    {
        action: "delete-rule",
        input: { action: "delete-rule", referenceId: "ref-1", context: "ctx" },
        required: ["referenceId"],
        expect: { method: "DELETE", path: "/kyt/rules/ref-1", query: { context: "ctx" } },
    },
    {
        action: "check-withdrawal-attempt",
        input: {
            action: "check-withdrawal-attempt",
            blockchain: "tron",
            recipient: "addr-y",
            amount: "10",
            withdrawalId: "wd-2",
            contract: "contract-y",
            customerId: "cust-2",
            context: "ctx",
        },
        required: ["blockchain", "recipient", "amount", "withdrawalId"],
        expect: {
            method: "POST",
            path: "/kyt/tron/withdrawal-attempts",
            query: { context: "ctx" },
            body: {
                data: {
                    item: {
                        recipient: "addr-y",
                        amount: "10",
                        contract: "contract-y",
                        customerId: "cust-2",
                        withdrawalId: "wd-2",
                    },
                },
            },
        },
    },
    {
        action: "get-withdrawal-attempt",
        input: { action: "get-withdrawal-attempt", referenceId: "ref-1", context: "ctx" },
        required: ["referenceId"],
        expect: { method: "GET", path: "/kyt/withdrawal-attempts/ref-1", query: { context: "ctx" } },
    },
    {
        action: "list-withdrawal-attempts",
        input: {
            action: "list-withdrawal-attempts",
            customerId: "cust-1",
            fromTimestamp: 100,
            toTimestamp: 200,
            limit: 5,
            startingAfter: "cur1",
            context: "ctx",
        },
        required: [],
        expect: {
            method: "GET",
            path: "/kyt/withdrawal-attempts",
            query: { context: "ctx", customerId: "cust-1", fromTimestamp: 100, toTimestamp: 200, limit: 5, startingAfter: "cur1" },
        },
    },
    {
        action: "list-alerts",
        input: {
            action: "list-alerts",
            status: "open",
            riskBand: "severe",
            customerId: "cust-1",
            alertType: "check",
            fromTimestamp: 100,
            toTimestamp: 200,
            limit: 5,
            startingAfter: "cur1",
            context: "ctx",
        },
        required: [],
        expect: {
            method: "GET",
            path: "/kyt/alerts",
            query: {
                context: "ctx",
                status: "open",
                riskBand: "severe",
                customerId: "cust-1",
                alertType: "check",
                fromTimestamp: 100,
                toTimestamp: 200,
                limit: 5,
                startingAfter: "cur1",
            },
        },
    },
    {
        action: "get-alert",
        input: { action: "get-alert", referenceId: "ref-1", context: "ctx" },
        required: ["referenceId"],
        expect: { method: "GET", path: "/kyt/alerts/ref-1", query: { context: "ctx" } },
    },
    {
        action: "update-alert",
        input: { action: "update-alert", referenceId: "ref-1", status: "dismissed", comment: "resolved", context: "ctx" },
        required: ["referenceId", "status"],
        expect: {
            method: "PATCH",
            path: "/kyt/alerts/ref-1",
            query: { context: "ctx" },
            body: { data: { item: { status: "dismissed", comment: "resolved" } } },
        },
    },
    {
        action: "create-webhook",
        input: {
            action: "create-webhook",
            callbackUrl: "https://hooks.example/kyt",
            callbackSecretKey: "secret-1",
            isActive: true,
            context: "ctx",
        },
        required: ["callbackUrl"],
        expect: {
            method: "POST",
            path: "/kyt/webhook",
            query: { context: "ctx" },
            body: { data: { item: { callbackUrl: "https://hooks.example/kyt", callbackSecretKey: "secret-1", isActive: true } } },
        },
    },
    {
        action: "get-webhook",
        input: { action: "get-webhook", context: "ctx" },
        required: [],
        expect: { method: "GET", path: "/kyt/webhook", query: { context: "ctx" } },
    },
    {
        action: "update-webhook",
        input: { action: "update-webhook", callbackUrl: "https://hooks.example/kyt2", context: "ctx" },
        required: [],
        expect: {
            method: "PATCH",
            path: "/kyt/webhook",
            query: { context: "ctx" },
            body: { data: { item: { callbackUrl: "https://hooks.example/kyt2", callbackSecretKey: undefined, isActive: undefined } } },
        },
    },
    {
        action: "delete-webhook",
        input: { action: "delete-webhook", context: "ctx" },
        required: [],
        expect: { method: "DELETE", path: "/kyt/webhook", query: { context: "ctx" } },
    },
];

for (const { action, input, expect: expected } of ACTION_CASES) {
    test(`${action} issues ${expected.method} ${expected.path} against the AML host with the expected query and body`, async () => {
        const client = makeFakeClient();
        const handler = kytTool.handler(client, noopLogger);
        await handler(input);

        assert.strictEqual(client.calls.length, 1);
        assert.strictEqual(client.calls[0].method, expected.method);
        assert.strictEqual(client.calls[0].path, expected.path);
        assert.strictEqual(client.calls[0].host, "aml");
        assert.deepStrictEqual(client.calls[0].query, expected.query);
        assert.deepStrictEqual(client.calls[0].body, expected.body);
    });
}

for (const { action, input, required } of ACTION_CASES) {
    for (const field of required) {
        test(`${action} rejects with no request when ${field} is missing`, async () => {
            const { [field]: _omitted, ...rest } = input;
            const client = makeFakeClient();
            const handler = kytTool.handler(client, noopLogger);
            await assert.rejects(
                () => handler(rest),
                (err) => {
                    assert.ok(err instanceof Error);
                    assert.match(err.message, new RegExp(field));
                    assert.match(err.message, new RegExp(action));
                    return true;
                }
            );
            assert.strictEqual(client.calls.length, 0);
        });
    }
}

test("get-transfer encodeURIComponent-encodes a referenceId with / and :", async () => {
    const client = makeFakeClient();
    const handler = kytTool.handler(client, noopLogger);
    await handler({ action: "get-transfer", referenceId: "ref/with:specials" });

    assert.strictEqual(client.calls.length, 1);
    assert.strictEqual(client.calls[0].path, `/kyt/transfers/${encodeURIComponent("ref/with:specials")}`);
    assert.ok(client.calls[0].path.includes("%2F"));
    assert.ok(client.calls[0].path.includes("%3A"));
});

test("delete-customer-data encodeURIComponent-encodes a customerId with / and :", async () => {
    const client = makeFakeClient();
    const handler = kytTool.handler(client, noopLogger);
    await handler({ action: "delete-customer-data", customerId: "cust/with:specials" });

    assert.strictEqual(client.calls.length, 1);
    assert.strictEqual(client.calls[0].path, `/kyt/customers/${encodeURIComponent("cust/with:specials")}`);
});

test("get-customer encodeURIComponent-encodes a customerId that looks like a path traversal", async () => {
    const client = makeFakeClient();
    const handler = kytTool.handler(client, noopLogger);
    await handler({ action: "get-customer", customerId: "../webhook" });

    assert.strictEqual(client.calls.length, 1);
    assert.strictEqual(client.calls[0].path, `/kyt/customers/${encodeURIComponent("../webhook")}`);
    assert.ok(client.calls[0].path.includes("%2F"));
    assert.strictEqual(client.calls[0].path, "/kyt/customers/..%2Fwebhook");
});

test("get-source-of-funds-result encodeURIComponent-encodes a referenceId that looks like a path traversal", async () => {
    const client = makeFakeClient();
    const handler = kytTool.handler(client, noopLogger);
    await handler({ action: "get-source-of-funds-result", referenceId: "../webhook" });

    assert.strictEqual(client.calls.length, 1);
    assert.strictEqual(client.calls[0].path, `/kyt/source-of-funds/${encodeURIComponent("../webhook")}`);
    assert.ok(client.calls[0].path.includes("%2F"));
    assert.strictEqual(client.calls[0].path, "/kyt/source-of-funds/..%2Fwebhook");
});

test("update-rule encodeURIComponent-encodes a referenceId that looks like a path traversal", async () => {
    const client = makeFakeClient();
    const handler = kytTool.handler(client, noopLogger);
    await handler({ action: "update-rule", referenceId: "../webhook" });

    assert.strictEqual(client.calls.length, 1);
    assert.strictEqual(client.calls[0].path, `/kyt/rules/${encodeURIComponent("../webhook")}`);
    assert.ok(client.calls[0].path.includes("%2F"));
    assert.strictEqual(client.calls[0].path, "/kyt/rules/..%2Fwebhook");
});

test("delete-rule encodeURIComponent-encodes a referenceId that looks like a path traversal", async () => {
    const client = makeFakeClient();
    const handler = kytTool.handler(client, noopLogger);
    await handler({ action: "delete-rule", referenceId: "../webhook" });

    assert.strictEqual(client.calls.length, 1);
    assert.strictEqual(client.calls[0].path, `/kyt/rules/${encodeURIComponent("../webhook")}`);
    assert.ok(client.calls[0].path.includes("%2F"));
    assert.strictEqual(client.calls[0].path, "/kyt/rules/..%2Fwebhook");
});

test("get-withdrawal-attempt encodeURIComponent-encodes a referenceId that looks like a path traversal", async () => {
    const client = makeFakeClient();
    const handler = kytTool.handler(client, noopLogger);
    await handler({ action: "get-withdrawal-attempt", referenceId: "../webhook" });

    assert.strictEqual(client.calls.length, 1);
    assert.strictEqual(client.calls[0].path, `/kyt/withdrawal-attempts/${encodeURIComponent("../webhook")}`);
    assert.ok(client.calls[0].path.includes("%2F"));
    assert.strictEqual(client.calls[0].path, "/kyt/withdrawal-attempts/..%2Fwebhook");
});

test("get-alert encodeURIComponent-encodes a referenceId that looks like a path traversal", async () => {
    const client = makeFakeClient();
    const handler = kytTool.handler(client, noopLogger);
    await handler({ action: "get-alert", referenceId: "../webhook" });

    assert.strictEqual(client.calls.length, 1);
    assert.strictEqual(client.calls[0].path, `/kyt/alerts/${encodeURIComponent("../webhook")}`);
    assert.ok(client.calls[0].path.includes("%2F"));
    assert.strictEqual(client.calls[0].path, "/kyt/alerts/..%2Fwebhook");
});

test("update-alert encodeURIComponent-encodes a referenceId that looks like a path traversal", async () => {
    const client = makeFakeClient();
    const handler = kytTool.handler(client, noopLogger);
    await handler({ action: "update-alert", referenceId: "../webhook", status: "open" });

    assert.strictEqual(client.calls.length, 1);
    assert.strictEqual(client.calls[0].path, `/kyt/alerts/${encodeURIComponent("../webhook")}`);
    assert.ok(client.calls[0].path.includes("%2F"));
    assert.strictEqual(client.calls[0].path, "/kyt/alerts/..%2Fwebhook");
});

test("update-webhook rejects with no request when all of callbackUrl, callbackSecretKey and isActive are missing", async () => {
    const client = makeFakeClient();
    const handler = kytTool.handler(client, noopLogger);
    await assert.rejects(
        () => handler({ action: "update-webhook" }),
        (err) => {
            assert.ok(err instanceof Error);
            assert.match(err.message, /callbackUrl/);
            assert.match(err.message, /callbackSecretKey/);
            assert.match(err.message, /isActive/);
            return true;
        }
    );
    assert.strictEqual(client.calls.length, 0);
});

test("get-source-of-funds rejects a blockchain outside its narrower set before any HTTP request", async () => {
    const client = makeFakeClient();
    const handler = kytTool.handler(client, noopLogger);
    await assert.rejects(
        () => handler({ action: "get-source-of-funds", blockchain: "xrp", address: "0xaddr" }),
        (err) => {
            assert.ok(err instanceof Error);
            for (const chain of KYT_SOURCE_OF_FUNDS_BLOCKCHAINS) {
                assert.ok(err.message.includes(chain), `error message should list ${chain}`);
            }
            return true;
        }
    );
    assert.strictEqual(client.calls.length, 0);
});

test("check-transfer rejects direction \"both\" before any HTTP request", async () => {
    const client = makeFakeClient();
    const handler = kytTool.handler(client, noopLogger);
    await assert.rejects(
        () =>
            handler({
                action: "check-transfer",
                blockchain: "ethereum",
                transactionHash: "0xhash",
                recipient: "0xrecipient",
                direction: "both",
            }),
        (err) => {
            assert.ok(err instanceof Error);
            assert.match(err.message, /direction/);
            assert.match(err.message, /check-transfer/);
            return true;
        }
    );
    assert.strictEqual(client.calls.length, 0);
});

test("list-transfers rejects direction \"both\" before any HTTP request", async () => {
    const client = makeFakeClient();
    const handler = kytTool.handler(client, noopLogger);
    await assert.rejects(
        () => handler({ action: "list-transfers", direction: "both" }),
        (err) => {
            assert.ok(err instanceof Error);
            assert.match(err.message, /direction/);
            assert.match(err.message, /list-transfers/);
            return true;
        }
    );
    assert.strictEqual(client.calls.length, 0);
});

test("a client whose supportsHost returns false makes kyt reject before calling request", async () => {
    const client = {
        calls: [],
        supportsHost() {
            return false;
        },
        async request(method, path, opts) {
            this.calls.push({ method, path, query: opts?.query, host: opts?.host });
            return { data: {}, checksConsumed: 0 };
        },
    };
    const handler = kytTool.handler(client, noopLogger);
    await assert.rejects(
        () => handler({ action: "get-webhook" }),
        (err) => {
            assert.ok(err instanceof CryptoApisError);
            assert.strictEqual(err.code, "unsupported_aml_host");
            return true;
        }
    );
    assert.strictEqual(client.calls.length, 0);
});

test("the result JSON carries checksConsumed/checksAvailable from the response metadata", async () => {
    const client = makeFakeClient({ data: { answer: 42 }, checksConsumed: 2, checksAvailable: 98, responseTime: 1, throughputUsage: 1 });
    const handler = kytTool.handler(client, noopLogger);
    const result = await handler({ action: "get-webhook" });

    const body = JSON.parse(result.content[0].text);
    assert.strictEqual(body.answer, 42);
    assert.strictEqual(body.checksConsumed, 2);
    assert.strictEqual(body.checksAvailable, 98);
});

for (const [method, action, input] of [
    ["GET", "get-transfer", { action: "get-transfer", referenceId: "ref-1" }],
    [
        "POST",
        "check-transfer",
        {
            action: "check-transfer",
            blockchain: "ethereum",
            transactionHash: "0xhash",
            recipient: "0xrecipient",
            direction: "incoming",
        },
    ],
    ["DELETE", "delete-rule", { action: "delete-rule", referenceId: "ref-1" }],
]) {
    test(`a CryptoApisError from the client propagates unchanged for the ${method} action ${action}`, async () => {
        const apiError = new CryptoApisError("boom", { code: "invalid_blockchain", status: 422, details: { x: 1 } });
        const client = makeRejectingClient(apiError);
        const handler = kytTool.handler(client, noopLogger);

        await assert.rejects(
            () => handler(input),
            (err) => {
                assert.strictEqual(err, apiError);
                assert.strictEqual(err.code, "invalid_blockchain");
                assert.strictEqual(err.status, 422);
                assert.deepStrictEqual(err.details, { x: 1 });
                return true;
            }
        );
    });
}

test("the kyt checks map equals exactly the 23 documented costs", () => {
    assert.deepStrictEqual(KYT_CHECKS, {
        "list-risk-categories": 0,
        "check-transfer": 2,
        "get-transfer": 0,
        "list-transfers": 0,
        "delete-customer-data": 0,
        "get-customer": 0,
        "list-customers": 0,
        "get-source-of-funds": 5,
        "get-source-of-funds-result": 0,
        "list-rules": 0,
        "create-rule": 0,
        "update-rule": 0,
        "delete-rule": 0,
        "check-withdrawal-attempt": 2,
        "get-withdrawal-attempt": 0,
        "list-withdrawal-attempts": 0,
        "list-alerts": 0,
        "get-alert": 0,
        "update-alert": 0,
        "create-webhook": 0,
        "get-webhook": 0,
        "update-webhook": 0,
        "delete-webhook": 0,
    });
    assert.deepStrictEqual(kytTool.checks, KYT_CHECKS);
});

test("the kyt tool description states each action's cost in AML checks and contains no 'credit'", () => {
    const description = kytTool.description;
    assert.doesNotMatch(description, /credit/i);
    for (const [action, cost] of Object.entries(KYT_CHECKS)) {
        assert.match(description, new RegExp(`• ${action}: ${escapeRegex(cost)} ${cost === 1 ? "check" : "checks"} per call`));
    }
});

test("the kyt tool description pins each action's own bullet to its cost in AML checks", () => {
    const description = kytTool.description;
    for (const [action, cost] of Object.entries(KYT_CHECKS)) {
        const bulletMatch = description.match(new RegExp(`• ${escapeRegex(action)}: [^\\n]*`));
        assert.ok(bulletMatch, `${action} should have its own bullet`);
        if (cost === 0) {
            assert.match(bulletMatch[0], /Free \(0 AML checks\)/, `${action} bullet should say it is free`);
        } else {
            assert.match(
                bulletMatch[0],
                new RegExp(`Costs ${escapeRegex(cost)} AML checks`),
                `${action} bullet should state its cost`
            );
        }
    }
});

test("the schema's action enum is exactly the 23 kyt actions", () => {
    const expected = ACTION_CASES.map((c) => c.action);
    assert.strictEqual(expected.length, 23);
    assert.deepStrictEqual([...KytAction.options].sort(), [...expected].sort());

    assert.strictEqual(KytToolSchema.safeParse({ action: "get-webhook" }).success, true);
    assert.strictEqual(KytToolSchema.safeParse({ action: "not-a-real-action" }).success, false);
});

test("the kyt tool annotations are DESTRUCTIVE_TOOL and it has a title", () => {
    assert.deepStrictEqual(kytTool.annotations, DESTRUCTIVE_TOOL);
    assert.strictEqual(kytTool.annotations.destructiveHint, true);
    assert.ok(typeof kytTool.title === "string" && kytTool.title.length > 0);
});

test("check-transfer and check-withdrawal-attempt accept exactly the live spec's 19-chain KYT check enum", () => {
    const expected = [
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
    ];
    assert.strictEqual(expected.length, 19);
    assert.deepStrictEqual([...KYT_CHECK_BLOCKCHAINS], expected);
});

test("get-source-of-funds accepts exactly the live spec's 15-chain KYT source-of-funds enum", () => {
    const expected = [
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
    ];
    assert.strictEqual(expected.length, 15);
    assert.deepStrictEqual([...KYT_SOURCE_OF_FUNDS_BLOCKCHAINS], expected);
});

test("the supported-capabilities resource lists the kyt capability with all 23 actions", () => {
    const kyt = supportedCapabilities.capabilities.find((c) => c.tool === "kyt");
    assert.ok(kyt, "a kyt capability must be present");
    assert.doesNotMatch(kyt.description, /credit/i);

    const names = kyt.actions.map((a) => a.name).sort();
    const expected = ACTION_CASES.map((c) => c.action).sort();
    assert.deepStrictEqual(names, expected);

    for (const action of kyt.actions) {
        assert.doesNotMatch(action.description, /credit/i);
    }
});

test("the kyt resource states each action's required params and cost in AML checks", () => {
    const kyt = supportedCapabilities.capabilities.find((c) => c.tool === "kyt");
    const byName = Object.fromEntries(kyt.actions.map((a) => [a.name, a]));

    for (const { action, required } of ACTION_CASES) {
        if (action === "update-webhook") {
            continue;
        }
        assert.deepStrictEqual(byName[action].requiredParams, required, `${action} requiredParams`);
    }
    assert.deepStrictEqual(byName["update-webhook"].requiredParams, []);
    assert.match(
        byName["update-webhook"].description,
        /at least one of .*callbackUrl.*callbackSecretKey.*isActive.* is required/
    );

    for (const [action, cost] of Object.entries(KYT_CHECKS)) {
        if (cost === 0) {
            assert.match(byName[action].description, /\(free/, `${action} description should say free`);
        } else {
            assert.match(
                byName[action].description,
                new RegExp(`\\(${escapeRegex(cost)} checks per call\\)`),
                `${action} description should state its cost`
            );
        }
    }
});

test("the README states each kyt action's cost in AML checks", () => {
    for (const [action, cost] of Object.entries(KYT_CHECKS)) {
        const rowMatch = readme.match(new RegExp(`\\| \`${escapeRegex(action)}\` \\|.*\\|`));
        assert.ok(rowMatch, `${action} should have a README row`);
        if (cost === 0) {
            assert.match(rowMatch[0], /free \(0 checks\)/, `${action} README row should say free`);
        } else {
            assert.match(
                rowMatch[0],
                new RegExp(`${escapeRegex(cost)} checks per call`),
                `${action} README row should state its cost`
            );
        }
    }
});

test("the formatted AML capabilities text names the KYT check and source-of-funds chains", () => {
    const text = formatAmlCapabilities(supportedCapabilities);
    assert.match(
        text,
        new RegExp(
            `check-transfer/check-withdrawal-attempt supported blockchains: ${escapeRegex(KYT_CHECK_BLOCKCHAINS.join(", "))}`
        )
    );
    assert.match(
        text,
        new RegExp(`get-source-of-funds supported blockchains: ${escapeRegex(KYT_SOURCE_OF_FUNDS_BLOCKCHAINS.join(", "))}`)
    );
});
