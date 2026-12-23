import { test } from "node:test";
import assert from "node:assert/strict";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";

import { CryptoApisError, McpLogger } from "@cryptoapis-io/mcp-shared";
import { amlTool, AML_CHECK_UNITS } from "../dist/tools/aml/index.js";
import { AmlToolSchema } from "../dist/tools/aml/schema.js";
import { AML_EXPOSURE_BLOCKCHAINS } from "../dist/api/exposure/types.js";
import { AML_SCREENABLE_BLOCKCHAINS } from "../dist/api/transactions/screen-transaction/types.js";
import { escapeRegex, renderChecksPerUnit } from "./checks-render.mjs";

function makeFakeClient() {
    return {
        calls: [],
        supportsHost(host) {
            return host === "aml";
        },
        async request(method, path, opts) {
            this.calls.push({ method, path, query: opts?.query, host: opts?.host });
            return { data: { ok: true }, checksConsumed: 1, checksAvailable: 100, responseTime: 1, throughputUsage: 1 };
        },
    };
}

const noopLogger = new McpLogger(async () => {}, "test");

test("AML_EXPOSURE_BLOCKCHAINS holds exactly the 13 exposure chains", () => {
    const expected = [
        "ethereum",
        "binance-smart-chain",
        "ethereum-classic",
        "polygon",
        "tron",
        "bitcoin",
        "bitcoin-cash",
        "litecoin",
        "dogecoin",
        "dash",
        "zcash",
        "xrp",
        "solana",
    ];
    assert.deepStrictEqual([...AML_EXPOSURE_BLOCKCHAINS].sort(), [...expected].sort());
    assert.strictEqual(AML_EXPOSURE_BLOCKCHAINS.length, 13);
});

test("the aml tool action enum contains all four actions", () => {
    const result = AmlToolSchema.safeParse({ action: "get-address-exposure", blockchain: "ethereum", address: "addr" });
    assert.strictEqual(result.success, true);
    const result2 = AmlToolSchema.safeParse({
        action: "list-address-exposure-paths",
        blockchain: "ethereum",
        address: "addr",
    });
    assert.strictEqual(result2.success, true);
    const result3 = AmlToolSchema.safeParse({ action: "verify-address", address: "addr" });
    assert.strictEqual(result3.success, true);
    const result4 = AmlToolSchema.safeParse({
        action: "screen-transaction",
        blockchain: "ethereum",
        transactionHash: "0xhash",
    });
    assert.strictEqual(result4.success, true);
});

test("the aml tool has checks with the expected values and no credits", () => {
    assert.strictEqual(amlTool.checks["verify-address"], 1);
    assert.strictEqual(amlTool.checks["get-address-exposure"], 1);
    assert.strictEqual(amlTool.checks["list-address-exposure-paths"], 0.5);
    assert.strictEqual(amlTool.checks["screen-transaction"], 2);
    assert.strictEqual(amlTool.credits, undefined);
});

test("the aml tool description states costs in checks, not credits", () => {
    const description = amlTool.description;
    for (const [action, cost] of Object.entries(amlTool.checks)) {
        assert.match(description, new RegExp(`${action}: ${escapeRegex(cost)}`));
    }
    assert.match(description, /checks/i);
    assert.doesNotMatch(description, /credit/i);
});

test("the aml tool description states the checks cost per unit for every action", () => {
    const description = amlTool.description;
    for (const action of Object.keys(amlTool.checks)) {
        assert.match(description, new RegExp(`• ${action}: ${escapeRegex(renderChecksPerUnit(amlTool, action))}`));
    }
});

test("the aml tool description pins each action's cost and unit literally", () => {
    assert.deepStrictEqual(AML_CHECK_UNITS, {
        "get-address-exposure": "request",
        "list-address-exposure-paths": "page",
    });

    const description = amlTool.description;
    assert.ok(description.includes("\n• verify-address: 1 check per call\n"));
    assert.ok(description.includes("\n• screen-transaction: 2 checks per call\n"));
    assert.ok(description.includes("\n• get-address-exposure: 1 check per request\n"));
    assert.ok(description.includes("\n• list-address-exposure-paths: 0.5 checks per page\n"));
});

