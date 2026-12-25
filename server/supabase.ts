import 'dotenv/config';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export const PAYMENT_QR_BUCKET = 'payment-qr';
export const MAX_QR_FILE_BYTES = 4 * 1024 * 1024; // 4 MB (fits within Vercel 4.5 MB function payload cap)

export function cleanEnvVar(value: string | undefined): string {
  if (!value) {
    return '';
  }
  const trimmed = value.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

export interface SupabaseEnvDiagnostics {
  configured: boolean;
  validUrl: boolean;
  missing: string[];
  invalid: string[];
  hasUrl: boolean;
  hasAnonKey: boolean;
  hasServiceRoleKey: boolean;
}

export interface SupabaseHealthReport {
  status: 'ok' | 'degraded';
  backend: 'Connected';
  environmentConfiguration: 'Valid' | 'Invalid';
  supabase: 'Connected' | 'Disconnected' | 'Not Configured';
  database: 'Connected' | 'Disconnected' | 'Not Configured';
  storage: 'Connected' | 'Disconnected' | 'Not Configured';
  platform: 'vercel' | 'render' | 'node';
  checks: {
    env: {
      valid: boolean;
      missing: string[];
      invalid: string[];
    };
    supabaseAuth: {
      connected: boolean;
      failureCategory?: string;
    };
    database: {
      connected: boolean;
      websiteSettingsReady: boolean;
      adminUsersReady: boolean;
      adminConfigured: boolean;
      failureCategory?: string;
    };
    storage: {
      connected: boolean;
      bucket: string;
      public: boolean;
      failureCategory?: string;
    };
  };
}

function readSupabaseConfig() {
  const url = cleanEnvVar(process.env.SUPABASE_URL).replace(/\/+$/, '');
  const anonKey = cleanEnvVar(process.env.SUPABASE_ANON_KEY);
  const serviceRoleKey = cleanEnvVar(process.env.SUPABASE_SERVICE_ROLE_KEY);

  let validUrl = false;
  if (url) {
    try {
      const parsed = new URL(url);
      validUrl = parsed.protocol === 'https:' || parsed.protocol === 'http:';
    } catch {
      validUrl = false;
    }
  }

  const missing: string[] = [];
  const invalid: string[] = [];

  if (!url) {
    missing.push('SUPABASE_URL');
  } else if (!validUrl) {
    invalid.push('SUPABASE_URL (must be a valid https:// URL)');
  }

  if (!anonKey) {
    missing.push('SUPABASE_ANON_KEY');
  }
  if (!serviceRoleKey) {
    missing.push('SUPABASE_SERVICE_ROLE_KEY');
  }

  return {
    url,
    anonKey,
    serviceRoleKey,
    diagnostics: {
      configured: Boolean(url && validUrl && anonKey && serviceRoleKey),
      validUrl,
      missing,
      invalid,
      hasUrl: Boolean(url),
      hasAnonKey: Boolean(anonKey),
      hasServiceRoleKey: Boolean(serviceRoleKey),
    } satisfies SupabaseEnvDiagnostics,
  };
}

const initialConfig = readSupabaseConfig();

// Centralized server-side Supabase admin client (Service Role Key NEVER leaves the server)
let cachedAdminClient: SupabaseClient | null = initialConfig.diagnostics
  .configured
  ? createClient(initialConfig.url, initialConfig.serviceRoleKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
        detectSessionInUrl: false,
      },
    })
  : null;

let cachedAdminConfigKey = initialConfig.diagnostics.configured
  ? `${initialConfig.url}|${initialConfig.serviceRoleKey.length}`
  : '';

let startupLogged = false;

export function getRuntimePlatform(): 'vercel' | 'render' | 'node' {
  if (process.env.VERCEL) {
    return 'vercel';
  }
  if (process.env.RENDER) {
    return 'render';
  }
  return 'node';
}

export function getSupabaseEnvDiagnostics(): SupabaseEnvDiagnostics {
  return readSupabaseConfig().diagnostics;
}

export function isSupabaseConfigured(): boolean {
  return readSupabaseConfig().diagnostics.configured;
}

export function logSupabaseStartupDiagnostics(): void {
  if (startupLogged) {
    return;
  }
  startupLogged = true;

  const diag = getSupabaseEnvDiagnostics();
  const platform = getRuntimePlatform();

  if (diag.configured) {
    console.info(
      `[Startup] Supabase server configuration valid (platform: ${platform}).`,
    );
    return;
  }

  const issues: string[] = [];
  if (diag.missing.length > 0) {
    issues.push(`missing: ${diag.missing.join(', ')}`);
  }
  if (diag.invalid.length > 0) {
    issues.push(`invalid: ${diag.invalid.join(', ')}`);
  }

  console.warn(
    `[Startup] Supabase configuration incomplete on ${platform} (${issues.join('; ')}). Set SUPABASE_URL, SUPABASE_ANON_KEY, and SUPABASE_SERVICE_ROLE_KEY in server environment variables and redeploy.`,
  );
}

/**
 * Returns the centralized server-side Supabase Admin client (Service Role).
 * Never import or expose this module in frontend browser code.
 */
export function getSupabaseAdmin(): SupabaseClient | null {
  const current = readSupabaseConfig();
  if (!current.diagnostics.configured) {
    return null;
  }

  const key = `${current.url}|${current.serviceRoleKey.length}`;
  if (!cachedAdminClient || cachedAdminConfigKey !== key) {
    cachedAdminClient = createClient(current.url, current.serviceRoleKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
        detectSessionInUrl: false,
      },
    });
    cachedAdminConfigKey = key;
  }

  return cachedAdminClient;
}

