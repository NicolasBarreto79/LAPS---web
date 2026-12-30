export interface CloudflareKVNamespace {
  get(key: string, type: 'text'): Promise<string | null>;
  get<T = unknown>(key: string, type: 'json'): Promise<T | null>;
  get(key: string): Promise<string | null>;
  put(key: string, value: string): Promise<void>;
  delete(key: string): Promise<void>;
}

export interface CloudflareD1PreparedStatement {
  bind(...values: unknown[]): CloudflareD1PreparedStatement;
  first<T = Record<string, unknown>>(colName?: string): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<{ results?: T[]; success: boolean }>;
  run(): Promise<{ success: boolean; meta?: { changes?: number } }>;
}

export interface CloudflareD1Database {
  prepare(query: string): CloudflareD1PreparedStatement;
  batch(statements: CloudflareD1PreparedStatement[]): Promise<unknown[]>;
  exec(query: string): Promise<unknown>;
}

export interface LapsCloudflareEnv {
  LAPS_KV?: CloudflareKVNamespace;
  LAPS_DB?: CloudflareD1Database;
  LAPS_ADMIN_EMAIL?: string;
  LAPS_ADMIN_PASSWORD?: string;
  LAPS_ADMIN_SECRET?: string;
  LAPS_ALLOW_LOCAL_DEFAULT_AUTH?: string;
  RESEND_API_KEY?: string;
  LAPS_FROM_EMAIL?: string;
  NEXT_PUBLIC_SUPABASE_URL?: string;
  NEXT_PUBLIC_SUPABASE_ANON_KEY?: string;
  NEXT_PUBLIC_LAPS_WHATSAPP?: string;
  NEXT_PUBLIC_LAPS_INSTAGRAM?: string;
  NEXT_PUBLIC_LAPS_YOUTUBE?: string;
  NEXT_PUBLIC_LAPS_YOUTUBE_C2_AMS?: string;
  NEXT_PUBLIC_LAPS_YOUTUBE_C1?: string;
  NEXT_PUBLIC_LAPS_FACEBOOK?: string;
}

