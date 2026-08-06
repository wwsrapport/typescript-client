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