test("the aml tool description contains the checks block exactly once", () => {
    const occurrences = amlTool.description.split("Checks by action:").length - 1;
    assert.strictEqual(occurrences, 1);
});

test("the server-registered aml tool description contains the checks block exactly once", async () => {
    const { buildServer } = await import("../dist/server.js");
    const fakeClient = makeFakeClient();
    const { server } = buildServer(fakeClient);

    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    const mcpClient = new Client({ name: "test-client", version: "0.0.0" });
    await Promise.all([mcpClient.connect(clientTransport), server.connect(serverTransport)]);

    const { tools } = await mcpClient.listTools();
    const registeredDescription = tools.find((t) => t.name === "aml")?.description ?? "";
    const occurrences = registeredDescription.split("Checks by action:").length - 1;
    assert.strictEqual(occurrences, 1);

    await mcpClient.close();
    await server.close();
});

function makeSupportsHostFalseFakeClient() {
    return {
        calls: [],
        supportsHost() {
            return false;
        },
        async request(method, path, opts) {
            this.calls.push({ method, path, query: opts?.query, host: opts?.host });
            return { data: { ok: true }, checksConsumed: 1, checksAvailable: 100, responseTime: 1, throughputUsage: 1 };
        },
    };
}

test("a client whose supportsHost exists but returns false makes every aml action reject before calling request", async () => {
    const actions = [
        { action: "verify-address", address: "0xabc123" },
        { action: "screen-transaction", blockchain: "ethereum", transactionHash: "0xhash" },
        { action: "get-address-exposure", blockchain: "ethereum", address: "0xabc123" },
        { action: "list-address-exposure-paths", blockchain: "ethereum", address: "0xabc123" },
    ];

    for (const input of actions) {
        const client = makeSupportsHostFalseFakeClient();
        const handler = amlTool.handler(client, noopLogger);
        await assert.rejects(
            () => handler(input),
            (err) => {
                assert.ok(err instanceof CryptoApisError);
                assert.strictEqual(err.code, "unsupported_aml_host");
                assert.match(err.message, /upgrade @cryptoapis-io\/mcp-shared/i);
                return true;
            }
        );
        assert.strictEqual(client.calls.length, 0, `fake client must not be called for action ${input.action}`);
    }
});

function makeOldShapedFakeClient() {
    return {
        calls: [],
        async request(method, path, opts) {
            this.calls.push({ method, path, query: opts?.query, host: opts?.host });
            return { data: { ok: true }, creditsConsumed: 1, creditsAvailable: 100, responseTime: 1, throughputUsage: 1 };
        },
    };
}

test("an old-shaped client without supportsHost makes every aml action reject before calling request", async () => {
    const actions = [
        { action: "verify-address", address: "0xabc123" },
        { action: "screen-transaction", blockchain: "ethereum", transactionHash: "0xhash" },
        { action: "get-address-exposure", blockchain: "ethereum", address: "0xabc123" },
        { action: "list-address-exposure-paths", blockchain: "ethereum", address: "0xabc123" },
    ];

    for (const input of actions) {
        const client = makeOldShapedFakeClient();
        const handler = amlTool.handler(client, noopLogger);
        await assert.rejects(
            () => handler(input),
            (err) => {
                assert.ok(err instanceof CryptoApisError);
                assert.strictEqual(err.code, "unsupported_aml_host");
                assert.match(err.message, /upgrade @cryptoapis-io\/mcp-shared/i);
                return true;
            }
        );
        assert.strictEqual(client.calls.length, 0, `fake client must not be called for action ${input.action}`);
    }
});

test("get-address-exposure issues GET /exposure/<blockchain>/<address> against the AML host with context query", async () => {
    const client = makeFakeClient();
    const handler = amlTool.handler(client, noopLogger);
    await handler({ action: "get-address-exposure", blockchain: "ethereum", address: "0xabc123", context: "ctx-1" });

    assert.strictEqual(client.calls.length, 1);
    assert.deepStrictEqual(client.calls[0], {
        method: "GET",
        path: "/exposure/ethereum/0xabc123",
        query: { context: "ctx-1" },
        host: "aml",
    });
});

