import { createHmac, timingSafeEqual } from 'node:crypto';

export type JsonObject = Record<string, unknown>;
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

export interface WwsrapportClientOptions {
  apiKey: string;
  baseUrl?: string;
  fetch?: FetchLike;
}

export interface AddressInput {
  postcode: string;
  house_number: string;
  house_number_addition?: string | null;
  street?: string | null;
  city?: string | null;
  country?: string | null;
}

export interface ReportCreateInput {
  address: AddressInput;
  customer_reference?: string | null;
  callback_url?: string | null;
  metadata?: JsonObject;
  input?: JsonObject;
}

export interface WebhookCreateInput {
  url: string;
  events: string[];
  description?: string | null;
  enabled?: boolean;
}

export interface WebhookUpdateInput {
  url?: string;
  events?: string[];
  description?: string | null;
  enabled?: boolean;
}

export interface WwsWebhookEvent<T = unknown> {
  id?: string;
  type: string;
  created_at?: string;
  data: T;
  [key: string]: unknown;
}

export class WwsrapportError extends Error {
  readonly status: number;
  readonly problem?: JsonObject;
  readonly responseBody?: string;
  readonly requestId?: string;

  constructor(message: string, status: number, problem?: JsonObject, responseBody?: string, requestId?: string) {
    super(message);
    this.name = this.constructor.name;
    this.status = status;
    this.problem = problem;
    this.responseBody = responseBody;
    this.requestId = requestId;
  }

  get errors(): unknown {
    return this.problem?.errors ?? {};
  }
}

export class AuthenticationError extends WwsrapportError {}
export class PaymentRequiredError extends WwsrapportError {}
export class ForbiddenError extends WwsrapportError {}
export class NotFoundError extends WwsrapportError {}
export class ConflictError extends WwsrapportError {}
export class ValidationError extends WwsrapportError {}
export class RateLimitError extends WwsrapportError {}

export class WwsrapportClient {
  readonly baseUrl: string;
  readonly apiKey: string;
  readonly fetch: FetchLike;

  readonly properties: PropertiesResource;
  readonly reports: ReportsResource;
  readonly documents: DocumentsResource;
  readonly usage: UsageResource;
  readonly rulesets: RulesetsResource;
  readonly webhooks: WebhooksResource;

  constructor(options: WwsrapportClientOptions) {
    if (!options.apiKey) {
      throw new Error('WWSrapport API key is required.');
    }

    this.apiKey = options.apiKey;
    this.baseUrl = (options.baseUrl ?? 'https://wwsrapport.nl/v1').replace(/\/+$/, '');
    this.fetch = options.fetch ?? globalThis.fetch?.bind(globalThis);

    if (!this.fetch) {
      throw new Error('No fetch implementation available. Pass a fetch implementation in WwsrapportClient options.');
    }

    this.properties = new PropertiesResource(this);
    this.reports = new ReportsResource(this);
    this.documents = new DocumentsResource(this);
    this.usage = new UsageResource(this);
    this.rulesets = new RulesetsResource(this);
    this.webhooks = new WebhooksResource(this);
  }

