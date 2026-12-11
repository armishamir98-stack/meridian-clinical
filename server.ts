import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import multer from 'multer';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { embedTexts, synthesizeRareDiseaseConsult } from './server/gemini.ts';
import { parsePdfByPage } from './server/pdfParser.ts';
import {
  appendConsultHistory,
  getBooks,
  getChunks,
  getConsultHistory,
  getPatientById,
  getPatients,
  getUploadsDir,
  initStore,
  retrieveTopBookPassages,
  saveBooks,
  saveChunks,
  savePatients,
} from './server/store.ts';
import type {
  BookPageChunk,
  ClinicalNote,
  DiagnosticTest,
  MedicalBook,
  Medication,
  Patient,
  RagConsultResponse,
  TreatmentPlan,
  VitalSigns,
} from './src/types/clinical.ts';

initStore();

const app = express();
app.use(express.json({ limit: '4mb' }));

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 40 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const isPdf =
      file.mimetype === 'application/pdf' ||
      file.originalname.toLowerCase().endsWith('.pdf');
    if (!isPdf) {
      cb(new Error('Only PDF medical books are supported.'));
      return;
    }
    cb(null, true);
  },
});

function createId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

// --- Patient Chart Endpoints ---

app.get('/api/patients', (_req, res) => {
  res.json(getPatients());
});

app.post('/api/patients', (req, res) => {
  const body = req.body as Partial<Patient>;
  if (!body.fullName?.trim()) {
    res.status(400).json({ error: 'Patient full name is required.' });
    return;
  }

  const patients = getPatients();
  const newPatient: Patient = {
    id: createId('pat'),
    mrn: body.mrn?.trim() || `MRN-${Math.floor(100000 + Math.random() * 900000)}`,
    fullName: body.fullName.trim(),
    age: Number(body.age) || 35,
    sex: body.sex || 'Female',
    bloodType: body.bloodType?.trim() || 'O+',
    ward: body.ward?.trim() || 'Internal Medicine 4A',
    bed: body.bed?.trim() || 'Bed 01',
    admittedAt: body.admittedAt || new Date().toISOString().slice(0, 10),
    attendingPhysician: body.attendingPhysician?.trim() || 'Dr. Clara Vance, MD',
    primarySuspectedDiagnosis:
      body.primarySuspectedDiagnosis?.trim() || 'Pending Differential Evaluation',
    allergies: Array.isArray(body.allergies) ? body.allergies : [],
    emergencyContact: body.emergencyContact?.trim() || 'Not recorded',
    vitals: body.vitals || {
      bloodPressure: '120/78 mmHg',
      heartRateBpm: 76,
      temperatureC: 36.8,
      spO2Percent: 98,
      respiratoryRate: 16,
      weightKg: 68,
      heightCm: 170,
      recordedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
    },
    treatments: Array.isArray(body.treatments) ? body.treatments : [],
    medications: Array.isArray(body.medications) ? body.medications : [],
    tests: Array.isArray(body.tests) ? body.tests : [],
    notes: Array.isArray(body.notes) ? body.notes : [],
  };

  savePatients([newPatient, ...patients]);
  res.status(201).json(newPatient);
});

app.patch('/api/patients/:id', (req, res) => {
  const patients = getPatients();
  const idx = patients.findIndex((p) => p.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Patient record not found.' });
    return;
  }

  const updates = req.body as Partial<Patient>;
  const updated: Patient = {
    ...patients[idx],
    ...updates,
    id: patients[idx].id,
  };
  patients[idx] = updated;
  savePatients(patients);
  res.json(updated);
});

app.delete('/api/patients/:id', (req, res) => {
  const patients = getPatients();
  const next = patients.filter((p) => p.id !== req.params.id);
  if (next.length === patients.length) {
    res.status(404).json({ error: 'Patient record not found.' });
    return;
  }
  savePatients(next);
  res.json({ deletedId: req.params.id });
});

app.patch('/api/patients/:id/vitals', (req, res) => {
  const patients = getPatients();
  const patient = patients.find((p) => p.id === req.params.id);
  if (!patient) {
    res.status(404).json({ error: 'Patient not found.' });
    return;
  }

  const incoming = req.body as Partial<VitalSigns>;
  patient.vitals = {
    ...patient.vitals,
    ...incoming,
    recordedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
  };
  savePatients(patients);
  res.json(patient);
});

