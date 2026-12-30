import { useRef, useState } from 'react';
import { FileText, Loader2, Trash2, Upload } from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';
import type { UploadedDocumentDTO } from '../types/travel.ts';

interface DocumentsViewProps {
  documents: UploadedDocumentDTO[];
  onDocumentsChanged: () => void;
}

export function DocumentsView({ documents, onDocumentsChanged }: DocumentsViewProps) {
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    if (file.size > 6 * 1024 * 1024) {
      setError('Maximum supported file size is 6 MB.');
      return;
    }
    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf', 'text/plain'];
    if (!allowed.includes(file.type)) {
      setError('Supported formats: PDF, TXT, JPG, PNG, or WEBP.');
      return;
    }

    setAnalyzing(true);
    setError(null);
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const result = String(reader.result || '');
        const base64Data = result.includes(',') ? result.split(',')[1] : result;
        const res = await authFetch('/api/v1/documents/analyze', {
          method: 'POST',
          body: JSON.stringify({
            fileName: file.name,
            mimeType: file.type,
            base64Data,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Could not analyze document.');
        onDocumentsChanged();
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Document analysis failed.');
      } finally {
        setAnalyzing(false);
      }
    };
    reader.readAsDataURL(file);
  }

  async function handleDelete(id: number) {
    const res = await authFetch(`/api/v1/documents/${id}`, { method: 'DELETE' });
    if (res.ok) onDocumentsChanged();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-5 border-b border-[#1E293B]">
        <div>
          <h1 className="font-display text-2xl font-bold text-white tracking-tight">
            Travel Documents
          </h1>
          <p className="text-sm text-[#94A3B8] mt-1">
            Upload boarding passes, itineraries, hotel confirmations, or landmark photos to extract structured notes.
          </p>
        </div>
        <div>
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,application/pdf,text/plain"
            onChange={handleUpload}
            className="hidden"
          />
          <button
            type="button"
            disabled={analyzing}
            onClick={() => inputRef.current?.click()}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#3B82F6] hover:bg-[#2563EB] disabled:opacity-60 rounded-lg cursor-pointer"
          >
            {analyzing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
            <span>{analyzing ? 'Extracting…' : 'Upload & Analyze'}</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-lg border border-red-900/60 bg-red-950/35 text-xs text-red-200">
          {error}
        </div>
      )}

      {documents.length === 0 ? (
        <div className="bg-[#111827] border border-[#1E293B] rounded-xl p-12 text-center">
          <FileText className="h-8 w-8 text-[#3B82F6]/60 mx-auto mb-3" />
          <p className="text-sm text-[#CBD5E1] mb-1">No analyzed documents yet.</p>
          <p className="text-xs text-[#64748B]">
            Your private summaries are stored strictly under your account.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {documents.map((doc) => {
            const ext = doc.extractedDataJson ?? {};
            const dates = Array.isArray(ext.dates) ? (ext.dates as string[]) : [];
            const locs = Array.isArray(ext.locations) ? (ext.locations as string[]) : [];
            const refs = Array.isArray(ext.bookingReferences)
              ? (ext.bookingReferences as string[])
              : [];
            return (
              <article
                key={doc.id}
                className="bg-[#111827] border border-[#1E293B] rounded-xl p-5 space-y-3"
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h2 className="font-display text-base font-semibold text-white">
                      {doc.fileName}
                    </h2>
                    <p className="text-xs text-[#64748B] mt-0.5 tabular-nums">
                      {String(ext.documentType || doc.mimeType)} ·{' '}
                      {new Date(doc.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDelete(doc.id)}
                    aria-label="Delete document"
                    className="p-1.5 text-[#64748B] hover:text-red-400 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                <p className="text-sm text-[#CBD5E1] leading-relaxed">{doc.summary}</p>
                <div className="grid sm:grid-cols-3 gap-4 pt-3 border-t border-[#1E293B] text-xs">
                  <div>
                    <p className="text-[#64748B] mb-1">Dates</p>
                    <p className="text-[#E2E8F0] tabular-nums">
                      {dates.length ? dates.join(', ') : 'None detected'}
                    </p>
                  </div>
                  <div>
                    <p className="text-[#64748B] mb-1">Locations</p>
                    <p className="text-[#E2E8F0]">
                      {locs.length ? locs.join(', ') : 'None detected'}
                    </p>
                  </div>
                  <div>
                    <p className="text-[#64748B] mb-1">References</p>
                    <p className="font-mono text-[#E2E8F0]">
                      {refs.length ? refs.join(', ') : 'None detected'}
                    </p>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
