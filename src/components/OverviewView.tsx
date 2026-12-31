import { ArrowRight, Calendar, Car, Plus, Sparkles } from 'lucide-react';
import {
  APPOINTMENT_STATUSES,
  APPOINTMENT_TYPES,
  FUNNEL_STAGES,
  type Appointment,
  type Lead,
  type NavSection,
  type Vehicle,
} from '../types/crm';
import { formatCurrency, formatDateShort, getTodayIso } from '../lib/format';
import { SHOWROOM_BANNER_IMAGE } from '../lib/seedData';

interface OverviewViewProps {
  leads: Lead[];
  vehicles: Vehicle[];
  appointments: Appointment[];
  brandColor?: string;
  storeName?: string;
  onNavigate: (section: NavSection) => void;
  onOpenLead: (lead: Lead) => void;
  onNewLead: () => void;
  onSeedDemo: () => Promise<void>;
  seeding: boolean;
  canSeedDemo?: boolean;
}

export function OverviewView({
  leads,
  vehicles,
  appointments,
  brandColor = '#E6392A',
  storeName = 'Venda Veículo',
  onNavigate,
  onOpenLead,
  onNewLead,
  onSeedDemo,
  seeding,
  canSeedDemo = true,
}: OverviewViewProps) {
  const today = getTodayIso();

  const activeLeads = leads.filter((l) => l.stage !== 'vendido' && l.stage !== 'perdido');
  const aiLeads = activeLeads.filter((l) => l.aiActive);
  const wonLeads = leads.filter((l) => l.stage === 'vendido');
  const pipelineValue = activeLeads.reduce((acc, l) => acc + (l.budget || 0), 0);
  const availableVehicles = vehicles.filter((v) => v.status === 'disponivel');
  const upcomingAppointments = appointments
    .filter((a) => a.status !== 'cancelada' && a.date >= today)
    .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`))
    .slice(0, 5);

  const stageCounts = FUNNEL_STAGES.map((stage) => ({
    ...stage,
    count: leads.filter((l) => l.stage === stage.id).length,
  }));
  const maxCount = Math.max(1, ...stageCounts.map((s) => s.count));

  const recentLeads = [...leads].slice(0, 6);

  return (
    <div className="space-y-6">
      {/* Executive editorial banner */}
      <section className="relative rounded-2xl overflow-hidden bg-[#0B1220] min-h-[176px] flex items-end">
        <img
          src={SHOWROOM_BANNER_IMAGE}
          alt="Showroom contemporâneo iluminado ao pôr do sol"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover object-center opacity-70"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0B1220]/95 via-[#0B1220]/70 to-[#0B1220]/25" />

        <div className="relative z-10 w-full p-6 sm:p-7 lg:p-8 flex flex-col md:flex-row md:items-end justify-between gap-5">
          <div className="max-w-xl">
            <p className="text-xs font-medium text-white/75">
              Painel executivo · {storeName}
            </p>
            <h2 className="mt-1.5 font-display text-2xl sm:text-3xl font-bold text-white leading-tight [text-wrap:balance]">
              {activeLeads.length > 0
                ? `${activeLeads.length} oportunidade${activeLeads.length === 1 ? '' : 's'} em andamento no pátio`
                : 'Sua concessionária pronta para acelerar'}
            </h2>
            <p className="mt-2 text-xs sm:text-sm text-slate-200/90 leading-relaxed">
              {aiLeads.length > 0
                ? `${aiLeads.length} lead${aiLeads.length === 1 ? '' : 's'} com atendimento IA ativo e ${upcomingAppointments.length} visita${upcomingAppointments.length === 1 ? '' : 's'} na agenda.`
                : 'Acompanhe funil, estoque disponível e agendamentos em tempo real.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('inbox')}
              style={{ backgroundColor: brandColor }}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white rounded-lg hover:brightness-95 transition-[filter] whitespace-nowrap cursor-pointer"
            >
              Abrir Atendimento IA
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('pipeline')}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-medium text-white bg-white/10 border border-white/20 rounded-lg hover:bg-white/20 transition-colors whitespace-nowrap cursor-pointer"
            >
              Ver Funil
            </button>
          </div>
        </div>
      </section>

      {/* Empty workspace onboarding prompt */}
      {leads.length === 0 && vehicles.length === 0 && (
        <div className="bg-white border border-[#E4E7EC] rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="space-y-1">
            <h3 className="font-display text-base font-bold text-[#0B1220]">
              {canSeedDemo ? 'Seu showroom está pronto para começar' : 'Nenhuma loja ou lead carregado ainda'}
            </h3>
            <p className="text-sm text-slate-600 max-w-2xl leading-relaxed">
              {canSeedDemo
                ? 'Carregue dados de exemplo (veículos com fotos, equipe, leads, conversas e visitas) para testar o atendimento IA imediatamente, ou cadastre seu primeiro lead manualmente.'
                : 'Aguarde o Gestor Geral cadastrar uma concessionária ou comece registrando o primeiro lead manualmente.'}
            </p>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            {canSeedDemo && (
              <button
                type="button"
                onClick={onSeedDemo}
                disabled={seeding}
                style={{ backgroundColor: brandColor }}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white rounded-lg hover:brightness-95 disabled:opacity-60 transition-[filter] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                {seeding ? 'Carregando...' : 'Carregar exemplo'}
              </button>
            )}
            <button
              type="button"
              onClick={onNewLead}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-[#0B1220] bg-white border border-[#E4E7EC] rounded-lg hover:bg-[#F6F7F8] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Novo lead
            </button>
          </div>
        </div>
      )}

      {/* KPI Strip — crisp hairline grid with tabular numerals */}
      <div className="grid grid-cols-2 lg:grid-cols-5 bg-white border border-[#E4E7EC] rounded-2xl divide-y lg:divide-y-0 lg:divide-x divide-[#E4E7EC]">
        <div className="p-5 sm:p-6">
          <p className="text-xs font-medium text-slate-500">Leads ativos</p>
          <p className="mt-2 font-mono text-2xl sm:text-3xl font-semibold text-[#0B1220] tabular-nums">
            {activeLeads.length}
          </p>
          <p className="mt-1.5 text-xs text-slate-500">
            {wonLeads.length} fechado{wonLeads.length === 1 ? '' : 's'}
          </p>
        </div>
        <div className="p-5 sm:p-6">
          <p className="text-xs font-medium text-slate-500">Atendimento IA</p>
          <p
            style={{ color: brandColor }}
            className="mt-2 font-mono text-2xl sm:text-3xl font-semibold tabular-nums"
          >
            {aiLeads.length}
          </p>
          <p className="mt-1.5 text-xs text-slate-500">SDR ativo no chat</p>
        </div>
        <div className="p-5 sm:p-6">
          <p className="text-xs font-medium text-slate-500">Visitas próximas</p>
          <p className="mt-2 font-mono text-2xl sm:text-3xl font-semibold text-[#0B1220] tabular-nums">
            {upcomingAppointments.length}
          </p>
          <p className="mt-1.5 text-xs text-slate-500">A partir de hoje</p>
        </div>
        <div className="p-5 sm:p-6">
          <p className="text-xs font-medium text-slate-500">Estoque disponível</p>
          <p className="mt-2 font-mono text-2xl sm:text-3xl font-semibold text-[#0B1220] tabular-nums">
            {availableVehicles.length}
          </p>
          <p className="mt-1.5 text-xs text-slate-500">
            {availableVehicles.filter((v) => v.condition === 'novo').length} novos ·{' '}
            {availableVehicles.filter((v) => v.condition === 'seminovo').length} seminovos
          </p>
        </div>
        <div className="p-5 sm:p-6 col-span-2 lg:col-span-1">
          <p className="text-xs font-medium text-slate-500">Volume no funil</p>
          <p className="mt-2 font-mono text-xl sm:text-2xl font-semibold text-[#0B1220] tabular-nums">
            {formatCurrency(pipelineValue)}
          </p>
          <p className="mt-1.5 text-xs text-slate-500">Orçamentos informados</p>
        </div>
      </div>

      {/* Main 2-column content */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Funnel breakdown */}
        <section className="lg:col-span-7 bg-white border border-[#E4E7EC] rounded-2xl p-6">
          <div className="flex items-center justify-between gap-4 mb-6">
            <div>
              <h2 className="font-display text-base font-bold text-[#0B1220]">Distribuição do funil</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Volume de leads em cada etapa comercial
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('pipeline')}
              style={{ color: brandColor }}
              className="inline-flex items-center gap-1.5 text-xs font-semibold hover:opacity-80 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Abrir funil
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-4">
            {stageCounts.map((stage) => {
              const pct = Math.round((stage.count / maxCount) * 100);
              const barColor =
                stage.id === 'vendido'
                  ? '#15803D'
                  : stage.id === 'perdido'
                  ? '#DC2626'
                  : stage.id === 'atendimento_ia'
                  ? brandColor
                  : '#0B1220';
              return (
                <div key={stage.id} className="grid grid-cols-12 items-center gap-3">
                  <div className="col-span-4 sm:col-span-3 text-sm font-medium text-slate-700 truncate">
                    {stage.label}
                  </div>
                  <div className="col-span-6 sm:col-span-7 h-2 bg-[#EEF0F3] rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-[transform,width] duration-300"
                      style={{
                        backgroundColor: barColor,
                        width: `${stage.count === 0 ? 0 : Math.max(8, pct)}%`,
                      }}
                    />
                  </div>
                  <div className="col-span-2 text-right font-mono text-sm font-semibold text-[#0B1220] tabular-nums">
                    {stage.count}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Upcoming visits */}
        <section className="lg:col-span-5 bg-white border border-[#E4E7EC] rounded-2xl p-6">
          <div className="flex items-center justify-between gap-4 mb-6">
            <div>
              <h2 className="font-display text-base font-bold text-[#0B1220]">Próximas visitas</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Agendamentos criados pelo SDR IA ou equipe
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('appointments')}
              style={{ color: brandColor }}
              className="inline-flex items-center gap-1.5 text-xs font-semibold hover:opacity-80 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Ver agenda
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {upcomingAppointments.length === 0 ? (
            <div className="py-10 text-center">
              <Calendar className="w-6 h-6 text-slate-300 mx-auto mb-2.5" />
              <p className="text-sm font-medium text-slate-700">Nenhuma visita futura agendada.</p>
              <p className="text-xs text-slate-500 mt-1">
                Teste o chat do SDR IA para agendar uma visita automaticamente.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#EEF0F3]">
              {upcomingAppointments.map((appt) => (
                <div key={appt.id} className="py-3.5 first:pt-0 last:pb-0 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#0B1220] truncate">{appt.leadName}</p>
                    <p className="text-xs text-slate-600 mt-0.5 truncate">
                      {APPOINTMENT_TYPES[appt.type]} · {appt.sellerName || 'A definir'}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {APPOINTMENT_STATUSES[appt.status]}
                    </p>
                  </div>
                  <div className="text-right shrink-0 font-mono text-xs text-[#0B1220] tabular-nums">
                    <div className="font-semibold">
                      {appt.date === today ? 'Hoje' : formatDateShort(appt.date)}
                    </div>
                    <div className="text-slate-500 mt-0.5">{appt.time}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Recent Leads Table */}
      <section className="bg-white border border-[#E4E7EC] rounded-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E4E7EC] flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-bold text-[#0B1220]">Leads recentes</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Clique em um contato para abrir histórico e qualificação
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('inbox')}
            style={{ color: brandColor }}
            className="inline-flex items-center gap-1.5 text-xs font-semibold hover:opacity-80 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Abrir atendimento IA
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {recentLeads.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <Car className="w-6 h-6 text-slate-300 mx-auto mb-2" />
            <p className="text-sm text-slate-600">Nenhum lead cadastrado ainda.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#F6F7F8] text-left text-xs font-medium text-slate-500 border-b border-[#E4E7EC]">
                <tr>
                  <th className="py-3 px-6">Cliente</th>
                  <th className="py-3 px-4">Interesse</th>
                  <th className="py-3 px-4">Etapa</th>
                  <th className="py-3 px-4">Atendimento</th>
                  <th className="py-3 px-4">Vendedor</th>
                  <th className="py-3 px-6 text-right">Orçamento</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF0F3]">
                {recentLeads.map((lead) => {
                  const stageLabel =
                    FUNNEL_STAGES.find((s) => s.id === lead.stage)?.label || lead.stage;
                  return (
                    <tr
                      key={lead.id}
                      onClick={() => onOpenLead(lead)}
                      className="hover:bg-[#F6F7F8] transition-colors cursor-pointer"
                    >
                      <td className="py-3.5 px-6">
                        <div className="font-semibold text-[#0B1220]">{lead.name}</div>
                        <div className="text-xs font-mono text-slate-500 tabular-nums mt-0.5">
                          {lead.phone}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-slate-700">
                        <div className="font-medium text-[#0B1220]">{lead.vehicleModel || 'A definir'}</div>
                        <span className="text-xs text-slate-500 block">
                          {lead.interestType === 'novo'
                            ? 'Novo (0 km)'
                            : lead.interestType === 'seminovo'
                            ? 'Seminovo'
                            : 'Tipo indefinido'}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-slate-700 whitespace-nowrap">{stageLabel}</td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          style={lead.aiActive ? { color: brandColor } : undefined}
                          className={`text-xs font-semibold ${
                            lead.aiActive ? '' : 'text-slate-600'
                          }`}
                        >
                          {lead.aiActive ? 'IA ativa' : 'Vendedor'}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-slate-600 whitespace-nowrap">
                        {lead.sellerName || 'Na fila'}
                      </td>
                      <td className="py-3.5 px-6 text-right font-mono font-semibold text-[#0B1220] tabular-nums whitespace-nowrap">
                        {formatCurrency(lead.budget)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
