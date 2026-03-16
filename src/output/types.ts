export interface JsonEnvelope<T> {
  ok: boolean;
  schema_version: string;
  data?: T;
  error?: string;
}

export interface FormatOptions {
  json?: boolean;
}
