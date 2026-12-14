import './env.js';
import express from 'express';
import cors from 'cors';
import compression from 'compression';
import rateLimit from 'express-rate-limit';
import multer from 'multer';
import OpenAI from 'openai';
import * as path from 'path';
import * as fs from 'fs';
import { v4 as uuidv4 } from 'uuid';
import { fileURLToPath } from 'url';
import pdf from 'pdf-parse';
import mammoth from 'mammoth';
import { createHash, timingSafeEqual } from 'crypto';
import { isIP } from 'net';

// ESM dirname equivalent
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Local project imports
import { 
  addDocument, 
  getAllDocuments, 
  getFullDB, 
  addProject, 
  getProjects, 
  linkGuestProjectsToUser,
  updateProjectDocumentation, 
  deployProject, 
  deleteProject, 
  deleteDocument,
  getDocuments,
  getProjectById,
  getProjectBySlug,
  getProjectByDomain,
  updateProjectDomain,
  getDocumentById,
  getChatSessions,
  createChatSession,
  addChatMessage,
  getChatMessages,
  deleteChatSession,
  checkUserAccess,
  resetTrialIfEligible,
  getUserProfile,
  startUserTrial,
  markReminderSent,
  createPaymentRequest,
  confirmPayment,
  getUsersNeedingReminders,
  getPaymentStatus,
  getUserProfileByEmail,
  searchChunks,
  updateProjectSettings,
  countDocumentsForProject,
  countGuestUserChatMessages,
  getChatSessionById,
  getAnonymousUsage,
  recordAnonymousUsage
} from './db.js';
import type { AnonymousQuotaAction, ProjectInfo } from './db.js';

import { supabase, createAuthClient } from './supabase.js';
import { createProjectAccessToken, hasPublicAccess, verifyProjectPassword, serializePublicProject, serializeOwnerProject, escapeHtml } from './security/projectAccess.js';
import { 
  sendEmail, 
  getWelcomeTemplate, 
  getAdminPaymentAlertTemplate, 
  getPaymentSuccessTemplate, 
  getTrialReminderTemplate, 
  getAdminNewUserAlertTemplate, 
  getBuildCompleteTemplate 
} from './mailer.js';
import * as aiService from './services/aiService.js';
import * as imageService from './services/imageService.js';

// ====== Configuration ====== //
const VERCEL_API_TOKEN = process.env.VERCEL_API_TOKEN;
const VERCEL_PROJECT_ID = process.env.VERCEL_PROJECT_ID;
const VERCEL_TEAM_ID = process.env.VERCEL_TEAM_ID;
const CF_API_TOKEN = process.env.CLOUDFLARE_API_TOKEN;
const CF_ZONE_ID = process.env.CLOUDFLARE_ZONE_ID;
const APP_ORIGIN = new URL(process.env.APP_URL || 'http://localhost:3000').origin;
const DOMAIN_SUFFIX = process.env.DOMAIN_SUFFIX || new URL(APP_ORIGIN).hostname;
const ENABLE_GUEST_WORKSPACES = process.env.ENABLE_GUEST_WORKSPACES === 'true';
const ENABLE_DOMAIN_PROVISIONING = process.env.ENABLE_DOMAIN_PROVISIONING === 'true';
const APP_CLIENT_KEY = process.env.APP_CLIENT_KEY || process.env.PUBLIC_APP_CLIENT_KEY || '';
const REQUIRE_APP_CLIENT_KEY = process.env.REQUIRE_APP_CLIENT_KEY === 'true';
const MAX_UPLOAD_FILE_BYTES = Number(process.env.MAX_UPLOAD_FILE_BYTES || 15 * 1024 * 1024);
const MAX_UPLOAD_FILES = Number(process.env.MAX_UPLOAD_FILES || 5);
const ANON_IP_WORKSPACE_LIMIT = Number(process.env.ANON_IP_WORKSPACE_LIMIT || 20);
const ANON_IP_PREFIX_WORKSPACE_LIMIT = Number(process.env.ANON_IP_PREFIX_WORKSPACE_LIMIT || 60);
const ANON_IP_DOCUMENT_LIMIT = Number(process.env.ANON_IP_DOCUMENT_LIMIT || 20);
const ANON_IP_PREFIX_DOCUMENT_LIMIT = Number(process.env.ANON_IP_PREFIX_DOCUMENT_LIMIT || 60);
const ANON_IP_CHAT_LIMIT = Number(process.env.ANON_IP_CHAT_LIMIT || 120);
const ANON_IP_PREFIX_CHAT_LIMIT = Number(process.env.ANON_IP_PREFIX_CHAT_LIMIT || 300);

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_UPLOAD_FILE_BYTES,
    files: MAX_UPLOAD_FILES
  }
});
const app = express();
const PORT = Number(process.env.PORT) || 3000;
const TRUST_PROXY_HOPS = Number(process.env.TRUST_PROXY_HOPS || 0);

app.set('trust proxy', TRUST_PROXY_HOPS);

app.use(compression());
app.use(express.json({ limit: '50mb' }));
app.use(cors({
  origin: (origin, callback) => {
    // Allow all origins to support bubble chat embedding on customer domains
    callback(null, true);
  },
  credentials: false,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'x-app-client-key', 'x-visitor-id', 'x-client-fingerprint', 'x-project-access-token', 'Origin', 'Accept']
}));

// Serve uploaded images statically
const uploadsDir = path.join(__dirname, '..', 'public', 'uploads', 'images');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}
app.use('/api/uploads/images', (_req, res) => res.sendStatus(404)); // Private storage must be implemented before serving extracted images.

// ====== REQUEST LOGGER ====== //
app.use((req, res, next) => {
  console.log(`[Req] ${new Date().toISOString()} - ${req.method} ${req.path}`);
  next();
});

// ====== SECURITY & RATE LIMITING ====== //
const globalLimiter = rateLimit({
  windowMs: 5 * 60 * 1000, // 5 minutes
  max: 500, // limit each IP to 500 requests per windowMs
  message: { error: 'Quá nhiều yêu cầu, vui lòng thử lại sau.' }
});

const projectLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 5, // 5 projects per IP per hour
  message: { error: 'Đạt giới hạn tạo dự án. Vui lòng thử lại sau 1 giờ.' }
});

const uploadLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 10, // 10 uploads/processes per IP per hour
  message: { error: 'Đạt giới hạn xử lý tài liệu. Vui lòng thử lại sau 1 giờ.' }
});

const chatLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 30, // 30 messages per IP per minute
  message: { error: 'Gửi tin nhắn quá nhanh. Vui lòng chờ một chút.' }
});

const authLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 3, // 3 registrations per IP per hour
  message: { error: 'Đạt giới hạn tạo tài khoản. Vui lòng thử lại sau 1 giờ.' }
});

const publicPasswordLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 10 });
app.use(globalLimiter); // Apply global limiter to all routes

function secureCompare(value: string, expected: string) {
  const valueHash = createHash('sha256').update(value).digest();
  const expectedHash = createHash('sha256').update(expected).digest();
  return timingSafeEqual(valueHash, expectedHash);
}

function isClientKeyExempt(req: express.Request) {
  if (req.method === 'OPTIONS') return true;
  if (req.path === '/health' || req.path === '/internal/status') return true;
  if (req.method === 'GET' && /^\/public\/(projects|bundle)\//.test(req.path)) return true;
  if (req.method === 'GET' && /^\/uploads\/images\//.test(req.path)) return true;
  if (req.method === 'POST' && (/^\/payments\/[^/]+\/confirm$/.test(req.path) || req.path === '/cron/reminders')) return true;
  return false;
}

app.use('/api', (req, res, next) => {
  if (!REQUIRE_APP_CLIENT_KEY || isClientKeyExempt(req)) return next();

  if (!APP_CLIENT_KEY) {
    return res.status(500).json({ error: 'APP_CLIENT_KEY is not configured on the server.' });
  }

  const providedKey = String(req.headers['x-app-client-key'] || '');
  if (!providedKey || !secureCompare(providedKey, APP_CLIENT_KEY)) {
    return res.status(403).json({ error: 'Forbidden: invalid app client key.' });
  }

  next();
});

// INTERNAL API AUTH MIDDLEWARE
const internalAuth = (req: express.Request, res: express.Response, next: express.NextFunction) => {
  const internalKey = process.env.INTERNAL_API_KEY;
  if (!internalKey) {
    return res.status(500).json({ error: 'INTERNAL_API_KEY is not configured on the server.' });
  }
  const providedKey = req.headers['x-internal-key'] || req.headers['authorization']?.replace('Bearer ', '');
  if (typeof providedKey !== 'string' || internalKey.length < 32 || !secureCompare(providedKey, internalKey)) {
    return res.status(403).json({ error: 'Forbidden: Invalid Internal API Key' });
  }
  next();
};

// INTERNAL ROUTES
app.get('/api/internal/status', internalAuth, (req, res) => {
  res.json({ status: 'ok', message: 'Internal communication is secure.', timestamp: new Date().toISOString() });
});


// --- Cloudflare DNS helpers ---
async function cfAddDnsRecord(type: string, name: string, content: string, proxied = false): Promise<{ success: boolean; id?: string; error?: string }> {
  if (!CF_API_TOKEN || !CF_ZONE_ID) {
    return { success: false, error: 'Missing Cloudflare credentials' };
  }
  try {
    const res = await fetch(`https://api.cloudflare.com/client/v4/zones/${CF_ZONE_ID}/dns_records`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${CF_API_TOKEN}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ type, name, content, proxied, ttl: 1 })
    });
    const data = await res.json();
    if (data.success) {
      if (process.env.NODE_ENV !== 'production') {
        console.log(`[Cloudflare] ✅ Record added: ${type} ${name}`);
      }
      return { success: true, id: data.result.id };
    }
    // Handle "already exists" error
    if (data.errors?.[0]?.code === 81057) {
       return { success: true };
    }
    console.error(`[Cloudflare] ❌ Error adding record:`, data.errors?.[0]?.message || 'Unknown error');
    return { success: false, error: data.errors?.[0]?.message || 'Unknown CF error' };
  } catch (err: any) {
    console.error(`[Cloudflare] ❌ Network error:`, err.message);
    return { success: false, error: err.message };
  }
}

