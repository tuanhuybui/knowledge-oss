import { ApiClient } from './apiClient';

export const SessionApi = {
  getSessions: (projectId: string, queryParams: string) => 
    ApiClient.request<any[]>(`/api/projects/${projectId}/sessions?${queryParams}`),
    
  createSession: (projectId: string, title: string, userId: string | null, guestId: string | null) => 
    ApiClient.request<{id: string}>('/api/sessions', {
      method: 'POST',
      body: JSON.stringify({ projectId, userId, guestId, title })
    }),

  saveMessage: (sessionId: string, role: string, content: string) => 
    ApiClient.request<{success: boolean}>(`/api/sessions/${sessionId}/messages`, {
      method: 'POST',
      body: JSON.stringify({ role, content })
    }),

  deleteSession: (sessionId: string) => 
    ApiClient.request<{success: boolean}>(`/api/sessions/${sessionId}`, { method: 'DELETE' }),

  searchChunks: (queryEmbedding: number[], projectId: string, limit: number) => 
    ApiClient.request<any[]>('/api/chunks/search', {
      method: 'POST',
      body: JSON.stringify({ queryEmbedding, projectId, limit })
    })
};
