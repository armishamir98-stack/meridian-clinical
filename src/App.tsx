import React, { useEffect, useMemo, useState } from 'react';
import { Menu, UserPlus } from 'lucide-react';
import { api } from './api/client.ts';
import { MedicalLibraryView } from './components/MedicalLibraryView.tsx';
import { NewPatientModal } from './components/NewPatientModal.tsx';
import { PatientProfileView } from './components/PatientProfileView.tsx';
import { RareDiseaseRagView } from './components/RareDiseaseRagView.tsx';
import { Sidebar, type WorkspaceTab } from './components/Sidebar.tsx';
import type { MedicalBook, Patient, RagConsultResponse } from './types/clinical.ts';

export default function App() {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('patients');
  const [patients, setPatients] = useState<Patient[]>([]);
  const [selectedPatientId, setSelectedPatientId] = useState<string | null>(null);
  const [books, setBooks] = useState<MedicalBook[]>([]);
  const [ragHistory, setRagHistory] = useState<RagConsultResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [newPatientOpen, setNewPatientOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function loadInitialWorkspace() {
      setLoading(true);
      setLoadError(null);
      try {
        const [patientList, bookList, consults] = await Promise.all([
          api.getPatients(),
          api.getBooks(),
          api.getRagHistory(),
        ]);

        if (cancelled) return;
        setPatients(patientList);
        setSelectedPatientId((prev) => prev ?? patientList[0]?.id ?? null);
        setBooks(bookList);
        setRagHistory(consults);
      } catch (err) {
        if (cancelled) return;
        setLoadError(err instanceof Error ? err.message : 'Failed to load clinical workspace.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void loadInitialWorkspace();
    return () => {
      cancelled = true;
    };
  }, []);

  const selectedPatient = useMemo(
    () => patients.find((p) => p.id === selectedPatientId) ?? patients[0] ?? null,
    [patients, selectedPatientId]
  );

  const replacePatientInList = (updated: Patient) => {
    setPatients((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
  };

  const handleCreatePatient = async (data: Partial<Patient>) => {
    const created = await api.createPatient(data);
    setPatients((prev) => [created, ...prev]);
    setSelectedPatientId(created.id);
    setActiveTab('patients');
  };

  const handleUploadPdf = async (formData: FormData) => {
    const res = await api.uploadBookPdf(formData);
    setBooks((prev) => [res.book, ...prev]);
    return res;
  };

  const handleDeleteBook = async (bookId: string) => {
    await api.deleteBook(bookId);
    setBooks((prev) => prev.filter((b) => b.id !== bookId));
  };

  const breadcrumbText = useMemo(() => {
    if (activeTab === 'patients') {
      return selectedPatient
        ? `Patient Charts / ${selectedPatient.fullName}`
        : 'Patient Charts';
    }
    if (activeTab === 'rag') {
      return 'Rare Disease Consult / Textbook RAG';
    }
    return 'Medical Library / PDF Reference Volumes';
  }, [activeTab, selectedPatient]);

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        patients={patients}
        selectedPatientId={selectedPatient?.id ?? null}
        onSelectPatient={setSelectedPatientId}
        onOpenNewPatient={() => setNewPatientOpen(true)}
        bookCount={books.length}
        mobileOpen={mobileNavOpen}
        onCloseMobile={() => setMobileNavOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-8 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-md"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="text-sm font-medium text-slate-600 truncate">
              {breadcrumbText}
            </div>
          </div>

          <div className="shrink-0">
            {activeTab === 'patients' ? (
              <button
                type="button"
                onClick={() => setNewPatientOpen(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>Admit Patient</span>
              </button>
            ) : activeTab === 'rag' ? (
              <button
                type="button"
                onClick={() => setActiveTab('library')}
                className="px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                Upload Medical PDF
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setActiveTab('rag')}
                className="px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                Ask Rare Disease RAG
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-[1360px] w-full mx-auto">
          {loading ? (
            <div className="bg-white border border-slate-200 rounded-xl p-8 space-y-4 animate-pulse">
              <div className="h-6 bg-slate-200 rounded w-1/4" />
              <div className="h-4 bg-slate-100 rounded w-1/2" />
              <div className="grid grid-cols-4 gap-4 pt-4">
                <div className="h-14 bg-slate-100 rounded" />
                <div className="h-14 bg-slate-100 rounded" />
                <div className="h-14 bg-slate-100 rounded" />
                <div className="h-14 bg-slate-100 rounded" />
              </div>
            </div>
          ) : loadError ? (
            <div className="bg-red-50 border border-red-200 rounded-xl p-6 text-sm text-red-800">
              {loadError}
            </div>
          ) : activeTab === 'patients' ? (
            selectedPatient ? (
              <PatientProfileView
                key={selectedPatient.id}
                patient={selectedPatient}
                onUpdatePatient={replacePatientInList}
                onOpenRagForPatient={(id) => {
                  setSelectedPatientId(id);
                  setActiveTab('rag');
                }}
                actions={{
                  updateVitals: api.updateVitals,
                  addTreatment: api.addTreatment,
                  updateTreatment: api.updateTreatment,
                  addMedication: api.addMedication,
                  updateMedication: api.updateMedication,
                  deleteMedication: api.deleteMedication,
                  addTest: api.addTest,
                  updateTest: api.updateTest,
                  addNote: api.addNote,
                }}
              />
            ) : (
              <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
                <h2 className="text-base font-semibold text-slate-900">
                  No Patient Charts Yet
                </h2>
                <p className="text-xs text-slate-500">
                  Admit a patient to begin tracking treatments, medication schedules, and diagnostic tests.
                </p>
                <button
                  type="button"
                  onClick={() => setNewPatientOpen(true)}
                  className="px-4 py-2 text-xs font-medium text-white bg-teal-700 rounded-lg"
                >
                  Admit First Patient
                </button>
              </div>
            )
          ) : activeTab === 'rag' ? (
            <RareDiseaseRagView
              patients={patients}
              books={books}
              initialPatientId={selectedPatient?.id ?? null}
              history={ragHistory}
              onConsultComplete={(c) => setRagHistory((prev) => [c, ...prev])}
              onAskRag={api.askRareDiseaseRag}
              onGoToLibrary={() => setActiveTab('library')}
            />
          ) : (
            <MedicalLibraryView
              books={books}
              onUploadPdf={handleUploadPdf}
              onDeleteBook={handleDeleteBook}
              onFetchPages={api.getBookPages}
            />
          )}
        </main>
      </div>

      <NewPatientModal
        open={newPatientOpen}
        onClose={() => setNewPatientOpen(false)}
        onCreate={handleCreatePatient}
      />
    </div>
  );
}
