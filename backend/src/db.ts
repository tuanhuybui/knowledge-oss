import { supabase } from './supabase.js';
import { hashProjectPassword } from './security/projectAccess.js';

export interface UserProfile {
  id: string;
  email: string;
  fullName?: string;
  avatarUrl?: string;
  trialEndsAt?: string;
  subscriptionStatus?: 'trial' | 'active' | 'expired' | 'canceled' | 'blocked';
  remindersSent?: string[];
  blockedUntil?: string;
}

export interface KnowledgeChunk {
  id: string;
  sourceId: string; // Document ID
  projectId: string; // Project ID
  sourceName: string;
  text: string;
  embedding: number[];
  metadata?: Record<string, any>;
  score?: number;
}

export interface DocumentInfo {
  id: string;
  projectId: string;
  name: string;
  summary: string;
  content?: string;
  fullContent?: string;
  documentation?: ProjectDocumentation;
  processedLang?: string;
  translations?: Record<string, any>;
  createdAt: string;
  updatedAt?: string;
}

export interface ChatMessage {
  id: string;
  sessionId: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  createdAt: string;
}

export interface ChatSession {
  id: string;
  projectId: string;
  userId?: string | null;
  guestId?: string | null;
  title: string;
  createdAt: string;
  messages?: ChatMessage[];
}

export type AnonymousQuotaAction = 'workspace' | 'documentUpload' | 'chat';

export interface AnonymousUsage {
  identifierType: string;
  identifierHash: string;
  workspaceCount: number;
  documentUploadCount: number;
  chatCount: number;
  firstSeenAt?: string;
  lastSeenAt?: string;
}

export interface DocSection {
  title: string;
  icon?: string;
  content: string;
  subsections?: DocSection[];
}

export type ProjectDocumentation = DocSection[];

export interface BrandTheme {
  bg: string;
  text: string;
  font: string;
}

export interface BrandConfig {
  light: BrandTheme;
  dark: BrandTheme;
  defaultTheme: 'light' | 'dark';
  bubble?: {
    enabled: boolean;
    color: string;
    iconUrl: string;
  };
}

export interface ProjectInfo {
  id: string;
  userId?: string;
  name: string;
  slug: string;
  description: string;
  createdAt: string;
  isDeployed: boolean;
  documentation: ProjectDocumentation;
  purpose?: string;
  headerLinks?: { label: string; url: string }[];
  customDomain?: string;
  customDomainPath?: string;
  customDomainToken?: string;
  isDomainVerified?: boolean;
  isAuthEnabled?: boolean;
  password?: string;
  logoLightUrl?: string;
  logoDarkUrl?: string;
  seoTitle?: string;
  seoDescription?: string;
  brandConfig?: BrandConfig;
  guestId?: string | null;
}

function mapProject(data: any): ProjectInfo {
  if (!data) return {} as ProjectInfo;
  return {
    id: data.id || '',
    userId: data.user_id || '',
    name: data.name || '',
    slug: data.slug || '',
    description: data.description || '',
    isDeployed: !!data.is_deployed,
    createdAt: data.created_at || new Date().toISOString(),
    documentation: data.documentation || [],
    purpose: data.purpose || 'auto',
    headerLinks: data.header_links || [],
    customDomain: data.custom_domain || null,
    customDomainPath: data.custom_domain_path || null,
    customDomainToken: data.custom_domain_token || null,
    isDomainVerified: !!data.is_domain_verified,
    isAuthEnabled: !!data.is_auth_enabled,
    password: data.password || null,
    logoLightUrl: data.logo_light_url || null,
    logoDarkUrl: data.logo_dark_url || null,
    seoTitle: data.seo_title || null,
    seoDescription: data.seo_description || null,
    brandConfig: {
      light: { bg: '#FBFBFB', text: 'rgb(74, 55, 40)', font: 'Inter' },
      dark: { bg: '#0A0A0B', text: '#FFFFFF', font: 'Inter' },
      defaultTheme: 'dark',
      bubble: { enabled: true, color: '#000000', iconUrl: '' },
      ...(data.brand_config || {})
    },
    guestId: data.guest_id || null
  };
}