async function cfDeleteDnsRecord(name: string): Promise<number> {
  if (!CF_API_TOKEN || !CF_ZONE_ID) return 0;
  try {
    const listRes = await fetch(`https://api.cloudflare.com/client/v4/zones/${CF_ZONE_ID}/dns_records?name=${name}`, {
      headers: { 'Authorization': `Bearer ${CF_API_TOKEN}` }
    });
    const listData = await listRes.json();
    if (!listData.success) return 0;

    let deleted = 0;
    for (const record of listData.result) {
      const delRes = await fetch(`https://api.cloudflare.com/client/v4/zones/${CF_ZONE_ID}/dns_records/${record.id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${CF_API_TOKEN}` }
      });
      const delData = await delRes.json();
      if (delData.success) deleted++;
    }
    if (process.env.NODE_ENV !== 'production') {
      console.log(`[Cloudflare] 🗑️ Deleted DNS record(s) for ${name}`);
    }
    return deleted;
  } catch (err: any) {
    console.error(`[Cloudflare] ❌ Error deleting records:`, err.message);
    return 0;
  }
}

// ====== DNS Helpers (Vercel) ====== //
async function vercelRemoveDomain(domain: string): Promise<boolean> {
  if (!VERCEL_API_TOKEN || !VERCEL_PROJECT_ID) return false;
  try {
    const tq = VERCEL_TEAM_ID ? `?teamId=${VERCEL_TEAM_ID}` : '';
    const res = await fetch(`https://api.vercel.com/v9/projects/${VERCEL_PROJECT_ID}/domains/${domain}${tq}`, {
      method: 'DELETE',
      headers: { 'Authorization': `Bearer ${VERCEL_API_TOKEN}` }
    });
    if (res.ok || res.status === 404) {
      return true;
    }
    return false;
  } catch (err) {
    return false;
  }
}

async function vercelAddDomain(domain: string): Promise<{ success: boolean; verified: boolean; verification?: any[]; error?: string }> {
  if (!VERCEL_API_TOKEN || !VERCEL_PROJECT_ID) {
    return { success: false, verified: false, error: 'Missing Vercel credentials' };
  }
  try {
    const tq = VERCEL_TEAM_ID ? `?teamId=${VERCEL_TEAM_ID}` : '';
    const res = await fetch(`https://api.vercel.com/v10/projects/${VERCEL_PROJECT_ID}/domains${tq}`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${VERCEL_API_TOKEN}`,
        'Content-Type': 'application/json',
        'Accept': 'application/json'  // FIX: thêm Accept header
      },
      body: JSON.stringify({ name: domain }),
    });
    const data = await res.json();
    if (res.ok) {
      return { success: true, verified: data.verified ?? false, verification: data.verification };
    }
    const code = data.error?.code || '';
    if (code === 'domain_already_in_use' || code === 'DOMAIN_ALREADY_EXISTS') {
      return { success: true, verified: true };
    }
    console.error(`[Vercel] ❌ Failed to add ${domain}:`, data.error?.message || 'Unknown error');
    return { success: false, verified: false, error: data.error?.message || JSON.stringify(data) };
  } catch (err: any) {
    console.error(`[Vercel] ❌ Network error:`, err.message);
    return { success: false, verified: false, error: err.message };
  }
}

async function vercelVerifyDomain(domain: string): Promise<boolean> {
  if (!VERCEL_API_TOKEN || !VERCEL_PROJECT_ID) return false;
  try {
    const tq = VERCEL_TEAM_ID ? `?teamId=${VERCEL_TEAM_ID}` : '';
    const res = await fetch(`https://api.vercel.com/v9/projects/${VERCEL_PROJECT_ID}/domains/${domain}/verify${tq}`, {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${VERCEL_API_TOKEN}` },
    });
    const data = await res.json();
    return data.verified === true;
  } catch {
    return false;
  }
}

// --- Orchestrator: full lifecycle ---
async function provisionSubdomain(slug: string): Promise<{ success: boolean; domain: string; error?: string }> {
  const domain = `${slug}.${DOMAIN_SUFFIX}`;

  // Step 1: Add CNAME on Cloudflare (slug.example.com → cname.vercel-dns.com, DNS Only)
  const cnameResult = await cfAddDnsRecord('CNAME', domain, 'cname.vercel-dns.com', false);
  if (!cnameResult.success) {
    return { success: false, domain, error: `Cloudflare CNAME failed: ${cnameResult.error}` };
  }

  // Step 2: Register domain on Vercel
  const vercelResult = await vercelAddDomain(domain);
  if (!vercelResult.success) {
    return { success: false, domain, error: `Vercel add failed: ${vercelResult.error}` };
  }

  // Step 3: If Vercel needs TXT verification, add TXT on Cloudflare then verify in BACKGROUND
  if (!vercelResult.verified && vercelResult.verification && vercelResult.verification.length > 0) {
    const verifications = vercelResult.verification;
    (async () => {
      try {
        for (const v of verifications) {
          if (v.type === 'TXT') {
            await cfAddDnsRecord('TXT', v.domain, v.value, false);
          }
        }
        for (const delay of [2000, 5000, 10000, 20000]) {
          await new Promise(r => setTimeout(r, delay));
          const ok = await vercelVerifyDomain(domain);
          if (ok) return;
        }
      } catch (err: any) {
        console.error(`[Domain] Background verification error:`, err.message);
      }
    })();
  }

  return { success: true, domain };
}

async function deprovisionSubdomain(slug: string): Promise<void> {
  const domain = `${slug}.${DOMAIN_SUFFIX}`;
  await cfDeleteDnsRecord(domain);
  await vercelRemoveDomain(domain);
}

// Auth Helper
async function getUser(req: express.Request) {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const { data: { user }, error: authError } = await supabase.auth.getUser(authHeader.split(' ')[1]);
    if (authError || !user || !user.email_confirmed_at) return null;
    return user;
  }
  return null;
}

type AnonymousIdentifier = {
  type: 'visitor' | 'fingerprint' | 'ip' | 'ip_prefix';
  hash: string;
};

type AnonymousIdentity = {
  visitorId: string;
  ip: string;
  ipPrefix: string;
  identifiers: AnonymousIdentifier[];
};

class AnonymousGuardError extends Error {
  status: number;
  code: string;

  constructor(message: string, status = 403, code = 'anonymous_limit') {
    super(message);
    this.status = status;
    this.code = code;
  }
}

const anonymousMemoryUsage = new Map<string, {
  workspace: number;
  documentUpload: number;
  chat: number;
  expiresAt: number;
}>();
const ANONYMOUS_MEMORY_TTL_MS = 30 * 24 * 60 * 60 * 1000;

function getHeader(req: express.Request, name: string) {
  const value = req.headers[name.toLowerCase()];
  if (Array.isArray(value)) return value[0] || '';
  return value || '';
}

function hashIdentifier(type: string, value: string) {
  return createHash('sha256').update(`${type}:${value}`).digest('hex');
}

function normalizeVisitorId(value: string) {
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 128) return '';
  return /^[a-zA-Z0-9][a-zA-Z0-9_-]{7,127}$/.test(trimmed) ? trimmed : '';
}

function normalizeIp(value: string) {
  let candidate = value.trim();
  if (!candidate) return '';
  if (candidate.startsWith('::ffff:')) candidate = candidate.replace('::ffff:', '');
  if (candidate.startsWith('[')) candidate = candidate.slice(1, candidate.indexOf(']'));
  if (candidate.includes(':') && candidate.split(':').length === 2 && candidate.includes('.')) {
    candidate = candidate.split(':')[0];
  }
  return isIP(candidate) ? candidate : '';
}

function getClientIp(req: express.Request) {
  return normalizeIp(req.ip || '') ||
    normalizeIp(req.socket.remoteAddress || '') ||
    normalizeIp(String(getHeader(req, 'cf-connecting-ip'))) ||
    normalizeIp(String(getHeader(req, 'true-client-ip'))) ||
    normalizeIp(String(getHeader(req, 'x-real-ip'))) ||
    'unknown';
}

function getIpPrefix(ip: string) {
  if (isIP(ip) === 4) {
    const parts = ip.split('.');
    return `${parts[0]}.${parts[1]}.${parts[2]}.0/24`;
  }
  if (isIP(ip) === 6) {
    return `${ip.split(':').slice(0, 4).join(':')}::/64`;
  }
  return 'unknown';
}

function buildAnonymousIdentity(req: express.Request): AnonymousIdentity {
  const visitorId = normalizeVisitorId(String(getHeader(req, 'x-visitor-id')));
  const suppliedFingerprint = String(getHeader(req, 'x-client-fingerprint')).trim().slice(0, 256);
  const ip = getClientIp(req);
  const ipPrefix = getIpPrefix(ip);
  const userAgent = String(getHeader(req, 'user-agent')).slice(0, 256) || 'unknown';
  const acceptLanguage = String(getHeader(req, 'accept-language')).slice(0, 128) || 'unknown';
  const platform = String(getHeader(req, 'sec-ch-ua-platform')).slice(0, 64) || 'unknown';
  const browserHints = String(getHeader(req, 'sec-ch-ua')).slice(0, 128) || 'unknown';
  const fingerprintSource = [
    suppliedFingerprint || 'no-client-fingerprint',
    visitorId || 'no-visitor',
    userAgent,
    acceptLanguage,
    platform,
    browserHints,
    ipPrefix
  ].join('|');

  const identifiers: AnonymousIdentifier[] = [
    { type: 'fingerprint', hash: hashIdentifier('fingerprint', fingerprintSource) }
  ];

  if (visitorId) {
    identifiers.push({ type: 'visitor', hash: hashIdentifier('visitor', visitorId) });
  }
  if (ip !== 'unknown') {
    identifiers.push({ type: 'ip', hash: hashIdentifier('ip', ip) });
  }
  if (ipPrefix !== 'unknown') {
    identifiers.push({ type: 'ip_prefix', hash: hashIdentifier('ip_prefix', ipPrefix) });
  }

  return { visitorId, ip, ipPrefix, identifiers };
}

