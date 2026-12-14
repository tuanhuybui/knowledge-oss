import { ApiClient } from './apiClient';
import { DocumentInfo } from '../types';

export const DocumentApi = {
  getAllForProject: (projectId: string) => 
    ApiClient.request<DocumentInfo[]>(`/api/projects/${projectId}/documents`),
    
  delete: (id: string) => 
    ApiClient.request<{success: boolean}>(`/api/documents/${id}`, { method: 'DELETE' }),

  parseDocument: (file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    return ApiClient.request<{text: string, name: string}>('/api/parse-document', {
      method: 'POST',
      body: formData 
    });
  },

  saveDocument: (docInfo: any, chunks?: any[]) => 
    ApiClient.request<{success: boolean}>('/api/documents/save', {
      method: 'POST',
      body: JSON.stringify({ docInfo, chunks })
    })
};