app.post('/api/patients/:id/treatments', (req, res) => {
  const patients = getPatients();
  const patient = patients.find((p) => p.id === req.params.id);
  if (!patient) {
    res.status(404).json({ error: 'Patient not found.' });
    return;
  }

  const body = req.body as Partial<TreatmentPlan>;
  if (!body.protocolName?.trim()) {
    res.status(400).json({ error: 'Treatment protocol name is required.' });
    return;
  }

  const treatment: TreatmentPlan = {
    id: createId('trt'),
    protocolName: body.protocolName.trim(),
    diagnosis: body.diagnosis?.trim() || patient.primarySuspectedDiagnosis,
    phase: body.phase?.trim() || 'Initiation Phase',
    status: body.status || 'active',
    startedAt: body.startedAt || new Date().toISOString().slice(0, 10),
    expectedDuration: body.expectedDuration?.trim() || '14 days',
    progressPercent: Math.min(100, Math.max(0, Number(body.progressPercent) || 10)),
    clinicalGoal: body.clinicalGoal?.trim() || 'Stabilize clinical presentation.',
    attendingNotes: body.attendingNotes?.trim() || '',
  };

  patient.treatments.unshift(treatment);
  savePatients(patients);
  res.status(201).json(patient);
});

app.patch('/api/patients/:id/treatments/:treatId', (req, res) => {
  const patients = getPatients();
  const patient = patients.find((p) => p.id === req.params.id);
  if (!patient) {
    res.status(404).json({ error: 'Patient not found.' });
    return;
  }

  const tIdx = patient.treatments.findIndex((t) => t.id === req.params.treatId);
  if (tIdx === -1) {
    res.status(404).json({ error: 'Treatment plan not found.' });
    return;
  }

  patient.treatments[tIdx] = {
    ...patient.treatments[tIdx],
    ...(req.body as Partial<TreatmentPlan>),
    id: patient.treatments[tIdx].id,
  };
  savePatients(patients);
  res.json(patient);
});

app.post('/api/patients/:id/medications', (req, res) => {
  const patients = getPatients();
  const patient = patients.find((p) => p.id === req.params.id);
  if (!patient) {
    res.status(404).json({ error: 'Patient not found.' });
    return;
  }

  const body = req.body as Partial<Medication>;
  if (!body.name?.trim() || !body.dosage?.trim()) {
    res.status(400).json({ error: 'Medication name and dosage are required.' });
    return;
  }

  const durationDays =
    body.durationDays !== undefined && body.durationDays !== null && String(body.durationDays) !== ''
      ? Number(body.durationDays)
      : null;
  const daysCompleted = Number(body.daysCompleted) || 1;
  const courseLabel =
    body.courseLabel?.trim() ||
    (durationDays ? `Day ${daysCompleted} of ${durationDays}` : `Day ${daysCompleted} · Ongoing`);

  const medication: Medication = {
    id: createId('med'),
    name: body.name.trim(),
    dosage: body.dosage.trim(),
    route: body.route || 'Oral',
    frequency: body.frequency?.trim() || 'Twice daily',
    scheduleTimes: body.scheduleTimes?.trim() || '08:00, 20:00',
    durationDays,
    daysCompleted,
    courseLabel,
    instructions: body.instructions?.trim() || 'Administer as scheduled.',
    prescribedBy: body.prescribedBy?.trim() || patient.attendingPhysician,
    status: body.status || 'active',
    lastAdministeredAt: body.lastAdministeredAt,
  };

  patient.medications.unshift(medication);
  savePatients(patients);
  res.status(201).json(patient);
});

app.patch('/api/patients/:id/medications/:medId', (req, res) => {
  const patients = getPatients();
  const patient = patients.find((p) => p.id === req.params.id);
  if (!patient) {
    res.status(404).json({ error: 'Patient not found.' });
    return;
  }

  const mIdx = patient.medications.findIndex((m) => m.id === req.params.medId);
  if (mIdx === -1) {
    res.status(404).json({ error: 'Medication not found.' });
    return;
  }

  const existing = patient.medications[mIdx];
  const patch = req.body as Partial<Medication>;
  const nextDays = patch.daysCompleted ?? existing.daysCompleted;
  const nextDuration = patch.durationDays !== undefined ? patch.durationDays : existing.durationDays;

  patient.medications[mIdx] = {
    ...existing,
    ...patch,
    id: existing.id,
    courseLabel:
      patch.courseLabel ??
      (nextDuration ? `Day ${nextDays} of ${nextDuration}` : `Day ${nextDays} · Ongoing`),
  };

  savePatients(patients);
  res.json(patient);
});

app.delete('/api/patients/:id/medications/:medId', (req, res) => {
  const patients = getPatients();
  const patient = patients.find((p) => p.id === req.params.id);
  if (!patient) {
    res.status(404).json({ error: 'Patient not found.' });
    return;
  }
  patient.medications = patient.medications.filter((m) => m.id !== req.params.medId);
  savePatients(patients);
  res.json(patient);
});