export async function addProject(project: ProjectInfo) {
  const { data, error } = await supabase
    .from('projects')
    .insert([{
      id: project.id,
      user_id: project.userId,
      name: project.name,
      slug: project.slug,
      description: project.description,
      documentation: project.documentation,
      purpose: project.purpose || 'auto',
      header_links: project.headerLinks,
      is_deployed: project.isDeployed,
      created_at: project.createdAt,
      custom_domain: project.customDomain,
      custom_domain_path: project.customDomainPath,
      custom_domain_token: project.customDomainToken,
      is_domain_verified: project.isDomainVerified,
      is_auth_enabled: project.isAuthEnabled,
      password: project.password,
      logo_light_url: project.logoLightUrl,
      logo_dark_url: project.logoDarkUrl,
      seo_title: project.seoTitle,
      seo_description: project.seoDescription,
      brand_config: project.brandConfig,
      guest_id: project.guestId
    }])
    .select()
    .single();

  if (error) {
    console.error('Project creation failed:', error.message);
    if (error.code === '42703' || error.code === '42P01') {
       throw new Error(`Lỗi Cơ sở dữ liệu: Có thể bảng 'projects' chưa có đủ các cột cần thiết. Hãy chạy SQL repair script trong bảng kế hoạch (Implementation Plan) để khắc phục.`);
    }
    throw new Error(`Database Error: ${error.message} (Code: ${error.code})`);
  }
  return mapProject(data);
}

export async function getProjects(userId?: string | null, guestId?: string | null) {
  if (!userId && !guestId) return [];
  let query = supabase.from('projects').select('*').order('created_at', { ascending: false });
  query = userId ? query.eq('user_id', userId) : query.eq('guest_id', guestId!).is('user_id', null);
  const { data, error } = await query;
  if (error) throw error;
  return (data || []).map(mapProject);
}

export async function linkGuestProjectsToUser(guestId: string, userId: string) {
  try {
    const { data, error } = await supabase
      .from('projects')
      .update({ user_id: userId, guest_id: null })
      .eq('guest_id', guestId)
      .is('user_id', null)
      .select();

    if (error) {
      // Ignore if guest_id column doesn't exist yet
      if (error.code === '42703') return [];
      throw error;
    }
    
    if (data && data.length > 0) {
      console.log(`Linked ${data.length} guest projects to user ${userId}`);
    }
    return data;
  } catch (err) {
    console.error('Error linking projects:', err);
    return [];
  }
}

let warnedAnonymousUsageUnavailable = false;

function isMissingAnonymousUsageTable(error: any) {
  return error?.code === '42P01' || error?.code === '42703';
}

function warnAnonymousUsageUnavailable(error: any) {
  if (!warnedAnonymousUsageUnavailable) {
    console.warn(
      `anonymous_usage table is not available (${error?.code || 'unknown'}). ` +
      'Anonymous quota will fall back to in-memory counters until backend/scripts/setup_guest_chat.sql is applied.'
    );
    warnedAnonymousUsageUnavailable = true;
  }
}

export async function getAnonymousUsage(identifierType: string, identifierHash: string): Promise<AnonymousUsage | null | undefined> {
  const { data, error } = await supabase
    .from('anonymous_usage')
    .select('*')
    .eq('identifier_type', identifierType)
    .eq('identifier_hash', identifierHash)
    .maybeSingle();

  if (error) {
    if (isMissingAnonymousUsageTable(error)) {
      warnAnonymousUsageUnavailable(error);
      return undefined;
    }
    throw error;
  }

  if (!data) return null;

  return {
    identifierType: data.identifier_type,
    identifierHash: data.identifier_hash,
    workspaceCount: data.workspace_count || 0,
    documentUploadCount: data.document_upload_count || 0,
    chatCount: data.chat_count || 0,
    firstSeenAt: data.first_seen_at,
    lastSeenAt: data.last_seen_at
  };
}

