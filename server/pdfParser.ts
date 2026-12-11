import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';

export interface ParsedPdfPage {
  pageNumber: number;
  text: string;
}

export interface ParsedPdfChunk {
  pageNumber: number;
  chunkIndex: number;
  text: string;
}

export interface ParsedPdfResult {
  pageCount: number;
  pages: ParsedPdfPage[];
  chunks: ParsedPdfChunk[];
}

interface TextItemLike {
  str?: string;
  hasEOL?: boolean;
  transform?: number[];
}

function normalizePageText(items: TextItemLike[]): string {
  const lines: string[] = [];
  let currentLine = '';
  let lastY: number | null = null;

  for (const item of items) {
    const str = typeof item.str === 'string' ? item.str : '';
    const y = Array.isArray(item.transform) && item.transform.length >= 6 ? item.transform[5] : null;

    if (lastY !== null && y !== null && Math.abs(y - lastY) > 4) {
      if (currentLine.trim()) {
        lines.push(currentLine.trim());
      }
      currentLine = str;
    } else {
      if (currentLine && str && !currentLine.endsWith(' ') && !str.startsWith(' ')) {
        currentLine += ' ';
      }
      currentLine += str;
    }

    if (item.hasEOL) {
      if (currentLine.trim()) {
        lines.push(currentLine.trim());
      }
      currentLine = '';
    }

    if (y !== null) {
      lastY = y;
    }
  }

  if (currentLine.trim()) {
    lines.push(currentLine.trim());
  }

  return lines
    .join('\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function chunkPageText(pageText: string, maxChars = 950, overlapChars = 160): string[] {
  if (!pageText) return [];
  if (pageText.length <= maxChars) return [pageText];

  const chunks: string[] = [];
  let start = 0;

  while (start < pageText.length) {
    let end = Math.min(start + maxChars, pageText.length);

    if (end < pageText.length) {
      const sentenceBreak = pageText.lastIndexOf('. ', end);
      const newlineBreak = pageText.lastIndexOf('\n', end);
      const spaceBreak = pageText.lastIndexOf(' ', end);
      const bestBreak = Math.max(sentenceBreak, newlineBreak);

      if (bestBreak > start + maxChars * 0.5) {
        end = bestBreak + 1;
      } else if (spaceBreak > start + maxChars * 0.5) {
        end = spaceBreak;
      }
    }

    const slice = pageText.slice(start, end).trim();
    if (slice) {
      chunks.push(slice);
    }

    if (end >= pageText.length) break;
    start = Math.max(end - overlapChars, start + 1);
  }

  return chunks;
}

export async function parsePdfByPage(pdfBuffer: Buffer): Promise<ParsedPdfResult> {
  const data = new Uint8Array(pdfBuffer);
  const loadingTask = pdfjsLib.getDocument({
    data,
    useWorkerFetch: false,
    useSystemFonts: true,
    verbosity: 0,
  });

  const pdfDoc = await loadingTask.promise;
  const pageCount = pdfDoc.numPages;
  const pages: ParsedPdfPage[] = [];
  const chunks: ParsedPdfChunk[] = [];

  for (let pageNumber = 1; pageNumber <= pageCount; pageNumber++) {
    const page = await pdfDoc.getPage(pageNumber);
    const textContent = await page.getTextContent();
    const rawItems = (textContent.items ?? []) as TextItemLike[];
    const text = normalizePageText(rawItems);

    pages.push({ pageNumber, text });

    if (text.length > 0) {
      const pageChunks = chunkPageText(text);
      pageChunks.forEach((chunkText, chunkIndex) => {
        chunks.push({
          pageNumber,
          chunkIndex,
          text: chunkText,
        });
      });
    }
  }

  await pdfDoc.cleanup();

  return { pageCount, pages, chunks };
}