app.post('/api/patients/:id/tests', (req, res) => {
  const patients = getPatients();
  const patient = patients.find((p) => p.id === req.params.id);
  if (!patient) {
    res.status(404).json({ error: 'Patient not found.' });
    return;
  }

  const body = req.body as Partial<DiagnosticTest>;
  if (!body.testName?.trim()) {
    res.status(400).json({ error: 'Diagnostic test name is required.' });
    return;
  }

  const test: DiagnosticTest = {
    id: createId('tst'),
    testName: body.testName.trim(),
    category: body.category || 'Laboratory',
    orderedDate: body.orderedDate || new Date().toISOString().slice(0, 10),
    resultDate: body.resultDate || (body.status === 'pending' ? undefined : new Date().toISOString().slice(0, 10)),
    resultValue: body.resultValue?.trim() || 'Pending',
    unit: body.unit?.trim() || '-',
    referenceRange: body.referenceRange?.trim() || 'See lab standard',
    status: body.status || 'pending',
    interpretation: body.interpretation?.trim() || '',
  };

  patient.tests.unshift(test);
  savePatients(patients);
  res.status(201).json(patient);
});

app.patch('/api/patients/:id/tests/:testId', (req, res) => {
  const patients = getPatients();
  const patient = patients.find((p) => p.id === req.params.id);
  if (!patient) {
    res.status(404).json({ error: 'Patient not found.' });
    return;
  }

  const tIdx = patient.tests.findIndex((t) => t.id === req.params.testId);
  if (tIdx === -1) {
    res.status(404).json({ error: 'Test record not found.' });
    return;
  }

  patient.tests[tIdx] = {
    ...patient.tests[tIdx],
    ...(req.body as Partial<DiagnosticTest>),
    id: patient.tests[tIdx].id,
  };
  savePatients(patients);
  res.json(patient);
});

app.post('/api/patients/:id/notes', (req, res) => {
  const patients = getPatients();
  const patient = patients.find((p) => p.id === req.params.id);
  if (!patient) {
    res.status(404).json({ error: 'Patient not found.' });
    return;
  }

  const body = req.body as Partial<ClinicalNote>;
  if (!body.summary?.trim()) {
    res.status(400).json({ error: 'Note text is required.' });
    return;
  }

  const note: ClinicalNote = {
    id: createId('not'),
    author: body.author?.trim() || 'Dr. Clara Vance',
    role: body.role?.trim() || 'Attending Physician',
    createdAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
    noteType: body.noteType || 'Progress Note',
    summary: body.summary.trim(),
  };

  patient.notes.unshift(note);
  savePatients(patients);
  res.status(201).json(patient);
});

// --- Medical Library & PDF Upload Endpoints ---

app.get('/api/books', (_req, res) => {
  res.json(getBooks());
});

app.get('/api/books/:id/pages', (req, res) => {
  const book = getBooks().find((b) => b.id === req.params.id);
  if (!book) {
    res.status(404).json({ error: 'Medical book not found.' });
    return;
  }

  const chunks = getChunks().filter((c) => c.bookId === book.id);
  const byPage = new Map<number, string[]>();

  for (const chunk of chunks) {
    const existing = byPage.get(chunk.pageNumber) ?? [];
    existing.push(chunk.text);
    byPage.set(chunk.pageNumber, existing);
  }

  const pages = Array.from(byPage.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([pageNumber, texts]) => ({
      pageNumber,
      text: texts.join('\n\n'),
    }));

  res.json({ book, pages });
});