/**
 * Creates a clean, non-persisting Supabase Auth client for individual sign-in
 * or token-refresh operations so concurrent requests on Render never share
 * mutable in-memory auth state.
 */
export function createSupabaseAuthClient(): SupabaseClient | null {
  const current = readSupabaseConfig();
  if (!current.diagnostics.configured) {
    return null;
  }

  return createClient(current.url, current.anonKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
  });
}

/**
 * Runs a safe, secret-free diagnostic check of environment config, Supabase Auth,
 * database tables (website_settings, admin_users), and the payment-qr storage bucket.
 */
export async function runSupabaseHealthCheck(): Promise<SupabaseHealthReport> {
  const platform = getRuntimePlatform();
  const envDiag = getSupabaseEnvDiagnostics();

  if (!envDiag.configured) {
    return {
      status: 'degraded',
      backend: 'Connected',
      environmentConfiguration: 'Invalid',
      supabase: 'Not Configured',
      database: 'Not Configured',
      storage: 'Not Configured',
      platform,
      checks: {
        env: {
          valid: false,
          missing: envDiag.missing,
          invalid: envDiag.invalid,
        },
        supabaseAuth: {
          connected: false,
          failureCategory: 'missing_environment_variables',
        },
        database: {
          connected: false,
          websiteSettingsReady: false,
          adminUsersReady: false,
          adminConfigured: false,
          failureCategory: 'missing_environment_variables',
        },
        storage: {
          connected: false,
          bucket: PAYMENT_QR_BUCKET,
          public: false,
          failureCategory: 'missing_environment_variables',
        },
      },
    };
  }

  const admin = getSupabaseAdmin();
  if (!admin) {
    return {
      status: 'degraded',
      backend: 'Connected',
      environmentConfiguration: 'Invalid',
      supabase: 'Disconnected',
      database: 'Disconnected',
      storage: 'Disconnected',
      platform,
      checks: {
        env: { valid: false, missing: envDiag.missing, invalid: envDiag.invalid },
        supabaseAuth: {
          connected: false,
          failureCategory: 'client_initialization_failed',
        },
        database: {
          connected: false,
          websiteSettingsReady: false,
          adminUsersReady: false,
          adminConfigured: false,
          failureCategory: 'client_initialization_failed',
        },
        storage: {
          connected: false,
          bucket: PAYMENT_QR_BUCKET,
          public: false,
          failureCategory: 'client_initialization_failed',
        },
      },
    };
  }

  // 1. Check Supabase Auth reachability (also validates service role key)
  let authConnected = false;
  let authFailure: string | undefined;
  try {
    const { error } = await admin.auth.admin.listUsers({
      page: 1,
      perPage: 1,
    });
    if (error) {
      authFailure = 'supabase_auth_or_service_key_error';
    } else {
      authConnected = true;
    }
  } catch {
    authFailure = 'supabase_network_error';
  }

  // 2. Check Database tables (website_settings & admin_users)
  let websiteSettingsReady = false;
  let adminUsersReady = false;
  let adminConfigured = false;
  let dbFailure: string | undefined;

  try {
    const [settingsRes, adminsRes] = await Promise.all([
      admin
        .from('website_settings')
        .select('id', { count: 'exact', head: true }),
      admin.from('admin_users').select('id', { count: 'exact', head: true }),
    ]);

    if (!settingsRes.error) {
      websiteSettingsReady = true;
    } else {
      dbFailure = 'website_settings_table_error';
    }

    if (!adminsRes.error) {
      adminUsersReady = true;
      adminConfigured = (adminsRes.count ?? 0) > 0;
    } else if (!dbFailure) {
      dbFailure = 'admin_users_table_error';
    }

    if (websiteSettingsReady && adminUsersReady && !adminConfigured) {
      dbFailure = 'no_admin_user_linked_in_admin_users';
    }
  } catch {
    dbFailure = 'database_network_error';
  }

  const dbConnected = websiteSettingsReady && adminUsersReady;

  // 3. Check Storage bucket (payment-qr)
  let storageConnected = false;
  let bucketIsPublic = false;
  let storageFailure: string | undefined;

  try {
    const { data: bucket, error } =
      await admin.storage.getBucket(PAYMENT_QR_BUCKET);
    if (error || !bucket) {
      storageFailure = 'payment_qr_bucket_missing_or_inaccessible';
    } else {
      storageConnected = true;
      bucketIsPublic = Boolean(bucket.public);
      if (!bucketIsPublic) {
        storageFailure = 'payment_qr_bucket_not_public';
      }
    }
  } catch {
    storageFailure = 'storage_network_error';
  }

  const allHealthy =
    authConnected &&
    dbConnected &&
    adminConfigured &&
    storageConnected &&
    bucketIsPublic;

  return {
    status: allHealthy ? 'ok' : 'degraded',
    backend: 'Connected',
    environmentConfiguration: 'Valid',
    supabase: authConnected ? 'Connected' : 'Disconnected',
    database: dbConnected ? 'Connected' : 'Disconnected',
    storage: storageConnected && bucketIsPublic ? 'Connected' : 'Disconnected',
    platform,
    checks: {
      env: {
        valid: true,
        missing: [],
        invalid: [],
      },
      supabaseAuth: {
        connected: authConnected,
        ...(authFailure ? { failureCategory: authFailure } : {}),
      },
      database: {
        connected: dbConnected,
        websiteSettingsReady,
        adminUsersReady,
        adminConfigured,
        ...(dbFailure ? { failureCategory: dbFailure } : {}),
      },
      storage: {
        connected: storageConnected,
        bucket: PAYMENT_QR_BUCKET,
        public: bucketIsPublic,
        ...(storageFailure ? { failureCategory: storageFailure } : {}),
      },
    },
  };
}
