import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  FileText,
  History,
  Send,
  Stethoscope,
} from 'lucide-react';
import type {
  MedicalBook,
  Patient,
  RagCitation,
  RagConsultResponse,
} from '../types/clinical.ts';

interface RareDiseaseRagViewProps {
  patients: Patient[];
  books: MedicalBook[];
  initialPatientId: string | null;
  history: RagConsultResponse[];
  onConsultComplete: (consult: RagConsultResponse) => void;
  onAskRag: (params: {
    question: string;
    patientId?: string;
    bookFilterId?: string;
  }) => Promise<RagConsultResponse>;
  onGoToLibrary: () => void;
}

const SAMPLE_QUESTIONS = [
  'Why is trientine preferred over D-penicillamine in Wilson disease with neurological symptoms, and how should zinc be spaced?',
  'What spot biomarker confirms Acute Intermittent Porphyria immediately, and what is the hemin protocol and sodium precaution?',
  'Why are DOACs avoided in triple-positive Antiphospholipid Syndrome, and what defines Catastrophic APS triple therapy?',
];

export const RareDiseaseRagView: React.FC<RareDiseaseRagViewProps> = ({
  patients,
  books,
  initialPatientId,
  history,
  onConsultComplete,
  onAskRag,
  onGoToLibrary,
}) => {
  const [question, setQuestion] = useState('');
  const [patientId, setPatientId] = useState<string>(initialPatientId ?? '');
  const [bookFilterId, setBookFilterId] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeConsult, setActiveConsult] = useState<RagConsultResponse | null>(
    history[0] ?? null
  );
  const [focusedChunkId, setFocusedChunkId] = useState<string | null>(null);

  const attachedPatient = useMemo(
    () => patients.find((p) => p.id === patientId) ?? null,
    [patients, patientId]
  );

  const handleAsk = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = question.trim();
    if (!trimmed) return;

    setLoading(true);
    setError(null);
    setFocusedChunkId(null);

    try {
      const result = await onAskRag({
        question: trimmed,
        patientId: patientId || undefined,
        bookFilterId: bookFilterId || undefined,
      });
      setActiveConsult(result);
      onConsultComplete(result);
      if (result.citations[0]) {
        setFocusedChunkId(result.citations[0].chunkId);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to complete clinical query.');
    } finally {
      setLoading(false);
    }
  };

  const handleCitationJump = (pageNumber: number) => {
    if (!activeConsult) return;
    const match = activeConsult.citations.find((c) => c.pageNumber === pageNumber);
    if (match) {
      setFocusedChunkId(match.chunkId);
      const el = document.getElementById(`citation-${match.chunkId}`);
      el?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  };

  const renderAnswerWithInlineCitations = (text: string) => {
    const parts = text.split(/(\[[^\]]+,\s*p\.\s*\d+\])/gi);
    return parts.map((part, idx) => {
      const pageMatch = part.match(/\[[^\]]+,\s*p\.\s*(\d+)\]/i);
      if (!pageMatch) {
        return <React.Fragment key={idx}>{part}</React.Fragment>;
      }
      const pageNum = Number(pageMatch[1]);
      return (
        <button
          key={idx}
          type="button"
          onClick={() => handleCitationJump(pageNum)}
          className="inline-flex items-center mx-0.5 px-1.5 py-0.5 text-xs font-mono font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded transition-colors align-baseline"
        >
          {part}
        </button>
      );
    });
  };

  const renderEvidenceMeta = (strength: RagConsultResponse['evidenceStrength']) => {
    if (strength === 'Strong Book Match') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
          <span>Strong Book Match</span>
        </span>
      );
    }
    if (strength === 'Partial Book Match') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700">
          <AlertCircle className="w-3.5 h-3.5 text-amber-600" />
          <span>Partial Book Match</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700">
        <AlertCircle className="w-3.5 h-3.5 text-red-600" />
        <span>Insufficient Evidence in Library</span>
      </span>
    );
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      {/* Left/Main Consultation Workspace */}
      <div className="xl:col-span-7 space-y-6">
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h1 className="text-lg font-bold text-slate-900">
                Rare Disease Textbook Consultation
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Grounded exclusively in your uploaded medical PDFs and reference books with exact page citations.
              </p>
            </div>
            <button
              type="button"
              onClick={onGoToLibrary}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-700 hover:text-teal-900 whitespace-nowrap shrink-0"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Manage PDF Books ({books.length})</span>
            </button>
          </div>

          <form onSubmit={handleAsk} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Attach Patient Chart (Optional)
                </label>
                <select
                  value={patientId}
                  onChange={(e) => setPatientId(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white text-slate-800 focus:outline-none focus:border-teal-600"
                >
                  <option value="">No patient context (general query)</option>
                  {patients.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.fullName} · {p.primarySuspectedDiagnosis}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Reference Book Scope
                </label>
                <select
                  value={bookFilterId}
                  onChange={(e) => setBookFilterId(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white text-slate-800 focus:outline-none focus:border-teal-600"
                >
                  <option value="">All Trusted Books ({books.length})</option>
                  {books.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.title} ({b.pageCount} pp.)
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {attachedPatient && (
              <div className="px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-600">
                <span className="font-semibold text-slate-800">Chart Context Active:</span>{' '}
                {attachedPatient.fullName} ({attachedPatient.age}y {attachedPatient.sex}) ·{' '}
                {attachedPatient.medications.length} active meds ·{' '}
                {attachedPatient.tests.filter((t) => t.status === 'critical' || t.status === 'abnormal').length}{' '}
                abnormal/critical labs
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Clinical Question
              </label>
              <textarea
                rows={3}
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="Ask about rare disease diagnostic criteria, confirmatory biomarkers, differential workup, or regimen contraindications..."
                className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-slate-500">
                Answers cite <span className="font-mono text-slate-700">[Book Title, p. X]</span> directly from source pages.
              </div>
              <button
                type="submit"
                disabled={loading || !question.trim()}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{loading ? 'Searching Books...' : 'Consult Reference Books'}</span>
              </button>
            </div>
          </form>

          <div className="pt-3 border-t border-slate-200 space-y-2">
            <div className="text-xs font-medium text-slate-500">Sample Rare-Disease Queries</div>
            <div className="flex flex-col gap-1.5">
              {SAMPLE_QUESTIONS.map((sample) => (
                <button
                  key={sample}
                  type="button"
                  onClick={() => setQuestion(sample)}
                  className="text-left text-xs text-slate-600 hover:text-teal-800 hover:bg-slate-50 px-2.5 py-1.5 rounded-md transition-colors"
                >
                  {sample}
                </button>
              ))}
            </div>
          </div>
        </section>

        {error && (
          <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-sm text-red-800">
            {error}
          </div>
        )}

        {loading && (
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3 animate-pulse">
            <div className="h-4 bg-slate-200 rounded w-1/3" />
            <div className="h-3 bg-slate-100 rounded w-full" />
            <div className="h-3 bg-slate-100 rounded w-5/6" />
            <div className="h-3 bg-slate-100 rounded w-4/6" />
          </div>
        )}

        {!loading && activeConsult ? (
          <article className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-200">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500">
                {renderEvidenceMeta(activeConsult.evidenceStrength)}
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  {activeConsult.citations.length} page references retrieved
                </span>
                {activeConsult.patientName && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-slate-700 font-medium">
                      Chart: {activeConsult.patientName}
                    </span>
                  </>
                )}
              </div>
              <span className="text-xs font-mono tabular-nums text-slate-400">
                {activeConsult.createdAt.slice(0, 16).replace('T', ' ')}
              </span>
            </div>

            <div>
              <h2 className="text-sm font-semibold text-slate-900 mb-2">
                {activeConsult.question}
              </h2>
              <div className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                {renderAnswerWithInlineCitations(activeConsult.answerMarkdown)}
              </div>
            </div>

            {activeConsult.clinicalHighlights.length > 0 && (
              <div className="pt-4 border-t border-slate-200">
                <h3 className="text-xs font-semibold text-slate-900 mb-2">
                  Key Clinical Takeaways
                </h3>
                <ul className="space-y-1.5 text-sm text-slate-700 list-disc pl-5">
                  {activeConsult.clinicalHighlights.map((item, idx) => (
                    <li key={idx} className="leading-relaxed">
                      {renderAnswerWithInlineCitations(item)}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {activeConsult.differentialConsiderations.length > 0 && (
              <div className="pt-4 border-t border-slate-200">
                <h3 className="text-xs font-semibold text-slate-900 mb-2">
                  Confirmatory Workup &amp; Differential Considerations
                </h3>
                <ul className="space-y-1.5 text-sm text-slate-700 list-disc pl-5">
                  {activeConsult.differentialConsiderations.map((item, idx) => (
                    <li key={idx} className="leading-relaxed">
                      {renderAnswerWithInlineCitations(item)}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </article>
        ) : (
          !loading && (
            <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-2">
              <Stethoscope className="w-7 h-7 text-slate-400 mx-auto" />
              <h3 className="text-sm font-semibold text-slate-900">
                Ready for Rare Disease Consultation
              </h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Ask a clinical question above or select one of the sample queries to retrieve grounded passages with exact textbook page citations.
              </p>
            </div>
          )
        )}

        {history.length > 1 && (
          <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
              <History className="w-3.5 h-3.5" />
              <span>Recent Consultations</span>
            </div>
            <div className="divide-y divide-slate-200">
              {history.slice(0, 6).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveConsult(item);
                    setFocusedChunkId(item.citations[0]?.chunkId ?? null);
                  }}
                  className={`w-full text-left py-2.5 px-2 rounded-md transition-colors flex items-center justify-between gap-3 ${
                    activeConsult?.id === item.id ? 'bg-slate-50' : 'hover:bg-slate-50'
                  }`}
                >
                  <span className="text-xs font-medium text-slate-800 truncate">
                    {item.question}
                  </span>
                  <span className="text-[11px] font-mono tabular-nums text-slate-400 shrink-0">
                    {item.citations.length} refs
                  </span>
                </button>
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Right Column: Book Page Reference Inspector */}
      <aside className="xl:col-span-5 space-y-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between pb-3 border-b border-slate-200">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Source Page References
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Exact textbook pages cited for verification
              </p>
            </div>
            {activeConsult && (
              <span className="text-xs font-mono tabular-nums text-slate-500">
                {activeConsult.citations.length} pages
              </span>
            )}
          </div>

          {!activeConsult || activeConsult.citations.length === 0 ? (
            <div className="py-10 text-center space-y-2">
              <FileText className="w-6 h-6 text-slate-300 mx-auto" />
              <p className="text-xs text-slate-500">
                Matched book pages and verbatim excerpts will appear here after you submit a query.
              </p>
            </div>
          ) : (
            <div className="mt-4 space-y-3 max-h-[75vh] overflow-y-auto pr-1">
              {activeConsult.citations.map((cit: RagCitation) => {
                const isFocused = focusedChunkId === cit.chunkId;
                return (
                  <div
                    key={cit.chunkId}
                    id={`citation-${cit.chunkId}`}
                    onClick={() => setFocusedChunkId(cit.chunkId)}
                    className={`p-4 rounded-lg border transition-colors cursor-pointer ${
                      isFocused
                        ? 'border-teal-600 bg-teal-50/40'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="text-xs font-semibold text-slate-900 leading-snug">
                        {cit.bookTitle}
                      </div>
                      <span className="text-xs font-mono tabular-nums font-semibold text-teal-800 whitespace-nowrap shrink-0">
                        Page {cit.pageNumber}
                      </span>
                    </div>

                    <div className="mt-1 flex items-center gap-2 text-[11px] text-slate-500">
                      <span className="truncate">{cit.author}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums shrink-0">
                        Match {Math.round(cit.relevanceScore * 100)}%
                      </span>
                    </div>

                    <p className="mt-2.5 text-xs text-slate-700 leading-relaxed whitespace-pre-line">
                      {cit.excerpt}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </aside>
    </div>
  );
};
