import { GoogleGenerativeAI } from '@google/generative-ai';
import OpenAI from 'openai';

const getAi = (overrideKey?: string) => {
  const key = overrideKey || process.env.GEMINI_API_KEY;
  if (!key) {
    throw new Error('GEMINI_API_KEY is missing on the server.');
  }
  return new GoogleGenerativeAI(key);
};

const PREFERRED_MODEL = 'gemini-2.5-flash';
const FALLBACK_MODELS = ['gemini-3-flash-preview'];

async function callGeminiWithFallback(
  prompt: string,
  overrideKey?: string,
  systemInstruction?: string,
  preferredModel = PREFERRED_MODEL,
  generationConfig?: any
) {
  const modelsToTry = [preferredModel, ...FALLBACK_MODELS];
  let lastError: any;

  for (const modelName of modelsToTry) {
    try {
      const client = getAi(overrideKey);
      const model = client.getGenerativeModel({ 
        model: modelName,
        systemInstruction: systemInstruction ? { role: 'system', parts: [{ text: systemInstruction }] } : undefined,
        // @ts-ignore - Support for Gemini 3 thinking config
        thinkingConfig: {
          thinkingLevel: 'minimal'
        },
        generationConfig
      } as any);
      const result = await model.generateContent(prompt);
      const response = await result.response;
      return { text: response.text() };
    } catch (err: any) {
      lastError = err;
      const msg = err.message?.toLowerCase() || '';
      if (
        msg.includes('503') ||
        msg.includes('unavailable') ||
        msg.includes('high demand') ||
        msg.includes('404') ||
        msg.includes('not found') ||
        msg.includes('no longer available')
      ) {
        continue;
      }
      throw err;
    }
  }
  throw lastError;
}

export async function getEmbedding(text: string, overrideKey?: string): Promise<number[]> {
  try {
    const openai = new OpenAI({ apiKey: overrideKey || process.env.OPENAI_API_KEY });
    return await withRetry(async () => {
      const response = await openai.embeddings.create({
        model: "text-embedding-3-small",
        input: text.replace(/\n/g, ' '),
      });
      return response.data[0].embedding;
    });
  } catch (err: any) {
    console.error("OpenAI Embedding Error:", err.message);
    throw err;
  }
}

export async function withRetry<T>(fn: () => Promise<T>, maxRetries = 3, initialDelay = 2000): Promise<T> {
  let retries = 0;
  while (true) {
    try {
      return await fn();
    } catch (err: any) {
      retries++;
      const msg = err.message?.toLowerCase() || '';
      const isRateLimit = msg.includes('429') || msg.includes('too many') || msg.includes('quota') || msg.includes('503') || msg.includes('fetch failed');

      if (!isRateLimit || retries > maxRetries) {
        throw err;
      }

      const delay = initialDelay * Math.pow(2, retries - 1);
      await new Promise(res => setTimeout(res, delay));
    }
  }
}

export interface DocSection {
  title: string;
  content: string;
  subsections?: DocSection[];
}

export type ProjectDocumentation = DocSection[];