test("get-address-exposure encodeURIComponent-encodes an address with / and :", async () => {
    const client = makeFakeClient();
    const handler = amlTool.handler(client, noopLogger);
    await handler({ action: "get-address-exposure", blockchain: "bitcoin", address: "abc/def:123" });

    assert.strictEqual(client.calls.length, 1);
    assert.strictEqual(client.calls[0].path, `/exposure/bitcoin/${encodeURIComponent("abc/def:123")}`);
    assert.ok(client.calls[0].path.includes("%2F"));
    assert.ok(client.calls[0].path.includes("%3A"));
});

test("list-address-exposure-paths issues GET .../paths against the AML host with only the set query params", async () => {
    const client = makeFakeClient();
    const handler = amlTool.handler(client, noopLogger);
    await handler({
        action: "list-address-exposure-paths",
        blockchain: "solana",
        address: "addr/with:specials",
        rootAddress: "root-addr",
        limit: 25,
        startingAfter: "cursor-1",
        context: "ctx-2",
    });

    assert.strictEqual(client.calls.length, 1);
    assert.deepStrictEqual(client.calls[0], {
        method: "GET",
        path: `/exposure/solana/${encodeURIComponent("addr/with:specials")}/paths`,
        query: { context: "ctx-2", rootAddress: "root-addr", limit: 25, startingAfter: "cursor-1" },
        host: "aml",
    });
});

test("list-address-exposure-paths with no optional params sends only context in query", async () => {
    const client = makeFakeClient();
    const handler = amlTool.handler(client, noopLogger);
    await handler({ action: "list-address-exposure-paths", blockchain: "xrp", address: "addr" });

    assert.strictEqual(client.calls.length, 1);
    assert.deepStrictEqual(client.calls[0].query, {
        context: undefined,
        rootAddress: undefined,
        limit: undefined,
        startingAfter: undefined,
    });
});

test("all 13 exposure chains are accepted for both exposure actions", async () => {
    for (const blockchain of AML_EXPOSURE_BLOCKCHAINS) {
        const client = makeFakeClient();
        const handler = amlTool.handler(client, noopLogger);
        await handler({ action: "get-address-exposure", blockchain, address: "addr" });
        assert.strictEqual(client.calls.length, 1, `get-address-exposure should accept ${blockchain}`);

        const client2 = makeFakeClient();
        const handler2 = amlTool.handler(client2, noopLogger);
        await handler2({ action: "list-address-exposure-paths", blockchain, address: "addr" });
        assert.strictEqual(client2.calls.length, 1, `list-address-exposure-paths should accept ${blockchain}`);
    }
});

test("an exposure action with a non-exposure blockchain is rejected before any HTTP request", async () => {
    const nonExposureChains = ["arbitrum", "avalanche", "base", "optimism", "tezos", "kaspa"];
    for (const blockchain of nonExposureChains) {
        const client = makeFakeClient();
        const handler = amlTool.handler(client, noopLogger);
        await assert.rejects(
            () => handler({ action: "get-address-exposure", blockchain, address: "addr" }),
            (err) => {
                assert.ok(err instanceof Error);
                for (const chain of AML_EXPOSURE_BLOCKCHAINS) {
                    assert.ok(err.message.includes(chain), `error message should list ${chain}`);
                }
                return true;
            }
        );
        assert.strictEqual(client.calls.length, 0, `fake client must not be called for ${blockchain}`);

        const client2 = makeFakeClient();
        const handler2 = amlTool.handler(client2, noopLogger);
        await assert.rejects(() =>
            handler2({ action: "list-address-exposure-paths", blockchain, address: "addr" })
        );
        assert.strictEqual(client2.calls.length, 0, `fake client must not be called for ${blockchain}`);
    }
});

test("limit 0 and 51 are rejected by the schema before any HTTP request", () => {
    const tooLow = AmlToolSchema.safeParse({
        action: "list-address-exposure-paths",
        blockchain: "ethereum",
        address: "addr",
        limit: 0,
    });
    assert.strictEqual(tooLow.success, false);

    const tooHigh = AmlToolSchema.safeParse({
        action: "list-address-exposure-paths",
        blockchain: "ethereum",
        address: "addr",
        limit: 51,
    });
    assert.strictEqual(tooHigh.success, false);

    const valid = AmlToolSchema.safeParse({
        action: "list-address-exposure-paths",
        blockchain: "ethereum",
        address: "addr",
        limit: 50,
    });
    assert.strictEqual(valid.success, true);
});

