import { useRef, useState } from 'react';
import { Trash2, Upload } from 'lucide-react';
import { compressLogoFile } from '../lib/format';
import { BrandMark } from './BrandMark';

interface LogoDatabaseFieldProps {
  name: string;
  brandColor: string;
  value: string;
  onChange: (value: string) => void;
  label?: string;
}

export function LogoDatabaseField({
  name,
  brandColor,
  value,
  onChange,
  label = 'Logo no banco de dados (opcional)',
}: LogoDatabaseFieldProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState('');

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError('');
    setProcessing(true);
    try {
      const dataUri = await compressLogoFile(file);
      onChange(dataUri);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível processar a imagem.');
    } finally {
      setProcessing(false);
    }
  };

  const isStoredInDb = value.startsWith('data:image/');

  return (
    <div className="space-y-2">
      <label className="block text-xs font-medium text-slate-600">{label}</label>
      <div className="flex flex-wrap items-center gap-3 p-3 bg-slate-50 border border-slate-200 rounded-lg">
        <BrandMark name={name || 'Loja'} brandColor={brandColor} logoUrl={value} size="lg" />
        <div className="flex-1 min-w-[160px]">
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={inputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(e) => void handleFileChange(e)}
              className="hidden"
            />
            <button
              type="button"
              disabled={processing}
              onClick={() => inputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-200 rounded-lg hover:bg-slate-100 disabled:opacity-60 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              {processing ? 'Otimizando...' : value ? 'Trocar logo' : 'Enviar logo'}
            </button>
            {value && (
              <button
                type="button"
                onClick={() => {
                  onChange('');
                  setError('');
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 rounded-lg cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Remover
              </button>
            )}
          </div>
          <p className="text-[11px] text-slate-500 mt-1.5 leading-snug">
            {isStoredInDb
              ? 'Imagem otimizada e salva diretamente no banco de dados fixo.'
              : 'PNG, JPG ou WebP — salva direto no banco de dados fixo, sem depender de links externos.'}
          </p>
        </div>
      </div>
      {error && (
        <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
          {error}
        </p>
      )}
    </div>
  );
}
