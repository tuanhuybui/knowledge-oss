import React, { useEffect } from 'react';
import { ProjectInfo } from '../types';

interface TenantStylesProps {
  project: ProjectInfo | null;
  theme: 'dark' | 'light';
}

/**
 * TenantStyles Component
 * This component reads potential styling configuration from a client's project
 * and dynamically injects CSS variables into the root to brand the White-Label UI.
 */
export const TenantStyles: React.FC<TenantStylesProps> = ({ project, theme }) => {
  useEffect(() => {
    if (!project) return;
    
    // In a full implementation, `project` extended fields like `project.brandColor`
    // would be used here. For now we will check if it exists as an example.
    const brandColor = (project as any).brandColor; 

    if (brandColor) {
       document.documentElement.style.setProperty('--accent', brandColor);
       
       // Example of tweaking shadows or glows based on brand color
       const rgb = hexToRgb(brandColor);
       if (rgb) {
          document.documentElement.style.setProperty('--accent-glow-primary', `rgba(${rgb.r},${rgb.g},${rgb.b},0.2)`);
          document.documentElement.style.setProperty('--accent-glow-strong', `rgba(${rgb.r},${rgb.g},${rgb.b},0.5)`);
          document.documentElement.style.setProperty('--nav-active-bg', brandColor);
       }
    } else {
       // Reset strictly
       document.documentElement.style.removeProperty('--accent');
       document.documentElement.style.removeProperty('--accent-glow-primary');
       document.documentElement.style.removeProperty('--accent-glow-strong');
       document.documentElement.style.removeProperty('--nav-active-bg');
    }

  }, [project, theme]);

  return null;
};

// Helper for dynamic RGB conversions
function hexToRgb(hex: string) {
  var result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return result ? {
    r: parseInt(result[1], 16),
    g: parseInt(result[2], 16),
    b: parseInt(result[3], 16)
  } : null;
}
