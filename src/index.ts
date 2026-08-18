import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';

export type JsonObject = Record<string, unknown>;
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;
export const WEBHOOK_EVENTS = ['report.queued','report.processing','report.calculation.ready','report.improvement-advice.ready','report.blockchain.finalized','report.completed','report.failed','report.issued','report.signature.completed','report.signature.failed','report.registry.submitted','report.registry.confirmed','report.registry.failed','report.superseded','report.cancelled','report.documents.ready','report.document.failed','monitor.created','monitor.updated','monitor.check_completed','monitor.event_created','monitor.event_resolved','impact_preview.created','listing_check.completed','report_job.updated','ruleset.changed','source.freshness_warning'] as const;
export type WebhookEventType = typeof WEBHOOK_EVENTS[number];
export type ApiResponse<T extends JsonObject> = T & {
  data?: T;
  meta?: JsonObject;
  links?: JsonObject;
};
export type ApiCollectionResponse<T extends JsonObject> = JsonObject & {
  data?: T[];
  meta?: JsonObject;
  links?: JsonObject;
};

export interface WwsrapportClientOptions {
  apiKey?: string;
  oauth?: OAuthClientCredentialsOptions;
  baseUrl?: string;
  fetch?: FetchLike;
  requestContext?: PublicSectorRequestContext;
  apiVersion?: string;
}

export interface OAuthClientCredentialsOptions {
  clientId: string;
  clientSecret: string;
  scopes?: string[];
  tokenUrl?: string;
}

export interface PublicSectorRequestContext {
  municipalityCode?: string;
  purposeCode?: string;
  caseReference?: string;
  clientReference?: string;
}

export interface BatchCreateInput {
  type: 'address_check' | 'report_job';
  externalReference: string;
  items: JsonObject[];
}

export interface HumanReviewInput {
  status: 'approved' | 'rejected' | 'requires_changes';
  reviewedByReference: string;
  outcome: string;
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

export interface PropertyPrefill extends JsonObject {
  address?: AddressInput | JsonObject;
  bag_id?: string | null;
  energy_label?: string | null;
  living_area_m2?: number | null;
  woz_value?: number | null;
  sources?: JsonObject;
}

export type PropertyPrefillResponse = ApiResponse<PropertyPrefill>;

export interface ReportValidationResult extends JsonObject {
  valid?: boolean;
  errors?: Record<string, string[]>;
  warnings?: string[];
}

export type ReportValidationResponse = ApiResponse<ReportValidationResult>;

export interface ReportSummary extends JsonObject {
  id?: string;
  public_id?: string;
  report_number?: string;
  external_reference?: string | null;
  status?: string;
  status_label?: string;
  address?: AddressInput | JsonObject;
  points?: number | null;
  max_rent_eur?: number | null;
  rent_segment?: string | null;
  ruleset_version?: string | null;
  created_at?: string;
  completed_at?: string | null;
}

export type ReportResponse = ApiResponse<ReportSummary>;
export type ReportListResponse = ApiCollectionResponse<ReportSummary>;

export interface CalculationCategory extends JsonObject {
  key?: string;
  label?: string;
  points?: number | null;
  status?: string | null;
  rules?: JsonObject[];
}

export interface CalculationResult extends JsonObject {
  report_id?: string;
  points?: number | null;
  max_rent_eur?: number | null;
  rent_segment?: string | null;
  ruleset_version?: string | null;
  categories?: CalculationCategory[];
  assumptions?: string[] | JsonObject[];
  warnings?: string[] | JsonObject[];
}

export type CalculationResponse = ApiResponse<CalculationResult>;

export interface ImprovementOpportunity extends JsonObject {
  key?: string;
  title?: string;
  category?: string;
  current_points?: number | null;
  potential_points?: number | null;
  point_gain?: number | null;
  rent_impact_eur?: number | null;
}

export interface ImprovementAdvice extends JsonObject {
  report_id?: string;
  status?: string;
  opportunities?: ImprovementOpportunity[];
  current_points?: number | null;
  target_points?: number | null;
  possible_point_gain?: number | null;
}

export type ImprovementAdviceResponse = ApiResponse<ImprovementAdvice>;

export interface DocumentSummary extends JsonObject {
  id?: string;
  type?: 'wws_report' | 'improvement_advice' | string;
  status?: string;
  filename?: string | null;
  content_type?: string | null;
  size_bytes?: number | null;
  download_url?: string | null;
  created_at?: string;
}

export type DocumentListResponse = ApiCollectionResponse<DocumentSummary>;

export interface UsageSummary extends JsonObject {
  period_start?: string;
  period_end?: string;
  reports_included?: number | null;
  reports_used?: number | null;
  reports_remaining?: number | null;
  payment_hold?: boolean;
}

export type UsageCurrentResponse = ApiResponse<UsageSummary>;
export type UsageHistoryResponse = ApiCollectionResponse<UsageSummary>;

export interface RulesetSummary extends JsonObject {
  id?: string;
  version?: string;
  label?: string;
  valid_from?: string;
  valid_until?: string | null;
  status?: string;
}

export type RulesetListResponse = ApiCollectionResponse<RulesetSummary>;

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

export interface WebhookEndpoint extends JsonObject {
  id?: string;
  url?: string;
  events?: string[];
  description?: string | null;
  enabled?: boolean;
  status?: string;
  signing_secret?: string;
  secret_hint?: string | null;
  created_at?: string;
  updated_at?: string;
}

export type WebhookResponse = ApiResponse<WebhookEndpoint>;
export type WebhookListResponse = ApiCollectionResponse<WebhookEndpoint>;

export interface WebhookDelivery extends JsonObject {
  id?: string;
  webhook_id?: string;
  event_type?: string;
  status?: string;
  attempt_count?: number | null;
  response_status?: number | null;
  next_retry_at?: string | null;
  created_at?: string;
}

export type WebhookDeliveryResponse = ApiResponse<WebhookDelivery>;
export type WebhookDeliveryListResponse = ApiCollectionResponse<WebhookDelivery>;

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
  readonly apiKey?: string;
  readonly fetch: FetchLike;
  readonly oauth?: OAuthClientCredentialsOptions;
  readonly requestContext?: PublicSectorRequestContext;
  readonly apiVersion: string;
  private oauthToken?: { value: string; expiresAt: number };

