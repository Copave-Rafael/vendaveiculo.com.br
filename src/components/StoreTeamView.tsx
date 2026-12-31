import { useState } from 'react';
import { Eye, EyeOff, Pencil, Plus, ShieldCheck, Trash2, Users, X } from 'lucide-react';
import {
  isMasterAdminEmail,
  isValidAccessEmail,
  MEMBER_ROLE_LABELS,
  normalizeAccessEmail,
  type MemberRole,
  type Seller,
  type SellerSpecialty,
} from '../types/crm';

interface StoreTeamViewProps {
  dealershipName: string;
  brandColor?: string;
  sellers: Seller[];
  sellersCanViewAllLeads: boolean;
  canManageAllRoles: boolean;
  onToggleLeadVisibility: (enabled: boolean) => Promise<void>;
  onAddSeller: (data: {
    name: string;
    email: string;
    memberRole: MemberRole;
    phone: string;
    specialty: SellerSpecialty;
    workHours: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  onUpdateSeller: (
    sellerId: string,
    data: {
      name: string;
      email: string;
      memberRole: MemberRole;
      phone: string;
      specialty: SellerSpecialty;
      workHours: string;
    }
  ) => Promise<{ ok: boolean; error?: string }>;
  onToggleSeller: (sellerId: string, active: boolean) => Promise<void>;
  onDeleteSeller: (sellerId: string) => Promise<void>;
}

const SPECIALTY_LABELS: Record<SellerSpecialty, string> = {
  novo: 'Novos',
  seminovo: 'Seminovos',
  ambos: 'Novos e Seminovos',
};

export function StoreTeamView({
  dealershipName,
  brandColor = '#047857',
  sellers,
  sellersCanViewAllLeads,
  canManageAllRoles,
  onToggleLeadVisibility,
  onAddSeller,
  onUpdateSeller,
  onToggleSeller,
  onDeleteSeller,
}: StoreTeamViewProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [memberRole, setMemberRole] = useState<MemberRole>('vendedor');
  const [phone, setPhone] = useState('');
  const [specialty, setSpecialty] = useState<SellerSpecialty>('ambos');
  const [workHours, setWorkHours] = useState('Seg–Sex 9h–18h');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [togglingVisibility, setTogglingVisibility] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setEmail('');
    setMemberRole('vendedor');
    setPhone('');
    setSpecialty('ambos');
    setWorkHours('Seg–Sex 9h–18h');
    setError('');
  };

  const startEdit = (seller: Seller) => {
    setEditingId(seller.id);
    setName(seller.name);
    setEmail(seller.email || '');
    setMemberRole(seller.memberRole || 'vendedor');
    setPhone(seller.phone || '');
    setSpecialty(seller.specialty || 'ambos');
    setWorkHours(seller.workHours || 'Seg–Sex 9h–18h');
    setError('');
    setConfirmDeleteId(null);
  };

  const handleToggleVisibility = async () => {
    setTogglingVisibility(true);
    try {
      await onToggleLeadVisibility(!sellersCanViewAllLeads);
    } finally {
      setTogglingVisibility(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const cleanName = name.trim();
    const cleanEmail = normalizeAccessEmail(email);

    if (!cleanName) {
      setError('Informe o nome do vendedor.');
      return;
    }
    if (!cleanEmail || !isValidAccessEmail(cleanEmail)) {
      setError('Informe o e-mail Google válido que o vendedor usará para entrar.');
      return;
    }
    if (isMasterAdminEmail(cleanEmail)) {
      setError('Este e-mail já pertence à administração geral do sistema.');
      return;
    }
    if (sellers.some((s) => s.id !== editingId && normalizeAccessEmail(s.email) === cleanEmail)) {
      setError('Já existe um colaborador cadastrado com este e-mail nesta loja.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        name: cleanName.slice(0, 100),
        email: cleanEmail.slice(0, 200),
        memberRole: canManageAllRoles ? memberRole : 'vendedor',
        phone: phone.trim().slice(0, 30),
        specialty,
        workHours: workHours.trim().slice(0, 100),
      };
      const result = editingId
        ? await onUpdateSeller(editingId, payload)
        : await onAddSeller(payload);
      if (result.ok) {
        resetForm();
      } else {
        setError(result.error || 'Não foi possível salvar os dados no banco.');
      }
    } finally {
      setSaving(false);
    }
  };

  const canModifyMember = (seller: Seller): boolean => {
    const role = seller.memberRole || 'vendedor';
    return canManageAllRoles || role === 'vendedor';
  };

  return (
    <div className="space-y-6">
      {/* Visibility toggle card */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1 max-w-2xl">
          <div className="flex items-center gap-2 text-slate-900">
            {sellersCanViewAllLeads ? (
              <Eye className="w-4 h-4 text-emerald-700 shrink-0" />
            ) : (
              <EyeOff className="w-4 h-4 text-amber-700 shrink-0" />
            )}
            <h2 className="text-sm sm:text-base font-semibold">
              Visibilidade de leads para vendedores
            </h2>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            {sellersCanViewAllLeads
              ? 'Ativado: todos os vendedores enxergam todos os leads e agendamentos de ' + dealershipName + '. Ideal para cobertura de plantão e equipe colaborativa.'
              : 'Desativado: cada vendedor enxerga apenas os leads e agendamentos atribuídos ao próprio nome. Gerente e administração geral continuam vendo tudo.'}
          </p>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={sellersCanViewAllLeads}
          disabled={togglingVisibility}
          onClick={() => void handleToggleVisibility()}
          style={sellersCanViewAllLeads ? { backgroundColor: brandColor } : undefined}
          className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60 ${
            sellersCanViewAllLeads
              ? 'text-white hover:opacity-95'
              : 'bg-slate-200 text-slate-800 hover:bg-slate-300'
          }`}
        >
          {togglingVisibility
            ? 'Salvando...'
            : sellersCanViewAllLeads
              ? 'Ver todos os leads: Ligado'
              : 'Ver todos os leads: Desligado'}
        </button>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Team list */}
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-slate-600" />
              <h3 className="text-sm font-semibold text-slate-900">
                Equipe cadastrada ({sellers.length})
              </h3>
            </div>
            <span className="text-xs text-slate-500 truncate">{dealershipName}</span>
          </div>

          {sellers.length === 0 ? (
            <div className="p-10 text-center">
              <p className="text-sm font-medium text-slate-700">Nenhum colaborador cadastrado ainda</p>
              <p className="text-xs text-slate-500 mt-1">
                Cadastre um vendedor ao lado usando o e-mail Google dele para liberar o acesso à loja.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {sellers.map((s) => {
                const role = s.memberRole || 'vendedor';
                const editable = canModifyMember(s);
                const confirming = confirmDeleteId === s.id;
                return (
                  <div
                    key={s.id}
                    className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="font-display text-sm font-bold text-[#0B1220] truncate">
                          {s.name}
                        </span>
                        <span className="text-xs text-slate-500">
                          · {MEMBER_ROLE_LABELS[role]}
                        </span>
                        {!s.active && (
                          <span className="text-xs font-medium text-amber-700">
                            · Acesso pausado
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-600 mt-1 truncate">
                        {s.email || 'Sem e-mail de acesso configurado'}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {SPECIALTY_LABELS[s.specialty]} · {s.workHours || 'Horário comercial'}
                        {s.phone ? ` · ${s.phone}` : ''}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {editable ? (
                        <>
                          <button
                            type="button"
                            onClick={() => startEdit(s)}
                            title="Editar dados"
                            aria-label={`Editar ${s.name}`}
                            className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border cursor-pointer ${
                              editingId === s.id
                                ? 'border-slate-900 bg-slate-900 text-white'
                                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            Editar
                          </button>

                          <button
                            type="button"
                            onClick={() => void onToggleSeller(s.id, !s.active)}
                            className={`px-3 py-1.5 text-xs font-medium rounded-lg border cursor-pointer ${
                              s.active
                                ? 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                                : 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                            }`}
                          >
                            {s.active ? 'Pausar acesso' : 'Reativar'}
                          </button>

                          {confirming ? (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={async () => {
                                  setConfirmDeleteId(null);
                                  if (editingId === s.id) resetForm();
                                  await onDeleteSeller(s.id);
                                }}
                                className="px-2.5 py-1.5 text-xs font-medium text-white bg-red-600 rounded-lg hover:bg-red-700 cursor-pointer"
                              >
                                Confirmar
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-2.5 py-1.5 text-xs font-medium text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
                              >
                                Cancelar
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(s.id)}
                              title="Remover colaborador"
                              className="p-1.5 text-slate-400 hover:text-red-600 rounded cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                          <ShieldCheck className="w-3.5 h-3.5" />
                          Gerido pelo admin geral
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Add / Edit Member Form */}
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className={`lg:col-span-5 bg-white rounded-xl p-6 space-y-4 border ${
            editingId ? 'border-slate-900' : 'border-slate-200'
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                {editingId
                  ? 'Editar colaborador'
                  : canManageAllRoles
                    ? 'Cadastrar membro da equipe'
                    : 'Cadastrar novo vendedor'}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                {editingId
                  ? 'Altere os dados desejados e clique em salvar. Se trocar o e-mail, o acesso anterior é substituído automaticamente.'
                  : (
                    <>
                      {canManageAllRoles
                        ? 'Cadastre vendedores, gerentes ou coordenadores usando o e-mail Google de acesso vinculado a '
                        : 'O vendedor entrará com a própria conta Google usando o e-mail informado abaixo e verá somente os dados de '}
                      <span className="font-medium text-slate-700">{dealershipName}</span>.
                    </>
                  )}
              </p>
            </div>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                title="Cancelar edição"
                className="p-1 text-slate-400 hover:text-slate-900 rounded cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {error && (
            <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {error}
            </p>
          )}

          <div className={canManageAllRoles ? 'grid grid-cols-1 sm:grid-cols-2 gap-3' : ''}>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Nome completo *</label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex.: Ana Paula Souza"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>

            {canManageAllRoles && (
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Perfil de acesso *</label>
                <select
                  value={memberRole}
                  onChange={(e) => setMemberRole(e.target.value as MemberRole)}
                  aria-label="Perfil de acesso"
                  className="w-full px-2.5 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                >
                  <option value="vendedor">Vendedor</option>
                  <option value="gerente">Gerente</option>
                  <option value="coordenador">Coordenador</option>
                </select>
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              E-mail de acesso (Google) *
            </label>
            <input
              required
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nome@gmail.com"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">WhatsApp</label>
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="(34) 99999-0000"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Especialidade</label>
              <select
                value={specialty}
                onChange={(e) => setSpecialty(e.target.value as SellerSpecialty)}
                className="w-full px-2.5 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                <option value="ambos">Novos e Seminovos</option>
                <option value="novo">Somente Novos</option>
                <option value="seminovo">Somente Seminovos</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Horário de atendimento</label>
            <input
              value={workHours}
              onChange={(e) => setWorkHours(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>

          <div className="flex items-center gap-2">
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                disabled={saving}
                className="px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer whitespace-nowrap"
              >
                Cancelar
              </button>
            )}
            <button
              type="submit"
              disabled={saving}
              style={{ backgroundColor: brandColor }}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white rounded-lg hover:opacity-95 disabled:opacity-60 cursor-pointer"
            >
              {editingId ? <Pencil className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
              {saving
                ? 'Salvando...'
                : editingId
                  ? 'Salvar alterações'
                  : canManageAllRoles
                    ? `Adicionar ${MEMBER_ROLE_LABELS[memberRole].toLowerCase()} à loja`
                    : 'Adicionar vendedor à loja'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