  async requestJson<T = unknown>(
    method: string,
    path: string,
    options: { body?: unknown; query?: Record<string, unknown>; headers?: Record<string, string> } = {}
  ): Promise<T> {
    const response = await this.fetch(this.url(path, options.query), {
      method,
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.apiKey}`,
        'X-WWSrapport-Client': '@wwsrapport/client/0.1.0',
        ...options.headers,
      },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });

    return this.handleJsonResponse<T>(response);
  }

  async requestBinary(
    method: string,
    path: string,
    options: { query?: Record<string, unknown>; headers?: Record<string, string> } = {}
  ): Promise<ArrayBuffer> {
    const response = await this.fetch(this.url(path, options.query), {
      method,
      headers: {
        Accept: 'application/pdf, application/octet-stream',
        Authorization: `Bearer ${this.apiKey}`,
        'X-WWSrapport-Client': '@wwsrapport/client/0.1.0',
        ...options.headers,
      },
    });

    if (!response.ok) {
      await this.throwApiError(response);
    }

    return response.arrayBuffer();
  }

  private url(path: string, query?: Record<string, unknown>): string {
    const url = new URL(`${this.baseUrl}/${path.replace(/^\/+/, '')}`);

    for (const [key, value] of Object.entries(query ?? {})) {
      if (value === undefined || value === null || value === '') {
        continue;
      }

      url.searchParams.set(key, String(value));
    }

    return url.toString();
  }

  private async handleJsonResponse<T>(response: Response): Promise<T> {
    if (!response.ok) {
      await this.throwApiError(response);
    }

    if (response.status === 204) {
      return undefined as T;
    }

    return (await response.json()) as T;
  }

  private async throwApiError(response: Response): Promise<never> {
    const text = await response.text();
    const requestId = response.headers.get('X-Request-Id') ?? response.headers.get('x-request-id') ?? undefined;
    let problem: JsonObject | undefined;

    try {
      problem = text ? (JSON.parse(text) as JsonObject) : undefined;
    } catch {
      problem = undefined;
    }

    const message = String(problem?.detail ?? problem?.message ?? problem?.title ?? `WWSrapport API request failed with status ${response.status}`);
    const ErrorClass = errorClassForStatus(response.status);

    throw new ErrorClass(message, response.status, problem, text, requestId);
  }
}

class PropertiesResource {
  constructor(private readonly client: WwsrapportClient) {}

  prefill(address: AddressInput): Promise<unknown> {
    return this.client.requestJson('POST', '/properties/prefill', { body: { address } });
  }
}

class ReportsResource {
  constructor(private readonly client: WwsrapportClient) {}

  validate(input: JsonObject): Promise<unknown> {
    return this.client.requestJson('POST', '/reports/validate', { body: input });
  }

  create(input: ReportCreateInput, idempotencyKey: string): Promise<unknown> {
    if (!idempotencyKey) {
      throw new Error('Idempotency key is required when creating a report.');
    }

    return this.client.requestJson('POST', '/reports', {
      body: input,
      headers: { 'Idempotency-Key': idempotencyKey },
    });
  }

  list(query: Record<string, unknown> = {}): Promise<unknown> {
    return this.client.requestJson('GET', '/reports', { query });
  }

  get(reportId: string): Promise<unknown> {
    return this.client.requestJson('GET', `/reports/${encodeURIComponent(reportId)}`);
  }

  calculation(reportId: string): Promise<unknown> {
    return this.client.requestJson('GET', `/reports/${encodeURIComponent(reportId)}/calculation`);
  }

  improvementAdvice(reportId: string): Promise<unknown> {
    return this.client.requestJson('GET', `/reports/${encodeURIComponent(reportId)}/improvement-advice`);
  }
}

class DocumentsResource {
  constructor(private readonly client: WwsrapportClient) {}

  list(reportId: string): Promise<unknown> {
    return this.client.requestJson('GET', `/reports/${encodeURIComponent(reportId)}/documents`);
  }

  downloadWwsReport(reportId: string): Promise<ArrayBuffer> {
    return this.client.requestBinary('GET', `/reports/${encodeURIComponent(reportId)}/documents/wws-report`);
  }

  downloadImprovementAdvice(reportId: string): Promise<ArrayBuffer> {
    return this.client.requestBinary('GET', `/reports/${encodeURIComponent(reportId)}/documents/improvement-advice`);
  }
}

class UsageResource {
  constructor(private readonly client: WwsrapportClient) {}

  current(): Promise<unknown> {
    return this.client.requestJson('GET', '/usage/current');
  }

  history(query: Record<string, unknown> = {}): Promise<unknown> {
    return this.client.requestJson('GET', '/usage/history', { query });
  }
}

class RulesetsResource {
  constructor(private readonly client: WwsrapportClient) {}

  list(): Promise<unknown> {
    return this.client.requestJson('GET', '/rulesets');
  }
}

class WebhooksResource {
  constructor(private readonly client: WwsrapportClient) {}

  list(): Promise<unknown> {
    return this.client.requestJson('GET', '/webhooks');
  }

  create(input: WebhookCreateInput): Promise<unknown> {
    return this.client.requestJson('POST', '/webhooks', { body: input });
  }

  get(webhookId: string): Promise<unknown> {
    return this.client.requestJson('GET', `/webhooks/${encodeURIComponent(webhookId)}`);
  }

  update(webhookId: string, input: WebhookUpdateInput): Promise<unknown> {
    return this.client.requestJson('PATCH', `/webhooks/${encodeURIComponent(webhookId)}`, { body: input });
  }

  delete(webhookId: string): Promise<void> {
    return this.client.requestJson('DELETE', `/webhooks/${encodeURIComponent(webhookId)}`);
  }

  sendTest(webhookId: string): Promise<unknown> {
    return this.client.requestJson('POST', `/webhooks/${encodeURIComponent(webhookId)}/test`);
  }

  deliveries(webhookId: string, query: Record<string, unknown> = {}): Promise<unknown> {
    return this.client.requestJson('GET', `/webhooks/${encodeURIComponent(webhookId)}/deliveries`, { query });
  }

  retryDelivery(webhookId: string, deliveryId: string): Promise<unknown> {
    return this.client.requestJson('POST', `/webhooks/${encodeURIComponent(webhookId)}/deliveries/${encodeURIComponent(deliveryId)}/retry`);
  }
}

function errorClassForStatus(status: number): typeof WwsrapportError {
  switch (status) {
    case 401:
      return AuthenticationError;
    case 402:
      return PaymentRequiredError;
    case 403:
      return ForbiddenError;
    case 404:
      return NotFoundError;
    case 409:
      return ConflictError;
    case 422:
      return ValidationError;
    case 429:
      return RateLimitError;
    default:
      return WwsrapportError;
  }
}

export type WebhookPayload = string | ArrayBuffer | Uint8Array;

export async function verifyWebhookSignature(
  payload: WebhookPayload,
  headers: Headers | Record<string, string | string[] | undefined>,
  secret: string,
  options: { toleranceSeconds?: number; now?: number } = {}
): Promise<boolean> {
  const timestamp = getHeader(headers, 'WWS-Webhook-Timestamp');
  const signature = getHeader(headers, 'WWS-Webhook-Signature');

  if (!timestamp || !signature || !secret) {
    return false;
  }

  const toleranceSeconds = options.toleranceSeconds ?? 300;
  const now = options.now ?? Math.floor(Date.now() / 1000);
  const timestampNumber = Number(timestamp);

  if (!Number.isFinite(timestampNumber) || Math.abs(now - timestampNumber) > toleranceSeconds) {
    return false;
  }

  const expected = createHmac('sha256', secret)
    .update(`${timestamp}.${payloadToString(payload)}`)
    .digest('hex');

  for (const part of signature.split(',')) {
    const [version, value] = part.trim().split('=', 2);

    if (version !== 'v1' || !value) {
      continue;
    }

    if (safeCompareHex(expected, value)) {
      return true;
    }
  }

  return false;
}

export function parseWebhookEvent<T = unknown>(payload: WebhookPayload): WwsWebhookEvent<T> {
  return JSON.parse(payloadToString(payload)) as WwsWebhookEvent<T>;
}

function payloadToString(payload: WebhookPayload): string {
  if (typeof payload === 'string') {
    return payload;
  }

  if (payload instanceof ArrayBuffer) {
    return Buffer.from(payload).toString('utf8');
  }

  return Buffer.from(payload.buffer, payload.byteOffset, payload.byteLength).toString('utf8');
}

function getHeader(headers: Headers | Record<string, string | string[] | undefined>, name: string): string | undefined {
  if (headers instanceof Headers) {
    return headers.get(name) ?? undefined;
  }

  const normalized = name.toLowerCase();

  for (const [key, value] of Object.entries(headers)) {
    if (key.toLowerCase() !== normalized || value === undefined) {
      continue;
    }

    return Array.isArray(value) ? value[0] : value;
  }

  return undefined;
}

function safeCompareHex(expected: string, actual: string): boolean {
  if (!/^[a-f0-9]+$/i.test(actual)) {
    return false;
  }

  const expectedBuffer = Buffer.from(expected, 'hex');
  const actualBuffer = Buffer.from(actual, 'hex');

  return expectedBuffer.length === actualBuffer.length && timingSafeEqual(expectedBuffer, actualBuffer);
}
