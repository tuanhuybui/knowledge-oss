import { ProjectDocumentation } from '../geminiClient';
export type { ProjectDocumentation };

export type ProjectPurpose = 'auto' | 'general' | 'legal' | 'academic' | 'business' | 'technical';

export const PROJECT_PURPOSE_OPTIONS: { value: ProjectPurpose; label: string; icon: string }[] = [
  { value: 'auto', label: 'Tự động nhận dạng', icon: '🔍' },
  { value: 'general', label: 'Tài liệu tổng quát', icon: '📄' },
  { value: 'legal', label: 'Văn bản pháp luật / Hợp đồng', icon: '⚖️' },
  { value: 'academic', label: 'Nghiên cứu / Học thuật', icon: '🎓' },
  { value: 'business', label: 'Báo cáo kinh doanh', icon: '💼' },
  { value: 'technical', label: 'Tài liệu kỹ thuật / API', icon: '🔧' },
];

export interface BrandTheme {
  bg: string;
  text: string;
  font: string;
  headerText?: string;
  sidebar?: string;
  chatBg?: string;
  chatInput?: string;
  accent?: string;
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

export interface Project {
  id: string;
  name: string;
  slug: string;
  description: string;
  createdAt: string;
  isDeployed: boolean;
  documentation: ProjectDocumentation;
  purpose?: ProjectPurpose;
  headerLinks?: { label: string; url: string }[];
  isAuthEnabled?: boolean;
  accessGranted?: boolean;
  hasPassword?: boolean;
  password?: string;
  customDomain?: string;
  customDomainPath?: string;
  customDomainToken?: string;
  isDomainVerified?: boolean;
  logoLightUrl?: string;
  logoDarkUrl?: string;
  seoTitle?: string;
  seoDescription?: string;
  brandConfig?: BrandConfig;
}

export type ProjectInfo = Project;

export interface Document {
  id: string;
  projectId: string;
  name: string;
  summary: string;
  content?: string;
  fullContent?: string;
  documentation?: ProjectDocumentation;
  processedLang?: string;
  translations?: Record<string, {
    fullContent: string;
    documentation: ProjectDocumentation;
    lastProcessedAt?: string;
  }>;
  createdAt: string;
  updatedAt?: string;
}

export type DocumentInfo = Document;

export interface ChatMessage {
  role: 'user' | 'model' | 'assistant';
  text: string;
  status?: string;
}

export type Message = ChatMessage;

export interface Notification {
  id: string;
  title: string;
  message: string;
  type?: 'info' | 'error' | 'success' | 'warning';
}

