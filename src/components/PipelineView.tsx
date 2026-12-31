import { useMemo, useState } from 'react';
import { MessageSquare, Plus, Search } from 'lucide-react';
import {
  FUNNEL_STAGES,
  type FunnelStage,
  type Lead,
  type Seller,
} from '../types/crm';
import { formatCurrency } from '../lib/format';

interface PipelineViewProps {
  leads: Lead[];
  sellers: Seller[];
  brandColor?: string;
  onMoveStage: (leadId: string, newStage: FunnelStage) => Promise<void>;
  onOpenLead: (lead: Lead) => void;
  onOpenInbox: (lead: Lead) => void;
  onNewLead: () => void;
}

export function PipelineView({
  leads,
  sellers,
  brandColor = '#E6392A',
  onMoveStage,
  onOpenLead,
  onOpenInbox,
  onNewLead,
}: PipelineViewProps) {
  const [search, setSearch] = useState('');
  const [interestFilter, setInterestFilter] = useState<'all' | 'novo' | 'seminovo'>('all');
  const [sellerFilter, setSellerFilter] = useState<string>('all');
  const [draggedLeadId, setDraggedLeadId] = useState<string | null>(null);
  const [dragOverStage, setDragOverStage] = useState<FunnelStage | null>(null);

  const filteredLeads = useMemo(() => {
    const q = search.trim().toLowerCase();
    return leads.filter((lead) => {
      if (interestFilter !== 'all' && lead.interestType !== interestFilter) return false;
      if (sellerFilter !== 'all' && (lead.sellerId || '') !== sellerFilter) return false;
      if (!q) return true;
      return (
        lead.name.toLowerCase().includes(q) ||
        lead.phone.toLowerCase().includes(q) ||
        (lead.vehicleModel || '').toLowerCase().includes(q)
      );
    });
  }, [leads, search, interestFilter, sellerFilter]);

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar cliente, telefone ou modelo"
              className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-[#E4E7EC] rounded-lg text-[#0B1220] placeholder:text-slate-400"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#E9ECEF] rounded-lg">
            {([
              ['all', 'Todos'],
              ['novo', 'Novos'],
              ['seminovo', 'Seminovos'],
            ] as const).map(([value, label]) => (
              <button
                key={value}
                type="button"
                onClick={() => setInterestFilter(value)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  interestFilter === value
                    ? 'bg-white text-[#0B1220] shadow-xs font-semibold'
                    : 'text-slate-600 hover:text-[#0B1220]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <select
            value={sellerFilter}
            onChange={(e) => setSellerFilter(e.target.value)}
            aria-label="Filtrar por vendedor"
            className="px-3 py-2 text-xs font-medium bg-white border border-[#E4E7EC] rounded-lg text-slate-700"
          >
            <option value="all">Todos os vendedores</option>
            <option value="">Sem vendedor (na fila)</option>
            {sellers.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={onNewLead}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#0B1220] rounded-lg hover:bg-[#162138] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Novo lead
        </button>
      </div>

      {/* Kanban Board */}
      <div className="overflow-x-auto pb-4 kanban-scroll">
        <div className="flex gap-4 min-w-max items-start">
          {FUNNEL_STAGES.map((stage) => {
            const stageLeads = filteredLeads.filter((l) => l.stage === stage.id);
            const stageSum = stageLeads.reduce((acc, l) => acc + (l.budget || 0), 0);
            const isOver = dragOverStage === stage.id;
            const topBarColor =
              stage.id === 'vendido'
                ? '#15803D'
                : stage.id === 'perdido'
                ? '#DC2626'
                : stage.id === 'atendimento_ia'
                ? brandColor
                : '#0B1220';

            return (
              <div
                key={stage.id}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOverStage(stage.id);
                }}
                onDragLeave={() => setDragOverStage(null)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOverStage(null);
                  const id = e.dataTransfer.getData('text/plain') || draggedLeadId;
                  setDraggedLeadId(null);
                  if (id) {
                    const current = leads.find((l) => l.id === id);
                    if (current && current.stage !== stage.id) {
                      void onMoveStage(id, stage.id);
                    }
                  }
                }}
                style={isOver ? { borderColor: brandColor } : undefined}
                className={`w-[288px] shrink-0 rounded-2xl border overflow-hidden transition-colors ${
                  isOver ? 'bg-red-50/40' : 'bg-[#EEF0F3] border-[#E4E7EC]'
                }`}
              >
                <div
                  className="h-1 w-full"
                  style={{ backgroundColor: topBarColor }}
                  aria-hidden="true"
                />
                <div className="p-3.5">
                  <div className="px-1 pb-3 flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-display text-sm font-bold text-[#0B1220]">{stage.label}</h3>
                      <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                        {stageLeads.length} lead{stageLeads.length === 1 ? '' : 's'}
                        {stageSum > 0 ? ` · ${formatCurrency(stageSum)}` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2.5 min-h-[140px]">
                    {stageLeads.length === 0 ? (
                      <div className="border border-dashed border-slate-300 rounded-xl py-8 px-3 text-center text-xs text-slate-500">
                        Arraste um lead para cá
                      </div>
                    ) : (
                      stageLeads.map((lead) => (
                        <article
                          key={lead.id}
                          draggable
                          onDragStart={(e) => {
                            setDraggedLeadId(lead.id);
                            e.dataTransfer.setData('text/plain', lead.id);
                          }}
                          onDragEnd={() => {
                            setDraggedLeadId(null);
                            setDragOverStage(null);
                          }}
                          onClick={() => onOpenLead(lead)}
                          className={`bg-white border border-[#E4E7EC] rounded-xl p-4 cursor-pointer hover:border-slate-300 transition-[border-color,opacity] duration-150 ${
                            draggedLeadId === lead.id ? 'opacity-50' : ''
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <h4 className="font-display text-sm font-bold text-[#0B1220] leading-snug">
                              {lead.name}
                            </h4>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onOpenInbox(lead);
                              }}
                              title="Abrir conversa WhatsApp"
                              className="p-1.5 text-slate-400 hover:text-[#0B1220] rounded-lg hover:bg-[#F6F7F8] transition-colors cursor-pointer shrink-0"
                            >
                              <MessageSquare className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <p className="mt-1 text-xs font-medium text-slate-700 truncate">
                            {lead.vehicleModel || 'Modelo a definir'}
                          </p>

                          <p className="mt-1 text-xs text-slate-500">
                            {lead.interestType === 'novo'
                              ? 'Novo'
                              : lead.interestType === 'seminovo'
                              ? 'Seminovo'
                              : 'Indefinido'}
                            <span aria-hidden="true"> · </span>
                            <span
                              style={lead.aiActive ? { color: brandColor } : undefined}
                              className={lead.aiActive ? 'font-semibold' : 'text-slate-600'}
                            >
                              {lead.aiActive ? 'IA ativa' : 'Humano'}
                            </span>
                          </p>

                          <div className="mt-3 pt-2.5 border-t border-[#EEF0F3] flex items-center justify-between gap-2 text-xs">
                            <span className="font-mono font-semibold text-[#0B1220] tabular-nums">
                              {formatCurrency(lead.budget)}
                            </span>
                            <span className="text-slate-500 truncate max-w-[125px]">
                              {lead.sellerName || 'Na fila'}
                            </span>
                          </div>
                        </article>
                      ))
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
