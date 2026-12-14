import React, { useEffect } from 'react';
import { ProjectInfo } from '../../types';

interface HeadManagerProps {
  project: ProjectInfo | null;
}

export const HeadManager: React.FC<HeadManagerProps> = ({ project }) => {
  useEffect(() => {
    if (!project) {
       document.title = 'Knowledge | Biến Dữ Liệu Thành Website Chat Thông Minh';
       return;
    }

    // Update Title
    document.title = `${project.name} | Knowledge`;

    const updateMeta = (selector: string, attr: string, value: string) => {
      let el = document.querySelector(selector);
      if (!el) {
        el = document.createElement('meta');
        if (selector.startsWith('meta[property=')) {
          el.setAttribute('property', attr);
        } else {
          el.setAttribute('name', attr);
        }
        document.head.appendChild(el);
      }
      el.setAttribute('content', value);
    };

    // Update Meta Description
    const description = project.description || `Hệ thống tri thức thông minh Knowledge cho ${project.name}. Biến quy trình và tài liệu thành trợ lý chat AI.`;
    updateMeta('meta[name="description"]', 'description', description);
    updateMeta('meta[property="og:description"]', 'og:description', description);
    updateMeta('meta[property="twitter:description"]', 'twitter:description', description);

    // Update Titles
    updateMeta('meta[property="og:title"]', 'og:title', `${project.name} | Knowledge`);
    updateMeta('meta[property="twitter:title"]', 'twitter:title', `${project.name} | Knowledge`);

    // Update canonical if possible (using subdomains if applicable)
    let canonical = document.querySelector('link[rel="canonical"]');
    if (canonical && project.slug) {
      canonical.setAttribute('href', `${window.location.origin}/p/${encodeURIComponent(project.slug)}`);
    }
    
  }, [project]);

  // We are just injecting side-effects globally into the Document <head>.
  return null;
};
