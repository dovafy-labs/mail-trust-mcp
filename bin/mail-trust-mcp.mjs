#!/usr/bin/env node
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';
import { callMailTrustApi, validateToolArguments } from '../src/client.mjs';

const SERVER_INSTRUCTIONS =
  'Deterministic enterprise email deliverability, recursive SPF 10-lookup audit, DMARC/DKIM/MTA-STS/BIMI compliance, Secure Email Gateway (SEG) firewall fingerprinting, and official RDAP domain-age anti-fraud tools. ' +
  'Start with mailtrust_sample (free, no credentials required) to inspect a live enterprise audit report. ' +
  'Set MAILTRUST_RAPIDAPI_KEY (or RAPIDAPI_KEY) to run mailtrust_domain_audit, mailtrust_email_check, and mailtrust_batch_clean across any domain or prospect list.';

const server = new Server(
  { name: 'mail-trust-mcp', version: '1.0.0' },
  {
    capabilities: { tools: {} },
    instructions: SERVER_INSTRUCTIONS,
  },
);

const TOOLS = [
  {
    name: 'mailtrust_sample',
    title: 'Free Live Domain Security Sample',
    description:
      'Fetch a free cached live enterprise email deliverability and DNS security audit report (stripe.com + SEG and newly-registered fraud highlights). Requires no API key.',
    inputSchema: {
      $schema: 'http://json-schema.org/draft-07/schema#',
      type: 'object',
      properties: {},
      additionalProperties: false,
    },
    annotations: {
      title: 'Free Live Domain Security Sample',
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
  },
  {
    name: 'mailtrust_domain_audit',
    title: 'Full Enterprise Domain Deliverability & DNS Audit',
    description:
      'Audit any domain for MX & enterprise anti-spam gateway (Proofpoint, Mimecast, Barracuda, IronPort) fingerprints, recursive RFC 7208 SPF 10-lookup PermErrors, DMARC/DKIM/MTA-STS/BIMI compliance, and official RDAP domain age.',
    inputSchema: {
      $schema: 'http://json-schema.org/draft-07/schema#',
      type: 'object',
      required: ['domain'],
      properties: {
        domain: {
          type: 'string',
          minLength: 3,
          maxLength: 253,
          description: 'Bare domain name to audit (e.g. stripe.com).',
        },
        dkimSelectors: {
          type: 'array',
          items: { type: 'string', minLength: 1, maxLength: 63 },
          maxItems: 16,
          description: 'Optional custom DKIM selector names to probe.',
        },
      },
      additionalProperties: false,
    },
    annotations: {
      title: 'Full Enterprise Domain Deliverability & DNS Audit',
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
  },
  {
    name: 'mailtrust_email_check',
    title: 'Dual-Verdict Email Anti-Fraud & Cold Outreach Check',
    description:
      'Evaluate an email address for SaaS signup anti-fraud (ALLOW | CHALLENGE | BLOCK) and B2B cold email safety (SAFE_TO_SEND | CAUTION_SEG_GATEWAY | CAUTION_ROLE_OR_FREEMAIL | DO_NOT_SEND).',
    inputSchema: {
      $schema: 'http://json-schema.org/draft-07/schema#',
      type: 'object',
      required: ['email'],
      properties: {
        email: {
          type: 'string',
          minLength: 5,
          maxLength: 254,
          description: 'Email address to inspect (e.g. cto@stripe.com).',
        },
      },
      additionalProperties: false,
    },
    annotations: {
      title: 'Dual-Verdict Email Anti-Fraud & Cold Outreach Check',
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
  },
  {
    name: 'mailtrust_batch_clean',
    title: 'Deduplicated B2B Lead & Domain Batch Cleaner',
    description:
      'Clean up to 100 emails or domains in one request with automatic shared-domain DNS/RDAP deduplication.',
    inputSchema: {
      $schema: 'http://json-schema.org/draft-07/schema#',
      type: 'object',
      required: ['items'],
      properties: {
        items: {
          type: 'array',
          minItems: 1,
          maxItems: 100,
          items: { type: 'string', minLength: 3, maxLength: 254 },
          description: 'Array of 1 to 100 email addresses or domain names.',
        },
        mode: {
          type: 'string',
          enum: ['auto', 'email', 'domain'],
          default: 'auto',
          description: 'Input parsing mode (default auto).',
        },
      },
      additionalProperties: false,
    },
    annotations: {
      title: 'Deduplicated B2B Lead & Domain Batch Cleaner',
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
  },
];

server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools: TOOLS }));

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args = {} } = request.params;
  const known = TOOLS.some((t) => t.name === name);
  if (!known) {
    return {
      isError: true,
      content: [
        {
          type: 'text',
          text: JSON.stringify({
            error: 'UNKNOWN_TOOL',
            message: `Unknown tool '${name}'.`,
          }),
        },
      ],
    };
  }

  const validation = validateToolArguments(name, args);
  if (!validation.ok) {
    return {
      isError: true,
      content: [
        {
          type: 'text',
          text: JSON.stringify(
            {
              error: 'INVALID_PARAMETERS',
              message:
                'Client-side parameter validation failed. No API credits were consumed.',
              details: validation.details,
            },
            null,
            2,
          ),
        },
      ],
    };
  }

  const result = await callMailTrustApi(name, args);
  const payload = result.ok ? result.data : result;
  return {
    isError: !result.ok,
    content: [{ type: 'text', text: JSON.stringify(payload, null, 2) }],
    ...(result.ok && payload && typeof payload === 'object'
      ? { structuredContent: payload }
      : {}),
  };
});

const transport = new StdioServerTransport();
await server.connect(transport);