export async function recordAnonymousUsage(identifierType: string, identifierHash: string, action: AnonymousQuotaAction): Promise<boolean> {
  const existing = await getAnonymousUsage(identifierType, identifierHash);
  if (existing === undefined) return false;

  const now = new Date().toISOString();
  const next = {
    workspaceCount: existing?.workspaceCount || 0,
    documentUploadCount: existing?.documentUploadCount || 0,
    chatCount: existing?.chatCount || 0
  };

  if (action === 'workspace') next.workspaceCount += 1;
  if (action === 'documentUpload') next.documentUploadCount += 1;
  if (action === 'chat') next.chatCount += 1;

  const { error } = await supabase
    .from('anonymous_usage')
    .upsert({
      identifier_type: identifierType,
      identifier_hash: identifierHash,
      workspace_count: next.workspaceCount,
      document_upload_count: next.documentUploadCount,
      chat_count: next.chatCount,
      first_seen_at: existing?.firstSeenAt || now,
      last_seen_at: now
    }, { onConflict: 'identifier_type,identifier_hash' });

  if (error) {
    if (isMissingAnonymousUsageTable(error)) {
      warnAnonymousUsageUnavailable(error);
      return false;
    }
    throw error;
  }

  return true;
}

export async function getProjectById(id: string): Promise<ProjectInfo | null> {
  const { data, error } = await supabase
    .from('projects')
    .select('*')
    .eq('id', id)
    .single();

  if (error || !data) return null;
  return mapProject(data);
}

export async function getProjectBySlug(slug: string): Promise<ProjectInfo | null> {
  const { data, error } = await supabase.from('projects').select('*').eq('slug', slug).eq('is_deployed', true).maybeSingle();
  if (error) throw error;
  return data ? mapProject(data) : getProjectByDomain(slug);
}
export async function getProjectByDomain(domain: string): Promise<ProjectInfo | null> {
  const { data, error } = await supabase.from('projects').select('*').eq('custom_domain', domain).eq('is_domain_verified', true).eq('is_deployed', true).maybeSingle();
  if (error) throw error;
  return data ? mapProject(data) : null;
}

export async function updateProjectDomain(projectId: string, domainInfo: Partial<ProjectInfo>) {
  const { data, error } = await supabase
    .from('projects')
    .update({
      custom_domain: domainInfo.customDomain,
      custom_domain_path: domainInfo.customDomainPath,
      custom_domain_token: domainInfo.customDomainToken,
      is_domain_verified: domainInfo.isDomainVerified
    })
    .eq('id', projectId)
    .select()
    .single();

  if (error) throw error;
  return mapProject(data);
}

export async function updateProjectSettings(projectId: string, settings: Partial<Pick<ProjectInfo, 'isAuthEnabled' | 'password' | 'headerLinks' | 'logoLightUrl' | 'logoDarkUrl' | 'seoTitle' | 'seoDescription' | 'brandConfig'>>) {
  const password = settings.password ? hashProjectPassword(settings.password) : undefined;
  const { data, error } = await supabase
    .from('projects')
    .update({
      is_auth_enabled: settings.isAuthEnabled,
      password,
      header_links: settings.headerLinks,
      logo_light_url: settings.logoLightUrl,
      logo_dark_url: settings.logoDarkUrl,
      seo_title: settings.seoTitle,
      seo_description: settings.seoDescription,
      brand_config: settings.brandConfig
    })
    .eq('id', projectId)
    .select()
    .single();

  if (error) throw error;
  return mapProject(data);
}

export async function deployProject(projectId: string) {
  const { data, error } = await supabase
    .from('projects')
    .update({ is_deployed: true })
    .eq('id', projectId)
    .select()
    .single();

  if (error) throw error;
  return mapProject(data);
}

export async function updateProjectDocumentation(projectId: string, documentation: ProjectDocumentation) {
  const { error } = await supabase
    .from('projects')
    .update({ documentation })
    .eq('id', projectId);

  if (error) throw error;
}

