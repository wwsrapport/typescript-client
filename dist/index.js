import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
export const WEBHOOK_EVENTS = ['report.queued', 'report.processing', 'report.calculation.ready', 'report.improvement-advice.ready', 'report.blockchain.finalized', 'report.completed', 'report.failed', 'report.issued', 'report.signature.completed', 'report.signature.failed', 'report.registry.submitted', 'report.registry.confirmed', 'report.registry.failed', 'report.superseded', 'report.cancelled', 'report.documents.ready', 'report.document.failed', 'monitor.created', 'monitor.updated', 'monitor.check_completed', 'monitor.event_created', 'monitor.event_resolved', 'impact_preview.created', 'listing_check.completed', 'report_job.updated', 'ruleset.changed', 'source.freshness_warning'];
export class WwsrapportError extends Error {
    status;
    problem;
    responseBody;
    requestId;
    constructor(message, status, problem, responseBody, requestId) {
        super(message);
        this.name = this.constructor.name;
        this.status = status;
        this.problem = problem;
        this.responseBody = responseBody;
        this.requestId = requestId;
    }
    get errors() {
        return this.problem?.errors ?? {};
    }
}
export class AuthenticationError extends WwsrapportError {
}
export class PaymentRequiredError extends WwsrapportError {
}
export class ForbiddenError extends WwsrapportError {
}
export class NotFoundError extends WwsrapportError {
}
export class ConflictError extends WwsrapportError {
}
export class ValidationError extends WwsrapportError {
}
export class RateLimitError extends WwsrapportError {
}
export class WwsrapportClient {
    baseUrl;
    apiKey;
    fetch;
    oauth;
    requestContext;
    apiVersion;
    oauthToken;
    properties;
    reports;
    documents;
    usage;
    rulesets;
    webhooks;
    registry;
    batches;
    tenantLifecycle;
    constructor(options) {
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
    async requestJson(method, path, options = {}) {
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
        return this.handleJsonResponse(response);
    }
    async requestBinary(method, path, options = {}) {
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
    url(path, query) {
        const url = new URL(`${this.baseUrl}/${path.replace(/^\/+/, '')}`);
        for (const [key, value] of Object.entries(query ?? {})) {
            if (value === undefined || value === null || value === '') {
                continue;
            }
            url.searchParams.set(key, String(value));
        }
        return url.toString();
    }
    contextHeaders() {
        const context = this.requestContext;
        return Object.fromEntries(Object.entries({
            'X-WWS-Municipality-Code': context?.municipalityCode,
            'X-WWS-Purpose-Code': context?.purposeCode,
            'X-WWS-Case-Reference': context?.caseReference,
            'X-WWS-Client-Reference': context?.clientReference,
        }).filter((entry) => Boolean(entry[1])));
    }
    async accessToken() {
        if (this.apiKey)
            return this.apiKey;
        if (this.oauthToken && Date.now() < this.oauthToken.expiresAt - 30_000)
            return this.oauthToken.value;
        const oauth = this.oauth;
        const body = new URLSearchParams({ grant_type: 'client_credentials' });
        if (oauth.scopes?.length)
            body.set('scope', oauth.scopes.join(' '));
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
        if (!response.ok)
            await this.throwApiError(response);
        const payload = await response.json();
        if (!payload.access_token)
            throw new AuthenticationError('OAuth server did not issue an access token.', response.status);
        this.oauthToken = { value: payload.access_token, expiresAt: Date.now() + Math.max(60, payload.expires_in ?? 300) * 1000 };
        return this.oauthToken.value;
    }
    async handleJsonResponse(response) {
        if (!response.ok) {
            await this.throwApiError(response);
        }
        if (response.status === 204) {
            return undefined;
        }
        return (await response.json());
    }
    async throwApiError(response) {
        const text = await response.text();
        const requestId = response.headers.get('X-WWS-Request-Id') ?? response.headers.get('X-Request-Id') ?? undefined;
        let problem;
        try {
            problem = text ? JSON.parse(text) : undefined;
        }
        catch {
            problem = undefined;
        }
        const message = String(problem?.detail ?? problem?.message ?? problem?.title ?? `WWSrapport API request failed with status ${response.status}`);
        const ErrorClass = errorClassForStatus(response.status, problem);
        throw new ErrorClass(message, response.status, problem, text, requestId);
    }
}
class PropertiesResource {
    client;
    constructor(client) {
        this.client = client;
    }
    prefill(address) {
        return this.client.requestJson('POST', '/properties/prefill', { body: { address } });
    }
}
class ReportsResource {
    client;
    constructor(client) {
        this.client = client;
    }
    validate(input) {
        return this.client.requestJson('POST', '/reports/validate', { body: input });
    }
    create(input, idempotencyKey) {
        if (!idempotencyKey) {
            throw new Error('Idempotency key is required when creating a report.');
        }
        return this.client.requestJson('POST', '/reports', {
            body: input,
            headers: { 'Idempotency-Key': idempotencyKey },
        });
    }
    list(query = {}) {
        return this.client.requestJson('GET', '/reports', { query });
    }
    get(reportId) {
        return this.client.requestJson('GET', `/reports/${encodeURIComponent(reportId)}`);
    }
    calculation(reportId) {
        return this.client.requestJson('GET', `/reports/${encodeURIComponent(reportId)}/calculation`);
    }
    improvementAdvice(reportId) {
        return this.client.requestJson('GET', `/reports/${encodeURIComponent(reportId)}/improvement-advice`);
    }
    verification(reportId) {
        return this.client.requestJson('GET', `/reports/${encodeURIComponent(reportId)}/verification`);
    }
    submitHumanReview(reportId, review, idempotencyKey) {
        return this.client.requestJson('POST', `/reports/${encodeURIComponent(reportId)}/human-review`, {
            body: review,
            headers: { 'Idempotency-Key': idempotencyKey },
        });
    }
}
class BatchesResource {
    client;
    constructor(client) {
        this.client = client;
    }
    create(input, idempotencyKey) {
        return this.client.requestJson('POST', '/batches', { body: input, headers: { 'Idempotency-Key': idempotencyKey } });
    }
    get(batchId) {
        return this.client.requestJson('GET', `/batches/${encodeURIComponent(batchId)}`);
    }
    retry(batchId, idempotencyKey) {
        return this.client.requestJson('POST', `/batches/${encodeURIComponent(batchId)}/retry`, { headers: { 'Idempotency-Key': idempotencyKey } });
    }
}
class TenantLifecycleResource {
    client;
    constructor(client) {
        this.client = client;
    }
    requestExport(idempotencyKey) {
        return this.client.requestJson('POST', '/exports', { headers: { 'Idempotency-Key': idempotencyKey } });
    }
    getExport(exportId) {
        return this.client.requestJson('GET', `/exports/${encodeURIComponent(exportId)}`);
    }
    createExportDownloadUrl(exportId) {
        return this.client.requestJson('POST', `/exports/${encodeURIComponent(exportId)}/download-url`);
    }
    requestOffboarding(requestedByReference) {
        return this.client.requestJson('POST', '/offboarding', { body: {
                confirmation: 'REQUEST_OFFBOARDING', requested_by_reference: requestedByReference,
            } });
    }
}
class RegistryResource {
    client;
    constructor(client) {
        this.client = client;
    }
    deriveBagReference(bagVboId) {
        assertBagVboId(bagVboId);
        return this.client.requestJson('POST', '/registry/bag-reference', { body: { bagVboId } });
    }
    searchByBag(bagVboId) {
        assertBagVboId(bagVboId);
        return this.client.requestJson('POST', '/registry/search-by-bag', { body: { bagVboId } });
    }
}
function assertBagVboId(value) {
    if (!/^[0-9]{16}$/.test(value))
        throw new Error('BAG verblijfsobject ID must contain exactly sixteen digits.');
}
class DocumentsResource {
    client;
    constructor(client) {
        this.client = client;
    }
    list(reportId) {
        return this.client.requestJson('GET', `/reports/${encodeURIComponent(reportId)}/documents`);
    }
    downloadWwsReport(reportId) {
        return this.client.requestBinary('GET', `/reports/${encodeURIComponent(reportId)}/documents/wws-report`);
    }
    downloadImprovementAdvice(reportId) {
        return this.client.requestBinary('GET', `/reports/${encodeURIComponent(reportId)}/documents/improvement-advice`);
    }
}
class UsageResource {
    client;
    constructor(client) {
        this.client = client;
    }
    current() {
        return this.client.requestJson('GET', '/usage/current');
    }
    history(query = {}) {
        return this.client.requestJson('GET', '/usage/history', { query });
    }
}
class RulesetsResource {
    client;
    constructor(client) {
        this.client = client;
    }
    list() {
        return this.client.requestJson('GET', '/rulesets');
    }
}
class WebhooksResource {
    client;
    constructor(client) {
        this.client = client;
    }
    list() {
        return this.client.requestJson('GET', '/webhooks');
    }
    create(input) {
        return this.client.requestJson('POST', '/webhooks', { body: input });
    }
    get(webhookId) {
        return this.client.requestJson('GET', `/webhooks/${encodeURIComponent(webhookId)}`);
    }
    update(webhookId, input) {
        return this.client.requestJson('PATCH', `/webhooks/${encodeURIComponent(webhookId)}`, { body: input });
    }
    delete(webhookId) {
        return this.client.requestJson('DELETE', `/webhooks/${encodeURIComponent(webhookId)}`);
    }
    sendTest(webhookId) {
        return this.client.requestJson('POST', `/webhooks/${encodeURIComponent(webhookId)}/test`);
    }
    deliveries(webhookId, query = {}) {
        return this.client.requestJson('GET', `/webhooks/${encodeURIComponent(webhookId)}/deliveries`, { query });
    }
    retryDelivery(webhookId, deliveryId) {
        return this.client.requestJson('POST', `/webhooks/${encodeURIComponent(webhookId)}/deliveries/${encodeURIComponent(deliveryId)}/retry`);
    }
}
function errorClassForStatus(status, problem) {
    if (status === 400 && ['invalid_input', 'validation_error'].includes(String(problem?.code ?? '')))
        return ValidationError;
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
export async function verifyWebhookSignature(payload, headers, secret, options = {}) {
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
export function parseWebhookEvent(payload) {
    return JSON.parse(payloadToString(payload));
}
function payloadToString(payload) {
    if (typeof payload === 'string') {
        return payload;
    }
    if (payload instanceof ArrayBuffer) {
        return Buffer.from(payload).toString('utf8');
    }
    return Buffer.from(payload.buffer, payload.byteOffset, payload.byteLength).toString('utf8');
}
function getHeader(headers, name) {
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
function safeCompareHex(expected, actual) {
    if (!/^[a-f0-9]+$/i.test(actual)) {
        return false;
    }
    const expectedBuffer = Buffer.from(expected, 'hex');
    const actualBuffer = Buffer.from(actual, 'hex');
    return expectedBuffer.length === actualBuffer.length && timingSafeEqual(expectedBuffer, actualBuffer);
}
//# sourceMappingURL=index.js.map