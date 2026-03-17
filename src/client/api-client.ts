/**
 * Common interface for both got-based and browser-based HTTP clients.
 * Services depend on this interface instead of the concrete got type.
 */
export interface ApiClient {
  post(endpoint: string, opts?: { body?: string; headers?: Record<string, string> }): { json<T = unknown>(): Promise<T> };
  get(endpoint: string, opts?: { searchParams?: Record<string, string | number> }): { json<T = unknown>(): Promise<T> };
}
