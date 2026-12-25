import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import express, {
  type Express,
  type NextFunction,
  type Request,
  type Response,
} from 'express';
import multer from 'multer';

const DEFAULT_HELPLINE_NUMBER = '0000-000-000';
const DEFAULT_PAYMENT_QR_URL = '/payment-qr-placeholder.svg';
const PAYMENT_QR_BUCKET = 'payment-qr';
const MAX_QR_FILE_BYTES = 4 * 1024 * 1024; // 4 MB (fits within Vercel 4.5 MB function payload cap)

function cleanEnvVar(value: string | undefined): string {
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

// Server-side Supabase configuration (service role key never leaves server)
const SUPABASE_URL = cleanEnvVar(process.env.SUPABASE_URL).replace(/\/+$/, '');
const SUPABASE_ANON_KEY = cleanEnvVar(process.env.SUPABASE_ANON_KEY);
const SUPABASE_SERVICE_ROLE_KEY = cleanEnvVar(
  process.env.SUPABASE_SERVICE_ROLE_KEY,
);

const IS_SUPABASE_CONFIGURED = Boolean(
  SUPABASE_URL && SUPABASE_ANON_KEY && SUPABASE_SERVICE_ROLE_KEY,
);

const supabaseAdmin: SupabaseClient | null = IS_SUPABASE_CONFIGURED
  ? createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    })
  : null;

const supabaseAuthClient: SupabaseClient | null = IS_SUPABASE_CONFIGURED
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    })
  : null;

// Ephemeral or configured signing secret for local preview mode sessions
const SESSION_SIGNING_SECRET =
  process.env.SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');
const SESSION_TTL_MS = 8 * 60 * 60 * 1000; // 8 hours
const revokedTokens = new Set<string>();

// Confined local storage paths (used only when Supabase secrets are not yet configured;
// uses /tmp on read-only Vercel serverless filesystems)
const LOCAL_DATA_DIR = process.env.VERCEL
  ? path.resolve('/tmp', 'punjab-lottery-local-data')
  : path.resolve(process.cwd(), '.local-data');
const LOCAL_SETTINGS_PATH = path.resolve(LOCAL_DATA_DIR, 'settings.json');
const LOCAL_ADMIN_PATH = path.resolve(LOCAL_DATA_DIR, 'admin.json');
const LOCAL_QR_DIR = path.resolve(LOCAL_DATA_DIR, 'payment-qr');

interface WebsiteSettings {
  helplineNumber: string;
  paymentQrImageUrl: string;
  updatedAt: string;
}

interface AdminIdentity {
  id: string;
  username: string;
  email: string;
}

interface LocalAdminRecord {
  id: string;
  username: string;
  email: string;
  salt: string;
  passwordHash: string;
  createdAt: string;
}

interface AuthenticatedRequest extends Request {
  admin?: AdminIdentity;
  bearerToken?: string;
}

// Per-IP login rate limiter (10 attempts per 15 minutes)
const loginAttempts = new Map<string, { count: number; resetAt: number }>();
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const MAX_LOGIN_ATTEMPTS = 10;

function checkLoginRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = loginAttempts.get(ip);
  if (!entry || now > entry.resetAt) {
    loginAttempts.set(ip, { count: 1, resetAt: now + LOGIN_WINDOW_MS });
    return true;
  }
  if (entry.count >= MAX_LOGIN_ATTEMPTS) {
    return false;
  }
  entry.count += 1;
  return true;
}

function resetLoginRateLimit(ip: string): void {
  loginAttempts.delete(ip);
}

function ensureLocalDirs(): void {
  fs.mkdirSync(LOCAL_QR_DIR, { recursive: true });
}