test("screen-transaction still accepts arbitrum (a screenable but non-exposure chain)", async () => {
    const client = makeFakeClient();
    const handler = amlTool.handler(client, noopLogger);
    await handler({ action: "screen-transaction", blockchain: "arbitrum", transactionHash: "0xhash" });

    assert.strictEqual(client.calls.length, 1);
    assert.deepStrictEqual(client.calls[0], {
        method: "GET",
        path: "/transactions/arbitrum/0xhash",
        query: { context: undefined },
        host: "aml",
    });
    assert.ok(AML_SCREENABLE_BLOCKCHAINS.includes("arbitrum"));
    assert.ok(!AML_EXPOSURE_BLOCKCHAINS.includes("arbitrum"));
});

test("verify-address issues GET /addresses/<address> against the AML host", async () => {
    const client = makeFakeClient();
    const handler = amlTool.handler(client, noopLogger);
    await handler({ action: "verify-address", address: "0xabc123" });

    assert.strictEqual(client.calls.length, 1);
    assert.deepStrictEqual(client.calls[0], {
        method: "GET",
        path: "/addresses/0xabc123",
        query: { context: undefined },
        host: "aml",
    });
});

test("the result JSON carries checksConsumed/checksAvailable from the response metadata", async () => {
    const client = makeFakeClient();
    const handler = amlTool.handler(client, noopLogger);
    const result = await handler({ action: "verify-address", address: "0xabc123" });

    const body = JSON.parse(result.content[0].text);
    assert.strictEqual(body.checksConsumed, 1);
    assert.strictEqual(body.checksAvailable, 100);
    assert.strictEqual(body.creditsConsumed, undefined);
    assert.strictEqual(body.creditsAvailable, undefined);
});

/** Recursively collects every .ts file under dir (no fs.globSync: Node before 18.17 has no recursive readdirSync). */
function collectTsFiles(dir, readdirSync, statSync, joinPath) {
    const files = [];
    for (const entry of readdirSync(dir)) {
        const entryPath = joinPath(dir, entry);
        if (statSync(entryPath).isDirectory()) {
            files.push(...collectTsFiles(entryPath, readdirSync, statSync, joinPath));
        } else if (entry.endsWith(".ts")) {
            files.push(entryPath);
        }
    }
    return files;
}

test("no request path under src/**, README.md or server.json mentions credits, rest.cryptoapis.io or an /aml/ prefix", async () => {
    const { readFileSync, readdirSync, statSync } = await import("node:fs");
    const { fileURLToPath } = await import("node:url");
    const path = await import("node:path");
    const packageRoot = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

    const srcFiles = collectTsFiles(path.join(packageRoot, "src"), readdirSync, statSync, path.join);
    assert.ok(
        srcFiles.some((f) => f.includes(`${path.sep}src${path.sep}tools${path.sep}`)),
        "the walk must find at least one file under src/tools/"
    );
    const files = [...srcFiles, path.join(packageRoot, "README.md"), path.join(packageRoot, "server.json")];

    const forbidden = /credit|rest\.cryptoapis\.io|\/aml\//i;
    // Allowed exceptions: the MCP resource URI scheme (cryptoapis://aml/...) and relative
    // imports of the local "aml" tool directory (e.g. "./aml/index.js"), neither of which is
    // an API request path or a mention of Blockchain API credits.
    const allowed = /cryptoapis:\/\/aml\/|from ["']\.\.?\/aml\//;
    for (const file of files) {
        const text = readFileSync(file, "utf8");
        const lines = text.split("\n");
        lines.forEach((line, i) => {
            if (forbidden.test(line) && !allowed.test(line)) {
                assert.fail(`${file}:${i + 1} must not mention credits, rest.cryptoapis.io or /aml/: ${line}`);
            }
        });
    }
});
