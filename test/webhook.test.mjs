import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { test } from 'node:test';
import { parseWebhookEvent, verifyWebhookSignature } from '../dist/index.js';

test('verifies webhook signatures', async () => {
  const payload = JSON.stringify({ id: 'evt_123', type: 'report.completed', data: { report_id: 'rpt_123' } });
  const timestamp = '1700000000';
  const secret = 'whsec_test';
  const signature = createHmac('sha256', secret).update(`${timestamp}.${payload}`).digest('hex');

  const ok = await verifyWebhookSignature(
    payload,
    {
      'WWS-Webhook-Timestamp': timestamp,
      'WWS-Webhook-Signature': `v1=${signature}`,
    },
    secret,
    { now: 1700000001 }
  );

  assert.equal(ok, true);
  assert.equal(parseWebhookEvent(payload).type, 'report.completed');
});

test('rejects stale webhook signatures', async () => {
  const payload = '{}';
  const timestamp = '1700000000';
  const secret = 'whsec_test';
  const signature = createHmac('sha256', secret).update(`${timestamp}.${payload}`).digest('hex');

  const ok = await verifyWebhookSignature(
    payload,
    {
      'WWS-Webhook-Timestamp': timestamp,
      'WWS-Webhook-Signature': `v1=${signature}`,
    },
    secret,
    { now: 1700001000 }
  );

  assert.equal(ok, false);
});