function requireAnonymousIdentity(req: express.Request): AnonymousIdentity {
  if (!ENABLE_GUEST_WORKSPACES) throw new AnonymousGuardError('Sign in required.', 401, 'authentication_required');
  const identity = buildAnonymousIdentity(req);
  if (!identity.visitorId) {
    throw new AnonymousGuardError('Không xác định được visitor id cho phiên anonymous.', 400, 'missing_visitor_id');
  }
  return identity;
}

function memoryKey(identifier: AnonymousIdentifier) {
  return `${identifier.type}:${identifier.hash}`;
}

function getMemoryUsage(identifier: AnonymousIdentifier) {
  const key = memoryKey(identifier);
  const current = anonymousMemoryUsage.get(key);
  if (!current || current.expiresAt < Date.now()) {
    anonymousMemoryUsage.delete(key);
    return { workspace: 0, documentUpload: 0, chat: 0, expiresAt: Date.now() + ANONYMOUS_MEMORY_TTL_MS };
  }
  return current;
}

function getUsageCount(usage: Awaited<ReturnType<typeof getAnonymousUsage>>, action: AnonymousQuotaAction) {
  if (!usage) return 0;
  if (action === 'workspace') return usage.workspaceCount;
  if (action === 'documentUpload') return usage.documentUploadCount;
  return usage.chatCount;
}

async function getAnonymousActionCount(identifier: AnonymousIdentifier, action: AnonymousQuotaAction) {
  const usage = await getAnonymousUsage(identifier.type, identifier.hash);
  if (usage !== undefined) return getUsageCount(usage, action);
  return getMemoryUsage(identifier)[action];
}

async function recordAnonymousAction(identifier: AnonymousIdentifier, action: AnonymousQuotaAction) {
  const persisted = await recordAnonymousUsage(identifier.type, identifier.hash, action);
  if (persisted) return;

  const current = getMemoryUsage(identifier);
  current[action] += 1;
  current.expiresAt = Date.now() + ANONYMOUS_MEMORY_TTL_MS;
  anonymousMemoryUsage.set(memoryKey(identifier), current);
}

function anonymousLimitMessage(action: AnonymousQuotaAction) {
  if (action === 'workspace') return 'Anonymous chỉ được tạo 1 workspace. Vui lòng đăng ký/đăng nhập để tạo thêm.';
  if (action === 'documentUpload') return 'Anonymous chỉ được upload 1 file tài liệu. Vui lòng đăng ký/đăng nhập để dùng thêm.';
  return 'Anonymous chỉ được chat 3 lần với tài liệu. Vui lòng đăng ký/đăng nhập để tiếp tục.';
}

function anonymousNetworkLimitMessage(action: AnonymousQuotaAction) {
  if (action === 'workspace') return 'Mạng hiện tại tạo workspace anonymous quá nhiều. Vui lòng đăng ký/đăng nhập hoặc thử lại từ mạng khác.';
  if (action === 'documentUpload') return 'Mạng hiện tại upload tài liệu anonymous quá nhiều. Vui lòng đăng ký/đăng nhập hoặc thử lại sau.';
  return 'Mạng hiện tại chat anonymous quá nhiều. Vui lòng đăng ký/đăng nhập hoặc thử lại sau.';
}

function getNetworkLimit(identifier: AnonymousIdentifier, action: AnonymousQuotaAction) {
  if (identifier.type === 'ip') {
    if (action === 'workspace') return ANON_IP_WORKSPACE_LIMIT;
    if (action === 'documentUpload') return ANON_IP_DOCUMENT_LIMIT;
    return ANON_IP_CHAT_LIMIT;
  }

  if (identifier.type === 'ip_prefix') {
    if (action === 'workspace') return ANON_IP_PREFIX_WORKSPACE_LIMIT;
    if (action === 'documentUpload') return ANON_IP_PREFIX_DOCUMENT_LIMIT;
    return ANON_IP_PREFIX_CHAT_LIMIT;
  }

  return null;
}

async function consumeAnonymousQuota(identity: AnonymousIdentity, action: AnonymousQuotaAction, limit: number, existingCount = 0) {
  if (existingCount >= limit) {
    throw new AnonymousGuardError(anonymousLimitMessage(action));
  }

  const strictIdentifiers = identity.identifiers.filter(identifier =>
    identifier.type === 'visitor' || identifier.type === 'fingerprint'
  );
  const networkIdentifiers = identity.identifiers.filter(identifier =>
    identifier.type === 'ip' || identifier.type === 'ip_prefix'
  );

  const counts = await Promise.all(
    strictIdentifiers.map(async identifier => ({
      identifier,
      count: await getAnonymousActionCount(identifier, action)
    }))
  );

  const blocked = counts.find(item => item.count >= limit);
  if (blocked) {
    throw new AnonymousGuardError(anonymousLimitMessage(action));
  }

  const networkCounts = await Promise.all(
    networkIdentifiers.map(async identifier => ({
      identifier,
      limit: getNetworkLimit(identifier, action),
      count: await getAnonymousActionCount(identifier, action)
    }))
  );

  const networkBlocked = networkCounts.find(item => item.limit !== null && item.count >= item.limit);
  if (networkBlocked) {
    throw new AnonymousGuardError(anonymousNetworkLimitMessage(action), 403, 'anonymous_network_limit');
  }

  await Promise.all(identity.identifiers.map(identifier => recordAnonymousAction(identifier, action)));
}

function ensureProjectWriteAccess(project: ProjectInfo, user: any, visitorId?: string) {
  if (user) {
    if (project.userId !== user.id) {
      throw new AnonymousGuardError('Bạn không có quyền chỉnh sửa workspace này.', 403, 'project_forbidden');
    }
    return;
  }

  if (!visitorId || project.userId || project.guestId !== visitorId) {
    throw new AnonymousGuardError('Phiên anonymous không có quyền chỉnh sửa workspace này.', 403, 'project_forbidden');
  }
}

function sendGuardError(res: express.Response, error: any) {
  if (error instanceof AnonymousGuardError) {
    res.status(error.status).json({ error: error.message, code: error.code });
    return true;
  }
  return false;
}

function sendChatGuardError(res: express.Response, error: any, lang: string) {
  const content = error instanceof AnonymousGuardError
    ? error.message
    : (lang === 'English' ? 'This chat request is not allowed.' : 'Yêu cầu chat này không được phép.');
  const code = error instanceof AnonymousGuardError ? error.code : 'chat_forbidden';

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.write(`data: ${JSON.stringify({ type: 'error', content, code })}\n\n`);
  res.end();
}

app.post('/api/documents/bulk', async (req, res) => {
  try {
    const { documents } = req.body;
    if (!documents || !Array.isArray(documents)) {
      return res.status(400).json({ error: 'documents array is required' });
    }

    const user = await getUser(req);
    if (documents.length === 0) return res.json({ success: true, count: 0 });

    const projectIds = new Set(documents.map((doc: any) => doc?.projectId).filter(Boolean));
    if (projectIds.size !== 1 || documents.some((doc: any) => !doc || typeof doc.projectId !== 'string' || !doc.projectId)) {
      return res.status(400).json({ error: 'All documents must belong to the same project.' });
    }

    const projectId = [...projectIds][0] as string;
    const project = await getProjectById(projectId);
    if (!project) return res.status(404).json({ error: 'Project not found' });

    if (user) {
      const access = await checkUserAccess(user.id);
      if (!access.canAccess) {
        return res.status(403).json({ error: access.message, status: access.status });
      }
      ensureProjectWriteAccess(project, user);
    } else {
      const identity = requireAnonymousIdentity(req);
      ensureProjectWriteAccess(project, null, identity.visitorId);
      if (documents.length > 1) {
        throw new AnonymousGuardError(anonymousLimitMessage('documentUpload'));
      }
      const existingDocs = await countDocumentsForProject(projectId);
      if (existingDocs + documents.length > 1) {
        throw new AnonymousGuardError(anonymousLimitMessage('documentUpload'));
      }
    }
    
    for (const doc of documents) {
      await addDocument(doc, undefined, true);
    }
    
    res.json({ success: true, count: documents.length });
  } catch (error: any) {
    if (sendGuardError(res, error)) return;
    res.status(500).json({ error: error.message });
  }
});

// ====== FILE PARSING HELPER ====== //
const ALLOWED_UPLOAD_EXTENSIONS = new Set(['.pdf', '.docx', '.txt', '.md']);
const ALLOWED_UPLOAD_MIME_TYPES: Record<string, Set<string>> = {
  '.pdf': new Set(['application/pdf', 'application/octet-stream']),
  '.docx': new Set([
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/zip',
    'application/octet-stream'
  ]),
  '.txt': new Set(['text/plain', 'text/markdown', 'application/octet-stream']),
  '.md': new Set(['text/plain', 'text/markdown', 'application/octet-stream'])
};

function decodeUploadName(originalName: string) {
  return Buffer.from(originalName, 'latin1').toString('utf8');
}

function hasPrefix(buffer: Buffer, bytes: number[]) {
  if (buffer.length < bytes.length) return false;
  return bytes.every((byte, index) => buffer[index] === byte);
}

function looksLikeText(buffer: Buffer) {
  const sample = buffer.subarray(0, Math.min(buffer.length, 4096));
  if (sample.includes(0)) return false;

  let suspiciousControls = 0;
  for (const byte of sample) {
    const isControl = byte < 32 && ![9, 10, 13].includes(byte);
    if (isControl) suspiciousControls++;
  }
  return sample.length === 0 || suspiciousControls / sample.length < 0.02;
}