function isSafeImageUrl(url: string): boolean {
  if (typeof url !== 'string' || url.length === 0 || url.length > 2048) {
    return false;
  }
  if (url.startsWith('/') && !url.startsWith('//')) {
    return true;
  }
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function validateHelplineNumber(raw: unknown): string | null {
  if (typeof raw !== 'string') {
    return null;
  }
  const cleaned = raw.trim();
  if (cleaned.length < 4 || cleaned.length > 30) {
    return null;
  }
  if (!/^[0-9+\-()\s]+$/.test(cleaned)) {
    return null;
  }
  const digitCount = (cleaned.match(/\d/g) || []).length;
  if (digitCount < 4) {
    return null;
  }
  return cleaned;
}

function detectValidImageType(
  buffer: Buffer,
  _declaredMime?: string,
): { ext: 'png' | 'jpg'; mime: 'image/png' | 'image/jpeg' } | null {
  if (!buffer || buffer.length < 12) {
    return null;
  }

  const isPng =
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a;

  if (isPng) {
    return { ext: 'png', mime: 'image/png' };
  }

  const isJpeg = buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  if (isJpeg) {
    return { ext: 'jpg', mime: 'image/jpeg' };
  }

  return null;
}

function hashPassword(
  password: string,
  saltHex?: string,
): {
  salt: string;
  hash: string;
} {
  const salt = saltHex || crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash };
}

function verifyPasswordHash(
  password: string,
  salt: string,
  expectedHashHex: string,
): boolean {
  const { hash } = hashPassword(password, salt);
  const actualBuf = Buffer.from(hash, 'hex');
  const expectedBuf = Buffer.from(expectedHashHex, 'hex');
  if (actualBuf.length !== expectedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

function signLocalToken(admin: AdminIdentity): string {
  const payload = Buffer.from(
    JSON.stringify({
      sub: admin.id,
      username: admin.username,
      email: admin.email,
      exp: Date.now() + SESSION_TTL_MS,
      jti: crypto.randomBytes(12).toString('hex'),
    }),
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SIGNING_SECRET)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function verifyLocalToken(token: string): AdminIdentity | null {
  if (revokedTokens.has(token)) {
    return null;
  }
  const parts = token.split('.');
  if (parts.length !== 2) {
    return null;
  }
  const [payloadB64, sigB64] = parts;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SIGNING_SECRET)
    .update(payloadB64)
    .digest('base64url');

  const actualBuf = Buffer.from(sigB64);
  const expectedBuf = Buffer.from(expectedSig);
  if (
    actualBuf.length !== expectedBuf.length ||
    !crypto.timingSafeEqual(actualBuf, expectedBuf)
  ) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(payloadB64, 'base64url').toString('utf8'),
    ) as {
      sub?: string;
      username?: string;
      email?: string;
      exp?: number;
    };
    if (
      !parsed.sub ||
      !parsed.username ||
      !parsed.email ||
      !parsed.exp ||
      Date.now() > parsed.exp
    ) {
      return null;
    }
    return {
      id: parsed.sub,
      username: parsed.username,
      email: parsed.email,
    };
  } catch {
    return null;
  }
}

