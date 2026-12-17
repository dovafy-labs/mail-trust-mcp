# mail-trust-mcp

Official Model Context Protocol (MCP) server for **MailTrust** (`https://mailtrust.dovafy.com`) by **Dovafy Labs**.

Gives Claude Desktop, Cursor, Windsurf, and autonomous AI SDR / RevOps agents deterministic email deliverability, recursive RFC 7208 SPF `10-lookup` auditing, 16-suite Proofpoint/Mimecast Secure Email Gateway (SEG) fingerprinting, dual-source threat intelligence, and official RDAP domain-age anti-fraud tools.

## Tools Included

- `mailtrust_sample` (Free, zero credentials required): Inspect a live cached enterprise domain security report.
- `mailtrust_domain_audit`: Full recursive SPF `10-lookup` trace, MX/SEG firewall fingerprint, DMARC rollout & SPF subdomain split plans, DKIM key strength, MTA-STS/BIMI VMC, and official RDAP age.
- `mailtrust_email_check`: Dual verdict (`signupVerdict` & `coldEmailVerdict`), disposable domain + burner MX detection, typo correction (`suggestedEmail`), threat intel, SEG firewall, and `<30d` newly-registered fraud warning.
- `mailtrust_batch_clean`: Clean up to 100 emails or domains in one request with automatic shared-domain DNS/RDAP deduplication.

## Quick Start 1 — Remote Streamable HTTP MCP (Live Today, Zero Install)

Grab a free API key (100 calls/month) at [RapidAPI](https://rapidapi.com/musicton/api/mailtrust-email-deliverability-domain-security), then add this to Cursor / Claude / MCP client config:

```json
{
  "mcpServers": {
    "mailtrust": {
      "url": "https://mailtrust.dovafy.com/mcp",
      "headers": {
        "X-RapidAPI-Key": "YOUR_RAPIDAPI_KEY"
      }
    }
  }
}
```

*(You can omit `headers` to test the free `mailtrust_sample` tool immediately.)*

## Quick Start 2 — Local STDIO MCP (`npx`)

```json
{
  "mcpServers": {
    "mailtrust": {
      "command": "npx",
      "args": ["-y", "mail-trust-mcp"],
      "env": {
        "MAILTRUST_RAPIDAPI_KEY": "YOUR_RAPIDAPI_KEY"
      }
    }
  }
}
```

### Supported Environment Variables (STDIO Wrapper)

- `MAILTRUST_RAPIDAPI_KEY` (or `RAPIDAPI_KEY`): RapidAPI subscription key for live audits.
- `MAILTRUST_BASE_URL`: Optional custom origin override (default `https://mailtrust.dovafy.com`).
- `MAILTRUST_RAPIDAPI_HOST`: Optional RapidAPI gateway override.

## License

MIT