function validateUploadedFile(file: Express.Multer.File) {
  const originalName = decodeUploadName(file.originalname);
  const ext = path.extname(originalName).toLowerCase();
  const mimeType = (file.mimetype || '').toLowerCase();

  if (!file.buffer || file.size === 0) {
    throw new Error('File rỗng hoặc không đọc được nội dung.');
  }

  if (file.size > MAX_UPLOAD_FILE_BYTES) {
    throw new Error(`File vượt quá giới hạn ${Math.round(MAX_UPLOAD_FILE_BYTES / 1024 / 1024)}MB.`);
  }

  if (originalName.length > 180 || /[\\/:\0]/.test(originalName)) {
    throw new Error('Tên file không hợp lệ.');
  }

  if (!ALLOWED_UPLOAD_EXTENSIONS.has(ext)) {
    throw new Error('Định dạng file không được hỗ trợ. Chỉ cho phép PDF, DOCX, TXT hoặc MD.');
  }

  const allowedMimeTypes = ALLOWED_UPLOAD_MIME_TYPES[ext];
  if (mimeType && allowedMimeTypes && !allowedMimeTypes.has(mimeType)) {
    throw new Error(`MIME type ${mimeType} không khớp với định dạng ${ext}.`);
  }

  const buffer = file.buffer;
  const executableSignatures = [
    { name: 'Windows executable', bytes: [0x4d, 0x5a] },
    { name: 'ELF executable', bytes: [0x7f, 0x45, 0x4c, 0x46] },
    { name: 'Mach-O executable', bytes: [0xfe, 0xed, 0xfa, 0xce] },
    { name: 'Mach-O executable', bytes: [0xfe, 0xed, 0xfa, 0xcf] },
    { name: 'Mach-O executable', bytes: [0xcf, 0xfa, 0xed, 0xfe] },
    { name: 'Mach-O executable', bytes: [0xce, 0xfa, 0xed, 0xfe] }
  ];

  for (const signature of executableSignatures) {
    if (hasPrefix(buffer, signature.bytes)) {
      throw new Error(`${signature.name} không được phép upload.`);
    }
  }

  if (ext === '.pdf' && !buffer.subarray(0, 5).equals(Buffer.from('%PDF-'))) {
    throw new Error('File PDF không có chữ ký hợp lệ.');
  }

  if (ext === '.docx') {
    const isZip = hasPrefix(buffer, [0x50, 0x4b, 0x03, 0x04]) || hasPrefix(buffer, [0x50, 0x4b, 0x05, 0x06]);
    const hasDocxEntries = buffer.includes(Buffer.from('[Content_Types].xml')) && buffer.includes(Buffer.from('word/'));
    if (!isZip || !hasDocxEntries) {
      throw new Error('File DOCX không có cấu trúc hợp lệ.');
    }
  }

  if ((ext === '.txt' || ext === '.md') && !looksLikeText(buffer)) {
    throw new Error('File text có dấu hiệu là binary trá hình.');
  }

  return originalName;
}

async function parseFileBuffer(buffer: Buffer, originalName: string, overrideKey?: string): Promise<string> {
  const ext = path.extname(originalName).toLowerCase();
  try {
    if (ext === '.pdf' || ext === '.docx') {
      try {
        let extractedImages: any[] = [];
        let textContent: string | undefined;
        if (ext === '.pdf') {
          extractedImages = await imageService.extractImagesFromPdf(buffer);
        } else {
          const docxResult = await imageService.extractImagesFromDocx(buffer);
          extractedImages = docxResult.images;
          textContent = docxResult.markdown; // This is the HTML from Mammoth
        }

        const mimeType = ext === '.pdf' ? 'application/pdf' : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
        const base64Data = buffer.toString('base64');
        return await aiService.parseDocumentWithAI(base64Data, mimeType, overrideKey, extractedImages, textContent);
      } catch (aiErr: any) {
        console.error(`AI Parse failed for ${originalName}, falling back to raw extraction:`, aiErr.message);
        if (ext === '.pdf') {
          const data = await pdf(buffer);
          return data.text || '';
        } else {
          const result = await mammoth.extractRawText({ buffer });
          return result.value || '';
        }
      }
    } else {
      return buffer.toString('utf-8');
    }
  } catch (err: any) {
    console.error(`Error parsing ${originalName}:`, err.message);
    throw new Error(`Could not parse ${ext} file: ${err.message}`);
  }
}

// Diagnostic
app.get('/api/health', (req, res) => res.json({ status: 'ok', serverTime: new Date().toISOString() }));

// ====== AI ROUTES ====== //
const requireAiAccess = async (req: express.Request, res: express.Response, next: express.NextFunction) => {
  try {
    const user = await getUser(req);
    if (!user || !(await checkUserAccess(user.id)).canAccess) return res.status(403).json({ error: 'Active account required' });
    next();
  } catch { res.status(503).json({ error: 'AI access unavailable' }); }
};

