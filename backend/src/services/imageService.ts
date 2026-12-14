import mammoth from 'mammoth';

export interface ExtractedImage {
  id: string;
  url: string;
  alt?: string;
}

/**
 * Extracts images from a DOCX buffer and saves them to the uploads directory.
 */
export async function extractImagesFromDocx(buffer: Buffer): Promise<{ markdown: string, images: ExtractedImage[] }> {
  // Images extracted from private documents must never be published implicitly.
  return { markdown: (await mammoth.extractRawText({ buffer })).value, images: [] };
}

export async function extractImagesFromPdf(_buffer: Buffer): Promise<ExtractedImage[]> {
  // Implement tenant-scoped private storage before enabling image extraction.
  return [];
}
