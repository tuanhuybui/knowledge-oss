export function cosineSimilarity(A: number[], B: number[]) {
  let dotProduct = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < A.length; i++) {
    dotProduct += A[i] * B[i];
    normA += A[i] * A[i];
    normB += B[i] * B[i];
  }
  return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
}

// Helper to generate a unique ID for a section based on its title and lineage
export const getSectionId = (sec: any, parentId: string | null = null) => {
  const slug = sec.title.toLowerCase().replace(/\s+/g, '-').replace(/[^\w-]/g, '');
  return parentId ? `${parentId}/${slug}` : slug;
};

// Helper to extract the first email address from text
export const extractEmail = (text: string): string | null => {
  const emailRegex = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/;
  const match = text.match(emailRegex);
  return match ? match[0] : null;
};

// Helper to extract the first generic web URL from text
export const extractFirstUrl = (text: string): string | null => {
  const urlRegex = /(https?:\/\/[^\s\)]+)/i;
  const match = text.match(urlRegex);
  return match ? match[0] : null;
};

// Helper to extract all contact info (Email, Phone, Social)
export const extractAllContactInfo = (text: string) => {
  const info: { type: string; value: string; label: string }[] = [];
  
  // Emails
  const emailRegex = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
  const emails: string[] = text.match(emailRegex) || [];
  emails.forEach(email => info.push({ type: 'email', value: `mailto:${email}`, label: email }));
  
  // Phones
  const phoneRegex = /(?:\+84|0)(?:\s*\d){9,10}/g;
  const phones: string[] = text.match(phoneRegex) || [];
  phones.forEach(phone => {
    const cleanPhone = phone.replace(/\s/g, '');
    info.push({ type: 'phone', value: `tel:${cleanPhone}`, label: phone.trim() });
  });
  
  // Social/External Links
  const socialRegex = /(https?:\/\/(www\.)?(facebook\.com|zalo\.me|messenger\.com|t\.me|linkedin\.com|twitter\.com|x\.com)\/[a-zA-Z0-9(\.\?)?/-]+)/g;
  const links: string[] = text.match(socialRegex) || [];
  links.forEach(link => {
    let label = 'Link';
    if (link.includes('facebook.com')) label = 'Facebook';
    else if (link.includes('zalo.me')) label = 'Zalo';
    else if (link.includes('messenger.com')) label = 'Messenger';
    else if (link.includes('t.me')) label = 'Telegram';
    info.push({ type: 'social', value: link, label });
  });
  
  // Deduplicate
  const seen = new Set();
  return info.filter(item => {
    const isDuplicate = seen.has(item.value);
    seen.add(item.value);
    return !isDuplicate;
  });
};

// Intelligently merges documentation sections by matching their titles.
// If multiple sections have the same title, their content is stitched together
// and their subsections are merged recursively.
export const mergeSections = (sections: any[]): any[] => {
  const mergedMap = new Map<string, any>();
  
  for (const sec of sections) {
    // Normalize the title for loose matching, preserving original case for the first seen
    const key = sec.title.trim().toLowerCase();
    
    if (mergedMap.has(key)) {
      const existing = mergedMap.get(key);
      // Stitch content cleanly (only if there's actual content to avoid empty spacing)
      if (sec.content?.trim()) {
        existing.content = existing.content 
          ? `${existing.content}\n\n${sec.content}`
          : sec.content;
      }
      
      // Combine subsections
      if (sec.subsections && sec.subsections.length > 0) {
         existing.subsections = [...(existing.subsections || []), ...sec.subsections];
      }
    } else {
      // Deep clone to avoid mutating the original source document's array
      mergedMap.set(key, { 
        ...sec, 
        subsections: sec.subsections ? [...sec.subsections] : []
      });
    }
  }
  
  // After grouping, recursively merge the subsections
  const result = Array.from(mergedMap.values());
  for (const sec of result) {
     if (sec.subsections && sec.subsections.length > 0) {
       sec.subsections = mergeSections(sec.subsections);
     }
  }
  
  return result;
};

// Helper to auto-format raw image URLs or incorrect markdown links into proper markdown images
export const formatImageUrlsToMarkdown = (text: string): string => {
  if (!text) return text;
  
  // 1. Fix existing markdown links that are actually images but missing the '!' prefix
  // Change [alt](img_url) to ![alt](img_url)
  // The regex looks for [text](url) where url contains /api/uploads/images/ or ends with img extension
  let formatted = text.replace(/(^|[^!])\[(.*?)\]\((https?:\/\/[^\s\)]+(?:\.(?:png|jpe?g|gif|webp)|\/api\/uploads\/images\/[^\s\)]+))\)/gi, '$1![$2]($3)');

  // 2. Fix raw URLs that are not part of any markdown syntax
  // Matches URLs preceded by start of line or whitespace
  formatted = formatted.replace(/(^|\s)(https?:\/\/[^\s\)]+(?:\.(?:png|jpe?g|gif|webp)|\/api\/uploads\/images\/[^\s\)]+))/gi, '$1![]($2)');

  return formatted;
};