app.post('/api/books/upload', upload.single('pdf'), async (req, res) => {
  try {
    const file = req.file;
    if (!file) {
      res.status(400).json({ error: 'Please select a PDF file to upload.' });
      return;
    }

    const body = req.body as {
      title?: string;
      author?: string;
      edition?: string;
      specialty?: string;
    };

    const parsed = await parsePdfByPage(file.buffer);
    if (parsed.chunks.length === 0) {
      res.status(422).json({
        error:
          'No selectable text was found in this PDF. Please upload a text-based PDF medical textbook (not a flat scanned image PDF).',
      });
      return;
    }

    const bookId = createId('book');
    const cleanFileName = `${bookId}-${file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
    fs.writeFileSync(path.join(getUploadsDir(), cleanFileName), file.buffer);

    const inferredTitle = file.originalname.replace(/\.pdf$/i, '').replace(/[_-]+/g, ' ').trim();
    const title = body.title?.trim() || inferredTitle || 'Uploaded Medical Reference';
    const author = body.author?.trim() || 'Clinical Reference Author';
    const edition = body.edition?.trim() || 'Uploaded PDF';
    const specialty = body.specialty?.trim() || 'Rare & Internal Medicine';

    const book: MedicalBook = {
      id: bookId,
      title,
      author,
      edition,
      specialty,
      fileName: file.originalname,
      pageCount: parsed.pageCount,
      chunkCount: parsed.chunks.length,
      uploadedAt: new Date().toISOString(),
      isBuiltIn: false,
    };

    let embeddings: number[][] = [];
    let embeddingWarning: string | undefined;

    if (process.env.GEMINI_API_KEY) {
      try {
        const textsToEmbed = parsed.chunks.slice(0, 240).map((c) => c.text);
        embeddings = await embedTexts(textsToEmbed);
        if (parsed.chunks.length > 240) {
          embeddingWarning =
            'Large textbook indexed: vector embeddings generated for the first 240 passages; all pages remain searchable via clinical keyword matching.';
        }
      } catch (err) {
        embeddingWarning =
          err instanceof Error
            ? `PDF text and page numbers indexed; vector embedding skipped (${err.message}).`
            : 'PDF text and page numbers indexed using lexical matching.';
      }
    }

    const newChunks: BookPageChunk[] = parsed.chunks.map((c, idx) => ({
      id: createId('chk'),
      bookId,
      bookTitle: title,
      author,
      pageNumber: c.pageNumber,
      chunkIndex: c.chunkIndex,
      text: c.text,
      embedding: embeddings[idx],
    }));

    const books = getBooks();
    const chunks = getChunks();
    saveBooks([book, ...books]);
    saveChunks([...chunks, ...newChunks]);

    res.status(201).json({ book, warning: embeddingWarning });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to parse uploaded PDF.';
    res.status(500).json({ error: message });
  }
});

app.delete('/api/books/:id', (req, res) => {
  const books = getBooks();
  const target = books.find((b) => b.id === req.params.id);
  if (!target) {
    res.status(404).json({ error: 'Book not found.' });
    return;
  }

  saveBooks(books.filter((b) => b.id !== req.params.id));
  saveChunks(getChunks().filter((c) => c.bookId !== req.params.id));
  res.json({ deletedId: req.params.id });
});

// --- Rare Disease RAG Consult Endpoints ---

app.get('/api/rag/history', (_req, res) => {
  res.json(getConsultHistory());
});

app.post('/api/rag/ask', async (req, res) => {
  try {
    const body = req.body as {
      question?: string;
      patientId?: string;
      bookFilterId?: string;
    };

    const question = body.question?.trim();
    if (!question) {
      res.status(400).json({ error: 'Please enter a clinical question.' });
      return;
    }

    const patient = body.patientId ? (getPatientById(body.patientId) ?? null) : null;
    const searchQuery = patient
      ? `${question} ${patient.primarySuspectedDiagnosis}`
      : question;

    let queryEmbedding: number[] | undefined;
    try {
      const vectors = await embedTexts([searchQuery]);
      queryEmbedding = vectors[0];
    } catch {
      // If embedding call fails or key is invalid, synthesizeRareDiseaseConsult below will surface API errors cleanly.
      queryEmbedding = undefined;
    }

    const retrieved = retrieveTopBookPassages({
      query: searchQuery,
      queryEmbedding,
      bookFilterId: body.bookFilterId || undefined,
      topK: 6,
    });

    const synthesis = await synthesizeRareDiseaseConsult({
      question,
      patient,
      retrievedChunks: retrieved,
    });

    const citedSet = new Set(synthesis.citedChunkIds);
    const orderedCitations =
      citedSet.size > 0
        ? [
            ...retrieved.filter((c) => citedSet.has(c.chunkId)),
            ...retrieved.filter((c) => !citedSet.has(c.chunkId)),
          ]
        : retrieved;

    const consult: RagConsultResponse = {
      id: createId('rag'),
      question,
      patientId: patient?.id,
      patientName: patient?.fullName,
      bookFilterId: body.bookFilterId || undefined,
      createdAt: new Date().toISOString(),
      answerMarkdown: synthesis.answerMarkdown,
      clinicalHighlights: synthesis.clinicalHighlights,
      differentialConsiderations: synthesis.differentialConsiderations,
      citations: orderedCitations,
      evidenceStrength: synthesis.evidenceStrength,
    };

    appendConsultHistory(consult);
    res.json(consult);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Failed to complete RAG medical consultation.';
    res.status(500).json({ error: message });
  }
});

// Handle multer upload errors cleanly as JSON
app.use(
  (
    err: unknown,
    _req: express.Request,
    res: express.Response,
    next: express.NextFunction
  ) => {
    if (err instanceof Error) {
      res.status(400).json({ error: err.message });
      return;
    }
    next(err);
  }
);

async function startServer(): Promise<void> {
  const port = Number(process.env.PORT) || 3000;

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`GrandRounds clinical server listening on http://localhost:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
