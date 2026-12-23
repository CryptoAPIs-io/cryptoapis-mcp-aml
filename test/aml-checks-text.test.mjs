import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";

import { registerPrompts } from "../dist/prompts/index.js";
import { formatAmlCapabilities, supportedCapabilities } from "../dist/resources/supported-capabilities.js";
import { amlTool } from "../dist/tools/aml/index.js";
import { renderChecks, escapeRegex } from "./checks-render.mjs";

const readmePath = fileURLToPath(new URL("../README.md", import.meta.url));
const readme = readFileSync(readmePath, "utf8");

/** Connects an SDK Client to a server over a linked in-memory transport pair. */
async function connectClient(server) {
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    const client = new Client({ name: "test-client", version: "0.0.0" });
    await Promise.all([client.connect(clientTransport), server.connect(serverTransport)]);
    return client;
}

test("the supported-capabilities resource text contains no 'credit'", () => {
    const text = formatAmlCapabilities(supportedCapabilities);
    assert.doesNotMatch(text, /credit/i);
    for (const cap of supportedCapabilities.capabilities) {
        for (const action of cap.actions) {
            assert.doesNotMatch(action.description, /credit/i);
        }
    }
});

test("the supported-capabilities resource text states the checks cost of every aml action, in context", () => {
    const [aml] = supportedCapabilities.capabilities;
    const byName = Object.fromEntries(aml.actions.map((a) => [a.name, a.description]));

    assert.match(byName["verify-address"], new RegExp(renderChecks(amlTool, "verify-address")));
    assert.doesNotMatch(byName["verify-address"], /1 checks/);

    assert.match(byName["screen-transaction"], new RegExp(renderChecks(amlTool, "screen-transaction")));

    assert.match(byName["get-address-exposure"], new RegExp(renderChecks(amlTool, "get-address-exposure")));
    assert.doesNotMatch(byName["get-address-exposure"], /1 checks/);

    assert.match(
        byName["list-address-exposure-paths"],
        new RegExp(`${escapeRegex(renderChecks(amlTool, "list-address-exposure-paths"))} per page`)
    );

    const text = formatAmlCapabilities(supportedCapabilities);
    assert.match(
        text,
        new RegExp(
            `verify-address: Check if an address is flagged or associated with fraud, sanctions, or other AML risk categories \\(${renderChecks(amlTool, "verify-address")} per call\\)`
        )
    );
    assert.match(
        text,
        new RegExp(
            `screen-transaction: Screen a transaction and its participants against AML data \\(${renderChecks(amlTool, "screen-transaction")} per call\\)`
        )
    );
    assert.match(
        text,
        new RegExp(
            `get-address-exposure: Get an address's exposure to risky entities/categories in the AML exposure graph \\(${renderChecks(amlTool, "get-address-exposure")} per request\\)`
        )
    );
    assert.match(
        text,
        new RegExp(
            `list-address-exposure-paths: List the paths connecting an address to risky entities in the AML exposure graph \\(${escapeRegex(renderChecks(amlTool, "list-address-exposure-paths"))} per page\\)`
        )
    );
});

test("registered prompts contain no 'credit'", async () => {
    const server = new McpServer({ name: "test", version: "0.0.0" });
    registerPrompts(server);
    const client = await connectClient(server);

    const riskPrompt = await client.getPrompt({ name: "check-aml-risk", arguments: { address: "0xabc" } });
    assert.doesNotMatch(riskPrompt.messages[0].content.text, /credit/i);

    const exposurePrompt = await client.getPrompt({
        name: "check-address-exposure",
        arguments: { blockchain: "ethereum", address: "0xabc" },
    });
    assert.doesNotMatch(exposurePrompt.messages[0].content.text, /credit/i);

    const { prompts } = await client.listPrompts();
    const exposurePromptDescription = prompts.find((p) => p.name === "check-address-exposure")?.description ?? "";
    assert.doesNotMatch(exposurePromptDescription, /credit/i);

    await client.close();
    await server.close();
});

test("the check-aml-risk prompt states the checks cost for each of its two shapes", async () => {
    const server = new McpServer({ name: "test", version: "0.0.0" });
    registerPrompts(server);
    const client = await connectClient(server);

    const addressPrompt = await client.getPrompt({ name: "check-aml-risk", arguments: { address: "0xabc" } });
    assert.match(
        addressPrompt.messages[0].content.text,
        new RegExp(`verify-address to check address 0xabc for AML risk \\(${renderChecks(amlTool, "verify-address")}\\)`)
    );

    const transactionPrompt = await client.getPrompt({
        name: "check-aml-risk",
        arguments: { blockchain: "ethereum", transactionHash: "0xhash" },
    });
    assert.match(
        transactionPrompt.messages[0].content.text,
        new RegExp(
            `screen-transaction to check transaction 0xhash on ethereum for AML risk \\(${renderChecks(amlTool, "screen-transaction")}\\)`
        )
    );

    await client.close();
    await server.close();
});

test("the check-address-exposure prompt states its checks cost in its description and message text, in context", async () => {
    const server = new McpServer({ name: "test", version: "0.0.0" });
    registerPrompts(server);
    const client = await connectClient(server);

    const { prompts } = await client.listPrompts();
    const description = prompts.find((p) => p.name === "check-address-exposure")?.description ?? "";
    assert.match(
        description,
        new RegExp(
            `\\(${renderChecks(amlTool, "get-address-exposure")} per request; ${escapeRegex(renderChecks(amlTool, "list-address-exposure-paths"))} per page for paths\\)`
        )
    );

    const exposurePrompt = await client.getPrompt({
        name: "check-address-exposure",
        arguments: { blockchain: "ethereum", address: "0xabc" },
    });
    const text = exposurePrompt.messages[0].content.text;
    assert.match(
        text,
        new RegExp(
            `get-address-exposure to check address 0xabc on ethereum for exposure to risky entities \\(${renderChecks(amlTool, "get-address-exposure")}\\)`
        )
    );
    assert.match(
        text,
        new RegExp(`list-address-exposure-paths \\(${escapeRegex(renderChecks(amlTool, "list-address-exposure-paths"))} per page`)
    );

    await client.close();
    await server.close();
});

test("the README states the checks cost of every aml action, in context", () => {
    assert.match(readme, new RegExp("`verify-address` is " + renderChecks(amlTool, "verify-address") + " per call"));
    assert.match(readme, new RegExp("`screen-transaction` is " + renderChecks(amlTool, "screen-transaction") + " per call"));
    assert.match(readme, new RegExp("`get-address-exposure` is " + renderChecks(amlTool, "get-address-exposure") + " per request"));
    assert.match(
        readme,
        new RegExp("`list-address-exposure-paths` is " + escapeRegex(renderChecks(amlTool, "list-address-exposure-paths")) + " per page")
    );
});
