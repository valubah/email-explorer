const express = require('express');
const cors = require('cors');
const nodemailer = require('nodemailer');
const dns = require('dns');
const net = require('net');
const https = require('https');
const { promisify } = require('util');
const multer = require('multer');

const app = express();
const PORT = process.env.PORT || 5000;
const resolveMx = promisify(dns.resolveMx);

app.use(cors());
app.use(express.json({ limit: '50mb' }));
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 50 * 1024 * 1024 } });

// ─────────────────────────────────────────────
// Rate limiter: per-domain cooldown (500ms)
// ─────────────────────────────────────────────
const domainLastChecked = new Map();
function waitForDomain(domain) {
  return new Promise(resolve => {
    const last = domainLastChecked.get(domain) || 0;
    const now = Date.now();
    const wait = Math.max(0, last + 500 - now);
    domainLastChecked.set(domain, now + wait);
    setTimeout(resolve, wait);
  });
}

// ─────────────────────────────────────────────
// Helper: HTTPS GET as Promise
// ─────────────────────────────────────────────
function httpsGet(url) {
  return new Promise((resolve, reject) => {
    https.get(url, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try { resolve(JSON.parse(data)); } catch (e) { reject(new Error('Invalid JSON')); }
      });
    }).on('error', reject);
  });
}

// ─────────────────────────────────────────────
// External API verification (AbstractAPI, ZeroBounce, etc)
// ─────────────────────────────────────────────
async function verifyViaExternalAPI(email, apiConfig) {
  const { provider, apiKey } = apiConfig;

  if (provider === 'abstractapi') {
    const url = `https://emailreputation.abstractapi.com/v1/?api_key=${apiKey}&email=${encodeURIComponent(email)}`;
    const data = await httpsGet(url);
    console.log('[AbstractAPI] Response for', email, ':', JSON.stringify(data));

    // Handle API error responses
    if (data.error) {
      throw new Error(`AbstractAPI error: ${data.error.message || JSON.stringify(data.error)}`);
    }

    // Email Reputation API field paths:
    // data.email_deliverability.status: "deliverable" | "undeliverable" | "risky" | "unknown"
    // data.email_deliverability.is_format_valid: boolean
    // data.email_deliverability.is_smtp_valid: boolean
    // data.email_deliverability.is_mx_valid: boolean
    // data.email_quality.score: number (0-1)

    const deliverability = data.email_deliverability || {};
    const quality = data.email_quality || {};
    const risk = data.email_risk || {};

    const status = (deliverability.status || 'unknown').toLowerCase();
    const deliverable = status === 'deliverable';
    const undeliverable = status === 'undeliverable';

    return {
      valid: deliverable ? true : undeliverable ? false : null,
      status: deliverable ? 'valid' : undeliverable ? 'invalid' : 'unverifiable',
      reason: deliverable
        ? `Mailbox confirmed (risk: ${risk.address_risk_status || 'low'}, score: ${quality.score || '?'})`
        : undeliverable
          ? `Mailbox does not exist (SMTP rejected)`
          : `Deliverability unknown (${status})`,
      checks: {
        syntax: deliverability.is_format_valid ?? true,
        mx: deliverability.is_mx_valid ?? true,
        smtp: deliverable ? true : undeliverable ? false : deliverability.is_smtp_valid ?? null,
      },
      detail: `AbstractAPI: ${status.toUpperCase()} | Score: ${quality.score} | SMTP: ${deliverability.is_smtp_valid} | Disposable: ${quality.is_disposable} | Risk: ${risk.address_risk_status}`
    };
  }

  if (provider === 'zerobounce') {
    const url = `https://api.zerobounce.net/v2/validate?api_key=${apiKey}&email=${encodeURIComponent(email)}`;
    const data = await httpsGet(url);
    // data.status: "valid" | "invalid" | "catch-all" | "unknown" | "spamtrap" | "abuse" | "do_not_mail"
    const deliverable = data.status === 'valid';
    const undeliverable = ['invalid', 'spamtrap', 'abuse', 'do_not_mail'].includes(data.status);
    return {
      valid: deliverable ? true : undeliverable ? false : null,
      status: deliverable ? 'valid' : undeliverable ? 'invalid' : 'unverifiable',
      reason: deliverable
        ? `Valid mailbox (${data.sub_status || 'confirmed'})`
        : `${data.status}: ${data.sub_status || data.error || 'rejected'}`,
      checks: { syntax: true, mx: true, smtp: deliverable ? true : undeliverable ? false : null },
      detail: `ZeroBounce: ${data.status} / ${data.sub_status}`
    };
  }

  throw new Error(`Unknown provider: ${provider}`);
}

