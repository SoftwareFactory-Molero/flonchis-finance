/** Upload CSV component. */

import { useState, useRef } from 'react';

interface UploadCSVProps {
  onUploadComplete: () => void;
  accountId: number | null;
  accountName?: string;
}

export default function UploadCSV({ onUploadComplete, accountId, accountName }: UploadCSVProps) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ inserted: number; skipped: number } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleDownloadTemplate = async () => {
    const res = await fetch('/api/ingest/template');
    const text = await res.text();
    const blob = new Blob([text], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'flonchis_template.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (accountId === null) {
      setError('Primero selecciona una cuenta concreta para importar el CSV.');
      return;
    }

    setUploading(true);
    setError(null);
    setResult(null);

    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('account_id', String(accountId));
      const res = await fetch('/api/ingest', {
        method: 'POST',
        body: formData,
        credentials: 'include',
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.detail || 'Error al subir CSV');
      }
      const data = await res.json();
      setResult({ inserted: data.inserted, skipped: data.skipped_duplicates });
      onUploadComplete();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Error desconocido';
      setError(message);
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  return (
    <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-200">
      <h2 className="text-lg font-semibold mb-4">Importar CSV bancario</h2>

      <div className="flex flex-wrap gap-3 mb-4">
        <button
          onClick={handleDownloadTemplate}
          className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm"
        >
          📄 Descargar plantilla
        </button>
        <button
          onClick={() => fileRef.current?.click()}
          disabled={uploading || accountId === null}
          className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 text-sm disabled:opacity-50 disabled:cursor-not-allowed"
        >
          📂 {uploading ? 'Subiendo...' : accountId === null ? 'Selecciona cuenta' : 'Seleccionar CSV'}
        </button>
        <input
          ref={fileRef}
          type="file"
          accept=".csv"
          onChange={handleFileUpload}
          className="hidden"
        />
      </div>

      {error && (
        <div className="mt-3 px-4 py-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
          {error}
        </div>
      )}

      {result && (
        <div className="mt-3 px-4 py-3 bg-green-50 border border-green-200 rounded-lg text-green-700 text-sm">
          ✅ {result.inserted} movimiento(s) importado(s), {result.skipped} duplicado(s) omitido(s)
          {accountName ? ` en ${accountName}` : ''}
        </div>
      )}
    </div>
  );
}