  readonly properties: PropertiesResource;
  readonly reports: ReportsResource;
  readonly documents: DocumentsResource;
  readonly usage: UsageResource;
  readonly rulesets: RulesetsResource;
  readonly webhooks: WebhooksResource;
  readonly registry: RegistryResource;
  readonly batches: BatchesResource;
  readonly tenantLifecycle: TenantLifecycleResource;

  constructor(options: WwsrapportClientOptions) {
    if (!options.apiKey && !options.oauth) {
      throw new Error('A WWSrapport API key or OAuth client credentials are required.');
    }
    if (options.apiKey && options.oauth) {
      throw new Error('Pass either an API key or OAuth client credentials, not both.');
    }
    if (options.oauth && (!options.oauth.clientId || !options.oauth.clientSecret)) {
      throw new Error('OAuth clientId and clientSecret are required.');
    }

    this.apiKey = options.apiKey;
    this.oauth = options.oauth;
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
    this.registry = new RegistryResource(this);
    this.batches = new BatchesResource(this);
    this.tenantLifecycle = new TenantLifecycleResource(this);
    this.requestContext = options.requestContext;
    this.apiVersion = options.apiVersion ?? '1.2.0';
  }

  async requestJson<T = unknown>(
    method: string,
    path: string,
    options: { body?: unknown; query?: Record<string, unknown>; headers?: Record<string, string> } = {}
  ): Promise<T> {
    const requestId = `req_${randomUUID()}`;
    const response = await this.fetch(this.url(path, options.query), {
      method,
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        Authorization: `Bearer ${await this.accessToken()}`,
        'X-WWSrapport-Client': '@wwsrapport/client/0.3.0',
        'X-Request-Id': requestId,
        'X-Correlation-Id': requestId,
        'API-Version': this.apiVersion,
        ...this.contextHeaders(),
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
    const requestId = `req_${randomUUID()}`;
    const response = await this.fetch(this.url(path, options.query), {
      method,
      headers: {
        Accept: 'application/pdf, application/octet-stream',
        Authorization: `Bearer ${await this.accessToken()}`,
        'X-WWSrapport-Client': '@wwsrapport/client/0.3.0',
        'X-Request-Id': requestId,
        'X-Correlation-Id': requestId,
        'API-Version': this.apiVersion,
        ...this.contextHeaders(),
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

  private contextHeaders(): Record<string, string> {
    const context = this.requestContext;
    return Object.fromEntries(Object.entries({
      'X-WWS-Municipality-Code': context?.municipalityCode,
      'X-WWS-Purpose-Code': context?.purposeCode,
      'X-WWS-Case-Reference': context?.caseReference,
      'X-WWS-Client-Reference': context?.clientReference,
    }).filter((entry): entry is [string, string] => Boolean(entry[1])));
  }

  private async accessToken(): Promise<string> {
    if (this.apiKey) return this.apiKey;
    if (this.oauthToken && Date.now() < this.oauthToken.expiresAt - 30_000) return this.oauthToken.value;

    const oauth = this.oauth!;
    const body = new URLSearchParams({ grant_type: 'client_credentials' });
    if (oauth.scopes?.length) body.set('scope', oauth.scopes.join(' '));
    const tokenUrl = oauth.tokenUrl ?? `${new URL(this.baseUrl).origin}/oauth/token`;
    const response = await this.fetch(tokenUrl, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/x-www-form-urlencoded',
        Authorization: `Basic ${Buffer.from(`${oauth.clientId}:${oauth.clientSecret}`).toString('base64')}`,
      },
      body: body.toString(),
    });
    if (!response.ok) await this.throwApiError(response);
    const payload = await response.json() as { access_token?: string; expires_in?: number };
    if (!payload.access_token) throw new AuthenticationError('OAuth server did not issue an access token.', response.status);
    this.oauthToken = { value: payload.access_token, expiresAt: Date.now() + Math.max(60, payload.expires_in ?? 300) * 1000 };
    return this.oauthToken.value;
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
    const requestId = response.headers.get('X-WWS-Request-Id') ?? response.headers.get('X-Request-Id') ?? undefined;
    let problem: JsonObject | undefined;

    try {
      problem = text ? (JSON.parse(text) as JsonObject) : undefined;
    } catch {
      problem = undefined;
    }

    const message = String(problem?.detail ?? problem?.message ?? problem?.title ?? `WWSrapport API request failed with status ${response.status}`);
    const ErrorClass = errorClassForStatus(response.status, problem);

    throw new ErrorClass(message, response.status, problem, text, requestId);
  }
}

class PropertiesResource {
  constructor(private readonly client: WwsrapportClient) {}

  prefill(address: AddressInput): Promise<PropertyPrefillResponse> {
    return this.client.requestJson('POST', '/properties/prefill', { body: { address } });
  }
}

class ReportsResource {
  constructor(private readonly client: WwsrapportClient) {}

  validate(input: JsonObject): Promise<ReportValidationResponse> {
    return this.client.requestJson('POST', '/reports/validate', { body: input });
  }

  create(input: ReportCreateInput, idempotencyKey: string): Promise<ReportResponse> {
    if (!idempotencyKey) {
      throw new Error('Idempotency key is required when creating a report.');
    }

    return this.client.requestJson('POST', '/reports', {
      body: input,
      headers: { 'Idempotency-Key': idempotencyKey },
    });
  }

  list(query: Record<string, unknown> = {}): Promise<ReportListResponse> {
    return this.client.requestJson('GET', '/reports', { query });
  }

  get(reportId: string): Promise<ReportResponse> {
    return this.client.requestJson('GET', `/reports/${encodeURIComponent(reportId)}`);
  }

  calculation(reportId: string): Promise<CalculationResponse> {
    return this.client.requestJson('GET', `/reports/${encodeURIComponent(reportId)}/calculation`);
  }

  improvementAdvice(reportId: string): Promise<ImprovementAdviceResponse> {
    return this.client.requestJson('GET', `/reports/${encodeURIComponent(reportId)}/improvement-advice`);
  }

  verification(reportId: string): Promise<JsonObject> {
    return this.client.requestJson('GET', `/reports/${encodeURIComponent(reportId)}/verification`);
  }

  submitHumanReview(reportId: string, review: HumanReviewInput, idempotencyKey: string): Promise<ReportResponse> {
    return this.client.requestJson('POST', `/reports/${encodeURIComponent(reportId)}/human-review`, {
      body: review,
      headers: { 'Idempotency-Key': idempotencyKey },
    });
  }
}

class BatchesResource {
  constructor(private readonly client: WwsrapportClient) {}

  create(input: BatchCreateInput, idempotencyKey: string): Promise<JsonObject> {
    return this.client.requestJson('POST', '/batches', { body: input, headers: { 'Idempotency-Key': idempotencyKey } });
  }

  get(batchId: string): Promise<JsonObject> {
    return this.client.requestJson('GET', `/batches/${encodeURIComponent(batchId)}`);
  }

  retry(batchId: string, idempotencyKey: string): Promise<JsonObject> {
    return this.client.requestJson('POST', `/batches/${encodeURIComponent(batchId)}/retry`, { headers: { 'Idempotency-Key': idempotencyKey } });
  }
}

class TenantLifecycleResource {
  constructor(private readonly client: WwsrapportClient) {}

  requestExport(idempotencyKey: string): Promise<JsonObject> {
    return this.client.requestJson('POST', '/exports', { headers: { 'Idempotency-Key': idempotencyKey } });
  }

  getExport(exportId: string): Promise<JsonObject> {
    return this.client.requestJson('GET', `/exports/${encodeURIComponent(exportId)}`);
  }

  createExportDownloadUrl(exportId: string): Promise<JsonObject> {
    return this.client.requestJson('POST', `/exports/${encodeURIComponent(exportId)}/download-url`);
  }

  requestOffboarding(requestedByReference: string): Promise<JsonObject> {
    return this.client.requestJson('POST', '/offboarding', { body: {
      confirmation: 'REQUEST_OFFBOARDING', requested_by_reference: requestedByReference,
    }});
  }
}

class RegistryResource {
  constructor(private readonly client: WwsrapportClient) {}

  deriveBagReference(bagVboId: string): Promise<JsonObject> {
    assertBagVboId(bagVboId);
    return this.client.requestJson('POST', '/registry/bag-reference', { body: { bagVboId } });
  }

  searchByBag(bagVboId: string): Promise<JsonObject> {
    assertBagVboId(bagVboId);
    return this.client.requestJson('POST', '/registry/search-by-bag', { body: { bagVboId } });
  }
}

function assertBagVboId(value: string): void {
  if (!/^[0-9]{16}$/.test(value)) throw new Error('BAG verblijfsobject ID must contain exactly sixteen digits.');
}

class DocumentsResource {
  constructor(private readonly client: WwsrapportClient) {}

  list(reportId: string): Promise<DocumentListResponse> {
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

  current(): Promise<UsageCurrentResponse> {
    return this.client.requestJson('GET', '/usage/current');
  }

  history(query: Record<string, unknown> = {}): Promise<UsageHistoryResponse> {
    return this.client.requestJson('GET', '/usage/history', { query });
  }
}

class RulesetsResource {
  constructor(private readonly client: WwsrapportClient) {}

  list(): Promise<RulesetListResponse> {
    return this.client.requestJson('GET', '/rulesets');
  }
}

class WebhooksResource {
  constructor(private readonly client: WwsrapportClient) {}

  list(): Promise<WebhookListResponse> {
    return this.client.requestJson('GET', '/webhooks');
  }

  create(input: WebhookCreateInput): Promise<WebhookResponse> {
    return this.client.requestJson('POST', '/webhooks', { body: input });
  }

  get(webhookId: string): Promise<WebhookResponse> {
    return this.client.requestJson('GET', `/webhooks/${encodeURIComponent(webhookId)}`);
  }

  update(webhookId: string, input: WebhookUpdateInput): Promise<WebhookResponse> {
    return this.client.requestJson('PATCH', `/webhooks/${encodeURIComponent(webhookId)}`, { body: input });
  }

  delete(webhookId: string): Promise<void> {
    return this.client.requestJson('DELETE', `/webhooks/${encodeURIComponent(webhookId)}`);
  }

  sendTest(webhookId: string): Promise<WebhookDeliveryResponse> {
    return this.client.requestJson('POST', `/webhooks/${encodeURIComponent(webhookId)}/test`);
  }

  deliveries(webhookId: string, query: Record<string, unknown> = {}): Promise<WebhookDeliveryListResponse> {
    return this.client.requestJson('GET', `/webhooks/${encodeURIComponent(webhookId)}/deliveries`, { query });
  }

  retryDelivery(webhookId: string, deliveryId: string): Promise<WebhookDeliveryResponse> {
    return this.client.requestJson('POST', `/webhooks/${encodeURIComponent(webhookId)}/deliveries/${encodeURIComponent(deliveryId)}/retry`);
  }
}

function errorClassForStatus(status: number, problem?: JsonObject): typeof WwsrapportError {
  if (status === 400 && ['invalid_input', 'validation_error'].includes(String(problem?.code ?? ''))) return ValidationError;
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
