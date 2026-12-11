import React, { useRef, useState } from 'react';
import { BookOpen, Eye, FileUp, Trash2, X } from 'lucide-react';
import type { MedicalBook } from '../types/clinical.ts';

interface MedicalLibraryViewProps {
  books: MedicalBook[];
  onUploadPdf: (formData: FormData) => Promise<{ book: MedicalBook; warning?: string }>;
  onDeleteBook: (bookId: string) => Promise<void>;
  onFetchPages: (
    bookId: string
  ) => Promise<{ book: MedicalBook; pages: Array<{ pageNumber: number; text: string }> }>;
}

export const MedicalLibraryView: React.FC<MedicalLibraryViewProps> = ({
  books,
  onUploadPdf,
  onDeleteBook,
  onFetchPages,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [edition, setEdition] = useState('');
  const [specialty, setSpecialty] = useState('');
  const [uploading, setUploading] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Page reader drawer
  const [readerOpen, setReaderOpen] = useState(false);
  const [readerBook, setReaderBook] = useState<MedicalBook | null>(null);
  const [readerPages, setReaderPages] = useState<Array<{ pageNumber: number; text: string }>>([]);
  const [readerLoading, setReaderLoading] = useState(false);
  const [pageSearch, setPageSearch] = useState('');

  const handleFilePicked = (file: File | null) => {
    setSelectedFile(file);
    setErrorMessage(null);
    if (file && !title.trim()) {
      setTitle(file.name.replace(/\.pdf$/i, '').replace(/[_-]+/g, ' '));
    }
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) {
      setErrorMessage('Choose a PDF medical textbook file to upload.');
      return;
    }

    setUploading(true);
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      const formData = new FormData();
      formData.append('pdf', selectedFile);
      formData.append('title', title.trim());
      formData.append('author', author.trim());
      formData.append('edition', edition.trim());
      formData.append('specialty', specialty.trim());

      const res = await onUploadPdf(formData);
      setStatusMessage(
        res.warning
          ? `Indexed "${res.book.title}" (${res.book.pageCount} pages). ${res.warning}`
          : `Indexed "${res.book.title}" (${res.book.pageCount} pages, ${res.book.chunkCount} searchable passages).`
      );
      setSelectedFile(null);
      setTitle('');
      setAuthor('');
      setEdition('');
      setSpecialty('');
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'PDF upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const openPageReader = async (bookId: string) => {
    setReaderOpen(true);
    setReaderLoading(true);
    setPageSearch('');
    try {
      const data = await onFetchPages(bookId);
      setReaderBook(data.book);
      setReaderPages(data.pages);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Could not load book pages.');
      setReaderOpen(false);
    } finally {
      setReaderLoading(false);
    }
  };

  const filteredPages = pageSearch.trim()
    ? readerPages.filter(
        (p) =>
          String(p.pageNumber) === pageSearch.trim() ||
          p.text.toLowerCase().includes(pageSearch.trim().toLowerCase())
      )
    : readerPages;

  return (
    <div className="space-y-6">
      {/* PDF Textbook Upload Panel */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div>
          <h1 className="text-lg font-bold text-slate-900">
            Trusted Medical Book Library (PDF)
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Upload peer-reviewed PDF medical textbooks. Every page is indexed individually so the rare-disease RAG engine cites exact page numbers.
          </p>
        </div>

        {statusMessage && (
          <div className="p-3.5 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-lg">
            {statusMessage}
          </div>
        )}

        {errorMessage && (
          <div className="p-3.5 bg-red-50 border border-red-200 text-red-800 text-xs rounded-lg">
            {errorMessage}
          </div>
        )}

        <form onSubmit={handleUploadSubmit} className="space-y-4">
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const dropped = e.dataTransfer.files?.[0];
              if (dropped) handleFilePicked(dropped);
            }}
            className="border border-dashed border-slate-300 rounded-xl p-6 bg-slate-50/60 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
          >
            <div className="flex items-start gap-3">
              <FileUp className="w-5 h-5 text-teal-700 mt-0.5 shrink-0" />
              <div>
                <div className="text-sm font-medium text-slate-900">
                  {selectedFile ? selectedFile.name : 'Drop a medical textbook PDF here'}
                </div>
                <div className="text-xs text-slate-500 mt-0.5">
                  {selectedFile
                    ? `${(selectedFile.size / (1024 * 1024)).toFixed(2)} MB · Ready to extract page-by-page`
                    : 'Text-based PDFs up to 40 MB. Page numbers are preserved 1-to-1 for clinical citations.'}
                </div>
              </div>
            </div>

            <div className="shrink-0">
              <input
                ref={fileInputRef}
                type="file"
                accept="application/pdf,.pdf"
                onChange={(e) => handleFilePicked(e.target.files?.[0] ?? null)}
                className="hidden"
                id="medical-pdf-upload"
              />
              <label
                htmlFor="medical-pdf-upload"
                className="inline-flex items-center px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg cursor-pointer whitespace-nowrap"
              >
                Select PDF File
              </label>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Book Title
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Cecil Textbook of Medicine"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Author / Editors
              </label>
              <input
                type="text"
                value={author}
                onChange={(e) => setAuthor(e.target.value)}
                placeholder="e.g. Goldman & Schafer"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Edition
              </label>
              <input
                type="text"
                value={edition}
                onChange={(e) => setEdition(e.target.value)}
                placeholder="e.g. 27th Edition"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Specialty
              </label>
              <input
                type="text"
                value={specialty}
                onChange={(e) => setSpecialty(e.target.value)}
                placeholder="e.g. Rare Metabolic / Hematology"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={uploading || !selectedFile}
              className="px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              {uploading ? 'Parsing Pages & Indexing...' : 'Upload & Index PDF Book'}
            </button>
          </div>
        </form>
      </section>

      {/* Indexed Books Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-slate-600" />
            <h2 className="text-sm font-semibold text-slate-900">
              Indexed Medical Volumes ({books.length})
            </h2>
          </div>
        </div>

        {books.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No medical reference books indexed yet. Upload a PDF textbook above.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500 bg-slate-50/70">
                  <th className="py-3 px-6">Book Title &amp; Author</th>
                  <th className="py-3 px-4">Specialty &amp; Edition</th>
                  <th className="py-3 px-4 text-right">Pages</th>
                  <th className="py-3 px-4 text-right">Passages</th>
                  <th className="py-3 px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {books.map((book) => (
                  <tr key={book.id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 px-6">
                      <div className="font-semibold text-slate-900">{book.title}</div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        {book.author} · <span className="font-mono">{book.fileName}</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-600">
                      <div>{book.specialty}</div>
                      <div className="text-slate-400 mt-0.5">{book.edition}</div>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-800">
                      {book.pageCount}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-600">
                      {book.chunkCount}
                    </td>
                    <td className="py-3.5 px-6 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openPageReader(book.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 border border-slate-200 rounded-md"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Browse Pages</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteBook(book.id)}
                          aria-label={`Remove ${book.title}`}
                          className="p-1.5 text-slate-400 hover:text-red-600 rounded-md"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Page Reader Modal */}
      {readerOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45">
          <div className="w-full max-w-3xl bg-white border border-slate-200 rounded-xl shadow-lg overflow-hidden flex flex-col max-h-[85vh]">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <h3 className="text-base font-semibold text-slate-900 truncate">
                  {readerBook?.title ?? 'Loading Book...'}
                </h3>
                <p className="text-xs text-slate-500 truncate">
                  {readerBook?.author}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReaderOpen(false)}
                className="p-2 text-slate-500 hover:text-slate-900 rounded-lg"
                aria-label="Close page reader"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-6 py-3 border-b border-slate-200 bg-slate-50">
              <input
                type="text"
                value={pageSearch}
                onChange={(e) => setPageSearch(e.target.value)}
                placeholder="Jump to page number or filter text..."
                className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:border-teal-600"
              />
            </div>

            <div className="p-6 overflow-y-auto space-y-4">
              {readerLoading ? (
                <p className="text-sm text-slate-500">Extracting indexed pages...</p>
              ) : filteredPages.length === 0 ? (
                <p className="text-sm text-slate-500">No matching pages found.</p>
              ) : (
                filteredPages.map((pg) => (
                  <div
                    key={pg.pageNumber}
                    className="p-4 border border-slate-200 rounded-lg space-y-2"
                  >
                    <div className="text-xs font-mono font-semibold text-teal-800">
                      Page {pg.pageNumber}
                    </div>
                    <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-line">
                      {pg.text}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
