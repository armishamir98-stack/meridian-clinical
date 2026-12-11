import { GoogleGenAI, Type } from '@google/genai';
import type { Patient, RagCitation } from '../src/types/clinical.ts';

function getClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in the server environment.');
  }

  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export async function embedTexts(texts: string[]): Promise<number[][]> {
  if (texts.length === 0) return [];
  const ai = getClient();
  const vectors: number[][] = [];
  const batchSize = 32;

  for (let i = 0; i < texts.length; i += batchSize) {
    const batch = texts.slice(i, i + batchSize);
    const result = await ai.models.embedContent({
      model: 'gemini-embedding-2',
      contents: batch,
    });

    const batchEmbeddings = result.embeddings ?? [];
    for (const item of batchEmbeddings) {
      vectors.push(item.values ?? []);
    }
  }

  return vectors;
}

export interface GeneratedConsultOutput {
  answerMarkdown: string;
  clinicalHighlights: string[];
  differentialConsiderations: string[];
  evidenceStrength: 'Strong Book Match' | 'Partial Book Match' | 'Insufficient Evidence';
  citedChunkIds: string[];
}

export async function synthesizeRareDiseaseConsult(params: {
  question: string;
  patient: Patient | null;
  retrievedChunks: RagCitation[];
}): Promise<GeneratedConsultOutput> {
  const ai = getClient();

  const sourceBlock =
    params.retrievedChunks.length > 0
      ? params.retrievedChunks
          .map(
            (c, index) =>
              `[Passage ${index + 1} | chunkId="${c.chunkId}" | Book="${c.bookTitle}" | Author="${c.author}" | Page=${c.pageNumber}]\n${c.excerpt}`
          )
          .join('\n\n---\n\n')
      : 'No relevant passages were retrieved from the uploaded medical textbook library.';

  const patientBlock = params.patient
    ? [
        `Active Patient Context:`,
        `- Name: ${params.patient.fullName} (${params.patient.age}y ${params.patient.sex}, MRN ${params.patient.mrn})`,
        `- Suspected Diagnosis: ${params.patient.primarySuspectedDiagnosis}`,
        `- Allergies: ${params.patient.allergies.length ? params.patient.allergies.join(', ') : 'None documented'}`,
        `- Current Treatments: ${params.patient.treatments.map((t) => `${t.protocolName} (${t.status}, ${t.phase})`).join('; ') || 'None'}`,
        `- Active Medications: ${params.patient.medications.map((m) => `${m.name} ${m.dosage} ${m.route} ${m.frequency} (${m.courseLabel})`).join('; ') || 'None'}`,
        `- Key Tests: ${params.patient.tests.map((t) => `${t.testName}: ${t.resultValue} ${t.unit} [${t.status.toUpperCase()}, ref ${t.referenceRange}]`).join('; ') || 'None'}`,
      ].join('\n')
    : 'No patient chart attached to this query.';

  const systemInstruction = [
    'You are a clinical reference assistant supporting attending physicians evaluating rare diseases.',
    'Answer ONLY using the provided textbook passages below. Never fabricate book titles, page numbers, dosages, or clinical claims not supported by the retrieved passages.',
    'Whenever you state a clinical fact, diagnostic criterion, biomarker, or therapy from a passage, include an inline citation in the exact format [Book Title, p. X].',
    'If the retrieved passages do not contain enough information to fully answer the question, state clearly what is missing and set evidenceStrength to "Partial Book Match" or "Insufficient Evidence".',
    'If a patient chart is attached, briefly cross-reference how the patient labs, medications, or treatments align with the textbook criteria while flagging any cautions or contraindications found in the text.',
    'Keep the clinical prose crisp, structured, and directly actionable for a practicing physician.',
  ].join(' ');

  const prompt = [
    `Doctor's Clinical Question:`,
    params.question,
    '',
    patientBlock,
    '',
    `Retrieved Trusted Medical Book Passages:`,
    sourceBlock,
  ].join('\n');

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: prompt,
    config: {
      systemInstruction,
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          answerMarkdown: {
            type: Type.STRING,
            description:
              'Clear, well-structured clinical answer grounded in the book passages, citing exact [Book Title, p. X] references inline.',
          },
          clinicalHighlights: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: '3 to 5 concise clinical takeaways or diagnostic criteria with page citations.',
          },
          differentialConsiderations: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: 'Key differential diagnoses, confirmatory tests, or red flags mentioned in the text.',
          },
          evidenceStrength: {
            type: Type.STRING,
            description: 'One of: "Strong Book Match", "Partial Book Match", or "Insufficient Evidence".',
          },
          citedChunkIds: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: 'Exact chunkId values from the retrieved passages that were used to support the answer.',
          },
        },
        required: [
          'answerMarkdown',
          'clinicalHighlights',
          'differentialConsiderations',
          'evidenceStrength',
          'citedChunkIds',
        ],
      },
    },
  });

  const rawText = (response.text ?? '{}').trim();
  const parsed = JSON.parse(rawText) as Partial<GeneratedConsultOutput>;

  const validEvidence =
    parsed.evidenceStrength === 'Strong Book Match' ||
    parsed.evidenceStrength === 'Partial Book Match' ||
    parsed.evidenceStrength === 'Insufficient Evidence'
      ? parsed.evidenceStrength
      : params.retrievedChunks.length > 0
        ? 'Partial Book Match'
        : 'Insufficient Evidence';

  return {
    answerMarkdown:
      parsed.answerMarkdown ||
      'No grounded answer could be generated from the currently available textbook pages.',
    clinicalHighlights: Array.isArray(parsed.clinicalHighlights) ? parsed.clinicalHighlights : [],
    differentialConsiderations: Array.isArray(parsed.differentialConsiderations)
      ? parsed.differentialConsiderations
      : [],
    evidenceStrength: validEvidence,
    citedChunkIds: Array.isArray(parsed.citedChunkIds) ? parsed.citedChunkIds : [],
  };
}
