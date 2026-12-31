import { useRef, useState } from 'react';
import { Database, Download, Upload, CheckCircle2, Trash2 } from 'lucide-react';
import type { Dealership, Seller, WhatsAppChannel } from '../types/crm';
import {
  buildDatabaseBackupPayload,
  downloadBackupJson,
  parseAndValidateBackupJson,
  type DatabaseBackupPayload,
} from '../lib/databaseBackup';
import { getTodayIso } from '../lib/format';
import { BrandMark } from './BrandMark';

interface DatabaseBackupTabProps {
  projectId: string;
  databaseId: string;
  dealerships: Dealership[];
  sellers: Seller[];
  channels: WhatsAppChannel[];
  onImportBackup: (payload: DatabaseBackupPayload) => Promise<void>;
  importing: boolean;
  onResetAllData?: () => Promise<void>;
  resetting?: boolean;
  hasAnyData?: boolean;
}

export function DatabaseBackupTab({
  projectId,
  databaseId,
  dealerships,
  sellers,
  channels,
  onImportBackup,
  importing,
  onResetAllData,
  resetting = false,
  hasAnyData = false,
}: DatabaseBackupTabProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [exportDealerId, setExportDealerId] = useState('all');
  const [pendingImport, setPendingImport] = useState<DatabaseBackupPayload | null>(null);
  const [importError, setImportError] = useState('');
  const [lastExportLabel, setLastExportLabel] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);

  const handleExportAll = () => {
    const payload = buildDatabaseBackupPayload(dealerships, sellers, channels, projectId);
    downloadBackupJson(payload, `venda-veiculo-backup-completo-${getTodayIso()}.json`);
    setLastExportLabel(`Backup completo exportado (${dealerships.length} lojas, ${sellers.length} membros).`);
  };

  const handleExportSingle = () => {
    const target = dealerships.find((d) => d.id === exportDealerId);
    if (!target) return;
    const dealerSellers = sellers.filter((s) => s.dealershipId === target.id);
    const dealerChannels = channels.filter((c) => c.dealershipId === target.id);
    const payload = buildDatabaseBackupPayload([target], dealerSellers, dealerChannels, projectId);
    const slug = target.name
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'concessionaria';
    downloadBackupJson(payload, `venda-veiculo-${slug}-${getTodayIso()}.json`);
    setLastExportLabel(`Backup da loja ${target.name} exportado.`);
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setImportError('');
    setPendingImport(null);
    try {
      const text = await file.text();
      const validated = parseAndValidateBackupJson(text);
      setPendingImport(validated);
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Não foi possível ler o arquivo de backup.');
    }
  };

  const handleConfirmImport = async () => {
    if (!pendingImport) return;
    setImportError('');
    try {
      await onImportBackup(pendingImport);
      setPendingImport(null);
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Não foi possível importar o backup.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Fixed cloud database overview */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="p-2.5 rounded-lg bg-slate-900 text-white shrink-0">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Banco de dados fixo das concessionárias
              </h2>
              <p className="text-xs text-slate-600 mt-1 max-w-2xl leading-relaxed">
                Todas as concessionárias, logos otimizadas, equipes comerciais, canais WhatsApp e treinamentos da IA ficam salvos neste banco em nuvem independente da hospedagem e do código do sistema. Mesmo mudando para a Hostinger ou reescrevendo a aplicação, os dados permanecem intactos aqui — e você também pode baixar cópias portáveis em JSON quando quiser.
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 whitespace-nowrap shrink-0">
            <CheckCircle2 className="w-4 h-4" />
            Banco fixo conectado
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200">
            <div className="text-slate-500">Projeto em nuvem</div>
            <div className="font-mono font-semibold text-slate-900 mt-1 truncate">
              {projectId || 'Não identificado'}
            </div>
          </div>
          <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200">
            <div className="text-slate-500">Banco de dados (Firestore)</div>
            <div className="font-mono font-semibold text-slate-900 mt-1 truncate">
              {databaseId || '(default)'}
            </div>
          </div>
          <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200">
            <div className="text-slate-500">Concessionárias gravadas</div>
            <div className="font-mono font-semibold text-slate-900 mt-1 tabular-nums">
              {dealerships.length} {dealerships.length === 1 ? 'loja' : 'lojas'}
            </div>
          </div>
          <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200">
            <div className="text-slate-500">Equipes e canais</div>
            <div className="font-mono font-semibold text-slate-900 mt-1 tabular-nums">
              {sellers.length} equipe · {channels.length} WhatsApp
            </div>
          </div>
        </div>
      </section>

      {/* Export / Import portable snapshot */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Exportar dados pré-formatados (JSON)</h3>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">
              Baixe um arquivo organizado com identidade visual, logos incorporadas, regras da IA, equipes comerciais e canais — pronto para restaurar aqui ou importar em outro banco no futuro (MySQL, PostgreSQL ou novo projeto).
            </p>
          </div>

          <button
            type="button"
            disabled={dealerships.length === 0 && sellers.length === 0 && channels.length === 0}
            onClick={handleExportAll}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Exportar todas as concessionárias e equipes
          </button>

          {dealerships.length > 0 && (
            <div className="pt-3 border-t border-slate-100 space-y-2.5">
              <label className="block text-xs font-medium text-slate-600">
                Ou exportar apenas uma concessionária
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <select
                  value={exportDealerId}
                  onChange={(e) => setExportDealerId(e.target.value)}
                  className="flex-1 px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
                >
                  <option value="all">Selecione uma concessionária...</option>
                  {dealerships.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={exportDealerId === 'all'}
                  onClick={handleExportSingle}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Exportar loja
                </button>
              </div>
            </div>
          )}

          {lastExportLabel && (
            <p className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
              {lastExportLabel}
            </p>
          )}
        </section>

        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Importar / restaurar backup (JSON)</h3>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">
              Carregue um arquivo exportado anteriormente para recriar concessionárias, logos e equipes comerciais mantendo todos os vínculos de loja preservados.
            </p>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={(e) => void handleFileSelected(e)}
            className="hidden"
          />

          <button
            type="button"
            disabled={importing}
            onClick={() => fileInputRef.current?.click()}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-800 bg-slate-50 border border-slate-200 rounded-lg hover:bg-slate-100 disabled:opacity-50 cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            Selecionar arquivo de backup (.json)
          </button>

          {importError && (
            <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {importError}
            </p>
          )}

          {pendingImport && (
            <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-3">
              <div className="text-xs font-semibold text-slate-900">
                Prévia pronta para gravar no banco fixo
              </div>
              <div className="text-xs text-slate-600 space-y-1">
                <div>
                  <span className="font-mono font-semibold text-slate-900">{pendingImport.dealerships.length}</span>{' '}
                  concessionárias ·{' '}
                  <span className="font-mono font-semibold text-slate-900">{pendingImport.sellers.length}</span>{' '}
                  membros da equipe ·{' '}
                  <span className="font-mono font-semibold text-slate-900">{pendingImport.whatsappChannels.length}</span>{' '}
                  canais WhatsApp
                </div>
                <div className="text-[11px] text-slate-500">
                  Origem: {pendingImport.sourceProjectId} · Exportado em{' '}
                  {new Date(pendingImport.exportedAt).toLocaleString('pt-BR')}
                </div>
              </div>
              {pendingImport.dealerships.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {pendingImport.dealerships.slice(0, 6).map((d, idx) => (
                    <span
                      key={`${d.legacyKey}-${idx}`}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs bg-white border border-slate-200 rounded-lg text-slate-800"
                    >
                      <BrandMark name={d.name} brandColor={d.brandColor} logoUrl={d.logoUrl} size="sm" />
                      {d.name}
                    </span>
                  ))}
                </div>
              )}
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={importing}
                  onClick={() => setPendingImport(null)}
                  className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={importing}
                  onClick={() => void handleConfirmImport()}
                  className="px-3.5 py-1.5 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-60 cursor-pointer"
                >
                  {importing ? 'Gravando...' : 'Confirmar importação'}
                </button>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Stored dealership records snapshot table */}
      {dealerships.length > 0 && (
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200">
            <h3 className="text-sm font-semibold text-slate-900">
              Concessionárias armazenadas no banco fixo
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Cada loja mantém sua própria subcoleção <span className="font-mono">colaboradores</span> sincronizada em tempo real no Firestore (criação, edição e exclusão).
            </p>
          </div>
          <div className="divide-y divide-slate-100">
            {dealerships.map((d) => {
              const dSellers = sellers.filter((s) => s.dealershipId === d.id).length;
              const dChannels = channels.filter((c) => c.dealershipId === d.id).length;
              const logoMode = d.logoUrl?.startsWith('data:image/')
                ? 'Logo no banco'
                : d.logoUrl
                ? 'Link externo'
                : 'Iniciais da marca';
              return (
                <div
                  key={d.id}
                  className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <BrandMark name={d.name} brandColor={d.brandColor} logoUrl={d.logoUrl} size="md" />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 truncate">{d.name}</div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        {logoMode} · IA {d.aiName} · {d.phone || 'Sem telefone'}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-4 text-xs font-mono text-slate-600 tabular-nums shrink-0">
                    <span>{dSellers} equipe</span>
                    <span>{dChannels} WhatsApp</span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {onResetAllData && hasAnyData && (
        <section className="bg-white border border-red-200 rounded-xl px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-red-900">Limpeza administrativa</h3>
            <p className="text-xs text-slate-600 mt-0.5">
              {confirmReset
                ? 'Confirma a exclusão permanente de todas as concessionárias, equipe, estoque, leads, conversas, agendamentos e canais?'
                : 'Apaga todos os cadastros atuais para reiniciar o sistema do zero. Recomendamos exportar um backup antes.'}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {confirmReset ? (
              <>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  disabled={resetting}
                  className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await onResetAllData();
                    setConfirmReset(false);
                  }}
                  disabled={resetting}
                  className="px-3 py-1.5 text-xs font-semibold text-white bg-red-600 rounded-lg hover:bg-red-700 disabled:opacity-60 cursor-pointer"
                >
                  {resetting ? 'Limpando...' : 'Confirmar limpeza'}
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100 whitespace-nowrap cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Resetar cadastros
              </button>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
