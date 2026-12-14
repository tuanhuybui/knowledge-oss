import { createHmac, randomBytes, scryptSync, timingSafeEqual, createHash } from 'node:crypto';
import type { ProjectInfo } from '../db.js';

const TTL_SECONDS = 3600;
function same(a: string, b: string): boolean {
  return timingSafeEqual(createHash('sha256').update(a).digest(), createHash('sha256').update(b).digest());
}

export function hashProjectPassword(password: string): string {
  if (typeof password !== 'string' || password.length < 8 || password.length > 256) {
    throw new Error('Project password must contain 8–256 characters.');
  }
  const salt = randomBytes(16).toString('hex');
  return 'scrypt$' + salt + '$' + scryptSync(password, salt, 32).toString('hex');
}

export function verifyProjectPassword(stored: string | undefined, password: unknown): boolean {
  if (!stored || typeof password !== 'string' || !password.length || password.length > 256) return false;
  if (!stored.startsWith('scrypt$')) return false; // Legacy passwords must be reset.
  const match = /^scrypt\$([a-f0-9]{32})\$([a-f0-9]{64})$/.exec(stored);
  return !!match && timingSafeEqual(Buffer.from(match[2], 'hex'), scryptSync(password, match[1], 32));
}

function signature(project: ProjectInfo, expiry: number, secret: string): string {
  return createHmac('sha256', secret).update(JSON.stringify([project.id, project.password, expiry])).digest('hex');
}

export function createProjectAccessToken(project: ProjectInfo, secret: string, now = Date.now()): string {
  if (!project.isDeployed || !project.isAuthEnabled || !project.password || secret.length < 32) {
    throw new Error('Project access is not configured.');
  }
  const expiry = Math.floor(now / 1000) + TTL_SECONDS;
  return expiry + '.' + signature(project, expiry, secret);
}

export function hasPublicAccess(project: ProjectInfo, token: string, secret: string, now = Date.now()): boolean {
  if (!project.isDeployed) return false;
  if (!project.isAuthEnabled) return true;
  if (!project.password || secret.length < 32 || typeof token !== 'string') return false;
  const match = /^(\d{1,12})\.([a-f0-9]{64})$/.exec(token);
  if (!match) return false;
  const expiry = Number(match[1]);
  const nowSeconds = Math.floor(now / 1000);
  return expiry > nowSeconds && expiry <= nowSeconds + TTL_SECONDS &&
    same(match[2], signature(project, expiry, secret));
}

export function serializePublicProject(project: ProjectInfo, accessGranted: boolean) {
  return {
    id: project.id, name: project.name, slug: project.slug,
    createdAt: project.createdAt, isDeployed: project.isDeployed,
    isAuthEnabled: !!project.isAuthEnabled, accessGranted,
    brandConfig: project.brandConfig,
    logoLightUrl: project.logoLightUrl, logoDarkUrl: project.logoDarkUrl,
    description: accessGranted ? project.description : '',
    documentation: accessGranted ? project.documentation : [],
    headerLinks: accessGranted ? project.headerLinks : [],
    seoTitle: accessGranted ? project.seoTitle : undefined,
    seoDescription: accessGranted ? project.seoDescription : undefined,
  };
}

export function serializeOwnerProject(project: ProjectInfo) {
  const { password, guestId, ...rest } = project;
  return { ...rest, hasPassword: !!password };
}

export function escapeHtml(value: unknown): string {
  return String(value ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch] || ch));
}