// ─────────────────────────────────────────────
// Direct TCP SMTP Handshake (port 25, no email sent)
// ─────────────────────────────────────────────
function smtpHandshake(email, mxHost, timeoutMs = 8000) {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    let stage = 0;
    let timedOut = false;

    const done = (valid, detail) => {
      if (!socket.destroyed) socket.destroy();
      resolve({ valid, detail });
    };

    const timer = setTimeout(() => {
      timedOut = true;
      done(null, 'timeout');
    }, timeoutMs);

    socket.connect(25, mxHost, () => { });

    socket.on('data', (data) => {
      const msg = data.toString();
      if (stage === 0 && msg.startsWith('2')) {
        stage = 1;
        socket.write('EHLO emailexplorer.local\r\n');
      } else if (stage === 1 && (msg.includes('250') || msg.includes('220'))) {
        stage = 2;
        socket.write('MAIL FROM:<verify@emailexplorer.local>\r\n');
      } else if (stage === 2 && msg.startsWith('250')) {
        stage = 3;
        socket.write(`RCPT TO:<${email}>\r\n`);
      } else if (stage === 3) {
        clearTimeout(timer);
        if (msg.startsWith('250') || msg.startsWith('251')) done(true, msg.trim());
        else if (msg.startsWith('5')) done(false, msg.trim());
        else done(null, msg.trim());
      }
    });

    socket.on('error', (err) => { clearTimeout(timer); if (!timedOut) done(null, `connection_error: ${err.message}`); });
    socket.on('close', () => { clearTimeout(timer); });
  });
}

// ─────────────────────────────────────────────
// Full single-email validation
// ─────────────────────────────────────────────
async function validateEmail(email, apiConfig) {
  // 1. Syntax
  const syntaxOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  if (!syntaxOk) return { valid: false, status: 'invalid', reason: 'Invalid syntax', checks: { syntax: false, mx: false, smtp: null } };

  const domain = email.split('@')[1].toLowerCase();

  // 2. MX lookup
  let mxRecords;
  try {
    mxRecords = await resolveMx(domain);
    mxRecords.sort((a, b) => a.priority - b.priority);
  } catch (e) {
    return { valid: false, status: 'invalid', reason: 'No MX records — domain cannot receive email', checks: { syntax: true, mx: false, smtp: null } };
  }

  if (!mxRecords || mxRecords.length === 0) {
    return { valid: false, status: 'invalid', reason: 'No MX records found', checks: { syntax: true, mx: false, smtp: null } };
  }

  // 3a. If external API configured, use it
  if (apiConfig && apiConfig.apiKey && apiConfig.provider) {
    try {
      return await verifyViaExternalAPI(email, apiConfig);
    } catch (e) {
      console.error('External API error:', e.message, '— falling back to TCP SMTP');
    }
  }

  // 3b. Fallback: Direct TCP SMTP handshake
  await waitForDomain(domain);
  const mxHost = mxRecords[0].exchange;
  const smtp = await smtpHandshake(email, mxHost);

  if (smtp.valid === true) return { valid: true, status: 'valid', reason: 'Mailbox confirmed by SMTP', checks: { syntax: true, mx: true, smtp: true }, detail: smtp.detail };
  if (smtp.valid === false) return { valid: false, status: 'invalid', reason: 'Mailbox does not exist (rejected by mail server)', checks: { syntax: true, mx: true, smtp: false }, detail: smtp.detail };
  return { valid: null, status: 'unverifiable', reason: `Domain valid but SMTP blocked (${smtp.detail})`, checks: { syntax: true, mx: true, smtp: null } };
}

