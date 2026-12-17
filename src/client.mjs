const DEFAULT_BASE_URL = 'https://mailtrust.dovafy.com';
const DEFAULT_RAPIDAPI_HOST =
  'mailtrust-email-deliverability-domain-security.p.rapidapi.com';

export function validateToolArguments(toolName, args = {}) {
  if (args === null || typeof args !== 'object' || Array.isArray(args)) {
    return { ok: false, details: ['Tool arguments must be a JSON object.'] };
  }

  const details = [];

  if (toolName === 'mailtrust_sample') {
    return { ok: true, details: [] };
  }

  if (toolName === 'mailtrust_domain_audit') {
    const domain =
      args.domain === undefined || args.domain === null
        ? ''
        : String(args.domain).trim();
    if (!domain || !domain.includes('.') || domain.includes('@') || domain.includes('/')) {
      details.push(
        "Parameter 'domain' must be a valid bare hostname (e.g. 'stripe.com').",
      );
    }
    if (args.dkimSelectors !== undefined) {
      if (!Array.isArray(args.dkimSelectors) || args.dkimSelectors.length > 16) {
        details.push(
          "Optional 'dkimSelectors' must be an array of at most 16 selector strings.",
        );
      }
    }
  } else if (toolName === 'mailtrust_email_check') {
    const email =
      args.email === undefined || args.email === null
        ? ''
        : String(args.email).trim();
    const at = email.indexOf('@');
    if (!email || at <= 0 || at !== email.lastIndexOf('@') || !email.slice(at + 1).includes('.')) {
      details.push(
        "Parameter 'email' must be a valid email address (e.g. 'cto@stripe.com').",
      );
    }
  } else if (toolName === 'mailtrust_batch_clean') {
    if (
      !Array.isArray(args.items) ||
      args.items.length === 0 ||
      args.items.length > 100 ||
      args.items.some((x) => typeof x !== 'string' || !x.trim())
    ) {
      details.push(
        "Parameter 'items' must be an array of 1 to 100 non-empty email or domain strings.",
      );
    }
    if (
      args.mode !== undefined &&
      !['auto', 'email', 'domain'].includes(String(args.mode))
    ) {
      details.push("Optional 'mode' must be 'auto', 'email', or 'domain'.");
    }
  } else {
    details.push(`Unknown tool '${toolName}'.`);
  }

  return details.length === 0
    ? { ok: true, details: [] }
    : { ok: false, details };
}

export async function callMailTrustApi(toolName, args = {}) {
  const rapidKey = (
    process.env.MAILTRUST_RAPIDAPI_KEY ||
    process.env.RAPIDAPI_KEY ||
    ''
  ).trim();
  const rapidHost = (
    process.env.MAILTRUST_RAPIDAPI_HOST ||
    (rapidKey ? DEFAULT_RAPIDAPI_HOST : '')
  ).trim();
  const explicitBase = (process.env.MAILTRUST_BASE_URL || '')
    .trim()
    .replace(/\/+$/, '');

  const useRapidGateway = Boolean(
    rapidKey &&
      rapidHost &&
      toolName !== 'mailtrust_sample' &&
      (!explicitBase || explicitBase === DEFAULT_BASE_URL),
  );

  const baseUrl = (
    useRapidGateway ? `https://${rapidHost}` : explicitBase || DEFAULT_BASE_URL
  ).replace(/\/+$/, '');

  const headers = {
    accept: 'application/json',
    'user-agent': 'mail-trust-mcp/1.0.0',
  };

  if (rapidKey && useRapidGateway) {
    headers['X-RapidAPI-Key'] = rapidKey;
    headers['X-RapidAPI-Host'] = rapidHost;
  }
  if (process.env.MAILTRUST_PAYMENT_SIGNATURE) {
    headers['PAYMENT-SIGNATURE'] = process.env.MAILTRUST_PAYMENT_SIGNATURE;
  }

  let url;
  let method = 'GET';
  let body;

  if (toolName === 'mailtrust_sample') {
    url = new URL(`${baseUrl}/v1/sample`);
  } else if (toolName === 'mailtrust_domain_audit') {
    url = new URL(`${baseUrl}/v1/domain/audit`);
    url.searchParams.set('domain', String(args.domain).trim());
    if (Array.isArray(args.dkimSelectors) && args.dkimSelectors.length > 0) {
      url.searchParams.set(
        'dkimSelectors',
        args.dkimSelectors.map((s) => String(s).trim()).filter(Boolean).join(','),
      );
    }
  } else if (toolName === 'mailtrust_email_check') {
    url = new URL(`${baseUrl}/v1/email/check`);
    url.searchParams.set('email', String(args.email).trim());
  } else {
    method = 'POST';
    url = new URL(`${baseUrl}/v1/batch/clean`);
    headers['content-type'] = 'application/json';
    body = JSON.stringify({
      items: args.items,
      mode: args.mode || 'auto',
    });
  }

  try {
    const res = await fetch(url, {
      method,
      headers,
      body,
      signal: AbortSignal.timeout(25_000),
    });
    const text = await res.text();
    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = { raw: text };
    }
    return {
      status: res.status,
      ok: res.ok,
      paymentRequiredHeader: res.headers.get('PAYMENT-REQUIRED'),
      data: parsed,
    };
  } catch (err) {
    return {
      status: 0,
      ok: false,
      paymentRequiredHeader: null,
      data: {
        error: 'NETWORK_ERROR',
        message:
          err instanceof Error ? err.message : 'Failed to reach MailTrust API',
      },
    };
  }
}