app.post('/api/ai/extract', chatLimiter, requireAiAccess, async (req, res) => {
  try {
    const { text, currentDocs, language, purpose, apiKey } = req.body;
    const result = await aiService.extractDocumentation(text, currentDocs, apiKey, language, purpose);
    res.json(result);
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

app.post('/api/ai/format', chatLimiter, requireAiAccess, async (req, res) => {
  try {
    const { text, language, apiKey } = req.body;
    const result = await aiService.formatDocumentWithAI(text, language, apiKey);
    res.json({ text: result });
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

app.post('/api/ai/enhance-section', chatLimiter, requireAiAccess, async (req, res) => {
  try {
    const { text, title, language, apiKey } = req.body;
    if (!text) return res.status(400).json({ error: 'text is required' });

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no'); // Disable Nginx buffering

    const flush = () => {
      if ((res as any).flush) (res as any).flush();
    };

    const systemPrompt = `You are an expert technical writer and content editor.
Your task is to ENHANCE and REWRITE the provided documentation section to be clear, well-structured, and professional.

Rules:
- Preserve ALL factual information, do NOT remove any content
- Fix grammar, spelling, and awkward phrasing
- Normalize formatting: use proper Markdown headings, bullet lists, numbered lists
- Convert data into tables where appropriate
- Format code snippets with proper code fences and language identifiers
- Render mathematical/chemical formulas using LaTeX syntax ($$...$$) 
- Add proper emphasis (bold/italic) for key terms
- Maintain the original language (${language})
- Return ONLY the enhanced Markdown content, no explanations or preamble

Section title: "${title || 'Untitled'}"`;

    const resultStream = await aiService.formatDocumentWithAIStream(
      `SYSTEM: ${systemPrompt}\n\n---\n\n${text}`,
      language,
      apiKey
    );

    for await (const chunk of resultStream.stream) {
      const chunkText = chunk.text();
      res.write(`data: ${JSON.stringify({ type: 'text', content: chunkText })}\n\n`);
      flush();
    }
    res.end();
  } catch (err: any) { 
    if (!res.headersSent) {
      res.status(500).json({ error: err.message });
    } else {
      res.write(`data: ${JSON.stringify({ type: 'error', content: err.message })}\n\n`);
      res.end();
    }
  }
});

// ====== AUTH ROUTES ====== //
app.post('/api/auth/register', authLimiter, async (req, res) => {
  try {
    const { email, password, fullName } = req.body;
    if (typeof email !== 'string' || typeof password !== 'string' || password.length < 8) return res.status(400).json({ error: 'Valid email and password required' });
    // Configure Supabase Auth to require email confirmation. Never auto-confirm unverified accounts.
    const { error } = await createAuthClient().auth.signUp({ email, password, options: { data: { full_name: typeof fullName === 'string' ? fullName.slice(0, 128) : email.split('@')[0] } } });
    if (error) return res.status(400).json({ error: 'Registration could not be completed.' });
    res.status(202).json({ success: true, message: 'Check your email to confirm your account.' });
  } catch {
    res.status(503).json({ error: 'Registration is unavailable.' });
  }
});

app.get('/api/profile', async (req, res) => {
  try {
    const user = await getUser(req);
    if (!user) return res.status(401).json({ error: 'Unauthorized' });
    const profile = await getUserProfile(user.id);
    res.json(profile);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    const { data, error } = await createAuthClient().auth.signInWithPassword({ email, password });
    if (error) throw error;
    res.json(data);
  } catch (err: any) {
    res.status(401).json({ error: err.message });
  }
});

// ====== PUBLIC PROJECT ROUTES ====== //
const projectAccessSecret = () => process.env.PROJECT_ACCESS_SECRET || '';
const publicAccess = (req: express.Request, project: ProjectInfo) =>
  hasPublicAccess(project, getHeader(req, 'x-project-access-token'), projectAccessSecret());

app.get('/api/public/projects/:slug', async (req, res) => {
  try {
    const project = await getProjectBySlug(req.params.slug);
    if (!project?.isDeployed) return res.status(404).json({ error: 'Project not found' });
    res.set('Cache-Control', 'private, no-store');
    res.json(serializePublicProject(project, publicAccess(req, project)));
  } catch {
    res.status(500).json({ error: 'Server error' });
  }
});

app.post('/api/public/projects/:slug/verify-password', publicPasswordLimiter, async (req, res) => {
  try {
    const project = await getProjectBySlug(req.params.slug);
    if (!project?.isDeployed || !project.isAuthEnabled) return res.status(404).json({ error: 'Project not found' });
    if (projectAccessSecret().length < 32) return res.status(503).json({ error: 'Project access is not configured' });
    if (!verifyProjectPassword(project.password, req.body.password)) return res.status(401).json({ error: 'Incorrect password' });
    res.set('Cache-Control', 'private, no-store');
    res.json({ success: true, token: createProjectAccessToken(project, projectAccessSecret()) });
  } catch {
    res.status(500).json({ error: 'Server error' });
  }
});

app.get('/api/public/bundle/:slug', async (req, res) => {
  try {
    const project = await getProjectBySlug(req.params.slug);
    if (!project?.isDeployed) return res.status(404).json({ error: 'Project not found' });
    res.set('Cache-Control', 'private, no-store');
    if (!publicAccess(req, project)) return res.status(403).json({ error: 'Project access required' });
    const documents = await getDocuments(project.id, true);
    res.json({ project: serializePublicProject(project, true), documents });
  } catch {
    res.status(500).json({ error: 'Server error' });
  }
});

// ====== PUBLIC DOCUMENTS ROUTES ====== //

// ====== DATA ROUTES ====== //
app.get('/api/projects', async (req, res) => {
  try {
    const user = await getUser(req);
    const visitorId = user || !ENABLE_GUEST_WORKSPACES ? null : buildAnonymousIdentity(req).visitorId || null;
    if (!user && !visitorId) return res.json([]);
    const projects = await getProjects(user?.id || null, visitorId || null);
    res.json(projects.map(serializeOwnerProject));
  } catch (error: any) {
    res.status(500).json({ error: 'Failed to fetch projects' });
  }
});

app.post('/api/projects', projectLimiter, async (req, res) => {
  try {
    const user = await getUser(req);
    const { name, description, purpose } = req.body;
    if (typeof name !== 'string' || !name.trim() || name.length > 160) return res.status(400).json({ error: 'Invalid project name' });
    let anonymousIdentity: AnonymousIdentity | null = null;
    
    // Enforce Access Control
    if (user) {
      const access = await checkUserAccess(user.id);
      if (!access.canAccess) {
        return res.status(403).json({ error: access.message, status: access.status });
      }
    } else {
      anonymousIdentity = requireAnonymousIdentity(req);
      const existingProjects = await getProjects(null, anonymousIdentity.visitorId);
      await consumeAnonymousQuota(anonymousIdentity, 'workspace', 1, existingProjects.length);
    }

    const project = await addProject({
      id: uuidv4(),
      userId: user?.id,
      guestId: user ? null : anonymousIdentity?.visitorId || null,
      name,
      description: description || '',
      purpose: purpose || 'auto',
      slug: (name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0,42) || 'project') + '-' + uuidv4().slice(0,8),
      isDeployed: false,
      createdAt: new Date().toISOString(),
      documentation: []
    });

    res.json(serializeOwnerProject(project));
  } catch (error: any) {
    if (sendGuardError(res, error)) return;
    res.status(500).json({ error: 'Failed to create project' });
  }
});

app.get('/api/documents', async (req, res) => {
  try {
    const { projectId } = req.query;
    if (!projectId) return res.status(400).json({ error: 'projectId is required' });

    const user = await getUser(req);
    const anonymousIdentity = user ? null : requireAnonymousIdentity(req);
    const project = await getProjectById(projectId as string);
    if (!project) return res.status(404).json({ error: 'Project not found' });
    ensureProjectWriteAccess(project, user, anonymousIdentity?.visitorId);

    const documents = await getDocuments(projectId as string);
    res.json(documents);
  } catch (error: any) {
    if (sendGuardError(res, error)) return;
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/documents/upload', uploadLimiter, upload.array('files'), async (req, res) => {
  try {
    const { projectId } = req.body;
    const files = req.files as Express.Multer.File[];
    const user = await getUser(req);

    if (!projectId || !files || files.length === 0) return res.status(400).json({ error: 'Missing projectId or files' });

    const project = await getProjectById(projectId);
    if (!project) return res.status(404).json({ error: 'Project not found' });

    // Enforce Access Control
    if (user) {
      const access = await checkUserAccess(user.id);
      if (!access.canAccess) {
        return res.status(403).json({ error: access.message, status: access.status });
      }
      ensureProjectWriteAccess(project, user);
    } else {
      const identity = requireAnonymousIdentity(req);
      ensureProjectWriteAccess(project, null, identity.visitorId);
      if (files.length > 1) {
        throw new AnonymousGuardError(anonymousLimitMessage('documentUpload'));
      }
      const existingDocs = await countDocumentsForProject(projectId);
      await consumeAnonymousQuota(identity, 'documentUpload', 1, existingDocs);
    }

    const results = [];
    for (const file of files) {
      const docId = uuidv4();
      const originalName = validateUploadedFile(file);
      const content = await parseFileBuffer(file.buffer, originalName);
      
      const doc = {
        id: docId,
        projectId,
        name: originalName,
        content: content,
        fullContent: content,
        summary: '',
        createdAt: new Date().toISOString(),
        isPending: true // Flag for frontend to know it's not saved
      };
      
      // We don't call addDocument here anymore to allow "Review before Save"
      results.push(doc);
    }
    res.json(results);
  } catch (error: any) {
    if (sendGuardError(res, error)) return;
    console.error('Upload Error:', error);
    res.status(500).json({ error: error.message });
  }
});

app.put('/api/documents/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { content, name, summary, documentation, translations } = req.body;
    const user = await getUser(req);
    const doc = await getDocumentById(id);
    if (!doc) return res.status(404).json({ error: 'Document not found' });

    const project = await getProjectById(doc.projectId);
    if (!project) return res.status(404).json({ error: 'Project not found' });

    if (user) {
      ensureProjectWriteAccess(project, user);
    } else {
      const identity = requireAnonymousIdentity(req);
      ensureProjectWriteAccess(project, null, identity.visitorId);
    }

    const updatedDoc = {
      ...doc,
      content: content !== undefined ? content : doc.content,
      fullContent: content !== undefined ? content : doc.fullContent,
      name: name || doc.name,
      summary: summary !== undefined ? summary : doc.summary,
      documentation: documentation !== undefined ? documentation : doc.documentation,
      translations: translations !== undefined ? translations : doc.translations,
      updatedAt: new Date().toISOString()
    };

    // Note: addDocument is also an UPSERT in our db logic
    await addDocument(updatedDoc, []);
    res.json(updatedDoc);
  } catch (error: any) {
    if (sendGuardError(res, error)) return;
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/documents/process', uploadLimiter, async (req, res) => {
  try {
    const { documentIds, targetLang } = req.body;
    console.log(`[Build] Processing ${documentIds?.length || 0} documents for lang: ${targetLang}`);
    
    if (!documentIds || !Array.isArray(documentIds)) {
      return res.status(400).json({ error: 'documentIds array is required' });
    }

    const user = await getUser(req);
    const anonymousIdentity = user ? null : requireAnonymousIdentity(req);
    if (!user && documentIds.length > 1) {
      throw new AnonymousGuardError(anonymousLimitMessage('documentUpload'));
    }

    // Enforce Access Control
    if (user) {
      const access = await checkUserAccess(user.id);
      if (!access.canAccess) {
        return res.status(403).json({ error: access.message, status: access.status });
      }
    }

    const updatedDocs = [];
    for (const docId of documentIds) {
      const doc = await getDocumentById(docId);
      if (!doc || !doc.content) continue;

      const project = await getProjectById(doc.projectId);
      if (!project) continue;
      if (user) {
        ensureProjectWriteAccess(project, user);
      } else if (anonymousIdentity) {
        ensureProjectWriteAccess(project, null, anonymousIdentity.visitorId);
        const projectDocCount = await countDocumentsForProject(project.id);
        if (projectDocCount > 1) {
          throw new AnonymousGuardError(anonymousLimitMessage('documentUpload'));
        }
      }

      console.log(`[Build] Extracting documentation for ${doc.name}...`);

      // Extract documentation tree
      const documentation = await aiService.extractDocumentation(
        doc.content, 
        [], 
        undefined, 
        targetLang || 'Vietnamese', 
        'auto'
      );

      // ALSO Translate full content if needed
      let translatedFullContent = doc.content;
      if (targetLang && targetLang !== 'Vietnamese' && doc.processedLang !== targetLang) {
        console.log(`[Build] Translating full content to ${targetLang}...`);
        translatedFullContent = await aiService.formatDocumentWithAI(doc.content, targetLang, undefined);
      }

      // Generate Embeddings for Vector Search
      console.log(`[Build] Generating embeddings for ${doc.name}...`);
      const chunksData = await aiService.generateEmbeddingsForDocs(documentation, doc.name);
      const documentChunks = chunksData.map(c => ({
        id: uuidv4(),
        projectId: doc.projectId,
        sourceId: doc.id,
        text: c.text,
        embedding: c.embedding,
        sourceName: c.sourceName
      }));
      console.log(`[Build] Generated ${documentChunks.length} embedded chunks for ${doc.name}`);

      // Update document with processed data
      const updatedDoc = {
        ...doc,
        documentation,
        processedLang: targetLang || 'Vietnamese',
        translations: {
          ...(doc.translations || {}),
          [targetLang || 'Vietnamese']: { 
            documentation,
            fullContent: translatedFullContent,
            lastProcessedAt: new Date().toISOString()
          }
        }
      };

      await addDocument(updatedDoc, documentChunks);
      updatedDocs.push(updatedDoc);
    }

    // Send completion email
    let emailToNotify = user?.email;
    let nameToNotify = user?.user_metadata?.full_name || user?.email || 'Quý khách';

    if (!emailToNotify && updatedDocs.length > 0) {
      // Fallback to project owner if session user is missing
      const project = await getProjectById(updatedDocs[0].projectId);
      if (project && project.userId) {
        const profile = await getUserProfile(project.userId);
        if (profile && profile.email) {
          emailToNotify = profile.email;
          nameToNotify = profile.fullName || emailToNotify;
          console.log(`[Build] Found project owner email for fallback: ${emailToNotify}`);
        }
      }
    }

    if (emailToNotify && updatedDocs.length > 0) {
      console.log(`[Build] Triggering completion email to ${emailToNotify}`);
      const projectName = (await getProjectById(updatedDocs[0].projectId))?.name || 'Workspace';
      const template = getBuildCompleteTemplate(projectName, nameToNotify);
      await sendEmail(emailToNotify, template.subject, template.html);
    } else {
      console.log(`[Build] Skipping email: foundEmail=${!!emailToNotify}, docs=${updatedDocs.length}`);
    }

    res.json(updatedDocs);
  } catch (error: any) {
    if (sendGuardError(res, error)) return;
    console.error('Process Documents Error:', error);
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/projects/:id/notify-build', projectLimiter, async (req, res) => {
  try {
    const { id } = req.params;
    const project = await getProjectById(id);
    if (!project) return res.status(404).json({ error: 'Project not found' });
    
    console.log(`[Build] Notification requested for project: ${project.name}`);

    const user = await getUser(req);
    if (!user || project.userId !== user.id) return res.status(403).json({ error: 'Forbidden' });
    let email = user.email;
    let fullName = user?.user_metadata?.full_name || 'Quý khách';

    // If no session user, try to get from project owner profile
    if (!email && project.userId) {
      const profile = await getUserProfile(project.userId);
      if (profile) {
        email = profile.email;
        fullName = profile.fullName || fullName;
      }
    }

    if (email) {
      const template = getBuildCompleteTemplate(project.name, fullName);
      console.log(`[Build] Sending notification to ${email}...`);
      await sendEmail(email, template.subject, template.html);
    } else {
      console.warn(`[Build] No email found to notify for project ${id}`);
    }
    
    res.json({ success: true });
  } catch (err: any) {
    console.error('Notify build error:', err);
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/chat', chatLimiter, async (req, res) => {
  try {
    const { projectId, message, sessionId, lang = 'Vietnamese' } = req.body;
    const user = await getUser(req);

    if (typeof projectId !== 'string' || typeof message !== 'string' || !message.trim() || message.length > 20000) return res.status(400).json({ error: 'Invalid projectId or message' });

    // Validate Project Status (Avoid abuse if disabled)
    const project = await getProjectById(projectId);
    if (!project) return res.status(404).json({ error: 'Project not found' });
    
    const isOwner = !!user && !!project.userId && user.id === project.userId;
    const isGuestOwner = ENABLE_GUEST_WORKSPACES && !user && !project.userId && !!project.guestId && project.guestId === buildAnonymousIdentity(req).visitorId;
    if (!user && !ENABLE_GUEST_WORKSPACES) return res.status(401).json({ error: 'Sign in required' });
    if (!isOwner && !isGuestOwner && !publicAccess(req, project)) return res.status(403).json({ error: 'Project access required' });
    if (!isOwner && project.brandConfig?.bubble?.enabled === false) {
       res.setHeader('Content-Type', 'text/event-stream');
       res.setHeader('Cache-Control', 'no-cache');
       res.setHeader('Connection', 'keep-alive');
       res.write(`data: ${JSON.stringify({ type: 'error', content: lang === 'English' ? 'Chat system is currently disabled for this project.' : 'Hệ thống chat của dự án này hiện đang tạm dừng hoạt động.' })}\n\n`);
       res.end();
       return;
    }

    // Public projects created by an active/trial user are owner-funded.
    // Their anonymous visitors should not spend the free anonymous demo quota.
    const isOwnerFundedPublicChat = !!project.userId && !isOwner;
    if (isOwnerFundedPublicChat) {
      const ownerAccess = await checkUserAccess(project.userId!);
      if (!ownerAccess.canAccess) {
         res.setHeader('Content-Type', 'text/event-stream');
         res.setHeader('Cache-Control', 'no-cache');
         res.setHeader('Connection', 'keep-alive');
         res.write(`data: ${JSON.stringify({
           type: 'error',
           content: lang === 'English'
             ? 'This public chat is currently unavailable because the workspace owner account is inactive.'
             : 'Chat public hiện chưa khả dụng vì tài khoản chủ workspace không còn hoạt động.',
           status: ownerAccess.status
         })}\n\n`);
         res.end();
         return;
      }
    }

    // Enforce Access Control for Project Owner (Trial/Block)
    if (isOwner && user) {
      const access = await checkUserAccess(user.id);
      if (!access.canAccess) {
         res.setHeader('Content-Type', 'text/event-stream');
         res.write(`data: ${JSON.stringify({ type: 'error', content: access.message, status: access.status })}\n\n`);
         res.end();
         return;
      }
    }

    let anonymousIdentity: AnonymousIdentity | null = null;
    try {
      if (!user) {
        anonymousIdentity = requireAnonymousIdentity(req);
      }

      if (sessionId) {
        const existingSession = await getChatSessionById(sessionId);
        if (!existingSession || existingSession.projectId !== projectId) {
          throw new AnonymousGuardError('Chat session không hợp lệ.', 403, 'chat_session_forbidden');
        }

        if (user) {
          if (existingSession.userId !== user.id) {
            throw new AnonymousGuardError('Bạn không có quyền dùng chat session này.', 403, 'chat_session_forbidden');
          }
        } else if (anonymousIdentity && existingSession.guestId !== anonymousIdentity.visitorId) {
          throw new AnonymousGuardError('Phiên anonymous không có quyền dùng chat session này.', 403, 'chat_session_forbidden');
        }
      }

      if (anonymousIdentity && !project.userId) {
        const existingChatCount = await countGuestUserChatMessages(projectId, anonymousIdentity.visitorId);
        await consumeAnonymousQuota(anonymousIdentity, 'chat', 3, existingChatCount);
      }
    } catch (guardError: any) {
      sendChatGuardError(res, guardError, lang);
      return;
    }

    // 1. Set headers for SSE streaming
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no'); // Disable Nginx buffering

    const isVN = lang === 'Vietnamese';
    const isCasualGreeting = /^(hi|hello|chào|xin chào|hey|alo|chào bạn|chào buổi sáng|chào buổi chiều|chào buổi tối|hi bot|chào bot|ok|cảm ơn|thanks|thank you|yes|no|dạ|vâng)[\s\!\.\?]*$/i.test(message.trim());
    const isFastPath = isCasualGreeting;

    const flush = () => {
      if ((res as any).flush) (res as any).flush();
    };

    // Provide immediate feedback before any database calls
    if (isFastPath) {
      res.write(`data: ${JSON.stringify({ type: 'status', content: isVN ? 'Đang trả lời...' : 'Replying...' })}\n\n`);
    } else {
      res.write(`data: ${JSON.stringify({ type: 'status', content: isVN ? 'Đang phân tích...' : 'Analyzing request...' })}\n\n`);
    }
    flush();

    // 2. Get or create session
    let sId = sessionId;
    if (!sId) {
      const session = await createChatSession(
        projectId,
        user?.id || null,
        message.substring(0, 30),
        user ? null : anonymousIdentity?.visitorId || null
      );
      sId = session.id;
      res.write(`data: ${JSON.stringify({ type: 'info', sessionId: sId })}\n\n`);
      flush();
    }

    // 3. Add user message
    await addChatMessage(sId, 'user', message);

    // 4. Start RAG process (or bypass)
    if (isFastPath) {
      const systemPrompt = `You are a professional, intelligent AI assistant. The user just said a short greeting or casual phrase. Respond very briefly, naturally, and politely in ${lang}. Do NOT repeat greetings unnecessarily if it's an ongoing chat. Focus on being helpful and ready.`;
      let chat = aiService.createRAGChatSession(systemPrompt, [], undefined, lang);
      let result;
      try {
        result = await chat.sendMessageStream(message);
      } catch (err: any) {
        if (err.status === 429 || err.message?.includes('429') || err.message?.includes('Too Many Requests') || err.message?.includes('503')) {
          chat = aiService.createRAGChatSession(systemPrompt, [], undefined, lang, 'gemini-2.5-flash');
          result = await chat.sendMessageStream(message);
        } else {
          throw err;
        }
      }
      let fullText = '';
    for await (const chunk of result.stream) {
      const chunkText = chunk.text();
      fullText += chunkText;
      res.write(`data: ${JSON.stringify({ type: 'text', content: chunkText })}\n\n`);
      flush();
    }
      await addChatMessage(sId, 'assistant', fullText);
      res.end();
      return;
    }

    res.write(`data: ${JSON.stringify({ type: 'status', content: isVN ? 'Đang tìm kiếm...' : 'Searching tri thức...' })}\n\n`);
    flush();
    
    // Get history for context optimization
    const history = await getChatMessages(sId);
    
    // Parallelize search query reformulation and initial embedding generation
    const [searchTopic, rawEmbedding] = await Promise.all([
      aiService.generateSearchQuery(message, history.slice(-5), undefined, lang),
      history.length === 0 ? aiService.getEmbedding(message) : Promise.resolve(null)
    ]);

    // Use raw embedding if it's the first message, otherwise use reformulated topic embedding
    const embedding = history.length === 0 && rawEmbedding 
      ? rawEmbedding 
      : await aiService.getEmbedding(searchTopic);
    
    // Search vector DB
    const chunks = await searchChunks(embedding, 5, projectId);
    
    res.write(`data: ${JSON.stringify({ type: 'status', content: isVN ? 'Đang tổng hợp...' : 'Synthesizing...' })}\n\n`);
    flush();

    const context = chunks.map(c => `[${c.sourceName}]: ${c.text}`).join('\n\n');
    
    const systemPrompt = `You are an intelligent and professional AI assistant. 
    You are provided with the following CONTEXT from our knowledge base. 
    Use this CONTEXT to answer the user's question accurately and concisely. 
    Do NOT copy-paste the context verbatim. Synthesize a natural, conversational response.
    If the context does not contain the answer, politely say you don't have enough information, but still try to be helpful based on the general context of the conversation.
    Do NOT repeat greetings if the conversation is already ongoing.
    Always use Markdown formatting.
    
    CONTEXT:
    ${context}`;

    // 5. Stream AI Response
    let chat = aiService.createRAGChatSession(systemPrompt, history, undefined, lang);
    let result;
    try {
      result = await chat.sendMessageStream(message);
    } catch (err: any) {
      if (err.status === 429 || err.message?.includes('429') || err.message?.includes('Too Many Requests') || err.message?.includes('503')) {
        chat = aiService.createRAGChatSession(systemPrompt, history, undefined, lang, 'gemini-2.5-flash');
        result = await chat.sendMessageStream(message);
      } else {
        throw err;
      }
    }

    let fullText = '';
    for await (const chunk of result.stream) {
      const chunkText = chunk.text();
      fullText += chunkText;
      res.write(`data: ${JSON.stringify({ type: 'text', content: chunkText })}\n\n`);
      flush();
    }

    // 6. Save final response
    await addChatMessage(sId, 'assistant', fullText);
    res.end();

  } catch (error: any) {
    console.error('Chat Error:', error);
    res.write(`data: ${JSON.stringify({ type: 'error', content: error.message })}\n\n`);
    res.end();
  }
});

app.get('/api/chat/sessions/:id/messages', async (req, res) => {
  try {
    const { id } = req.params;
    const user = await getUser(req);
    const anonymousIdentity = user ? null : requireAnonymousIdentity(req);
    const session = await getChatSessionById(id);
    if (!session) return res.status(404).json({ error: 'Chat session not found' });

    if (user) {
      if (session.userId !== user.id) {
        throw new AnonymousGuardError('Bạn không có quyền đọc chat session này.', 403, 'chat_session_forbidden');
      }
    } else if (session.guestId !== anonymousIdentity?.visitorId) {
      throw new AnonymousGuardError('Phiên anonymous không có quyền đọc chat session này.', 403, 'chat_session_forbidden');
    }

    const messages = await getChatMessages(id);
    res.json(messages);
  } catch (error: any) {
    if (sendGuardError(res, error)) return;
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/chat/sessions', async (req, res) => {
  try {
    const { projectId } = req.query;
    const user = await getUser(req);
    const visitorId = user || !ENABLE_GUEST_WORKSPACES ? null : buildAnonymousIdentity(req).visitorId || null;
    if (!projectId) return res.status(400).json({ error: 'projectId is required' });
    const sessions = await getChatSessions(projectId as string, user?.id || null, visitorId || null);
    res.json(sessions);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// FIX: Merge 2 DELETE /api/projects/:id routes thành 1 (route cũ bị override)
app.delete('/api/projects/:id', async (req, res) => {
  try {
    const user = await getUser(req);
    const anonymousIdentity = user ? null : requireAnonymousIdentity(req);
    const { id } = req.params;

    // FIX: Deprovision domain trước khi xóa project
    const project = await getProjectById(id);
    if (project) {
      ensureProjectWriteAccess(project, user, anonymousIdentity?.visitorId);
      if (ENABLE_DOMAIN_PROVISIONING && project.slug) {
        await deprovisionSubdomain(project.slug);
      }
      if (ENABLE_DOMAIN_PROVISIONING && project.customDomain && project.isDomainVerified) {
        await vercelRemoveDomain(project.customDomain);
      }
    }

    await deleteProject(id);
    res.json({ success: true });
  } catch (error: any) {
    if (sendGuardError(res, error)) return;
    res.status(500).json({ error: error.message });
  }
});

app.delete('/api/documents/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const user = await getUser(req);
    const anonymousIdentity = user ? null : requireAnonymousIdentity(req);
    const doc = await getDocumentById(id);
    if (!doc) return res.status(404).json({ error: 'Document not found' });

    const project = await getProjectById(doc.projectId);
    if (!project) return res.status(404).json({ error: 'Project not found' });
    ensureProjectWriteAccess(project, user, anonymousIdentity?.visitorId);

    await deleteDocument(id);
    res.json({ success: true });
  } catch (error: any) {
    if (sendGuardError(res, error)) return;
    res.status(500).json({ error: error.message });
  }
});

app.delete('/api/chat/sessions/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const user = await getUser(req);
    const anonymousIdentity = user ? null : requireAnonymousIdentity(req);
    const session = await getChatSessionById(id);
    if (!session) return res.status(404).json({ error: 'Chat session not found' });

    if (user) {
      if (session.userId !== user.id) {
        throw new AnonymousGuardError('Bạn không có quyền xóa chat session này.', 403, 'chat_session_forbidden');
      }
    } else if (session.guestId !== anonymousIdentity?.visitorId) {
      throw new AnonymousGuardError('Phiên anonymous không có quyền xóa chat session này.', 403, 'chat_session_forbidden');
    }

    await deleteChatSession(id);
    res.json({ success: true });
  } catch (error: any) {
    if (sendGuardError(res, error)) return;
    res.status(500).json({ error: error.message });
  }
});

app.use((error: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  if (error instanceof multer.MulterError) {
    const message = error.code === 'LIMIT_FILE_SIZE'
      ? `File vượt quá giới hạn ${Math.round(MAX_UPLOAD_FILE_BYTES / 1024 / 1024)}MB.`
      : error.code === 'LIMIT_FILE_COUNT'
        ? `Chỉ được upload tối đa ${MAX_UPLOAD_FILES} file mỗi request.`
        : error.message;
    return res.status(400).json({ error: message, code: error.code });
  }

  next(error);
});

// Serving static assets from frontend/dist if available
const frontendDist = path.join(__dirname, '../../frontend/dist');
if (fs.existsSync(frontendDist)) {
  app.use(express.static(frontendDist, { index: false }));
}

// ====== DOMAIN MANAGEMENT ROUTES ====== //
app.patch('/api/projects/:id/custom-domain', async (req, res) => {
  try {
    const { id } = req.params;
    const { customDomain, customDomainPath } = req.body;
    const user = await getUser(req);
    const anonymousIdentity = user ? null : requireAnonymousIdentity(req);
    const currentProject = await getProjectById(id);
    if (!currentProject) return res.status(404).json({ error: 'Project not found' });
    ensureProjectWriteAccess(currentProject, user, anonymousIdentity?.visitorId);
    
    const token = uuidv4().substring(0, 8);
    const project = await updateProjectDomain(id, { 
      customDomain, 
      customDomainPath, 
      customDomainToken: token,
      isDomainVerified: false 
    });
    res.json(serializeOwnerProject(project));
  } catch (error: any) {
    if (sendGuardError(res, error)) return;
    res.status(500).json({ error: error.message });
  }
});

// Disable verification until ownership of each custom hostname is independently proved.
app.post('/api/projects/:id/custom-domain/verify', (_req, res) => {
  res.status(503).json({ error: 'Custom domain verification is temporarily disabled.' });
});

app.delete('/api/projects/:id/custom-domain', async (req, res) => {
  try {
    const { id } = req.params;
    const user = await getUser(req);
    const anonymousIdentity = user ? null : requireAnonymousIdentity(req);
    const currentProject = await getProjectById(id);
    if (!currentProject) return res.status(404).json({ error: 'Project not found' });
    ensureProjectWriteAccess(currentProject, user, anonymousIdentity?.visitorId);

    await updateProjectDomain(id, { 
      customDomain: undefined, 
      customDomainPath: undefined, 
      customDomainToken: undefined, 
      isDomainVerified: false 
    });
    res.json({ success: true });
  } catch (error: any) {
    if (sendGuardError(res, error)) return;
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/projects/:id/deploy', async (req, res) => {
  try {
    const { id } = req.params;
    const user = await getUser(req);
    const anonymousIdentity = user ? null : requireAnonymousIdentity(req);
    const currentProject = await getProjectById(id);
    if (!currentProject) return res.status(404).json({ error: 'Project not found' });
    ensureProjectWriteAccess(currentProject, user, anonymousIdentity?.visitorId);

    const project = await deployProject(id);
    
    const slug = project.slug || 'project';
    const systemUrl = ENABLE_DOMAIN_PROVISIONING ? `https://${slug}.${DOMAIN_SUFFIX}` : `${APP_ORIGIN}/p/${encodeURIComponent(slug)}`;
    const customUrl = project.isDomainVerified && project.customDomain ? `https://${project.customDomain}` : null;

    // FIX: Log kết quả provision thay vì bỏ qua
    const provisionResult = ENABLE_DOMAIN_PROVISIONING ? await provisionSubdomain(slug) : { success: true, error: undefined };
    if (!provisionResult.success) {
      console.error(`[Deploy] ⚠️ Domain provision failed for ${slug}:`, provisionResult.error);
      // Vẫn trả về thành công vì project đã được deploy, chỉ domain chưa sẵn sàng
    }

    if (ENABLE_DOMAIN_PROVISIONING && project.customDomain && project.isDomainVerified) {
      const customResult = await vercelAddDomain(project.customDomain);
      if (!customResult.success) {
        console.error(`[Deploy] ⚠️ Custom domain add failed:`, customResult.error);
      }
    }

    res.json({ ...serializeOwnerProject(project), systemUrl, customUrl });
  } catch (error: any) {
    if (sendGuardError(res, error)) return;
    console.error('[Deploy] Error:', error);
    res.status(500).json({ error: error.message });
  }
});

app.patch('/api/projects/:id/settings', async (req, res) => {
  try {
    const { id } = req.params;
    const settings = req.body;
    const user = await getUser(req);
    const anonymousIdentity = user ? null : requireAnonymousIdentity(req);
    const currentProject = await getProjectById(id);
    if (!currentProject) return res.status(404).json({ error: 'Project not found' });
    ensureProjectWriteAccess(currentProject, user, anonymousIdentity?.visitorId);

    if (settings.isAuthEnabled && !currentProject.password?.startsWith('scrypt$') && !settings.password) return res.status(400).json({ error: 'A project password is required' });
    if (settings.password && (typeof settings.password !== 'string' || settings.password.length < 8 || settings.password.length > 256)) return res.status(400).json({ error: 'Password must contain 8–256 characters' });
    const project = await updateProjectSettings(id, settings);
    
    // Clear SEO cache for this project's domains/slugs
    if ((global as any).seoCache) {
      const slug = project.slug;
      const domain = project.customDomain;
      Object.keys((global as any).seoCache).forEach(key => {
        if (key.includes(slug) || (domain && key.includes(domain))) {
          delete (global as any).seoCache[key];
        }
      });
    }

    res.json(serializeOwnerProject(project));
  } catch (error: any) {
    if (sendGuardError(res, error)) return;
    res.status(500).json({ error: error.message });
  }
});


// ====== PAYMENT & SUBSCRIPTION ROUTES ====== //
app.post(['/api/payments', '/api/payments/request'], async (req, res) => {
  try {
    const user = await getUser(req);
    if (process.env.PAYMENTS_ENABLED !== 'true') return res.status(503).json({ error: 'Payments are disabled' });
    const userId = user?.id;
    const email = user?.email;
    if (!userId || !email) return res.status(401).json({ error: 'Unauthorized' });
    const amount = req.body.amount;
    const allowed = (process.env.PAYMENT_ALLOWED_AMOUNTS || '').split(',').map(Number).filter(n => Number.isSafeInteger(n) && n > 0);
    if (!Number.isSafeInteger(amount) || !allowed.includes(amount)) return res.status(400).json({ error: 'Invalid payment amount' });

    const payment = await createPaymentRequest(userId, amount);
    
    // Alert Admin
    const adminTemplate = getAdminPaymentAlertTemplate(email, amount, payment.id);
    if (process.env.ADMIN_EMAIL) {
      await sendEmail(process.env.ADMIN_EMAIL, adminTemplate.subject, adminTemplate.html);
    }

    res.json({ success: true, paymentId: payment.id });
  } catch (error: any) {
    console.error('Payment request error:', error);
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/payments/:id/status', async (req, res) => {
  try {
    const { id } = req.params;
    const user = await getUser(req);
    if (!user) return res.status(401).json({ error: 'Unauthorized' });
    const status = await getPaymentStatus(id, user.id);
    if (!status) return res.status(404).json({ error: 'Payment not found' });
    res.json(status);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/contact', authLimiter, async (req, res) => {
  try {
    const { companyName, phone, email } = req.body;
    console.log(`[Contact] New inquiry from ${companyName} (${email})`);
    
    if (process.env.ADMIN_EMAIL) {
      const subject = `[CONTACT] Yêu cầu tư vấn từ ${companyName}`;
      const html = `
        <h3>Yêu cầu tư vấn mới</h3>
        <p><b>Công ty:</b> ${escapeHtml(companyName)}</p>
        <p><b>Điện thoại:</b> ${escapeHtml(phone)}</p>
        <p><b>Email:</b> ${escapeHtml(email)}</p>
        <p><b>Thời gian:</b> ${new Date().toLocaleString('vi-VN')}</p>
      `;
      await sendEmail(process.env.ADMIN_EMAIL, subject, html);
    }
    
    res.json({ success: true });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/payments/:id/confirm-via-link', (_req, res) => res.sendStatus(410));
// Trusted operator only: reconcile the actual transfer before confirming.
app.post('/api/payments/:id/confirm', internalAuth, async (req, res) => {
  if (process.env.PAYMENTS_ENABLED !== 'true') return res.status(503).json({ error: 'Payments are disabled' });
  try {
    const payment = await confirmPayment(req.params.id);
    const profile = await getUserProfile(payment.user_id);
    if (profile?.email) {
      const template = getPaymentSuccessTemplate(profile.fullName || profile.email);
      await sendEmail(profile.email, template.subject, template.html);
    }
    res.json({ success: true });
  } catch {
    res.status(500).json({ error: 'Payment confirmation failed' });
  }
});

// ====== CRON / BACKGROUND JOBS ====== //
app.post('/api/cron/reminders', async (req, res) => {
  // Use a simple secret to protect the cron route if needed
  const authHeader = req.headers.authorization;
  if (!process.env.CRON_SECRET || process.env.CRON_SECRET.length < 32 || !authHeader || !secureCompare(authHeader, `Bearer ${process.env.CRON_SECRET}`)) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  try {
    const { sevenDayUsers, threeDayUsers, expiredUsers } = await getUsersNeedingReminders();
    let sentCount = 0;

    // Send 7-day reminders
    for (const u of sevenDayUsers) {
      const template = getTrialReminderTemplate(7);
      await sendEmail(u.email, template.subject, template.html);
      await markReminderSent(u.id, '7_day');
      sentCount++;
    }

    // Send 3-day reminders
    for (const u of threeDayUsers) {
      const template = getTrialReminderTemplate(3);
      await sendEmail(u.email, template.subject, template.html);
      await markReminderSent(u.id, '3_day');
      sentCount++;
    }

    // Send expiry reminders
    for (const u of expiredUsers) {
      const template = getTrialReminderTemplate(0);
      await sendEmail(u.email, template.subject, template.html);
      await markReminderSent(u.id, 'expiry');
      sentCount++;
    }

    res.json({ success: true, sentCount });
  } catch (error: any) {
    console.error('Cron error:', error);
    res.status(500).json({ error: error.message });
  }
});

app.get('*', async (req, res, next) => {
  if (req.path.startsWith('/api') || req.path.match(/\.(js|css|png|jpg|jpeg|gif|svg|ico|ttf|woff2|woff|eot|pdf|json)$/)) {
    return next();
  }

  try {
    const indexPath = path.join(frontendDist, 'index.html');
    if (!fs.existsSync(indexPath)) return next();
    
    // Cache the index.html content in memory
    const staticHtml = (global as any).cachedIndexHtml || fs.readFileSync(indexPath, 'utf-8');
    if (!(global as any).cachedIndexHtml) (global as any).cachedIndexHtml = staticHtml;
    
    let html = staticHtml;
    let project: ProjectInfo | null = null;
    const slug = req.path.match(/^\/p\/([^/]+)/)?.[1] || (typeof req.query.p === 'string' ? req.query.p : '');
    if (slug) project = await getProjectBySlug(slug);
    // Optional host-based routing: verify the project is actually deployed and public.
    if (!project && ENABLE_DOMAIN_PROVISIONING) {
      const host = (req.hostname || '').toLowerCase();
      if (host.endsWith('.' + DOMAIN_SUFFIX)) {
        const sub = host.slice(0, -(DOMAIN_SUFFIX.length + 1));
        if (!['www','app','api'].includes(sub)) project = await getProjectBySlug(sub);
      } else if (host !== DOMAIN_SUFFIX) {
        project = await getProjectByDomain(host);
      }
    }

    if (project?.isDeployed && !project.isAuthEnabled) {
        const title = project.seoTitle || `${project.name} | Knowledge`;
        const desc = project.seoDescription || project.description || `Knowledge center for ${project.name}`;
        const logo = project.logoLightUrl || project.logoDarkUrl || '/logo.svg';

        html = html.replace(/<title>.*?<\/title>/g, () => `<title>${escapeHtml(title)}</title>`);
        html = html.replace(/<meta property="og:title" content=".*?" \/>/g, () => `<meta property="og:title" content="${escapeHtml(title)}" />`);
        html = html.replace(/<meta property="og:description" content=".*?" \/>/g, () => `<meta property="og:description" content="${escapeHtml(desc)}" />`);
        html = html.replace(/<meta property="og:image" content=".*?" \/>/g, () => `<meta property="og:image" content="${escapeHtml(logo)}" />`);
        html = html.replace(/<meta name="description" content=".*?" \/>/g, () => `<meta name="description" content="${escapeHtml(desc)}" />`);

        // Add Preload for the Bundle API
        const preloadLink = `<link rel="preload" href="/api/public/bundle/${encodeURIComponent(project.slug)}" as="fetch" crossorigin="anonymous">`;
        html = html.replace('</head>', `${preloadLink}\n</head>`);
    }

    res.set('Content-Type', 'text/html').send(html);
  } catch (err) {
    console.error('SEO Injection Error:', err);
    next();
  }
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Backend listening on port ${PORT}`);

  // ====== AUTOMATIC DAILY TRIAL REMINDER CRON ====== //
  const runReminders = async () => {
    try {
      console.log('[Cron] Running daily trial reminders...');
      const { sevenDayUsers, threeDayUsers, expiredUsers } = await getUsersNeedingReminders();
      let sentCount = 0;

      for (const u of sevenDayUsers) {
        try {
          const template = getTrialReminderTemplate(7);
          await sendEmail(u.email, template.subject, template.html);
          await markReminderSent(u.id, '7_day');
          sentCount++;
        } catch (e) { console.error(`[Cron] 7-day reminder failed for ${u.email}:`, e); }
      }

      for (const u of threeDayUsers) {
        try {
          const template = getTrialReminderTemplate(3);
          await sendEmail(u.email, template.subject, template.html);
          await markReminderSent(u.id, '3_day');
          sentCount++;
        } catch (e) { console.error(`[Cron] 3-day reminder failed for ${u.email}:`, e); }
      }

      for (const u of expiredUsers) {
        try {
          const template = getTrialReminderTemplate(0);
          await sendEmail(u.email, template.subject, template.html);
          await markReminderSent(u.id, 'expiry');
          sentCount++;
        } catch (e) { console.error(`[Cron] Expiry reminder failed for ${u.email}:`, e); }
      }

      console.log(`[Cron] Trial reminders complete. Sent: ${sentCount}`);
    } catch (err) {
      console.error('[Cron] Reminder job failed:', err);
    }
  };

  // Run once 60 seconds after startup, then every 24 hours
  if (process.env.ENABLE_REMINDER_SCHEDULE === 'true') {
    setTimeout(runReminders, 60 * 1000);
    setInterval(runReminders, 24 * 60 * 60 * 1000);
  }
});

export default app;