function readLocalAdmin(): LocalAdminRecord | null {
  try {
    if (!fs.existsSync(LOCAL_ADMIN_PATH)) {
      return null;
    }
    const raw = fs.readFileSync(LOCAL_ADMIN_PATH, 'utf8');
    const parsed = JSON.parse(raw) as LocalAdminRecord;
    if (
      parsed.id &&
      parsed.username &&
      parsed.email &&
      parsed.salt &&
      parsed.passwordHash
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

function needsLocalInitialSetup(): boolean {
  if (IS_SUPABASE_CONFIGURED) {
    return false;
  }
  if (process.env.VERCEL || process.env.RENDER) {
    return false;
  }
  if (cleanEnvVar(process.env.ADMIN_PASSWORD)) {
    return false;
  }
  return readLocalAdmin() === null;
}

function readLocalSettings(): WebsiteSettings {
  try {
    if (fs.existsSync(LOCAL_SETTINGS_PATH)) {
      const raw = fs.readFileSync(LOCAL_SETTINGS_PATH, 'utf8');
      const parsed = JSON.parse(raw) as Partial<WebsiteSettings>;
      return {
        helplineNumber:
          validateHelplineNumber(parsed.helplineNumber) ||
          DEFAULT_HELPLINE_NUMBER,
        paymentQrImageUrl:
          parsed.paymentQrImageUrl && isSafeImageUrl(parsed.paymentQrImageUrl)
            ? parsed.paymentQrImageUrl
            : DEFAULT_PAYMENT_QR_URL,
        updatedAt: parsed.updatedAt || new Date().toISOString(),
      };
    }
  } catch {
    // Fall back to defaults cleanly
  }
  return {
    helplineNumber: DEFAULT_HELPLINE_NUMBER,
    paymentQrImageUrl: DEFAULT_PAYMENT_QR_URL,
    updatedAt: new Date().toISOString(),
  };
}

function writeLocalSettings(settings: WebsiteSettings): void {
  ensureLocalDirs();
  fs.writeFileSync(
    LOCAL_SETTINGS_PATH,
    JSON.stringify(settings, null, 2),
    'utf8',
  );
}

async function getWebsiteSettings(): Promise<WebsiteSettings> {
  if (IS_SUPABASE_CONFIGURED && supabaseAdmin) {
    const { data, error } = await supabaseAdmin
      .from('website_settings')
      .select('helpline_number, payment_qr_image_url, updated_at')
      .eq('id', 1)
      .maybeSingle();

    if (error) {
      console.error('Supabase settings read error:', error.message);
      throw new Error('Failed to load website settings.');
    }

    if (!data) {
      return {
        helplineNumber: DEFAULT_HELPLINE_NUMBER,
        paymentQrImageUrl: DEFAULT_PAYMENT_QR_URL,
        updatedAt: new Date().toISOString(),
      };
    }

    return {
      helplineNumber:
        validateHelplineNumber(data.helpline_number) || DEFAULT_HELPLINE_NUMBER,
      paymentQrImageUrl:
        data.payment_qr_image_url && isSafeImageUrl(data.payment_qr_image_url)
          ? data.payment_qr_image_url
          : DEFAULT_PAYMENT_QR_URL,
      updatedAt: data.updated_at || new Date().toISOString(),
    };
  }

  return readLocalSettings();
}

async function updateHelplineSetting(
  helplineNumber: string,
): Promise<WebsiteSettings> {
  const updatedAt = new Date().toISOString();

  if (IS_SUPABASE_CONFIGURED && supabaseAdmin) {
    const current = await getWebsiteSettings();
    const { data, error } = await supabaseAdmin
      .from('website_settings')
      .upsert(
        {
          id: 1,
          helpline_number: helplineNumber,
          payment_qr_image_url: current.paymentQrImageUrl,
          updated_at: updatedAt,
        },
        { onConflict: 'id' },
      )
      .select('helpline_number, payment_qr_image_url, updated_at')
      .single();

    if (error || !data) {
      console.error('Supabase helpline update error:', error?.message);
      throw new Error('Unable to save helpline number.');
    }

    return {
      helplineNumber: data.helpline_number,
      paymentQrImageUrl: data.payment_qr_image_url,
      updatedAt: data.updated_at,
    };
  }

  const current = readLocalSettings();
  const next: WebsiteSettings = {
    ...current,
    helplineNumber,
    updatedAt,
  };
  writeLocalSettings(next);
  return next;
}

async function uploadAndSavePaymentQr(
  buffer: Buffer,
  fileMeta: { ext: 'png' | 'jpg'; mime: 'image/png' | 'image/jpeg' },
): Promise<WebsiteSettings> {
  const safeFilename = `qr-${Date.now()}-${crypto.randomBytes(8).toString('hex')}.${fileMeta.ext}`;
  const updatedAt = new Date().toISOString();

  if (IS_SUPABASE_CONFIGURED && supabaseAdmin) {
    let { error: uploadError } = await supabaseAdmin.storage
      .from(PAYMENT_QR_BUCKET)
      .upload(safeFilename, buffer, {
        contentType: fileMeta.mime,
        upsert: false,
      });

    if (
      uploadError &&
      /bucket.*not found/i.test(uploadError.message || '')
    ) {
      await supabaseAdmin.storage.createBucket(PAYMENT_QR_BUCKET, {
        public: true,
        fileSizeLimit: MAX_QR_FILE_BYTES,
        allowedMimeTypes: ['image/png', 'image/jpeg'],
      });
      const retry = await supabaseAdmin.storage
        .from(PAYMENT_QR_BUCKET)
        .upload(safeFilename, buffer, {
          contentType: fileMeta.mime,
          upsert: false,
        });
      uploadError = retry.error;
    }

    if (uploadError) {
      console.error('Supabase storage upload error:', uploadError.message);
      throw new Error('Unable to upload payment QR code to storage.');
    }

    const { data: publicUrlData } = supabaseAdmin.storage
      .from(PAYMENT_QR_BUCKET)
      .getPublicUrl(safeFilename);

    const newUrl = publicUrlData.publicUrl;
    if (!isSafeImageUrl(newUrl)) {
      throw new Error('Invalid storage URL returned for payment QR code.');
    }

    const current = await getWebsiteSettings();
    const { data, error: dbError } = await supabaseAdmin
      .from('website_settings')
      .upsert(
        {
          id: 1,
          helpline_number: current.helplineNumber,
          payment_qr_image_url: newUrl,
          updated_at: updatedAt,
        },
        { onConflict: 'id' },
      )
      .select('helpline_number, payment_qr_image_url, updated_at')
      .single();

    if (dbError || !data) {
      console.error('Supabase QR URL update error:', dbError?.message);
      throw new Error('Uploaded QR image but failed to save settings.');
    }

    return {
      helplineNumber: data.helpline_number,
      paymentQrImageUrl: data.payment_qr_image_url,
      updatedAt: data.updated_at,
    };
  }

  ensureLocalDirs();
  const targetPath = path.resolve(LOCAL_QR_DIR, safeFilename);
  if (!targetPath.startsWith(LOCAL_QR_DIR + path.sep)) {
    throw new Error('Invalid upload target path.');
  }

  fs.writeFileSync(targetPath, buffer);

  const current = readLocalSettings();
  const next: WebsiteSettings = {
    ...current,
    paymentQrImageUrl: `/uploads/payment-qr/${safeFilename}`,
    updatedAt,
  };
  writeLocalSettings(next);
  return next;
}

async function resolveSupabaseAdminRecord(
  identifier: string,
): Promise<AdminIdentity | null> {
  if (!supabaseAdmin) {
    return null;
  }

  const normalized = identifier.trim().toLowerCase();
  const { data: adminRows, error } = await supabaseAdmin
    .from('admin_users')
    .select('id, username, email');

  if (error) {
    console.error('Supabase admin_users lookup error:', error.message);
  }

  if (!error && Array.isArray(adminRows) && adminRows.length > 0) {
    const matched = adminRows.find(
      (row) =>
        row.username?.trim().toLowerCase() === normalized ||
        row.email?.trim().toLowerCase() === normalized,
    );
    if (matched) {
      return {
        id: matched.id,
        username: matched.username,
        email: matched.email,
      };
    }
    return null;
  }

  const envEmail = cleanEnvVar(process.env.ADMIN_EMAIL).toLowerCase();
  const envUsername = cleanEnvVar(process.env.ADMIN_USERNAME).toLowerCase();
  if (
    envEmail &&
    (normalized === envEmail || (envUsername && normalized === envUsername))
  ) {
    return {
      id: '',
      username: cleanEnvVar(process.env.ADMIN_USERNAME) || envEmail,
      email: cleanEnvVar(process.env.ADMIN_EMAIL),
    };
  }

  return null;
}

async function verifySupabaseBearerAdmin(
  token: string,
): Promise<AdminIdentity | null> {
  if (!supabaseAdmin) {
    return null;
  }

  const { data, error } = await supabaseAdmin.auth.getUser(token);
  if (error || !data?.user) {
    return null;
  }

  const user = data.user;
  const { data: adminRow, error: adminErr } = await supabaseAdmin
    .from('admin_users')
    .select('id, username, email')
    .eq('id', user.id)
    .maybeSingle();

  if (adminErr) {
    console.error('Supabase admin_users verify error:', adminErr.message);
  }

  if (!adminErr && adminRow) {
    return {
      id: adminRow.id,
      username: adminRow.username,
      email: adminRow.email,
    };
  }

  const envEmail = cleanEnvVar(process.env.ADMIN_EMAIL).toLowerCase();
  if (envEmail && user.email?.trim().toLowerCase() === envEmail) {
    return {
      id: user.id,
      username: cleanEnvVar(process.env.ADMIN_USERNAME) || user.email,
      email: user.email,
    };
  }

  return null;
}

async function requireAdmin(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Unauthorized. Please log in.' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Unauthorized. Please log in.' });
    return;
  }

  try {
    const admin = IS_SUPABASE_CONFIGURED
      ? await verifySupabaseBearerAdmin(token)
      : verifyLocalToken(token);

    if (!admin) {
      res
        .status(401)
        .json({ error: 'Session expired or unauthorized administrator.' });
      return;
    }

    req.admin = admin;
    req.bearerToken = token;
    next();
  } catch (err) {
    console.error('Admin verification error:', err);
    res.status(401).json({ error: 'Unable to verify administrator session.' });
  }
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_QR_FILE_BYTES,
    files: 1,
  },
});