export async function addDocument(docInfo: DocumentInfo, documentChunks?: KnowledgeChunk[], insertOnly = false) {

  // Add document
  const row = [{
      id: docInfo.id,
      project_id: docInfo.projectId,
      name: docInfo.name,
      summary: docInfo.summary,
      content: docInfo.content,
      full_content: docInfo.fullContent,
      documentation: docInfo.documentation,
      processed_lang: docInfo.processedLang,
      translations: docInfo.translations,
      created_at: docInfo.createdAt
    }];
  const { error: docError } = await (insertOnly ? supabase.from('documents').insert(row) : supabase.from('documents').upsert(row));

  if (docError) {
    console.error('Supabase error saving document:', docError.message);
    if (docError.code === '42703') {
      throw new Error(`Database chưa có các cột được cập nhật. Bạn vui lòng vào Supabase SQL Editor và chạy: ALTER TABLE documents ADD COLUMN content TEXT; ALTER TABLE documents ADD COLUMN documentation JSONB; ALTER TABLE documents ADD COLUMN processed_lang TEXT; ALTER TABLE documents ADD COLUMN translations JSONB DEFAULT '{}'::jsonb;`);
    }
    if (docError.code === '42P01') {
       throw new Error(`Bảng 'documents' chưa tồn tại trong Supabase.`);
    }
    throw new Error(`Supabase Error: ${docError.message || 'Unknown error'}`);
  }

  // Add chunks if provided
  if (documentChunks && documentChunks.length > 0) {
    const { error: chunkError } = await supabase
      .from('chunks')
      .insert(documentChunks.map(c => ({
        id: c.id,
        source_id: c.sourceId,
        project_id: c.projectId,
        source_name: c.sourceName,
        content: c.text,
        embedding: c.embedding
      })));

    if (chunkError) throw chunkError;
  }
}

export async function getDocumentById(id: string): Promise<DocumentInfo | null> {
  const { data, error } = await supabase
    .from('documents')
    .select('*')
    .eq('id', id)
    .single();

  if (error || !data) return null;

  return {
    ...data,
    projectId: data.project_id,
    fullContent: data.full_content,
    createdAt: data.created_at,
    documentation: data.documentation || [],
    processedLang: data.processed_lang,
    translations: data.translations || {}
  };
}

export async function deleteDocument(id: string) {
  // Delete chunks first (cascade fallback)
  const { error: chunkError } = await supabase
    .from('chunks')
    .delete()
    .eq('source_id', id);

  if (chunkError) console.error('Error deleting document chunks:', chunkError);

  const { error: docError } = await supabase
    .from('documents')
    .delete()
    .eq('id', id);

  if (docError) throw docError;
}

export async function getAllDocuments() {
  const { data, error } = await supabase
    .from('documents')
    .select('*');

  if (error) {
    if (error.code === '42703') {
       throw new Error(`Database chưa có các cột được cập nhật. Bạn vui lòng vào Supabase SQL Editor và chạy: ALTER TABLE documents ADD COLUMN content TEXT; ALTER TABLE documents ADD COLUMN documentation JSONB;`);
    }
    throw error;
  }
  return (data || []).map((d: any) => ({
    ...d,
    projectId: d.project_id,
    content: d.content,
    fullContent: d.full_content,
    documentation: d.documentation,
    processedLang: d.processed_lang,
    translations: d.translations || {},
    createdAt: d.created_at
  }));
}

export async function getDocuments(projectId: string, light = false) {
  const selection = light 
    ? 'id, project_id, name, summary, documentation, processed_lang, translations, created_at' 
    : '*';

  const { data, error } = await supabase
    .from('documents')
    .select(selection)
    .eq('project_id', projectId);

  if (error) throw error;
  return (data || []).map((d: any) => ({
    ...d,
    projectId: d.project_id,
    content: d.content || undefined,
    fullContent: d.full_content || undefined,
    documentation: d.documentation,
    processedLang: d.processed_lang,
    translations: d.translations || {},
    createdAt: d.created_at
  }));
}

