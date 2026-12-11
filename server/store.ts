import fs from 'fs';
import path from 'path';
import type {
  BookPageChunk,
  MedicalBook,
  Patient,
  RagCitation,
  RagConsultResponse,
} from '../src/types/clinical.ts';
import { SEED_BOOKS, SEED_BOOK_CHUNKS, SEED_PATIENTS } from './seedData.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const UPLOADS_DIR = path.resolve(process.cwd(), 'uploads');
const PATIENTS_FILE = path.join(DATA_DIR, 'patients.json');
const BOOKS_FILE = path.join(DATA_DIR, 'books.json');
const CHUNKS_FILE = path.join(DATA_DIR, 'chunks.json');
const CONSULTS_FILE = path.join(DATA_DIR, 'consults.json');

function ensureDirs(): void {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

function readJsonFile<T>(filePath: string, fallback: T): T {
  try {
    if (!fs.existsSync(filePath)) {
      fs.writeFileSync(filePath, JSON.stringify(fallback, null, 2), 'utf-8');
      return fallback;
    }
    const raw = fs.readFileSync(filePath, 'utf-8');
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJsonFile<T>(filePath: string, data: T): void {
  ensureDirs();
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8');
}

export function initStore(): void {
  ensureDirs();
  readJsonFile<Patient[]>(PATIENTS_FILE, SEED_PATIENTS);
  readJsonFile<MedicalBook[]>(BOOKS_FILE, SEED_BOOKS);
  readJsonFile<BookPageChunk[]>(CHUNKS_FILE, SEED_BOOK_CHUNKS);
  readJsonFile<RagConsultResponse[]>(CONSULTS_FILE, []);
}

export function getUploadsDir(): string {
  ensureDirs();
  return UPLOADS_DIR;
}

export function getPatients(): Patient[] {
  return readJsonFile<Patient[]>(PATIENTS_FILE, SEED_PATIENTS);
}

export function savePatients(patients: Patient[]): void {
  writeJsonFile(PATIENTS_FILE, patients);
}

export function getPatientById(id: string): Patient | undefined {
  return getPatients().find((p) => p.id === id);
}

export function getBooks(): MedicalBook[] {
  return readJsonFile<MedicalBook[]>(BOOKS_FILE, SEED_BOOKS);
}

export function saveBooks(books: MedicalBook[]): void {
  writeJsonFile(BOOKS_FILE, books);
}

export function getChunks(): BookPageChunk[] {
  return readJsonFile<BookPageChunk[]>(CHUNKS_FILE, SEED_BOOK_CHUNKS);
}

export function saveChunks(chunks: BookPageChunk[]): void {
  writeJsonFile(CHUNKS_FILE, chunks);
}

export function getConsultHistory(): RagConsultResponse[] {
  return readJsonFile<RagConsultResponse[]>(CONSULTS_FILE, []);
}

export function appendConsultHistory(entry: RagConsultResponse): void {
  const history = getConsultHistory();
  const next = [entry, ...history].slice(0, 40);
  writeJsonFile(CONSULTS_FILE, next);
}

function cosineSimilarity(a: number[], b: number[]): number {
  if (!a.length || !b.length || a.length !== b.length) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
}

const STOP_WORDS = new Set([
  'the',
  'and',
  'for',
  'with',
  'that',
  'this',
  'from',
  'what',
  'which',
  'when',
  'where',
  'how',
  'are',
  'was',
  'were',
  'have',
  'has',
  'had',
  'not',
  'but',
  'can',
  'could',
  'should',
  'would',
  'into',
  'about',
  'patient',
  'patients',
  'rare',
  'disease',
  'book',
  'tell',
  'give',
]);

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\-/]+/g, ' ')
    .split(/\s+/)
    .filter((token) => token.length >= 2 && !STOP_WORDS.has(token));
}

function lexicalOverlapScore(queryTokens: string[], rawQuery: string, docText: string): number {
  if (queryTokens.length === 0) return 0;
  const lowerDoc = docText.toLowerCase();
  const docTokens = new Set(tokenize(docText));

  let hits = 0;
  for (const token of queryTokens) {
    if (docTokens.has(token) || lowerDoc.includes(token)) {
      hits += token.length >= 5 ? 1.35 : 1.0;
    }
  }

  let phraseBoost = 0;
  const cleanQuery = rawQuery.toLowerCase().trim();
  if (cleanQuery.length >= 6 && lowerDoc.includes(cleanQuery)) {
    phraseBoost = 0.25;
  }

  const maxPossible = queryTokens.reduce((sum, t) => sum + (t.length >= 5 ? 1.35 : 1.0), 0);
  return Math.min(1, hits / Math.max(1, maxPossible) + phraseBoost);
}

export function retrieveTopBookPassages(params: {
  query: string;
  queryEmbedding?: number[];
  bookFilterId?: string;
  topK?: number;
}): RagCitation[] {
  const { query, queryEmbedding, bookFilterId, topK = 6 } = params;
  const allChunks = getChunks();
  const filtered = bookFilterId
    ? allChunks.filter((c) => c.bookId === bookFilterId)
    : allChunks;

  const queryTokens = tokenize(query);

  const scored = filtered.map((chunk) => {
    const lexical = lexicalOverlapScore(queryTokens, query, `${chunk.bookTitle} ${chunk.text}`);
    const semantic =
      queryEmbedding && chunk.embedding && chunk.embedding.length > 0
        ? Math.max(0, cosineSimilarity(queryEmbedding, chunk.embedding))
        : null;

    const combined =
      semantic !== null ? semantic * 0.65 + lexical * 0.35 : lexical;

    return {
      chunk,
      score: combined,
    };
  });

  scored.sort((a, b) => b.score - a.score);

  const top = scored.slice(0, topK).filter((item) => item.score > 0.04);

  return top.map((item) => ({
    chunkId: item.chunk.id,
    bookId: item.chunk.bookId,
    bookTitle: item.chunk.bookTitle,
    author: item.chunk.author,
    pageNumber: item.chunk.pageNumber,
    relevanceScore: Number(item.score.toFixed(3)),
    excerpt: item.chunk.text,
  }));
}
