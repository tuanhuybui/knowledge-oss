import { ApiClient } from './apiClient';
import { ProjectInfo } from '../types';

export const ProjectApi = {
  getAll: () => ApiClient.request<ProjectInfo[]>('/api/projects'),
  
  getPublic: (slug: string) => ApiClient.request<ProjectInfo>(`/api/public/projects/${slug}`),
  
  create: (name: string, description: string) => 
    ApiClient.request<ProjectInfo>('/api/projects', {
      method: 'POST',
      body: JSON.stringify({ name, description })
    }),
    
  delete: (id: string) => 
    ApiClient.request<{success: boolean}>(`/api/projects/${id}`, { method: 'DELETE' }),
    
  deploy: (id: string, domain?: string) => 
    ApiClient.request<{url: string, subdomain: string}>(`/api/projects/${id}/deploy`, {
      method: 'POST',
      body: JSON.stringify({ domain })
    }),
};
