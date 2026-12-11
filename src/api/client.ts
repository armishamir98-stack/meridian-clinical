import type {
  ClinicalNote,
  DiagnosticTest,
  MedicalBook,
  Medication,
  Patient,
  RagConsultResponse,
  TreatmentPlan,
  VitalSigns,
} from '../types/clinical.ts';

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  const payload = (await res.json().catch(() => ({}))) as { error?: string } & T;
  if (!res.ok) {
    throw new Error(payload.error || `Request failed (${res.status})`);
  }
  return payload;
}

export const api = {
  getPatients(): Promise<Patient[]> {
    return requestJson<Patient[]>('/api/patients');
  },

  createPatient(data: Partial<Patient>): Promise<Patient> {
    return requestJson<Patient>('/api/patients', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
  },

  updatePatient(id: string, data: Partial<Patient>): Promise<Patient> {
    return requestJson<Patient>(`/api/patients/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
  },

  deletePatient(id: string): Promise<{ deletedId: string }> {
    return requestJson<{ deletedId: string }>(`/api/patients/${id}`, {
      method: 'DELETE',
    });
  },

  updateVitals(patientId: string, vitals: Partial<VitalSigns>): Promise<Patient> {
    return requestJson<Patient>(`/api/patients/${patientId}/vitals`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(vitals),
    });
  },

  addTreatment(patientId: string, data: Partial<TreatmentPlan>): Promise<Patient> {
    return requestJson<Patient>(`/api/patients/${patientId}/treatments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
  },

  updateTreatment(
    patientId: string,
    treatId: string,
    data: Partial<TreatmentPlan>
  ): Promise<Patient> {
    return requestJson<Patient>(`/api/patients/${patientId}/treatments/${treatId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
  },

  addMedication(patientId: string, data: Partial<Medication>): Promise<Patient> {
    return requestJson<Patient>(`/api/patients/${patientId}/medications`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
  },

  updateMedication(
    patientId: string,
    medId: string,
    data: Partial<Medication>
  ): Promise<Patient> {
    return requestJson<Patient>(`/api/patients/${patientId}/medications/${medId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
  },

  deleteMedication(patientId: string, medId: string): Promise<Patient> {
    return requestJson<Patient>(`/api/patients/${patientId}/medications/${medId}`, {
      method: 'DELETE',
    });
  },

  addTest(patientId: string, data: Partial<DiagnosticTest>): Promise<Patient> {
    return requestJson<Patient>(`/api/patients/${patientId}/tests`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
  },

  updateTest(
    patientId: string,
    testId: string,
    data: Partial<DiagnosticTest>
  ): Promise<Patient> {
    return requestJson<Patient>(`/api/patients/${patientId}/tests/${testId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
  },

  addNote(patientId: string, data: Partial<ClinicalNote>): Promise<Patient> {
    return requestJson<Patient>(`/api/patients/${patientId}/notes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
  },

  getBooks(): Promise<MedicalBook[]> {
    return requestJson<MedicalBook[]>('/api/books');
  },

  getBookPages(
    bookId: string
  ): Promise<{ book: MedicalBook; pages: Array<{ pageNumber: number; text: string }> }> {
    return requestJson(`/api/books/${bookId}/pages`);
  },

  async uploadBookPdf(formData: FormData): Promise<{ book: MedicalBook; warning?: string }> {
    const res = await fetch('/api/books/upload', {
      method: 'POST',
      body: formData,
    });
    const payload = (await res.json().catch(() => ({}))) as {
      book?: MedicalBook;
      warning?: string;
      error?: string;
    };
    if (!res.ok || !payload.book) {
      throw new Error(payload.error || 'Failed to upload PDF book.');
    }
    return { book: payload.book, warning: payload.warning };
  },

  deleteBook(bookId: string): Promise<{ deletedId: string }> {
    return requestJson<{ deletedId: string }>(`/api/books/${bookId}`, {
      method: 'DELETE',
    });
  },

  getRagHistory(): Promise<RagConsultResponse[]> {
    return requestJson<RagConsultResponse[]>('/api/rag/history');
  },

  askRareDiseaseRag(params: {
    question: string;
    patientId?: string;
    bookFilterId?: string;
  }): Promise<RagConsultResponse> {
    return requestJson<RagConsultResponse>('/api/rag/ask', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
  },
};
