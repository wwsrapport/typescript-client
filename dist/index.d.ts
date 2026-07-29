export type JsonObject = Record<string, unknown>;
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;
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
        prefill(address: AddressInput): Promise<PropertyPrefillResponse>;
    };
    readonly reports: {
        validate(input: JsonObject): Promise<ReportValidationResponse>;
        create(input: ReportCreateInput, idempotencyKey: string): Promise<ReportResponse>;
        list(query?: Record<string, unknown>): Promise<ReportListResponse>;
        get(reportId: string): Promise<ReportResponse>;
        calculation(reportId: string): Promise<CalculationResponse>;
        improvementAdvice(reportId: string): Promise<ImprovementAdviceResponse>;
    };
    readonly documents: {
        list(reportId: string): Promise<DocumentListResponse>;
        downloadWwsReport(reportId: string): Promise<ArrayBuffer>;
        downloadImprovementAdvice(reportId: string): Promise<ArrayBuffer>;
    };
    readonly usage: {
        current(): Promise<UsageCurrentResponse>;
        history(query?: Record<string, unknown>): Promise<UsageHistoryResponse>;
    };
    readonly rulesets: {
        list(): Promise<RulesetListResponse>;
    };
    readonly webhooks: {
        list(): Promise<WebhookListResponse>;
        create(input: WebhookCreateInput): Promise<WebhookResponse>;
        get(webhookId: string): Promise<WebhookResponse>;
        update(webhookId: string, input: WebhookUpdateInput): Promise<WebhookResponse>;
        delete(webhookId: string): Promise<void>;
        sendTest(webhookId: string): Promise<WebhookDeliveryResponse>;
        deliveries(webhookId: string, query?: Record<string, unknown>): Promise<WebhookDeliveryListResponse>;
        retryDelivery(webhookId: string, deliveryId: string): Promise<WebhookDeliveryResponse>;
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