export function createApiApp(): Express {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // Prevent express.json() from overwriting req.body if a serverless runtime pre-parsed JSON,
  // while leaving multipart/form-data streams untouched for multer.
  app.use((req: Request, _res: Response, next: NextFunction) => {
    const contentType = req.headers['content-type'] || '';
    if (contentType.includes('application/json')) {
      const existingBody = req.body as unknown;
      if (
        existingBody &&
        typeof existingBody === 'object' &&
        !Buffer.isBuffer(existingBody) &&
        Object.keys(existingBody as Record<string, unknown>).length > 0
      ) {
        (req as Request & { _body?: boolean })._body = true;
      } else if (typeof existingBody === 'string' && existingBody.trim()) {
        try {
          req.body = JSON.parse(existingBody);
          (req as Request & { _body?: boolean })._body = true;
        } catch {
          // Let express.json() handle malformed JSON
        }
      } else if (Buffer.isBuffer(existingBody) && existingBody.length > 0) {
        try {
          req.body = JSON.parse(existingBody.toString('utf8'));
          (req as Request & { _body?: boolean })._body = true;
        } catch {
          // Let express.json() handle malformed JSON
        }
      }
    }
    next();
  });

  app.use(express.json({ limit: '1mb' }));

  // Lightweight health check endpoint for Render / cloud hosting
  app.get('/api/health', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({ status: 'ok' });
  });

  // Public read-only endpoint for homepage helpline number & payment QR URL
  app.get('/api/settings', async (_req: Request, res: Response) => {
    try {
      const settings = await getWebsiteSettings();
      res.setHeader('Cache-Control', 'no-store');
      res.json(settings);
    } catch {
      res.status(500).json({ error: 'Failed to load website settings.' });
    }
  });

  // Serve locally uploaded QR images in preview mode with strict path confinement
  app.get('/uploads/payment-qr/:filename', (req: Request, res: Response) => {
    const rawFilename = req.params.filename;
    const filename = Array.isArray(rawFilename) ? rawFilename[0] : rawFilename;
    if (!filename || !/^qr-\d+-[a-f0-9]{16}\.(png|jpg|jpeg)$/.test(filename)) {
      res.status(404).end();
      return;
    }

    const resolvedPath = path.resolve(LOCAL_QR_DIR, filename);
    if (!resolvedPath.startsWith(LOCAL_QR_DIR + path.sep)) {
      res.status(403).end();
      return;
    }

    if (!fs.existsSync(resolvedPath)) {
      res.status(404).end();
      return;
    }

    const contentType = filename.endsWith('.png') ? 'image/png' : 'image/jpeg';
    res.setHeader('Content-Type', contentType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.sendFile(resolvedPath);
  });

  // Minimal admin initialization status (reveals no secrets or internals)
  app.get('/api/admin/status', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      needsInitialSetup: needsLocalInitialSetup(),
    });
  });

  // One-time controlled local admin claim (disabled permanently once claimed or when Supabase/env password is set)
  app.post('/api/admin/setup', (req: Request, res: Response) => {
    if (!needsLocalInitialSetup()) {
      res
        .status(403)
        .json({ error: 'Administrator account is already configured.' });
      return;
    }

    const { username, email, password } = req.body as {
      username?: unknown;
      email?: unknown;
      password?: unknown;
    };

    const cleanUsername = typeof username === 'string' ? username.trim() : '';
    const cleanEmail = typeof email === 'string' ? email.trim() : '';
    const cleanPassword = typeof password === 'string' ? password : '';

    if (cleanUsername.length < 3 || cleanUsername.length > 50) {
      res.status(400).json({
        error: 'Administrator username must be between 3 and 50 characters.',
      });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (cleanPassword.length < 8 || cleanPassword.length > 128) {
      res
        .status(400)
        .json({ error: 'Password must be at least 8 characters long.' });
      return;
    }

    const { salt, hash } = hashPassword(cleanPassword);
    const adminRecord: LocalAdminRecord = {
      id: crypto.randomUUID(),
      username: cleanUsername,
      email: cleanEmail,
      salt,
      passwordHash: hash,
      createdAt: new Date().toISOString(),
    };

    ensureLocalDirs();
    fs.writeFileSync(
      LOCAL_ADMIN_PATH,
      JSON.stringify(adminRecord, null, 2),
      'utf8',
    );

    const adminIdentity: AdminIdentity = {
      id: adminRecord.id,
      username: adminRecord.username,
      email: adminRecord.email,
    };
    const token = signLocalToken(adminIdentity);

    res.status(201).json({
      token,
      admin: {
        username: adminIdentity.username,
        email: adminIdentity.email,
      },
    });
  });

  // Secure Admin Login (Username or Email ID + Password)
  app.post('/api/admin/login', async (req: Request, res: Response) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (!checkLoginRateLimit(clientIp)) {
      res.status(429).json({
        error: 'Too many login attempts. Please try again in 15 minutes.',
      });
      return;
    }

    const { identifier, password } = req.body as {
      identifier?: unknown;
      password?: unknown;
    };

    const cleanIdentifier =
      typeof identifier === 'string' ? identifier.trim() : '';
    const cleanPassword = typeof password === 'string' ? password : '';

    if (!cleanIdentifier || !cleanPassword) {
      res
        .status(400)
        .json({ error: 'Please enter both Username / Email ID and Password.' });
      return;
    }

    try {
      if (IS_SUPABASE_CONFIGURED && supabaseAuthClient && supabaseAdmin) {
        const authorizedAdmin =
          await resolveSupabaseAdminRecord(cleanIdentifier);

        if (!authorizedAdmin) {
          res.status(401).json({ error: 'Invalid administrator credentials.' });
          return;
        }

        const { data, error } =
          await supabaseAuthClient.auth.signInWithPassword({
            email: authorizedAdmin.email,
            password: cleanPassword,
          });

        if (error || !data.session || !data.user) {
          res.status(401).json({ error: 'Invalid administrator credentials.' });
          return;
        }

        if (authorizedAdmin.id && data.user.id !== authorizedAdmin.id) {
          res.status(403).json({ error: 'Account is not authorized as admin.' });
          return;
        }

        resetLoginRateLimit(clientIp);
        res.json({
          token: data.session.access_token,
          admin: {
            username: authorizedAdmin.username,
            email: authorizedAdmin.email,
          },
        });
        return;
      }

      // Server-env password fallback (when Supabase is not configured)
      const envPassword = cleanEnvVar(process.env.ADMIN_PASSWORD);
      if (envPassword) {
        const envUsername = (
          cleanEnvVar(process.env.ADMIN_USERNAME) || 'admin'
        ).toLowerCase();
        const envEmail = (
          cleanEnvVar(process.env.ADMIN_EMAIL) ||
          'admin@punjablotterytickets.local'
        ).toLowerCase();
        const normalizedId = cleanIdentifier.toLowerCase();

        const idMatches =
          normalizedId === envUsername || normalizedId === envEmail;

        const salt = crypto.randomBytes(16).toString('hex');
        const expected = hashPassword(envPassword, salt).hash;
        const passwordMatches = verifyPasswordHash(
          cleanPassword,
          salt,
          expected,
        );

        if (!idMatches || !passwordMatches) {
          res.status(401).json({ error: 'Invalid administrator credentials.' });
          return;
        }

        resetLoginRateLimit(clientIp);
        const identity: AdminIdentity = {
          id: 'env-admin',
          username: cleanEnvVar(process.env.ADMIN_USERNAME) || 'admin',
          email:
            cleanEnvVar(process.env.ADMIN_EMAIL) ||
            'admin@punjablotterytickets.local',
        };
        const token = signLocalToken(identity);
        res.json({
          token,
          admin: { username: identity.username, email: identity.email },
        });
        return;
      }

      if (process.env.VERCEL || process.env.RENDER) {
        const hostName = process.env.RENDER ? 'Render' : 'Vercel';
        res.status(503).json({
          error: `Supabase environment variables are not active on this ${hostName} deployment yet. Verify SUPABASE_URL, SUPABASE_ANON_KEY, and SUPABASE_SERVICE_ROLE_KEY in ${hostName} Environment Variables and redeploy.`,
        });
        return;
      }

      const localAdmin = readLocalAdmin();
      if (!localAdmin) {
        res.status(403).json({
          error:
            'Administrator account is not initialized yet. Complete initial setup first.',
        });
        return;
      }

      const normalizedId = cleanIdentifier.toLowerCase();
      const idMatches =
        normalizedId === localAdmin.username.toLowerCase() ||
        normalizedId === localAdmin.email.toLowerCase();
      const passwordMatches = verifyPasswordHash(
        cleanPassword,
        localAdmin.salt,
        localAdmin.passwordHash,
      );

      if (!idMatches || !passwordMatches) {
        res.status(401).json({ error: 'Invalid administrator credentials.' });
        return;
      }

      resetLoginRateLimit(clientIp);
      const identity: AdminIdentity = {
        id: localAdmin.id,
        username: localAdmin.username,
        email: localAdmin.email,
      };
      const token = signLocalToken(identity);
      res.json({
        token,
        admin: { username: identity.username, email: identity.email },
      });
    } catch (err) {
      console.error('Admin login error:', err);
      res.status(500).json({ error: 'Authentication failed. Please retry.' });
    }
  });

  // Verify active admin session
  app.get(
    '/api/admin/session',
    requireAdmin,
    (req: AuthenticatedRequest, res: Response) => {
      res.setHeader('Cache-Control', 'no-store');
      res.json({
        admin: {
          username: req.admin!.username,
          email: req.admin!.email,
        },
      });
    },
  );

  // Admin logout
  app.post(
    '/api/admin/logout',
    requireAdmin,
    (req: AuthenticatedRequest, res: Response) => {
      if (req.bearerToken && !IS_SUPABASE_CONFIGURED) {
        revokedTokens.add(req.bearerToken);
      }
      res.json({ ok: true });
    },
  );

  // Protected Setting 1: Update Helpline Number
  app.put(
    '/api/admin/settings/helpline',
    requireAdmin,
    async (req: AuthenticatedRequest, res: Response) => {
      const validated = validateHelplineNumber(
        (req.body as { helplineNumber?: unknown })?.helplineNumber,
      );
      if (!validated) {
        res.status(400).json({
          error:
            'Please enter a valid helpline number (digits, spaces, +, -, or parentheses).',
        });
        return;
      }

      try {
        const updated = await updateHelplineSetting(validated);
        res.json(updated);
      } catch {
        res.status(500).json({ error: 'Failed to save helpline number.' });
      }
    },
  );

  // Protected Setting 2: Upload & Save Payment QR Code Image (PNG, JPG, JPEG)
  app.post(
    '/api/admin/settings/payment-qr',
    requireAdmin,
    (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      upload.single('qrImage')(req, res, (err: unknown) => {
        if (err instanceof multer.MulterError) {
          if (err.code === 'LIMIT_FILE_SIZE') {
            res.status(400).json({
              error: 'QR code image must be smaller than 4 MB.',
            });
            return;
          }
          res.status(400).json({ error: 'Invalid file upload request.' });
          return;
        }
        if (err) {
          res.status(400).json({ error: 'Unable to process uploaded image.' });
          return;
        }
        next();
      });
    },
    async (req: AuthenticatedRequest, res: Response) => {
      const file = req.file;
      if (!file) {
        res.status(400).json({ error: 'Please select a QR code image first.' });
        return;
      }

      const detected = detectValidImageType(file.buffer, file.mimetype);
      if (!detected) {
        res.status(400).json({
          error: 'Only valid PNG, JPG, and JPEG image files are supported.',
        });
        return;
      }

      try {
        const updated = await uploadAndSavePaymentQr(file.buffer, detected);
        res.json(updated);
      } catch {
        res.status(500).json({
          error: 'Failed to upload and save payment QR code image.',
        });
      }
    },
  );

  // Ensure malformed JSON or unexpected API errors always return clean JSON
  app.use(
    (
      err: Error & { status?: number; type?: string },
      _req: Request,
      res: Response,
      _next: NextFunction,
    ) => {
      if (err.type === 'entity.parse.failed' || err instanceof SyntaxError) {
        res.status(400).json({ error: 'Invalid JSON request payload.' });
        return;
      }
      const status =
        typeof err.status === 'number' && err.status >= 400 && err.status < 600
          ? err.status
          : 500;
      console.error('API request error:', err.message);
      res.status(status).json({ error: 'An unexpected server error occurred.' });
    },
  );

  return app;
}