function parseDocumentationJson(raw: string): ProjectDocumentation {
  let jsonStr = raw || '[]';
  jsonStr = jsonStr.replace(/```json|```/gi, '').trim();

  const start = jsonStr.indexOf('[');
  const end = jsonStr.lastIndexOf(']');
  if (start !== -1 && end !== -1 && end > start) {
    jsonStr = jsonStr.substring(start, end + 1);
  }

  try {
    return JSON.parse(jsonStr) as ProjectDocumentation;
  } catch {
    // Repair invalid escapes emitted by LLMs like "\_" or "\(".
    const repaired = jsonStr
      .replace(/\\(?!["\\/bfnrtu])/g, '\\\\')
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, ' ');
    return JSON.parse(repaired) as ProjectDocumentation;
  }
}

export async function extractDocumentation(text: string, currentDocs: ProjectDocumentation, overrideKey?: string, language = 'Vietnamese', projectPurpose = 'auto'): Promise<ProjectDocumentation> {
  const purposeHints: Record<string, string> = {
    'auto': 'Auto-detect the document type and create the most appropriate hierarchy.',
    'general': `Create a standard comprehensive documentation tree. Try to group content into these BASE ROOT CATEGORIES if the data fits:
      - Bắt đầu 
      - Giới thiệu 
      - Bắt đầu nhanh
      - Quản lý tài khoản
      - Tính năng
      - Tra cứu pháp luật
      - Tư vấn AI
      - Phân tích tài liệu
      - Soạn thảo hợp đồng
      - Tài khoản & Gói dịch vụ (Tổng quan, Cá nhân, Pro/Luật sư, Team/Enterprise)
      - Hỗ trợ
      - FAQ
      - Liên hệ
      - Giới hạn AI`,
    'legal': 'Create a legal document tree structure. Slot the content into the exact legal structures (Phần → Chương → Điều → Khoản) INSIDE base roots.',
    'academic': 'Create an academic/research structure: Tóm tắt, Tổng quan, Phương pháp luận, Kết quả, Phụ lục.',
    'business': 'Create a business report structure: Tóm tắt dự án, Phân tích thị trường, Chiến lược & Lộ trình, Đề xuất.',
    'technical': 'Create a technical documentation structure: Overview, System Architecture, Installation & API, Configuration, Troubleshooting.'
  };

  const purposeInstruction = purposeHints[projectPurpose] || purposeHints['auto'];

  const prompt = `You are an expert Information Architect. 
  A user has uploaded NEW document content. Your task is to organize this NEW content into a hierarchical "Knowledge Map" (documentation tree).

  PROJECT PURPOSE: ${projectPurpose.toUpperCase()}
  ${purposeInstruction}

  CRITICAL RULES:
  1. PRESERVE 100% OF THE NEW TEXT. Include every sentence. Do not summarize.
  2. USE EXISTING STRUCTURE: A 'REFERENCE STRUCTURE' is provided. Try to place the new content into these exact existing folders or subsections.
  3. DO NOT INCLUDE OLD TEXT. Output ONLY the NEW text organized into folders.
  4. LANGUAGE & TRANSLATION: The ENTIRE tree (both "title" AND "content" fields) MUST be fully translated into ${language}. Ensure the "content" field is translated, not just the title.
  5. FORMATTING: Convert tables and lists into proper Markdown syntax.
  6. ROOT ICONS: For each TOP-LEVEL section (root header), you MUST assign a professional icon name from this list: ['Book', 'Settings', 'Shield', 'FileText', 'Layout', 'MessageSquare', 'HelpCircle', 'Info', 'Zap', 'Link']. Choose the one that best fits the section's meaning.
  7. NO GENERIC TITLES: Do not create placeholder titles like "Section 01", "Part 1" etc. Use meaningful titles derived from the content.

  OUTPUT FORMAT:
  [
    { "title": "Section Title", "icon": "IconName", "content": "Full translated text...", "subsections": [...] }
  ]

  REFERENCE STRUCTURE:
  ${JSON.stringify(currentDocs)}

  NEW CONTENT TO INTEGRATE:
  ${text.substring(0, 50000)}

  Reply ONLY with RAW JSON array.`;

  try {
    const response = await withRetry(async () => {
      return callGeminiWithFallback(prompt, overrideKey, undefined, PREFERRED_MODEL, { responseMimeType: 'application/json' });
    });

    return parseDocumentationJson(response.text || '[]');
  } catch (err: any) {
    console.error("Documentation Extraction Error:", err.message);
    return [];
  }
}

export async function generateSearchQuery(input: string, history: any[], overrideKey?: string, language = 'Vietnamese'): Promise<string> {
  if (history.length === 0) return input;

  const chatHistoryStr = history.map(m => `${m.role.toUpperCase()}: ${m.text || m.content}`).join('\n');
  const prompt = `You are a Search Query Optimizer. 
  Given the chat history and the latest user message, your task is to rewrite the latest message into a precise, standalone search query.
  
  RULES:
  1. Replace pronouns (it, them, that) with actual entities from history.
  2. Keep the query concise but descriptive.
  3. The query MUST be in the primary language of the source documents (Vietnamese).
  
  CHAT HISTORY:
  ${chatHistoryStr}
  
  LATEST USER MESSAGE:
  ${input}`;

  try {
    const response = await callGeminiWithFallback(prompt, overrideKey, undefined, PREFERRED_MODEL);
    return (response.text || input).trim();
  } catch (err: any) {
    console.error("Query Reformulation Error:", err.message);
    return input;
  }
}

export async function formatDocumentWithAI(text: string, targetLanguage = 'Vietnamese', overrideKey?: string): Promise<string> {
  const prompt = `You are a Professional Document Structurer and Translator. 
Your task is to take raw, messy text and format it into clean, premium Markdown in ${targetLanguage}.

COMMANDS:
1. TARGET LANGUAGE: Translate everything into ${targetLanguage}.
2. RECONSTRUCT TABLES: Use proper Markdown table syntax.
3. RESTORE HEADERS: Use #, ##, ### logically.
4. PRESERVE 100% DETAIL: Do NOT summarize.
5. NO EXPLAINING: Reply ONLY with the formatted Markdown.

RAW TEXT:
${text.substring(0, 50000)}`;

  try {
    const response = await withRetry(async () => {
      return callGeminiWithFallback(prompt, overrideKey, undefined, PREFERRED_MODEL);
    });
    return response.text || text;
  } catch (err: any) {
    console.error("AI Formatting Error:", err.message);
    return text;
  }
}

export async function formatDocumentWithAIStream(text: string, targetLanguage = 'Vietnamese', overrideKey?: string) {
  const prompt = `You are a Professional Document Structurer and Translator. 
Your task is to take raw, messy text and format it into clean, premium Markdown in ${targetLanguage}.

COMMANDS:
1. TARGET LANGUAGE: Translate everything into ${targetLanguage}.
2. RECONSTRUCT TABLES: Use proper Markdown table syntax.
3. RESTORE HEADERS: Use #, ##, ### logically.
4. PRESERVE 100% DETAIL: Do NOT summarize.
5. NO EXPLAINING: Reply ONLY with the formatted Markdown.

RAW TEXT:
${text.substring(0, 50000)}`;

  const client = getAi(overrideKey);
  const model = client.getGenerativeModel({ 
    model: PREFERRED_MODEL,
    // @ts-ignore
    thinkingConfig: {
      thinkingLevel: 'minimal'
    }
  } as any);

  return await model.generateContentStream(prompt);
}

export function createRAGChatSession(systemInstruction: string, history: any[], overrideKey?: string, language = 'Vietnamese', modelName = PREFERRED_MODEL) {
  const fullInstruction = `${systemInstruction}\n\nIMPORTANT: You must always respond in ${language}.`;
  const geminiHistory = history.map((m: any) => ({
    role: m.role === 'assistant' ? 'model' : m.role,
    parts: [{ text: m.text || m.content }]
  }));

  const modelOpts: any = { 
    model: modelName,
    systemInstruction: { role: 'system', parts: [{ text: fullInstruction }] }
  };
  
  if (modelName.includes('gemini-3') || modelName.includes('thinking')) {
    modelOpts.thinkingConfig = { thinkingLevel: 'minimal' };
  }

  const model = getAi(overrideKey).getGenerativeModel(modelOpts);

  return model.startChat({
    history: geminiHistory
  });
}

export async function parseDocumentWithAI(
  base64Data: string, 
  mimeType: string, 
  overrideKey?: string, 
  extractedImages?: {url: string, alt?: string}[],
  textContent?: string
): Promise<string> {
  const imagesInfo = extractedImages && extractedImages.length > 0 
    ? `\n4. IMAGE MAPPING: I have extracted ${extractedImages.length} images from this document. You MUST insert them into the Markdown at their original relative positions using the following URLs:\n${extractedImages.map((img, i) => `- Image ${i+1}: ${img.url} (Description: ${img.alt || 'None'})`).join('\n')}\n\nIMPORTANT: Use the syntax ![Description](URL) to place these images correctly within the text flow.`
    : `\n4. DESCRIBE IMAGES/DIAGRAMS: For any important images, charts, or diagrams, write a detailed textual description in Markdown inside blockquotes (e.g., > [Image/Diagram: description...]).`;

  const prompt = `You are an elite Document Digitization Expert. 
Extract the content of the attached document into high-fidelity, professional Markdown.

CORE INSTRUCTIONS:
1. TOTAL CONTENT FIDELITY: Capture every word, paragraph, and heading. Do not summarize.
2. TABLE PRECISION: Convert all tables to clean Markdown table syntax.
3. CODE FORMATTING: Wrap any code or technical segments in triple backticks (\`\`\`).
${imagesInfo}
5. LOGICAL STRUCTURE: Use #, ##, ### to reflect the document's original hierarchy.
6. NO EXTRA TEXT: Return ONLY the raw Markdown content. No preamble, no comments.`;

  try {
    const response = await withRetry(async () => {
      const client = getAi(overrideKey);
      const model = client.getGenerativeModel({ model: PREFERRED_MODEL });
      
      const parts: any[] = [prompt];
      
      if (textContent) {
        parts.push(`RAW DOCUMENT CONTENT (HTML/Text):\n${textContent}`);
      } else {
        parts.push({
          inlineData: {
            data: base64Data,
            mimeType: mimeType
          }
        });
      }

      const result = await model.generateContent(parts);
      return await result.response;
    });
    return response.text() || '';
  } catch (err: any) {
    console.error("AI Document Parse Error:", err.message);
    throw err;
  }
}

export async function generateEmbeddingsForDocs(
  docs: ProjectDocumentation, 
  documentName: string,
  overrideKey?: string
): Promise<{ text: string, sourceName: string, embedding: number[] }[]> {
  const chunks: { text: string, sourceName: string }[] = [];

  function traverse(nodes: ProjectDocumentation, breadcrumbs: string[]) {
    for (const node of nodes) {
      const currentPath = [...breadcrumbs, node.title];
      if (node.content && node.content.trim().length > 0) {
        let textToEmbed = node.content;
        // Safety truncation for OpenAI embedding token limit (8191 tokens ~ 30000 chars)
        if (textToEmbed.length > 30000) {
           textToEmbed = textToEmbed.substring(0, 30000);
        }
        chunks.push({
          text: textToEmbed,
          sourceName: `${documentName} > ${currentPath.join(' > ')}`
        });
      }
      if (node.subsections && node.subsections.length > 0) {
        traverse(node.subsections, currentPath);
      }
    }
  }

  traverse(docs, []);

  const results: { text: string, sourceName: string, embedding: number[] }[] = [];
  
  for (const chunk of chunks) {
    try {
      const embedding = await getEmbedding(chunk.text, overrideKey);
      results.push({ ...chunk, embedding });
    } catch (err: any) {
      console.error(`Failed to generate embedding for ${chunk.sourceName}:`, err.message);
    }
  }

  return results;
}