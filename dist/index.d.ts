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
export type WebhookPayload = string | ArrayBuffer | Uint8Array;
export declare class WwsrapportError extends Error {
    readonly status: number;
    readonly problem?: JsonObject;
    readonly responseBody?: string;
    readonly requestId?: string;
    constructor(message: string, status: number, problem?: JsonObject, responseBody?: string, requestId?: string);
    get errors(): unknown;
}
export declare class AuthenticationError extends WwsrapportError {
}
export declare class PaymentRequiredError extends WwsrapportError {
}
export declare class ForbiddenError extends WwsrapportError {
}
export declare class NotFoundError extends WwsrapportError {
}
export declare class ConflictError extends WwsrapportError {
}
export declare class ValidationError extends WwsrapportError {
}
export declare class RateLimitError extends WwsrapportError {
}
export declare class WwsrapportClient {
    readonly baseUrl: string;
    readonly apiKey: string;
    readonly fetch: FetchLike;
    readonly properties: {
        prefill(address: AddressInput): Promise<unknown>;
    };
    readonly reports: {
        validate(input: JsonObject): Promise<unknown>;
        create(input: ReportCreateInput, idempotencyKey: string): Promise<unknown>;
        list(query?: Record<string, unknown>): Promise<unknown>;
        get(reportId: string): Promise<unknown>;
        calculation(reportId: string): Promise<unknown>;
        improvementAdvice(reportId: string): Promise<unknown>;
    };
    readonly documents: {
        list(reportId: string): Promise<unknown>;
        downloadWwsReport(reportId: string): Promise<ArrayBuffer>;
        downloadImprovementAdvice(reportId: string): Promise<ArrayBuffer>;
    };
    readonly usage: {
        current(): Promise<unknown>;
        history(query?: Record<string, unknown>): Promise<unknown>;
    };
    readonly rulesets: {
        list(): Promise<unknown>;
    };
    readonly webhooks: {
        list(): Promise<unknown>;
        create(input: WebhookCreateInput): Promise<unknown>;
        get(webhookId: string): Promise<unknown>;
        update(webhookId: string, input: WebhookUpdateInput): Promise<unknown>;
        delete(webhookId: string): Promise<void>;
        sendTest(webhookId: string): Promise<unknown>;
        deliveries(webhookId: string, query?: Record<string, unknown>): Promise<unknown>;
        retryDelivery(webhookId: string, deliveryId: string): Promise<unknown>;
    };
    constructor(options: WwsrapportClientOptions);
    requestJson<T = unknown>(method: string, path: string, options?: {
        body?: unknown;
        query?: Record<string, unknown>;
        headers?: Record<string, string>;
    }): Promise<T>;
    requestBinary(method: string, path: string, options?: {
        query?: Record<string, unknown>;
        headers?: Record<string, string>;
    }): Promise<ArrayBuffer>;
}
export declare function verifyWebhookSignature(payload: WebhookPayload, headers: Headers | Record<string, string | string[] | undefined>, secret: string, options?: {
    toleranceSeconds?: number;
    now?: number;
}): Promise<boolean>;
export declare function parseWebhookEvent<T = unknown>(payload: WebhookPayload): WwsWebhookEvent<T>;
