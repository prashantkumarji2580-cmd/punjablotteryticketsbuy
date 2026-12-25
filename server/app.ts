import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, {
  type Express,
  type NextFunction,
  type Request,
  type Response,
} from 'express';
import multer from 'multer';
import {
  cleanEnvVar,
  createSupabaseAuthClient,
  getRuntimePlatform,
  getSupabaseAdmin,
  getSupabaseEnvDiagnostics,
  isSupabaseConfigured,
  logSupabaseStartupDiagnostics,
  MAX_QR_FILE_BYTES,
  PAYMENT_QR_BUCKET,
  runSupabaseHealthCheck,
} from './supabase.ts';

const DEFAULT_HELPLINE_NUMBER = '0000-000-000';
const DEFAULT_PAYMENT_QR_URL = '/payment-qr-placeholder.svg';

const ACCESS_COOKIE_NAME = 'pl_admin_at';
const REFRESH_COOKIE_NAME = 'pl_admin_rt';
const SESSION_TTL_SECONDS = 8 * 60 * 60; // 8 hours
const REFRESH_TTL_SECONDS = 7 * 24 * 60 * 60; // 7 days

// Ephemeral or configured signing secret for local preview mode sessions
const SESSION_SIGNING_SECRET =
  cleanEnvVar(process.env.SESSION_SECRET) ||
  crypto.randomBytes(32).toString('hex');
const SESSION_TTL_MS = SESSION_TTL_SECONDS * 1000;
const revokedTokens = new Set<string>();

// Confined local storage paths (used only when Supabase is not configured in local dev)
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

type AdminLookupResult =
  | { status: 'found'; admin: AdminIdentity }
  | { status: 'not_found' }
  | { status: 'no_admins_configured' }
  | { status: 'db_error' };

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

function parseCookies(req: Request): Record<string, string> {
  const header = req.headers.cookie;
  const cookies: Record<string, string> = {};
  if (!header) {
    return cookies;
  }
  for (const part of header.split(';')) {
    const eqIndex = part.indexOf('=');
    if (eqIndex <= 0) {
      continue;
    }
    const name = part.slice(0, eqIndex).trim();
    const rawVal = part.slice(eqIndex + 1).trim();
    if (!name) {
      continue;
    }
    try {
      cookies[name] = decodeURIComponent(rawVal);
    } catch {
      cookies[name] = rawVal;
    }
  }
  return cookies;
}

function isSecureRequest(req: Request): boolean {
  const forwardedProto = String(req.headers['x-forwarded-proto'] || '')
    .split(',')[0]
    .trim()
    .toLowerCase();
  return (
    req.secure ||
    forwardedProto === 'https' ||
    Boolean(process.env.VERCEL || process.env.RENDER)
  );
}

function buildCookieHeader(
  req: Request,
  name: string,
  value: string,
  maxAgeSeconds: number,
): string {
  const encoded = encodeURIComponent(value);
  const secure = isSecureRequest(req);
  const parts = [
    `${name}=${encoded}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${maxAgeSeconds}`,
  ];
  if (secure) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  return parts.join('; ');
}

function setAdminSessionCookies(
  req: Request,
  res: Response,
  accessToken: string,
  refreshToken?: string | null,
): void {
  const headers: string[] = [
    buildCookieHeader(req, ACCESS_COOKIE_NAME, accessToken, SESSION_TTL_SECONDS),
  ];
  if (refreshToken) {
    headers.push(
      buildCookieHeader(
        req,
        REFRESH_COOKIE_NAME,
        refreshToken,
        REFRESH_TTL_SECONDS,
      ),
    );
  }
  res.setHeader('Set-Cookie', headers);
}

function clearAdminSessionCookies(req: Request, res: Response): void {
  res.setHeader('Set-Cookie', [
    buildCookieHeader(req, ACCESS_COOKIE_NAME, '', 0),
    buildCookieHeader(req, REFRESH_COOKIE_NAME, '', 0),
  ]);
}

function passesCsrfCheck(req: Request): boolean {
  const requestedWith = String(req.headers['x-requested-with'] || '').trim();
  if (requestedWith.toLowerCase() === 'xmlhttprequest') {
    return true;
  }

  const origin = req.headers.origin;
  const host = String(
    req.headers['x-forwarded-host'] || req.headers.host || '',
  )
    .split(',')[0]
    .trim()
    .toLowerCase();

  if (origin && host) {
    try {
      const originHost = new URL(origin).host.toLowerCase();
      if (originHost === host) {
        return true;
      }
      const allowedOrigins = getAllowedOrigins();
      if (allowedOrigins.has(origin.toLowerCase())) {
        return true;
      }
    } catch {
      return false;
    }
  }

  return false;
}

