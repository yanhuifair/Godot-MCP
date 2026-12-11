// Copyright (c) 2026 FairYan
// SPDX-License-Identifier: AGPL-3.0-or-later
// ============================================================
// HTTP transport interop — judged by the *official* MCP SDK clients
// ============================================================
// Regression for v1.13.4 and earlier: the SSE POST handler required an
// `mcp-session-id` header. Our hand-written probe sent one, so the endpoint
// looked healthy — but the SDK's SSEClientTransport never sends that header:
// it POSTs to the endpoint URL from the SSE event, i.e. `/sse?sessionId=…`.
// Every standards-compliant SSE client therefore got
// 400 {"error":"Missing Mcp-Session-Id header"}. Only a real client can prove
// this, so the test uses the very transports shipping in the SDK.

import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { createMcpExpressApp } from '@modelcontextprotocol/sdk/server/express.js';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { SSEClientTransport } from '@modelcontextprotocol/sdk/client/sse.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';

let server: Server;
let base: string;

beforeAll(async () => {
  const { setupSseEndpoint, setupStreamableHttpEndpoint } = await import('../src/transports/http-server.js');
  const app = createMcpExpressApp({ host: '127.0.0.1' });
  setupStreamableHttpEndpoint(app);
  setupSseEndpoint(app);
  await new Promise<void>((resolve, reject) => {
    server = app.listen(0, '127.0.0.1', () => resolve());
    server.once('error', reject);
  });
  const { port } = server.address() as AddressInfo;
  base = `http://127.0.0.1:${port}`;
}, 30_000);

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

describe('SSE endpoint', () => {
  it('accepts the official SSE client (session id from ?sessionId=, not a header)', async () => {
    const client = new Client({ name: 'sse-interop', version: '1.0.0' });
    const transport = new SSEClientTransport(new URL(`${base}/sse`));
    try {
      await client.connect(transport);
      const { tools } = await client.listTools();
      expect(tools.length).toBeGreaterThan(300);
      expect(tools.map((t) => t.name)).toContain('read_scene');

      const result = await client.callTool({ name: 'list_scenes', arguments: { recursive: false } });
      expect(result.isError).toBeFalsy();
    } finally {
      await client.close();
    }
  }, 30_000);
});

describe('Streamable HTTP endpoint', () => {
  it('accepts the official streamable client and serves tools', async () => {
    const client = new Client({ name: 'http-interop', version: '1.0.0' });
    const transport = new StreamableHTTPClientTransport(new URL(`${base}/mcp`));
    try {
      await client.connect(transport);
      const { tools } = await client.listTools();
      expect(tools.length).toBeGreaterThan(300);

      const result = await client.callTool({ name: 'get_status', arguments: {} });
      expect(result.isError).toBeFalsy();
    } finally {
      await client.close();
    }
  }, 30_000);
});
