# WWSrapport TypeScript client

Official TypeScript SDK for the WWSrapport API.

```bash
pnpm add @wwsrapport/client
```

```ts
import { WwsrapportClient } from '@wwsrapport/client';

const client = new WwsrapportClient({
  apiKey: process.env.WWSRAPPORT_API_KEY!,
});

const report = await client.reports.create(
  {
    address: {
      postcode: '3905RB',
      house_number: '4',
      city: 'Veenendaal',
    },
    customer_reference: 'demo-001',
  },
  'demo-001'
);

console.log(report.id, report.status);
```

## Webhooks

```ts
import { verifyWebhookSignature, parseWebhookEvent } from '@wwsrapport/client';

const rawBody = await request.text();
const isValid = await verifyWebhookSignature(rawBody, request.headers, process.env.WWSRAPPORT_WEBHOOK_SECRET!);

if (!isValid) {
  throw new Error('Invalid webhook signature');
}

const event = parseWebhookEvent(rawBody);
console.log(event.type, event.data);
```

The verifier expects the WWSrapport headers:

- `WWS-Webhook-Timestamp`
- `WWS-Webhook-Signature`

The signature format is `v1=<hex-hmac-sha256>`, signed over:

```text
{timestamp}.{raw_body}
```

## Development

```bash
pnpm install
pnpm test
```
