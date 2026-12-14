import { withAppClientKey } from './api/appHeaders';
import { supabase } from './lib/supabase';

/**
 * Secure AI Client
 * All calls are proxied through the backend to protect API keys.
 */

export interface DocSection {
  title: string;
  icon?: string;
  content: string;
  subsections?: DocSection[];
}

export type ProjectDocumentation = DocSection[];

export interface Message {
  role: 'user' | 'model' | 'assistant';
  text: string;
  status?: string;
  metadata?: any;
}

/**
 * Helper to handle fetch errors
 */
async function apiCall(endpoint: string, body: any) {
  const session = supabase ? (await supabase.auth.getSession()).data.session : null;
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: withAppClientKey({ 'Content-Type': 'application/json', ...(session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {}) }),
    body: JSON.stringify(body)
  });

  if (!response.ok) {
    const errData = await response.json().catch(() => ({ error: 'Unknown API error' }));
    throw new Error(errData.error || `API call failed: ${endpoint}`);
  }

  return response.json();
}

export async function extractDocumentation(
  text: string, 
  currentDocs: ProjectDocumentation, 
  userApiKey?: string, 
  language = 'Vietnamese', 
  projectPurpose = 'auto',
  onRetry?: (attempt: number, max: number) => void
): Promise<ProjectDocumentation> {
  return apiCall('/api/ai/extract', { text, currentDocs, language, purpose: projectPurpose, apiKey: userApiKey });
}

export async function generateSearchQuery(
  input: string, 
  history: Message[], 
  userApiKey?: string, 
  language = 'Vietnamese'
): Promise<string> {
  const data = await apiCall('/api/ai/search-query', { input, history, language, apiKey: userApiKey });
  return data.query;
}

export async function formatDocumentWithAI(
  text: string, 
  targetLanguage = 'Vietnamese', 
  userApiKey?: string,
  onRetry?: (attempt: number, max: number) => void
): Promise<string> {
  const data = await apiCall('/api/ai/format', { text, language: targetLanguage, apiKey: userApiKey });
  return data.text;
}

export async function generateEmbedding(
  text: string, 
  userApiKey?: string, 
  onRetry?: (attempt: number, max: number) => void
): Promise<number[]> {
  const data = await apiCall('/api/embeddings', { text, apiKey: userApiKey });
  return data.embedding;
}

/**
 * Chat with RAG (Retrieval Augmented Generation)
 * This is proxied through the backend /api/ai/chat
 */
export async function createRAGChatSession(
  input: string,
  history: Message[],
  context: string,
  projectId: string,
  userApiKey?: string,
  language = 'Vietnamese',
  onUpdate?: (token: string) => void
): Promise<{ text: string, metadata?: any }> {
  // Since the backend handles streaming/retrieval, we send it all there.
  return apiCall('/api/ai/chat', { 
    input, 
    history, 
    context, 
    projectId, 
    apiKey: userApiKey, 
    language 
  });
}

export function chunkText(text: string, maxChunkLength = 1000): string[] {
  const chunks: string[] = [];
  const paragraphs = text.split(/\n\s*\n/);
  let currentChunk = '';
  for (const para of paragraphs) {
    if ((currentChunk + para).length > maxChunkLength && currentChunk.length > 0) {
      chunks.push(currentChunk.trim());
      currentChunk = '';
    }
    currentChunk += para + '\n\n';
  }
  if (currentChunk.trim().length > 0) chunks.push(currentChunk.trim());
  return chunks;
}