function getAllowedOrigins(): Set<string> {
  const raw = cleanEnvVar(process.env.ALLOWED_ORIGINS);
  const set = new Set<string>();
  if (!raw) {
    return set;
  }
  for (const item of raw.split(',')) {
    const cleaned = item.trim().replace(/\/+$/, '').toLowerCase();
    if (cleaned) {
      set.add(cleaned);
    }
  }
  return set;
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
  if (isSupabaseConfigured()) {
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
  const supabaseAdmin = getSupabaseAdmin();
  if (supabaseAdmin) {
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
  const supabaseAdmin = getSupabaseAdmin();

  if (supabaseAdmin) {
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
  const supabaseAdmin = getSupabaseAdmin();

  if (supabaseAdmin) {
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
): Promise<AdminLookupResult> {
  const supabaseAdmin = getSupabaseAdmin();
  if (!supabaseAdmin) {
    return { status: 'db_error' };
  }

  const normalized = identifier.trim().toLowerCase();
  const { data: adminRows, error } = await supabaseAdmin
    .from('admin_users')
    .select('id, username, email');

  if (error) {
    console.error('Supabase admin_users lookup error:', error.message);
    return { status: 'db_error' };
  }

  if (Array.isArray(adminRows) && adminRows.length > 0) {
    const matched = adminRows.find(
      (row) =>
        row.username?.trim().toLowerCase() === normalized ||
        row.email?.trim().toLowerCase() === normalized,
    );
    if (matched) {
      return {
        status: 'found',
        admin: {
          id: matched.id,
          username: matched.username,
          email: matched.email,
        },
      };
    }
    return { status: 'not_found' };
  }

  // Optional fallback if ADMIN_EMAIL env override is explicitly configured
  const envEmail = cleanEnvVar(process.env.ADMIN_EMAIL).toLowerCase();
  const envUsername = cleanEnvVar(process.env.ADMIN_USERNAME).toLowerCase();
  if (envEmail) {
    if (
      normalized === envEmail ||
      (envUsername && normalized === envUsername)
    ) {
      return {
        status: 'found',
        admin: {
          id: '',
          username: cleanEnvVar(process.env.ADMIN_USERNAME) || envEmail,
          email: cleanEnvVar(process.env.ADMIN_EMAIL),
        },
      };
    }
    return { status: 'not_found' };
  }

  return { status: 'no_admins_configured' };
}

async function verifySupabaseUserIsAuthorizedAdmin(
  userId: string,
  userEmail: string | undefined,
): Promise<AdminIdentity | null> {
  const supabaseAdmin = getSupabaseAdmin();
  if (!supabaseAdmin) {
    return null;
  }

  const { data: adminRow, error: adminErr } = await supabaseAdmin
    .from('admin_users')
    .select('id, username, email')
    .eq('id', userId)
    .maybeSingle();

  if (adminErr) {
    console.error('Supabase admin_users verify error:', adminErr.message);
    return null;
  }

  if (adminRow) {
    return {
      id: adminRow.id,
      username: adminRow.username,
      email: adminRow.email,
    };
  }

  const envEmail = cleanEnvVar(process.env.ADMIN_EMAIL).toLowerCase();
  if (envEmail && userEmail && userEmail.trim().toLowerCase() === envEmail) {
    return {
      id: userId,
      username: cleanEnvVar(process.env.ADMIN_USERNAME) || userEmail,
      email: userEmail,
    };
  }

  return null;
}

async function verifySupabaseBearerAdmin(
  token: string,
): Promise<AdminIdentity | null> {
  const supabaseAdmin = getSupabaseAdmin();
  if (!supabaseAdmin) {
    return null;
  }

  const { data, error } = await supabaseAdmin.auth.getUser(token);
  if (error || !data?.user) {
    return null;
  }

  return verifySupabaseUserIsAuthorizedAdmin(data.user.id, data.user.email);
}

async function tryRefreshSupabaseSession(
  req: Request,
  res: Response,
  refreshToken: string,
): Promise<{ admin: AdminIdentity; accessToken: string } | null> {
  const authClient = createSupabaseAuthClient();
  if (!authClient) {
    return null;
  }

  const { data, error } = await authClient.auth.refreshSession({
    refresh_token: refreshToken,
  });

  if (error || !data.session || !data.user) {
    return null;
  }

  const admin = await verifySupabaseUserIsAuthorizedAdmin(
    data.user.id,
    data.user.email,
  );
  if (!admin) {
    return null;
  }

  setAdminSessionCookies(
    req,
    res,
    data.session.access_token,
    data.session.refresh_token,
  );

  return {
    admin,
    accessToken: data.session.access_token,
  };
}

async function requireAdmin(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const authHeader = req.headers.authorization;
  const bearerFromHeader =
    authHeader && authHeader.startsWith('Bearer ')
      ? authHeader.slice('Bearer '.length).trim()
      : '';

  const cookies = parseCookies(req);
  const accessCookie = cookies[ACCESS_COOKIE_NAME] || '';
  const refreshCookie = cookies[REFRESH_COOKIE_NAME] || '';

  const usedCookieAuth = !bearerFromHeader && Boolean(accessCookie || refreshCookie);
  const isMutatingMethod = !['GET', 'HEAD', 'OPTIONS'].includes(
    req.method.toUpperCase(),
  );

  if (usedCookieAuth && isMutatingMethod && !passesCsrfCheck(req)) {
    res
      .status(403)
      .json({ error: 'Cross-site request rejected. Please reload and retry.' });
    return;
  }

  const token = bearerFromHeader || accessCookie;

  if (!token && !refreshCookie) {
    res.status(401).json({ error: 'Unauthorized. Please log in.' });
    return;
  }

  try {
    if (isSupabaseConfigured()) {
      let admin = token ? await verifySupabaseBearerAdmin(token) : null;
      let activeToken = token;

      if (!admin && refreshCookie) {
        const refreshed = await tryRefreshSupabaseSession(
          req,
          res,
          refreshCookie,
        );
        if (refreshed) {
          admin = refreshed.admin;
          activeToken = refreshed.accessToken;
        }
      }

      if (!admin) {
        if (usedCookieAuth) {
          clearAdminSessionCookies(req, res);
        }
        res
          .status(401)
          .json({ error: 'Session expired or unauthorized administrator.' });
        return;
      }

      req.admin = admin;
      req.bearerToken = activeToken;
      next();
      return;
    }

    const localAdmin = token ? verifyLocalToken(token) : null;
    if (!localAdmin) {
      if (usedCookieAuth) {
        clearAdminSessionCookies(req, res);
      }
      res
        .status(401)
        .json({ error: 'Session expired or unauthorized administrator.' });
      return;
    }

    req.admin = localAdmin;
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
  logSupabaseStartupDiagnostics();

  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // Strict allowlisted CORS when frontend & backend are deployed on separate origins
  app.use((req: Request, res: Response, next: NextFunction) => {
    const origin = req.headers.origin;
    if (origin) {
      const allowedOrigins = getAllowedOrigins();
      if (allowedOrigins.has(origin.replace(/\/+$/, '').toLowerCase())) {
        res.setHeader('Access-Control-Allow-Origin', origin);
        res.setHeader('Vary', 'Origin');
        res.setHeader('Access-Control-Allow-Credentials', 'true');
        res.setHeader(
          'Access-Control-Allow-Methods',
          'GET,POST,PUT,DELETE,OPTIONS',
        );
        res.setHeader(
          'Access-Control-Allow-Headers',
          'Content-Type,Authorization,X-Requested-With',
        );
        if (req.method === 'OPTIONS') {
          res.status(204).end();
          return;
        }
      }
    }
    next();
  });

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

  // Safe, secret-free production diagnostic endpoint
  app.get('/api/health', async (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    try {
      const report = await runSupabaseHealthCheck();
      res.status(report.status === 'ok' ? 200 : 503).json(report);
    } catch {
      res.status(503).json({
        status: 'degraded',
        backend: 'Connected',
        environmentConfiguration: 'Invalid',
        supabase: 'Disconnected',
        database: 'Disconnected',
        storage: 'Disconnected',
        platform: getRuntimePlatform(),
      });
    }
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

  // Serve locally uploaded QR images in local dev mode with strict path confinement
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

  // One-time controlled local admin claim (disabled permanently once claimed or on Vercel/Render/Supabase)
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
    setAdminSessionCookies(req, res, token);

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
      if (isSupabaseConfigured()) {
        const lookup = await resolveSupabaseAdminRecord(cleanIdentifier);

        if (lookup.status === 'db_error') {
          res.status(503).json({
            error:
              'Unable to reach Supabase database to verify administrator account. Check SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, and database schema.',
          });
          return;
        }

        if (lookup.status === 'no_admins_configured') {
          res.status(403).json({
            error:
              'No authorized administrator record is configured in Supabase (public.admin_users). Link your Supabase Auth user in public.admin_users first.',
          });
          return;
        }

        if (lookup.status === 'not_found') {
          res.status(401).json({ error: 'Invalid administrator credentials.' });
          return;
        }

        const authorizedAdmin = lookup.admin;
        const authClient = createSupabaseAuthClient();
        if (!authClient) {
          res.status(503).json({
            error: 'Supabase authentication client is not configured.',
          });
          return;
        }

        const { data, error } = await authClient.auth.signInWithPassword({
          email: authorizedAdmin.email,
          password: cleanPassword,
        });

        if (error) {
          if (/email not confirmed/i.test(error.message || '')) {
            res.status(403).json({
              error:
                'Administrator email is not confirmed in Supabase Auth. Confirm this user in Supabase Dashboard -> Authentication -> Users.',
            });
            return;
          }
          res.status(401).json({ error: 'Invalid administrator credentials.' });
          return;
        }

        if (!data.session || !data.user) {
          res.status(401).json({ error: 'Invalid administrator credentials.' });
          return;
        }

        if (
          (authorizedAdmin.id && data.user.id !== authorizedAdmin.id) ||
          data.user.email?.trim().toLowerCase() !==
            authorizedAdmin.email.trim().toLowerCase()
        ) {
          res.status(403).json({
            error: 'Account is not authorized to access the Admin Panel.',
          });
          return;
        }

        resetLoginRateLimit(clientIp);
        setAdminSessionCookies(
          req,
          res,
          data.session.access_token,
          data.session.refresh_token,
        );

        res.json({
          token: data.session.access_token,
          admin: {
            username: authorizedAdmin.username,
            email: authorizedAdmin.email,
          },
        });
        return;
      }

      // Server-env password fallback (when Supabase is not configured in local dev)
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
        setAdminSessionCookies(req, res, token);
        res.json({
          token,
          admin: { username: identity.username, email: identity.email },
        });
        return;
      }

      if (process.env.VERCEL || process.env.RENDER) {
        const hostName = process.env.RENDER ? 'Render' : 'Vercel';
        const envDiag = getSupabaseEnvDiagnostics();
        const missingList =
          envDiag.missing.length > 0
            ? ` Missing: ${envDiag.missing.join(', ')}.`
            : '';
        const invalidList =
          envDiag.invalid.length > 0
            ? ` Invalid: ${envDiag.invalid.join(', ')}.`
            : '';
        res.status(503).json({
          error: `Supabase environment variables are not active on this ${hostName} deployment.${missingList}${invalidList} Set them in ${hostName} Environment Variables and trigger a Redeploy.`,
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
      setAdminSessionCookies(req, res, token);
      res.json({
        token,
        admin: { username: identity.username, email: identity.email },
      });
    } catch (err) {
      console.error('Admin login error:', err);
      res.status(500).json({ error: 'Authentication failed. Please retry.' });
    }
  });

  // Verify active admin session (restores HttpOnly cookie session across refreshes)
  app.get(
    '/api/admin/session',
    requireAdmin,
    (req: AuthenticatedRequest, res: Response) => {
      res.setHeader('Cache-Control', 'no-store');
      res.json({
        token: req.bearerToken || '',
        admin: {
          username: req.admin!.username,
          email: req.admin!.email,
        },
      });
    },
  );

  // Admin logout (clears HttpOnly cookies and revokes local tokens)
  app.post('/api/admin/logout', (req: AuthenticatedRequest, res: Response) => {
    const authHeader = req.headers.authorization;
    const bearer =
      authHeader && authHeader.startsWith('Bearer ')
        ? authHeader.slice('Bearer '.length).trim()
        : '';
    const cookies = parseCookies(req);
    const cookieToken = cookies[ACCESS_COOKIE_NAME] || '';
    const tokenToRevoke = bearer || cookieToken;

    if (tokenToRevoke && !isSupabaseConfigured()) {
      revokedTokens.add(tokenToRevoke);
    }

    clearAdminSessionCookies(req, res);
    res.json({ ok: true });
  });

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

      const detected = detectValidImageType(file.buffer);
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