export async function countDocumentsForProject(projectId: string) {
  const { count, error } = await supabase
    .from('documents')
    .select('id', { count: 'exact', head: true })
    .eq('project_id', projectId);

  if (error) throw error;
  return count || 0;
}

export async function getFullDB() {
  const projects = await getProjects();
  const documents = await getAllDocuments();
  
  const { data: chunks, error: chunkError } = await supabase
    .from('chunks')
    .select('*');
  
  if (chunkError) throw chunkError;

  return {
    projects,
    documents,
    chunks: (chunks || []).map((c: any) => ({
      ...c,
      sourceId: c.source_id,
      projectId: c.project_id,
      sourceName: c.source_name,
      text: c.content,
      embedding: c.embedding
    }))
  };
}

export async function searchChunks(queryEmbedding: number[], limit = 5, projectId?: string): Promise<KnowledgeChunk[]> {
  if (!projectId) throw new Error('Project ID required for retrieval.');

  const { data, error } = await supabase.rpc('match_chunks', {
    query_embedding: queryEmbedding,
    match_threshold: 0.1, // Lowered threshold for broader matching
    match_count: limit,
    p_project_id: projectId
  });

  if (error) throw error;

  return (data || []).map((c: any) => ({
    id: c.id,
    sourceId: c.source_id,
    projectId: c.project_id,
    sourceName: c.source_name,
    text: c.content,
    embedding: [], // Embedding not returned for efficiency
    score: c.similarity
  }));
}