// ─────────────────────────────────────────────
// POST /api/validate — Single email
// Body: { email, apiConfig: { provider, apiKey } }
// ─────────────────────────────────────────────
app.post('/api/validate', async (req, res) => {
  const { email, apiConfig } = req.body;
  if (!email) return res.json({ valid: false, reason: 'Email is required' });
  try {
    const result = await validateEmail(email.trim().toLowerCase(), apiConfig);
    res.json(result);
  } catch (error) {
    console.error('Validate error:', error);
    res.json({ valid: false, status: 'error', reason: 'Internal validation error' });
  }
});

// ─────────────────────────────────────────────
// Bulk SSE helper
// ─────────────────────────────────────────────
async function runBulk(emails, apiConfig, res) {
  const send = (data) => res.write(`data: ${JSON.stringify(data)}\n\n`);
  const total = emails.length;
  const valid = [], invalid = [], unverifiable = [];
  const BATCH_SIZE = 10;

  for (let i = 0; i < total; i += BATCH_SIZE) {
    const batch = emails.slice(i, i + BATCH_SIZE);
    const batchResults = await Promise.all(
      batch.map(email => validateEmail(email.trim().toLowerCase(), apiConfig).catch(() => ({ valid: false, status: 'error', reason: 'Error' })))
    );
    batchResults.forEach((r, idx) => {
      const email = batch[idx];
      const item = { email, ...r };
      if (r.status === 'valid') valid.push(item);
      else if (r.status === 'invalid') invalid.push(item);
      else unverifiable.push(item);
      send({ type: 'progress', done: i + idx + 1, total, item });
    });
    if (i + BATCH_SIZE < total) await new Promise(r => setTimeout(r, 200));
  }

  send({ type: 'done', valid, invalid, unverifiable, total });
  res.end();
}

// ─────────────────────────────────────────────
// POST /api/validate-bulk — Bulk from JSON array
// ─────────────────────────────────────────────
app.post('/api/validate-bulk', async (req, res) => {
  const { emails, apiConfig } = req.body;
  if (!emails || !Array.isArray(emails)) return res.status(400).json({ error: 'emails array required' });
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();
  await runBulk(emails, apiConfig, res);
});

// ─────────────────────────────────────────────
// POST /api/validate-bulk-file — File upload
// ─────────────────────────────────────────────
app.post('/api/validate-bulk-file', upload.single('file'), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No file uploaded' });

  const text = req.file.buffer.toString('utf8');
  const emailRegex = /[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}/g;
  const matches = text.match(emailRegex) || [];
  const unique = [...new Set(matches.map(e => e.toLowerCase()))].filter(Boolean);

  if (unique.length === 0) return res.status(400).json({ error: 'No valid emails found in file' });

  let apiConfig = null;
  try { apiConfig = req.body.apiConfig ? JSON.parse(req.body.apiConfig) : null; } catch (e) { }

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  await runBulk(unique, apiConfig, res);
});

// ─────────────────────────────────────────────
// POST /api/send — Broadcast emails
// ─────────────────────────────────────────────
app.post('/api/send', async (req, res) => {
  const { smtpConfig, recipients, subject, content } = req.body;
  if (!smtpConfig || !recipients || recipients.length === 0) {
    return res.status(400).json({ success: false, message: 'Missing configuration or recipients' });
  }
  const transport = nodemailer.createTransport({
    host: smtpConfig.host,
    port: smtpConfig.port,
    secure: smtpConfig.port === 465,
    auth: {
      user: smtpConfig.user,
      pass: smtpConfig.pass.replace(/\s+/g, ''),
    },
  });
  const results = { success: 0, failed: 0, errors: [] };
  for (const recipient of recipients) {
    try {
      await transport.sendMail({
        from: `"${smtpConfig.fromName || 'Broadcaster'}" <${smtpConfig.user}>`,
        to: recipient,
        subject,
        html: content,
      });
      results.success++;
    } catch (err) {
      results.failed++;
      results.errors.push({ email: recipient, error: err.message });
    }
  }
  res.json({ message: 'Broadcast complete', results });
});

app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
