export type TreatmentStatus = 'active' | 'monitoring' | 'completed' | 'paused';
export type TestStatus = 'normal' | 'abnormal' | 'critical' | 'pending';
export type MedicationStatus = 'active' | 'completed' | 'held';

export interface VitalSigns {
  bloodPressure: string;
  heartRateBpm: number;
  temperatureC: number;
  spO2Percent: number;
  respiratoryRate: number;
  weightKg: number;
  heightCm: number;
  recordedAt: string;
}

export interface TreatmentPlan {
  id: string;
  protocolName: string;
  diagnosis: string;
  phase: string;
  status: TreatmentStatus;
  startedAt: string;
  expectedDuration: string;
  progressPercent: number;
  clinicalGoal: string;
  attendingNotes: string;
}

export interface Medication {
  id: string;
  name: string;
  dosage: string;
  route: 'Oral' | 'IV' | 'Subcutaneous' | 'IM' | 'Inhaled' | 'Topical';
  frequency: string;
  scheduleTimes: string;
  durationDays: number | null;
  daysCompleted: number;
  courseLabel: string;
  instructions: string;
  prescribedBy: string;
  status: MedicationStatus;
  lastAdministeredAt?: string;
}

export interface DiagnosticTest {
  id: string;
  testName: string;
  category: 'Laboratory' | 'Imaging' | 'Genetic' | 'Pathology' | 'Biomarker';
  orderedDate: string;
  resultDate?: string;
  resultValue: string;
  unit: string;
  referenceRange: string;
  status: TestStatus;
  interpretation: string;
}

export interface ClinicalNote {
  id: string;
  author: string;
  role: string;
  createdAt: string;
  noteType: 'Progress Note' | 'Consult Note' | 'Discharge Plan' | 'Lab Review';
  summary: string;
}

export interface Patient {
  id: string;
  mrn: string;
  fullName: string;
  age: number;
  sex: 'Female' | 'Male' | 'Other';
  bloodType: string;
  ward: string;
  bed: string;
  admittedAt: string;
  attendingPhysician: string;
  primarySuspectedDiagnosis: string;
  allergies: string[];
  emergencyContact: string;
  vitals: VitalSigns;
  treatments: TreatmentPlan[];
  medications: Medication[];
  tests: DiagnosticTest[];
  notes: ClinicalNote[];
}

export interface MedicalBook {
  id: string;
  title: string;
  author: string;
  edition: string;
  specialty: string;
  fileName: string;
  pageCount: number;
  chunkCount: number;
  uploadedAt: string;
  isBuiltIn?: boolean;
}

export interface BookPageChunk {
  id: string;
  bookId: string;
  bookTitle: string;
  author: string;
  pageNumber: number;
  chunkIndex: number;
  text: string;
  embedding?: number[];
}

export interface RagCitation {
  chunkId: string;
  bookId: string;
  bookTitle: string;
  author: string;
  pageNumber: number;
  relevanceScore: number;
  excerpt: string;
}

export interface RagConsultResponse {
  id: string;
  question: string;
  patientId?: string;
  patientName?: string;
  bookFilterId?: string;
  createdAt: string;
  answerMarkdown: string;
  clinicalHighlights: string[];
  differentialConsiderations: string[];
  citations: RagCitation[];
  evidenceStrength: 'Strong Book Match' | 'Partial Book Match' | 'Insufficient Evidence';
}
