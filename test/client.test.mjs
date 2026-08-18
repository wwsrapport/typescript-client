import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ValidationError, WEBHOOK_EVENTS, WwsrapportClient, parseWebhookEvent } from '../dist/index.js';

test('derives BAG reference through registry API and exports every webhook event', async () => {
  let captured;
  const client = new WwsrapportClient({ apiKey: 'test_key', baseUrl: 'https://api.example.test/v1', fetch: async (url, init) => {
    captured = { url, init };
    return new Response(JSON.stringify({ data: { bagReference: 'reference' } }), { status: 200 });
  }});
  await client.registry.deriveBagReference('0123456789012345');
  assert.equal(captured.url, 'https://api.example.test/v1/registry/bag-reference');
  assert.equal(WEBHOOK_EVENTS.length, 27);
});

test('creates report with authorization and idempotency headers', async () => {
  let captured;
  const client = new WwsrapportClient({
    apiKey: 'test_key',
    baseUrl: 'https://api.example.test/v1',
    fetch: async (url, init) => {
      captured = { url, init };
      return new Response(JSON.stringify({ id: 'rpt_123', status: 'queued' }), {
        status: 201,
        headers: { 'Content-Type': 'application/json', 'X-Request-Id': 'req_123' },
      });
    },
  });

  const report = await client.reports.create(
    {
      address: { postcode: '3905RB', house_number: '4' },
      customer_reference: 'order-1',
    },
    'order-1'
  );

  assert.equal(report.id, 'rpt_123');
  assert.equal(captured.url, 'https://api.example.test/v1/reports');
  assert.equal(captured.init.method, 'POST');
  assert.equal(captured.init.headers.Authorization, 'Bearer test_key');
  assert.equal(captured.init.headers['Idempotency-Key'], 'order-1');
  assert.match(captured.init.body, /3905RB/);
});

test('maps validation errors', async () => {
  const client = new WwsrapportClient({
    apiKey: 'test_key',
    baseUrl: 'https://api.example.test/v1',
    fetch: async () => new Response(JSON.stringify({ title: 'Invalid input', errors: { postcode: ['Required'] } }), { status: 422 }),
  });

  await assert.rejects(() => client.reports.validate({}), ValidationError);
});

test('downloads a document as ArrayBuffer', async () => {
  const client = new WwsrapportClient({
    apiKey: 'test_key',
    baseUrl: 'https://api.example.test/v1',
    fetch: async () => new Response(new Uint8Array([1, 2, 3]), { status: 200 }),
  });

  const bytes = await client.documents.downloadWwsReport('rpt_123');
  assert.equal(bytes.byteLength, 3);
});

test('exports API helpers from the package entrypoint', () => {
  assert.equal(typeof WwsrapportClient, 'function');
  assert.equal(typeof parseWebhookEvent, 'function');
});

test('OAuth client credentials are cached and public-sector context is sent separately', async () => {
  const calls = [];
  const client = new WwsrapportClient({
    oauth: { clientId: 'municipality-client', clientSecret: 'secret', scopes: ['reports:read'] },
    baseUrl: 'https://api.example.test/v1',
    requestContext: {
      municipalityCode: 'GM0345', purposeCode: 'huurprijs-toezicht',
      caseReference: 'ZAAK-1', clientReference: 'zaaksysteem',
    },
    fetch: async (url, init) => {
      calls.push({ url, init });
      if (String(url).endsWith('/oauth/token')) {
        return new Response(JSON.stringify({ access_token: 'oauth-token', expires_in: 300 }), { status: 200 });
      }
      return new Response(JSON.stringify({ data: [] }), { status: 200 });
    },
  });

  await client.reports.list();
  await client.reports.list();

  assert.equal(calls.length, 3);
  assert.equal(calls[0].url, 'https://api.example.test/oauth/token');
  assert.equal(calls[0].init.headers.Authorization, `Basic ${Buffer.from('municipality-client:secret').toString('base64')}`);
  assert.equal(calls[1].init.headers.Authorization, 'Bearer oauth-token');
  assert.equal(calls[1].init.headers['X-WWS-Municipality-Code'], 'GM0345');
  assert.equal(calls[1].init.headers['X-WWS-Purpose-Code'], 'huurprijs-toezicht');
  assert.equal(calls[1].init.headers['X-WWS-Case-Reference'], 'ZAAK-1');
  assert.equal(calls[1].init.headers['X-WWS-Client-Reference'], 'zaaksysteem');
});

test('public-sector resources use the versioned contract paths and stable idempotency keys', async () => {
  const calls = [];
  const client = new WwsrapportClient({
    apiKey: 'test_key', baseUrl: 'https://api.example.test/v1',
    fetch: async (url, init) => {
      calls.push({ url, init });
      return new Response(JSON.stringify({ data: { id: 'example' } }), { status: 200 });
    },
  });

  await client.batches.create({ type: 'address_check', externalReference: 'batch-1', items: [] }, 'batch-key');
  await client.batches.retry('bat_1', 'retry-key');
  await client.reports.submitHumanReview('rpt_1', {
    status: 'approved', reviewedByReference: 'reviewer-1', outcome: 'accepted_after_manual_check',
  }, 'review-key');
  await client.tenantLifecycle.requestExport('export-key');

  assert.deepEqual(calls.map(call => new URL(call.url).pathname), [
    '/v1/batches', '/v1/batches/bat_1/retry', '/v1/reports/rpt_1/human-review', '/v1/exports',
  ]);
  assert.equal(calls[0].init.headers['Idempotency-Key'], 'batch-key');
  assert.equal(calls[2].init.headers['Idempotency-Key'], 'review-key');
  assert.equal(calls[3].init.headers['Idempotency-Key'], 'export-key');
});
