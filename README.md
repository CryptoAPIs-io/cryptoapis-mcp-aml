# @cryptoapis-io/mcp-aml

MCP server for [Crypto APIs](https://cryptoapis.io/) AML (Anti-Money Laundering) product. Verify addresses and screen transactions for fraud, sanctions, and other AML risk categories, and monitor transfers and withdrawal attempts for AML risk with KYT (Know Your Transaction). Calls the dedicated AML host (`https://aml.cryptoapis.io`) and is billed in checks.

> **API Version:** Compatible with Crypto APIs version **2024-12-12**

## Features

- Verify whether an address is flagged or associated with fraud, sanctions, ransomware, exploits, darknet markets, or other AML risk categories
- Screen a transaction and its participants against AML data, returning risk score, risk band, and flagged addresses with roles/categories/severity
- Get an address's exposure to risky entities/categories via the AML exposure graph
- List the paths connecting an address to risky entities in the AML exposure graph, with cursor pagination
- Check transfers and withdrawal attempts for AML risk with KYT, trace the source of funds behind an address, and manage the rules, alerts, webhook and customer data behind those checks

## Prerequisites

- Node.js 18+
- [Crypto APIs](https://cryptoapis.io/) account and API key ([sign up](https://app.cryptoapis.io/signup) | [get API key](https://app.cryptoapis.io/api-keys))

## Installation

```bash
npm install @cryptoapis-io/mcp-aml
```

Or install the combined server covering this and the other 13 data products (not `mcp-signer`,
`mcp-x402-pay` or `mcp-x402-accept`, which are separate installs): `npm install @cryptoapis-io/mcp`

## Usage

```bash
# Run with API key
npx @cryptoapis-io/mcp-aml --api-key YOUR_API_KEY

# Or use environment variable
export CRYPTOAPIS_API_KEY=YOUR_API_KEY
npx @cryptoapis-io/mcp-aml

# HTTP transport (listens on 127.0.0.1; see "Exposing the server beyond localhost")
npx @cryptoapis-io/mcp-aml --transport http --port 3000 --api-key YOUR_API_KEY
```

### Claude Desktop

Add to your Claude Desktop config (`~/Library/Application Support/Claude/claude_desktop_config.json` on macOS, `%APPDATA%\Claude\claude_desktop_config.json` on Windows):

```json
{
  "mcpServers": {
    "cryptoapis-aml": {
      "command": "npx",
      "args": ["-y", "@cryptoapis-io/mcp-aml"],
      "env": {
        "CRYPTOAPIS_API_KEY": "your_api_key_here"
      }
    }
  }
}
```

### Cursor

Add to `.cursor/mcp.json` (project) or `~/.cursor/mcp.json` (global):

```json
{
  "mcpServers": {
    "cryptoapis-aml": {
      "command": "npx",
      "args": ["-y", "@cryptoapis-io/mcp-aml"],
      "env": {
        "CRYPTOAPIS_API_KEY": "your_api_key_here"
      }
    }
  }
}
```

### MCP Inspector

```bash
npx @modelcontextprotocol/inspector npx @cryptoapis-io/mcp-aml --api-key YOUR_API_KEY
```

### n8n

1. Start the server in HTTP mode:
   ```bash
   npx @cryptoapis-io/mcp-aml --transport http --port 3000 --api-key YOUR_API_KEY
   ```
2. In your n8n workflow, add an **AI Agent** node
3. Under **Tools**, add an **MCP Client Tool** and set the URL to `http://localhost:3000/mcp`

> **n8n in Docker:** `localhost` inside the container is not your machine. Start the server with `--host 0.0.0.0` and `MCP_AUTH_TOKEN` set (see [Exposing the server beyond localhost](#exposing-the-server-beyond-localhost)), use `http://host.docker.internal:3000/mcp` as the URL, and add an `Authorization: Bearer <token>` header to the MCP Client Tool credential.

> All servers default to port 3000. Use `--port` to assign different ports when running multiple servers.

## Available Tools

### `aml`

| Action | Description |
|--------|-------------|
| `verify-address` | Check if an address is flagged for fraud, sanctions, or other AML risk categories. Params: `address` |
| `screen-transaction` | Screen a transaction and its participants against AML data. Params: `blockchain`, `transactionHash` |
| `get-address-exposure` | Get an address's exposure to risky entities/categories in the AML exposure graph. Params: `blockchain`, `address` |
| `list-address-exposure-paths` | List the paths connecting an address to risky entities in the AML exposure graph. Params: `blockchain`, `address`; optional `rootAddress` (only return routes originating from this flagged root address), `limit` (1-50, default 10), `startingAfter` (cursor — pass back the response's `nextStartingAfter` to page) |

`screen-transaction` supports: ethereum, ethereum-classic, binance-smart-chain, bitcoin, bitcoin-cash, dash, dogecoin, litecoin, arbitrum, polygon, avalanche, optimism, base, zcash, xrp, solana, tezos, kaspa, tron.

`get-address-exposure` and `list-address-exposure-paths` support a narrower set of 13 chains (no exposure graph for arbitrum, avalanche, base, optimism, tezos, or kaspa): ethereum, binance-smart-chain, ethereum-classic, polygon, tron, bitcoin, bitcoin-cash, litecoin, dogecoin, dash, zcash, xrp, solana.

> **Note:** these tools are billed in checks — `verify-address` is 1 check per call, `screen-transaction` is 2 checks per call (every chain), `get-address-exposure` is 1 check per request, and `list-address-exposure-paths` is 0.5 checks per page. The checks actually charged are returned in the `X-Checks-Consumed` response header.

### `kyt`

KYT (Know Your Transaction) checks transfers and withdrawal attempts for AML risk, traces the source of funds behind an address, and manages the rules, alerts, webhook and customer data behind those checks.

| Action | Description | Cost |
|--------|-------------|------|
| `list-risk-categories` | List the risk categories a check can be flagged for | free (0 checks) |
| `check-transfer` | Check an incoming or outgoing transfer for AML risk. Params: `blockchain`, `transactionHash`, `recipient`, `direction`; optional `contract`, `amount`, `customerId`, `withdrawalId` | 2 checks per call |
| `get-transfer` | Read back a previously checked transfer. Params: `referenceId` | free (0 checks) |
| `list-transfers` | List checked transfers; optional `customerId`, `direction`, `blockchain`, `counterpartyAddress`, `alertReferenceId`, `fromTimestamp`, `toTimestamp`, `limit`, `startingAfter` | free (0 checks) |
| `delete-customer-data` | Permanently delete everything stored for a customer. Params: `customerId`. Irreversible | free (0 checks) |
| `get-customer` | Get a customer's aggregated KYT risk profile. Params: `customerId` | free (0 checks) |
| `list-customers` | List customers; optional `riskBand`, `limit`, `startingAfter` | free (0 checks) |
| `get-source-of-funds` | Start a source-of-funds trace for an address. Params: `blockchain`, `address` | 5 checks per call |
| `get-source-of-funds-result` | Poll a source-of-funds trace. Params: `referenceId` | free (0 checks) |
| `list-rules` | List the rules that raise alerts on a matching check; optional `limit`, `startingAfter` | free (0 checks) |
| `create-rule` | Create a rule. Params: `category`, `exposureType`, `direction`, `riskBand`; optional `amountThreshold`, `exposureThreshold`, `isActive` | free (0 checks) |
| `update-rule` | Update an existing rule, including switching it off. Params: `referenceId`; optional `category`, `exposureType`, `direction`, `amountThreshold`, `exposureThreshold`, `riskBand`, `isActive` | free (0 checks) |
| `delete-rule` | Permanently delete a rule. Params: `referenceId`. Irreversible | free (0 checks) |
| `check-withdrawal-attempt` | Check a withdrawal you are about to send for AML risk. Params: `blockchain`, `recipient`, `amount`, `withdrawalId`; optional `contract`, `customerId` | 2 checks per call |
| `get-withdrawal-attempt` | Read back a previously checked withdrawal attempt. Params: `referenceId` | free (0 checks) |
| `list-withdrawal-attempts` | List checked withdrawal attempts; optional `customerId`, `fromTimestamp`, `toTimestamp`, `limit`, `startingAfter` | free (0 checks) |
| `list-alerts` | List alerts raised by rule matches; optional `status`, `riskBand`, `customerId`, `alertType`, `fromTimestamp`, `toTimestamp`, `limit`, `startingAfter` | free (0 checks) |
| `get-alert` | Get a single alert. Params: `referenceId` | free (0 checks) |
| `update-alert` | Change an alert's status. Params: `referenceId`, `status`; optional `comment` | free (0 checks) |
| `create-webhook` | Register the URL that receives KYT alerts. Params: `callbackUrl`; optional `callbackSecretKey`, `isActive` | free (0 checks) |
| `get-webhook` | Get the registered KYT webhook | free (0 checks) |
| `update-webhook` | Update the registered webhook; at least one of `callbackUrl`, `callbackSecretKey`, `isActive` is required | free (0 checks) |
| `delete-webhook` | Permanently delete the registered webhook. Irreversible | free (0 checks) |

`check-transfer`, `check-withdrawal-attempt` and `list-transfers`' `blockchain` filter accept: ethereum, ethereum-classic, binance-smart-chain, bitcoin, bitcoin-cash, dash, dogecoin, litecoin, zcash, xrp, arbitrum, polygon, avalanche, optimism, base, solana, tezos, kaspa, tron.

`get-source-of-funds` accepts a narrower set of 15 chains (no xrp, solana, tezos, or kaspa): ethereum, ethereum-classic, binance-smart-chain, polygon, arbitrum, avalanche, base, optimism, tron, bitcoin, bitcoin-cash, litecoin, dogecoin, dash, zcash.

> **Note:** `check-transfer` and `check-withdrawal-attempt` are each 2 checks per call, and `get-source-of-funds` is 5 checks per call; every other `kyt` action is free. The checks actually charged are returned in the `X-Checks-Consumed` response header.

## AML Host

All `aml` and `kyt` actions call the dedicated AML host, not the Blockchain API host used by other Crypto APIs products:

| Variable | Description | Default |
|----------|-------------|---------|
| `CRYPTOAPIS_AML_BASE_URL` | Base URL of the AML host | `https://aml.cryptoapis.io` |

Set `CRYPTOAPIS_AML_BASE_URL` to point the tools at another AML host (e.g. a proxy or test host). An invalid value — one that doesn't start with `http://`/`https://` (case-insensitively), or does but still fails to parse as a URL (e.g. `https://ho st`), or contains a `?`/`#` anywhere, or contains an `@` (credentials such as `user:password@` are not allowed) — stops the server at start-up with an error naming `CRYPTOAPIS_AML_BASE_URL`. Responses carry `X-Checks-Consumed` (checks charged for the call, may be a decimal such as `0.5`) and `X-Checks-Available` (remaining balance, when known); the tool result JSON surfaces these as `checksConsumed` and `checksAvailable`.

## CLI Arguments

| Argument | Description | Default |
|----------|-------------|---------|
| `--api-key` | Crypto APIs API key | `CRYPTOAPIS_API_KEY` env var |
| `--transport` | Transport type: `stdio` or `http` | `stdio` |
| `--host` | HTTP host (use `0.0.0.0` to accept remote connections — requires an auth token when a startup key is set via `--api-key` or `CRYPTOAPIS_API_KEY`) | `127.0.0.1` |
| `--auth-token` | Bearer token callers must send (`Authorization: Bearer <token>`); prefer the `MCP_AUTH_TOKEN` env var | `MCP_AUTH_TOKEN` env var |
| `--allowed-hosts` | Comma-separated `Host` header allowlist for non-loopback binds | — |
| `--port` | HTTP port | `3000` |
| `--path` | HTTP path | `/mcp` |
| `--stateless` | Enable stateless HTTP mode | `false` |

### HTTP API Key Modes

When using HTTP transport, the server supports two API key modes:

- **With a startup key (`--api-key` or `CRYPTOAPIS_API_KEY`):** The key is used for all requests. `x-api-key` request headers are ignored.
- **Without a startup key (no `--api-key` and no `CRYPTOAPIS_API_KEY`):** Each request must include an `x-api-key` header with a valid Crypto APIs key. This enables hosting a public server where each user provides their own key.

```bash
# Per-request key mode (multi-tenant)
npx @cryptoapis-io/mcp-aml --transport http --port 3000
# Clients send x-api-key header with each request
```

### Exposing the server beyond localhost

HTTP mode listens on `127.0.0.1` by default, so only processes on the same machine can reach it.
To accept connections from other machines or containers, bind explicitly and protect the port:

```bash
# Startup-key mode: callers must present the token (the server refuses to start without one)
export MCP_AUTH_TOKEN=$(openssl rand -hex 32)
npx @cryptoapis-io/mcp-aml --transport http --host 0.0.0.0 --port 3000 --api-key YOUR_API_KEY \
  --allowed-hosts mcp.internal.example
# Clients send: Authorization: Bearer $MCP_AUTH_TOKEN

# Per-request key mode: no startup key, every request must carry the caller's own x-api-key
npx @cryptoapis-io/mcp-aml --transport http --host 0.0.0.0 --port 3000
```

`--allowed-hosts` restricts the `Host` header (DNS rebinding protection) when not bound to loopback. Prefer `MCP_AUTH_TOKEN` over `--auth-token`: command-line arguments are visible in the process list.

> Stdio transport always requires an API key at startup.

## Important: API Key Required

> **Warning:** Making requests without a valid API key — or with an incorrect one — may result in your IP being banned from the Crypto APIs ecosystem. Always ensure a valid API key is configured before starting the server, or sent with every request in HTTP per-request mode.

## Remote MCP Server

Crypto APIs provides an official remote MCP server with all tools available via HTTP Streamable transport at [https://ai.cryptoapis.io/mcp](https://ai.cryptoapis.io/mcp). Pass your API key via the `x-api-key` header — no installation required.

## License

MIT