export async function createChatSession(projectId: string, userId: string | null, title: string, guestId?: string | null) {
  const { data, error } = await supabase
    .from('chat_sessions')
    .insert([{ 
      project_id: projectId, 
      user_id: userId || null, 
      guest_id: guestId || null,
      title 
    }])
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function getChatSessionById(id: string): Promise<ChatSession | null> {
  const { data, error } = await supabase
    .from('chat_sessions')
    .select('*')
    .eq('id', id)
    .single();

  if (error || !data) return null;

  return {
    id: data.id,
    projectId: data.project_id,
    userId: data.user_id,
    guestId: data.guest_id,
    title: data.title,
    createdAt: data.created_at
  };
}

export async function addChatMessage(sessionId: string, role: string, content: string) {
  const { data, error } = await supabase
    .from('chat_messages')
    .insert([{ session_id: sessionId, role, content }])
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function getChatMessages(sessionId: string) {
  const { data, error } = await supabase
    .from('chat_messages')
    .select('*')
    .eq('session_id', sessionId)
    .order('created_at', { ascending: true });

  if (error) throw error;
  return data.map((m: any) => ({
    id: m.id,
    sessionId: m.session_id,
    role: m.role,
    content: m.content,
    createdAt: m.created_at
  }));
}

export async function getChatSessions(projectId: string, userId?: string | null, guestId?: string | null) {
  let query = supabase
    .from('chat_sessions')
    .select('*, chat_messages(*)')
    .eq('project_id', projectId);
  
  if (userId) {
    query = query.eq('user_id', userId);
  } else if (guestId) {
    query = query.eq('guest_id', guestId);
  } else {
    // If no ID provided, we can't fetch anything safely.
    return [];
  }

  const { data, error } = await query.order('created_at', { ascending: false });

  if (error) throw error;
  return data;
}

export async function countGuestUserChatMessages(projectId: string, guestId: string) {
  const { data: sessions, error: sessionError } = await supabase
    .from('chat_sessions')
    .select('id')
    .eq('project_id', projectId)
    .eq('guest_id', guestId);

  if (sessionError) {
    if (sessionError.code === '42703') return 0;
    throw sessionError;
  }

  const sessionIds = (sessions || []).map((session: any) => session.id).filter(Boolean);
  if (sessionIds.length === 0) return 0;

  const { count, error } = await supabase
    .from('chat_messages')
    .select('id', { count: 'exact', head: true })
    .eq('role', 'user')
    .in('session_id', sessionIds);

  if (error) throw error;
  return count || 0;
}

export async function deleteChatSession(id: string) {
  const { error } = await supabase
    .from('chat_sessions')
    .delete()
    .eq('id', id);

  if (error) throw error;
}

export async function deleteProject(id: string) {
  const { error } = await supabase
    .from('projects')
    .delete()
    .eq('id', id);

  if (error) throw error;
}

// --- Subscription and Payment Helpers ---

export async function getUserProfileByEmail(email: string) {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('email', email)
    .single();
  if (error) return null;
  return data;
}

export async function getUserProfile(userId: string): Promise<UserProfile | null> {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .single();

  if (error) return null;
  return {
    ...data,
    fullName: data.full_name,
    avatarUrl: data.avatar_url,
    trialEndsAt: data.trial_ends_at,
    subscriptionStatus: data.subscription_status,
    remindersSent: data.reminders_sent || [],
    blockedUntil: data.blocked_until
  };
}

/**
 * Returns the user's current access status:
 * - 'active': has paid subscription (always allowed)
 * - 'trial': within free trial period
 * - 'blocked': trial expired, must wait or pay
 * - 'eligible_for_trial': block has expired, can start a new trial
 */
export async function checkUserAccess(userId: string): Promise<{
  canAccess: boolean;
  status: 'active' | 'trial' | 'blocked' | 'eligible_for_trial';
  blockedUntil?: string;
  trialEndsAt?: string;
  message: string;
}> {
  const profile = await getUserProfile(userId);
  if (!profile) return { canAccess: false, status: 'blocked', message: 'Không tìm thấy tài khoản.' };

  // 1. Paid subscription → always allow
  if (profile.subscriptionStatus === 'active') {
    return { canAccess: true, status: 'active', message: 'Tài khoản đang hoạt động.' };
  }

  // 2. Within free trial → allow
  if (profile.subscriptionStatus === 'trial' && profile.trialEndsAt && new Date(profile.trialEndsAt) > new Date()) {
    return { canAccess: true, status: 'trial', trialEndsAt: profile.trialEndsAt, message: 'Đang trong thời gian dùng thử.' };
  }

  // 3. Blocked — check if 3-month ban has expired
  if (profile.blockedUntil) {
    const blockExpires = new Date(profile.blockedUntil);
    if (new Date() < blockExpires) {
      return {
        canAccess: false,
        status: 'blocked',
        blockedUntil: profile.blockedUntil,
        message: `Tài khoản đang bị tạm khóa đến ${blockExpires.toLocaleDateString('vi-VN')}. Vui lòng đăng ký gói để tiếp tục sử dụng.`
      };
    } else {
      // 3-month ban has passed → eligible for a new trial
      return { canAccess: false, status: 'eligible_for_trial', message: 'Bạn đã đủ điều kiện để bắt đầu lại gói dùng thử 14 ngày.' };
    }
  }

  // 4. Trial expired but block not yet set (edge case) → treat as blocked
  return {
    canAccess: false,
    status: 'blocked',
    message: 'Thời gian dùng thử đã hết. Vui lòng đăng ký gói để tiếp tục sử dụng.'
  };
}

/**
 * Resets the trial for a user who is eligible (block expired).
 * Can only be called if checkUserAccess returns 'eligible_for_trial'.
 */
export async function resetTrialIfEligible(userId: string) {
  const access = await checkUserAccess(userId);
  if (access.status !== 'eligible_for_trial') {
    throw new Error('Tài khoản chưa đủ điều kiện để bắt đầu lại dùng thử.');
  }

  const trialEndsAt = new Date();
  trialEndsAt.setDate(trialEndsAt.getDate() + 14);

  const { error } = await supabase
    .from('profiles')
    .update({
      trial_ends_at: trialEndsAt.toISOString(),
      subscription_status: 'trial',
      reminders_sent: [],
      blocked_until: null
    })
    .eq('id', userId);

  if (error) throw error;
}

export async function startUserTrial(userId: string, email?: string) {
  const trialEndsAt = new Date();
  trialEndsAt.setDate(trialEndsAt.getDate() + 14);

  const upsertData: any = { 
    id: userId,
    trial_ends_at: trialEndsAt.toISOString(),
    subscription_status: 'trial'
  };
  if (email) upsertData.email = email;

  // Use upsert to ensure the profile exists
  const { error } = await supabase
    .from('profiles')
    .upsert(upsertData, { onConflict: 'id' });

  if (error) {
    console.error('Error in startUserTrial:', error);
    throw error;
  }
}


export async function createPaymentRequest(userId: string, amount: number) {
  const { data, error } = await supabase
    .from('payments')
    .insert([{ 
      user_id: userId, 
      amount, 
      status: 'pending' 
    }])
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function getPaymentStatus(paymentId: string, userId: string) {
  const { data, error } = await supabase
    .from('payments')
    .select('status')
    .eq('id', paymentId)
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function confirmPayment(paymentId: string) {
  const { data: payer, error } = await supabase.rpc('confirm_knowledge_payment', { p_payment_id: paymentId });
  if (error || !payer) throw new Error('No pending payment or confirmation failed');
  return { user_id: payer as string };
}

export async function getUsersNeedingReminders() {
  const now = new Date();
  
  const sevenDaysFromNow = new Date();
  sevenDaysFromNow.setDate(now.getDate() + 7);

  const threeDaysFromNow = new Date();
  threeDaysFromNow.setDate(now.getDate() + 3);

  // Fetch all trial users and filter in JS to avoid jsonb query syntax issues
  const { data: allTrialUsers, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('subscription_status', 'trial')
    .not('trial_ends_at', 'is', null);

  if (error) throw error;

  const users = allTrialUsers || [];
  const nowMs = now.getTime();
  
  console.log(`[Cron Debug] Total trial users found in DB: ${users.length}`);

  const sevenDayUsers = users.filter((u: any) => {
    const trialEnd = new Date(u.trial_ends_at).getTime();
    const reminders = u.reminders_sent || [];
    const isCandidate = trialEnd > nowMs && trialEnd <= sevenDaysFromNow.getTime();
    const notSentYet = !reminders.includes('7_day');
    
    console.log(`[Cron Debug] User ${u.email || u.id}: trialEnd=${u.trial_ends_at}, isCandidate=${isCandidate}, notSentYet=${notSentYet}`);
    
    return isCandidate && notSentYet;
  });

  const threeDayUsers = users.filter((u: any) => {
    const trialEnd = new Date(u.trial_ends_at).getTime();
    const reminders = u.reminders_sent || [];
    return trialEnd > nowMs && trialEnd <= threeDaysFromNow.getTime() && !reminders.includes('3_day');
  });

  const expiredUsers = users.filter((u: any) => {
    const trialEnd = new Date(u.trial_ends_at).getTime();
    const reminders = u.reminders_sent || [];
    return trialEnd <= nowMs && !reminders.includes('expiry');
  });

  return { sevenDayUsers, threeDayUsers, expiredUsers };
}

export async function markReminderSent(userId: string, type: '7_day' | '3_day' | 'expiry' | 'welcome') {
  const { data: profile } = await supabase
    .from('profiles')
    .select('reminders_sent')
    .eq('id', userId)
    .single();

  const reminders = profile?.reminders_sent || [];
  if (!reminders.includes(type)) {
    reminders.push(type);
  }

  const update: any = { reminders_sent: reminders };

  if (type === 'expiry') {
    // Block this user for 3 months — they cannot re-trial or use free features
    const blockedUntil = new Date();
    blockedUntil.setMonth(blockedUntil.getMonth() + 3);
    update.subscription_status = 'blocked';
    update.blocked_until = blockedUntil.toISOString();
  }

  await supabase
    .from('profiles')
    .update(update)
    .eq('id', userId);
}
