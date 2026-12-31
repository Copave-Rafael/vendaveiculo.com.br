import { useState } from 'react';
import {
  ArrowRight,
  Building2,
  CalendarCheck2,
  CarFront,
  Check,
  KeyRound,
  Lock,
  Menu,
  MessageSquareText,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { BrandMark } from './BrandMark';
import { AuthModal } from './AuthModal';

interface LoginViewProps {
  brandName?: string;
  brandColor?: string;
  logoUrl?: string;
  onSignIn: () => Promise<void>;
  onEmailSignIn: (email: string, password: string) => Promise<void>;
  onEmailSignUp: (email: string, password: string) => Promise<void>;
  onPasswordReset: (email: string) => Promise<boolean>;
  errorMessage?: string;
  onClearError?: () => void;
}

const HERO_SHOWROOM_IMG = '/src/assets/images/vv_showroom_dusk_hero_1798734545122.jpg';
const CONSULTANT_IMG = '/src/assets/images/vv_dealer_consultant_1798734544732.jpg';
const DELIVERY_BAY_IMG = '/src/assets/images/vv_delivery_bay_1798734543942.jpg';

const PREVIEW_VEHICLES = [
  {
    id: 'corolla-cross',
    title: 'Corolla Cross XRE 2.0 Flex',
    year: 2026,
    condition: 'novo' as const,
    mileage: '0 km',
    transmission: 'Automático CVT',
    price: 'R$ 184.900',
    status: 'disponivel' as const,
    imageUrl: '/src/assets/images/car_suv_branco_1797880985623.jpg',
  },
  {
    id: 'civic-touring',
    title: 'Civic Touring 1.5 Turbo',
    year: 2024,
    condition: 'seminovo' as const,
    mileage: '21.400 km',
    transmission: 'Automático CVT',
    price: 'R$ 172.500',
    status: 'disponivel' as const,
    imageUrl: '/src/assets/images/car_sedan_grafite_1797880985551.jpg',
  },
  {
    id: 'amarok-v6',
    title: 'Amarok Highline V6 3.0',
    year: 2026,
    condition: 'novo' as const,
    mileage: '0 km',
    transmission: 'Automático 8m',
    price: 'R$ 298.000',
    status: 'disponivel' as const,
    imageUrl: '/src/assets/images/car_pickup_prata_1797880985747.jpg',
  },
  {
    id: 'tiguan-rline',
    title: 'Tiguan Allspace R-Line',
    year: 2024,
    condition: 'seminovo' as const,
    mileage: '16.200 km',
    transmission: 'Automático DSG',
    price: 'R$ 249.900',
    status: 'reservado' as const,
    imageUrl: '/src/assets/images/car_suv_preto_1797880986275.jpg',
  },
];

const AI_SCENARIOS = [
  {
    id: 'madrugada',
    label: 'SUV com troca · 22h18',
    storeName: 'Horizonte Motors',
    aiName: 'Lia',
    customerName: 'Fernanda Albuquerque',
    source: 'Instagram Ads',
    messages: [
      {
        sender: 'customer' as const,
        time: '22:18',
        text: 'Boa noite! Vi o Corolla Cross branco anunciado. Ele está disponível mesmo? Tenho um HB20 2020 para troca.',
      },
      {
        sender: 'ai' as const,
        time: '22:18',
        text: 'Boa noite, Fernanda! Sim, temos o Corolla Cross XRE 2.0 Flex 2026 (0 km, Branco Pérola) disponível por R$ 184.900. Seu HB20 2020 entra para avaliação com nossa equipe. Prefere agendar uma visita no sábado pela manhã?',
      },
      {
        sender: 'customer' as const,
        time: '22:19',
        text: 'Sábado às 10h fica ótimo. Penso em dar o HB20 de entrada e financiar o saldo.',
      },
      {
        sender: 'ai' as const,
        time: '22:19',
        text: 'Combinado! Já registrei sua pré-visita de sábado às 10h e o interesse em avaliação do HB20 2020. Marcos Oliveira, da equipe comercial, vai confirmar com você.',
      },
    ],
    extracted: {
      interest: 'Novo (0 km)',
      vehicle: 'Corolla Cross XRE 2.0 Flex',
      budget: 'R$ 184.900',
      payment: 'Entrada + Financiamento',
      tradeIn: 'HB20 2020',
      stage: 'Visita Agendada',
      seller: 'Marcos Oliveira (roleta)',
    },
  },
  {
    id: 'avista',
    label: 'Seminovo à vista · 14h40',
    storeName: 'Prime Seminovos',
    aiName: 'Bia',
    customerName: 'Eduardo Mendes',
    source: 'WhatsApp Direto',
    messages: [
      {
        sender: 'customer' as const,
        time: '14:40',
        text: 'Oi, quero um sedã ou SUV automático até R$ 180 mil. O Civic Touring cinza tem laudo aprovado?',
      },
      {
        sender: 'ai' as const,
        time: '14:40',
        text: 'Oi, Eduardo! Temos o Civic Touring 1.5 Turbo 2024 (21.400 km, Cinza Grafite) por R$ 172.500 — único dono, revisões em dia e laudo aprovado. Você pensa em pagamento à vista, financiamento ou troca?',
      },
      {
        sender: 'customer' as const,
        time: '14:41',
        text: 'À vista, se eu gostar no test-drive. Consigo passar hoje às 15h?',
      },
      {
        sender: 'ai' as const,
        time: '14:41',
        text: 'Perfeito! Separei o pedido de test-drive para hoje às 15h com Camila Ferreira, da equipe comercial, que assume seu atendimento agora para confirmar.',
      },
    ],
    extracted: {
      interest: 'Seminovo',
      vehicle: 'Civic Touring 1.5 Turbo',
      budget: 'Até R$ 180.000',
      payment: 'À vista',
      tradeIn: 'Sem troca',
      stage: 'Visita Agendada',
      seller: 'Camila Ferreira (roleta)',
    },
  },
];

const KANBAN_PREVIEW_COLUMNS = [
  {
    title: 'Novo Lead',
    count: 4,
    cards: [
      { name: 'Patrícia Lima', vehicle: 'SUV automático', meta: 'Instagram Ads · 12 min', seller: 'Na fila' },
      { name: 'Lucas Andrade', vehicle: 'Pickup diesel', meta: 'Site da loja · 28 min', seller: 'Na fila' },
    ],
  },
  {
    title: 'Atendimento IA',
    count: 3,
    cards: [
      { name: 'Fernanda Albuquerque', vehicle: 'Corolla Cross XRE', meta: 'Troca: HB20 2020', seller: 'IA Lia' },
      { name: 'Rafael Moura', vehicle: 'Nivus Highline', meta: 'Financiamento 48x', seller: 'IA Lia' },
    ],
  },
  {
    title: 'Qualificado',
    count: 5,
    cards: [
      { name: 'Juliana Costa', vehicle: 'Nivus Highline 2023', meta: 'Troca: Onix 2019', seller: 'Rodrigo S.' },
    ],
  },
  {
    title: 'Visita Agendada',
    count: 2,
    cards: [
      { name: 'Eduardo Mendes', vehicle: 'Civic Touring 2024', meta: 'Hoje · 15:00 · Test-drive', seller: 'Camila F.' },
    ],
  },
  {
    title: 'Em Negociação',
    count: 2,
    cards: [
      { name: 'André Nogueira', vehicle: 'Amarok Highline V6', meta: 'Avaliação S10 2021', seller: 'Marcos O.' },
    ],
  },
];

const WHITELABEL_DEMO_STORES = [
  {
    id: 'horizonte',
    name: 'Horizonte Motors',
    city: 'Novos e Seminovos',
    accent: '#1D4ED8',
    aiName: 'Lia',
    tone: 'Consultivo',
    sellers: 8,
    vehicles: 42,
    leads: 18,
  },
  {
    id: 'prime',
    name: 'Prime Seminovos',
    city: 'Seleção Premium',
    accent: '#047857',
    aiName: 'Bia',
    tone: 'Direto',
    sellers: 5,
    vehicles: 29,
    leads: 12,
  },
];

const PAIN_POINTS = [
  {
    number: '01',
    title: 'Lead esfria fora do horário comercial',
    description:
      'Boa parte das mensagens de anúncios chega à noite, no almoço ou no domingo. Quando a loja só responde no dia seguinte, quem busca o veículo já conversou com duas concorrentes.',
  },
  {
    number: '02',
    title: 'Atendimento solto no celular de cada integrante',
    description:
      'Sem um funil central, a gerência não enxerga quem está esperando retorno, quais propostas travaram ou quantas visitas realmente estão marcadas para a semana.',
  },
  {
    number: '03',
    title: 'Carro já reservado ou vendido sendo oferecido',
    description:
      'Planilhas desatualizadas geram constrangimento com quem entra em contato e perda de credibilidade logo no primeiro retorno. O atendimento precisa consultar o estoque real.',
  },
  {
    number: '04',
    title: 'Distribuição desigual na equipe',
    description:
      'Sem roleta e controle de permissões, alguns contatos se concentram em poucas pessoas enquanto novos leads aguardam sem responsável. Cada loja precisa de regras claras.',
  },
];

const TRUST_ITEMS = [
  {
    icon: KeyRound,
    title: 'Acesso por Google ou e-mail',
    description: 'Entre com Google ou crie senha com qualquer e-mail corporativo. Zero senhas salvas no banco da loja — validação com confirmação obrigatória.',
  },
  {
    icon: Lock,
    title: 'Isolamento real entre lojas',
    description: 'Cada concessionária opera em ambiente separado. Cada equipe enxerga apenas os registros da própria loja.',
  },
  {
    icon: Users,
    title: 'Permissões por função',
    description: 'Níveis claros de administração, coordenação, gerência e atendimento comercial, com pausa ou reativação de acesso em um clique.',
  },
  {
    icon: ShieldCheck,
    title: 'IA treinada nas regras da loja',
    description: 'Você define tom de voz, perguntas de qualificação e limites comerciais. A IA nunca inventa descontos nem aprova crédito.',
  },
];

function ImageWithFallback({
  src,
  alt,
  className,
  fallbackTitle,
}: {
  src: string;
  alt: string;
  className: string;
  fallbackTitle: string;
}) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`${className} bg-[#10171D] flex flex-col items-center justify-center gap-2 text-slate-400 p-6 text-center`}
        role="img"
        aria-label={alt}
      >
        <CarFront className="w-8 h-8 text-emerald-500/70" />
        <span className="text-xs font-medium text-slate-300">{fallbackTitle}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

export function LoginView({
  brandName = 'Venda Veículo',
  logoUrl,
  onSignIn,
  onEmailSignIn,
  onEmailSignUp,
  onPasswordReset,
  errorMessage,
  onClearError,
}: LoginViewProps) {
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [scenarioId, setScenarioId] = useState<'madrugada' | 'avista'>('madrugada');
  const [stockFilter, setStockFilter] = useState<'todos' | 'novo' | 'seminovo'>('todos');
  const [demoStoreId, setDemoStoreId] = useState<'horizonte' | 'prime'>('horizonte');
  const [sellersSeeAll, setSellersSeeAll] = useState(false);

  const activeScenario = AI_SCENARIOS.find((s) => s.id === scenarioId) || AI_SCENARIOS[0];
  const filteredVehicles =
    stockFilter === 'todos'
      ? PREVIEW_VEHICLES
      : PREVIEW_VEHICLES.filter((v) => v.condition === stockFilter);
  const activeDemoStore =
    WHITELABEL_DEMO_STORES.find((s) => s.id === demoStoreId) || WHITELABEL_DEMO_STORES[0];

  const openAuthModal = () => {
    onClearError?.();
    setAuthModalOpen(true);
  };

  return (
    <div className="min-h-screen bg-[#F6F8F7] text-[#090E12] flex flex-col">
      {/* Sticky Top Bar — Strict 3-zone contract */}
      <header className="sticky top-0 z-40 h-16 bg-[#090E12]/90 backdrop-blur-md border-b border-white/[0.08]">
        <div className="max-w-[1280px] mx-auto h-full px-5 sm:px-8 flex items-center justify-between gap-8">
          {/* Zone 1: Brand mark & single-line wordmark */}
          <a
            href="#topo"
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0 text-white"
          >
            <BrandMark
              name={brandName}
              logoUrl={logoUrl}
              size="sm"
              variant="emblem"
              surface="dark"
            />
            <span className="font-display text-[17px] font-bold tracking-tight whitespace-nowrap shrink-0">
              {brandName}
            </span>
          </a>

          {/* Zone 2: 4 concise single-line nav links */}
          <nav
            aria-label="Navegação principal"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-300"
          >
            <a
              href="#diagnostico"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Diagnóstico
            </a>
            <a
              href="#plataforma"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Plataforma
            </a>
            <a
              href="#estoque"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Estoque
            </a>
            <a
              href="#seguranca"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Segurança
            </a>
          </nav>

          {/* Zone 3: 1 primary action (+ compact mobile menu trigger) */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={openAuthModal}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-[#090E12] bg-[#34D399] rounded-lg hover:bg-[#6EE7B7] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>Entrar</span>
              <ArrowRight className="w-4 h-4 hidden sm:block shrink-0" />
            </button>
            <button
              type="button"
              onClick={() => setMobileNavOpen((prev) => !prev)}
              aria-label={mobileNavOpen ? 'Fechar menu' : 'Abrir menu'}
              className="md:hidden p-2 text-slate-300 hover:text-white rounded-lg cursor-pointer"
            >
              {mobileNavOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Compact mobile navigation drawer */}
        {mobileNavOpen && (
          <nav
            aria-label="Menu móvel"
            className="md:hidden bg-[#090E12] border-b border-white/10 px-5 py-4 flex flex-col gap-3 text-sm font-medium text-slate-200"
          >
            <a
              href="#diagnostico"
              onClick={() => setMobileNavOpen(false)}
              className="py-1.5 hover:text-white"
            >
              Diagnóstico
            </a>
            <a
              href="#plataforma"
              onClick={() => setMobileNavOpen(false)}
              className="py-1.5 hover:text-white"
            >
              Plataforma
            </a>
            <a
              href="#estoque"
              onClick={() => setMobileNavOpen(false)}
              className="py-1.5 hover:text-white"
            >
              Estoque
            </a>
            <a
              href="#seguranca"
              onClick={() => setMobileNavOpen(false)}
              className="py-1.5 hover:text-white"
            >
              Segurança
            </a>
          </nav>
        )}
      </header>

      <main className="flex-1">
        {/* SECTION 1 — Hero (Carbon Obsidian + Dusk Dealership Photography) */}
        <section
          id="topo"
          className="relative bg-[#090E12] text-white overflow-hidden border-b border-white/[0.08]"
        >
          <div className="absolute inset-0">
            <ImageWithFallback
              src={HERO_SHOWROOM_IMG}
              alt="Concessionária contemporânea ao entardecer com SUV branco e sedã grafite"
              fallbackTitle="Showroom Venda Veículo"
              className="w-full h-full object-cover object-center opacity-70"
            />
            <div className="absolute inset-0 vv-grid-bg opacity-60" />
            <div className="absolute inset-0 bg-gradient-to-r from-[#090E12] via-[#090E12]/82 to-[#090E12]/38" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#090E12] via-transparent to-[#090E12]/45" />
          </div>

          <div className="relative z-10 max-w-[1280px] mx-auto px-5 sm:px-8 pt-16 pb-16 sm:pt-24 sm:pb-24 lg:pt-28 lg:pb-28">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-end">
              {/* Primary Hero Message */}
              <div className="lg:col-span-7 space-y-6">
                <p className="text-sm font-medium text-[#34D399] tracking-[0.01em]">
                  CRM comercial e SDR de IA para lojas de veículos
                </p>

                <h1 className="font-display text-[clamp(2.35rem,4.7vw,4.1rem)] font-bold leading-[1.04] tracking-[-0.03em] text-white [text-wrap:balance]">
                  Sua concessionária responde em segundos. Inclusive fora do expediente.
                </h1>

                <p className="text-base sm:text-lg text-slate-300 leading-relaxed max-w-[58ch]">
                  Um único painel para atender com IA usando o estoque real da loja, organizar cada oportunidade no funil Kanban, agendar visitas e controlar a equipe por permissão.
                </p>

                {errorMessage && (
                  <div
                    role="alert"
                    className="max-w-lg p-3.5 rounded-xl border border-red-400/40 bg-red-950/60 text-sm text-red-100 leading-relaxed"
                  >
                    {errorMessage}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-4 pt-2">
                  <button
                    type="button"
                    onClick={openAuthModal}
                    className="inline-flex items-center justify-center gap-2.5 px-6 py-3.5 text-sm sm:text-[15px] font-semibold text-[#090E12] bg-[#34D399] rounded-xl hover:bg-[#6EE7B7] active:scale-[0.99] transition-[background-color,transform] duration-150 cursor-pointer whitespace-nowrap"
                  >
                    <span>Acessar o painel</span>
                    <ArrowRight className="w-4 h-4 shrink-0" />
                  </button>

                  <a
                    href="#plataforma"
                    className="inline-flex items-center justify-center gap-2 px-5 py-3.5 text-sm sm:text-[15px] font-medium text-white border border-white/20 rounded-xl hover:bg-white/10 transition-colors whitespace-nowrap"
                  >
                    Ver telas da plataforma
                  </a>
                </div>

                {/* Unboxed quiet trust metadata */}
                <div className="pt-4 flex flex-wrap items-center gap-x-3 gap-y-2 text-xs sm:text-sm text-slate-300">
                  <span className="inline-flex items-center gap-1.5">
                    <Check className="w-4 h-4 text-[#34D399]" />
                    Atendimento IA 24h
                  </span>
                  <span aria-hidden="true" className="text-slate-600">
                    ·
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Check className="w-4 h-4 text-[#34D399]" />
                    Acesso por Google ou e-mail
                  </span>
                  <span aria-hidden="true" className="text-slate-600">
                    ·
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Check className="w-4 h-4 text-[#34D399]" />
                    Multi-loja white-label
                  </span>
                </div>
              </div>

              {/* Anchored live-style compact handoff card over showroom */}
              <div className="lg:col-span-5 lg:justify-self-end w-full max-w-md">
                <div className="bg-[#0E151B]/90 backdrop-blur-md border border-white/[0.14] rounded-2xl p-5 shadow-2xl shadow-black/40 space-y-4">
                  <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/10">
                    <div className="flex items-center gap-2 text-sm font-semibold text-white">
                      <MessageSquareText className="w-4 h-4 text-[#34D399]" />
                      <span>Exemplo de qualificação</span>
                    </div>
                    <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                      22:18
                    </span>
                  </div>

                  <div className="space-y-3 text-sm leading-relaxed">
                    <div className="bg-white/[0.06] text-slate-200 rounded-xl rounded-tl-sm px-3.5 py-2.5">
                      Tem SUV automático até R$ 190 mil? Tenho um HB20 2020 na troca.
                    </div>
                    <div className="bg-[#047857] text-white rounded-xl rounded-tr-sm px-3.5 py-2.5 ml-6">
                      Temos o Corolla Cross XRE 0 km disponível por R$ 184.900. Quer agendar visita para avaliarmos seu HB20?
                    </div>
                  </div>

                  <div className="pt-3 border-t border-white/10 flex items-center justify-between gap-2 text-xs text-slate-300 font-mono tabular-nums">
                    <span>Etapa: Visita Agendada</span>
                    <span className="text-[#34D399]">Roleta · Equipe</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 2 — Diagnosis & Showroom Human Trust */}
        <section
          id="diagnostico"
          className="bg-white border-b border-[#E2E7E5]"
        >
          <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-20 sm:py-24 space-y-16">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-stretch">
              <div className="lg:col-span-7 flex flex-col justify-center space-y-6">
                <p className="text-sm font-semibold text-[#047857]">
                  O diagnóstico comercial
                </p>
                <h2 className="font-display text-[clamp(2rem,3.6vw,3.1rem)] font-bold leading-[1.08] tracking-[-0.025em] text-[#090E12] [text-wrap:balance]">
                  Você não perde venda por falta de anúncio. Perde no tempo entre a mensagem e a resposta.
                </h2>
                <p className="text-base text-slate-600 leading-relaxed max-w-[60ch]">
                  Na venda de veículos, velocidade constrói confiança. Estudos da Harvard Business Review com 2,24 milhões de contatos comerciais mostram que responder dentro da primeira hora gera até sete vezes mais chance de qualificar cada oportunidade.
                </p>

                <div className="pt-4 grid grid-cols-2 sm:grid-cols-3 gap-6 border-t border-[#E2E7E5]">
                  <div>
                    <p className="font-mono text-2xl sm:text-3xl font-semibold text-[#090E12] tabular-nums">
                      7x
                    </p>
                    <p className="mt-1 text-xs sm:text-sm text-slate-600 leading-snug">
                      mais chance de qualificar ao responder na 1ª hora (HBR)
                    </p>
                  </div>
                  <div>
                    <p className="font-mono text-2xl sm:text-3xl font-semibold text-[#090E12] tabular-nums">
                      24/7
                    </p>
                    <p className="mt-1 text-xs sm:text-sm text-slate-600 leading-snug">
                      triagem pronta para noites, feriados e fins de semana
                    </p>
                  </div>
                  <div className="col-span-2 sm:col-span-1">
                    <p className="font-mono text-2xl sm:text-3xl font-semibold text-[#047857] tabular-nums">
                      100%
                    </p>
                    <p className="mt-1 text-xs sm:text-sm text-slate-600 leading-snug">
                      das sugestões da IA restritas ao estoque disponível
                    </p>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-5 flex flex-col">
                <div className="rounded-2xl overflow-hidden border border-[#E2E7E5] bg-[#F6F8F7] h-full min-h-[340px]">
                  <ImageWithFallback
                    src={CONSULTANT_IMG}
                    alt="Integrante da gestão comercial de concessionária moderna usando smartphone no showroom"
                    fallbackTitle="Equipe Comercial Conectada"
                    className="w-full h-full object-cover object-top"
                  />
                </div>
                <p className="mt-3 text-xs text-slate-500">
                  A IA faz a triagem inicial; a equipe recebe o contato pronto para fechar negócio no showroom.
                </p>
              </div>
            </div>

            {/* Numbered editorial bottlenecks — clean hairline divisions, zero card-in-card */}
            <div className="pt-12 border-t border-[#E2E7E5] grid grid-cols-1 lg:grid-cols-12 gap-10">
              <div className="lg:col-span-4 space-y-3">
                <h3 className="font-display text-2xl sm:text-3xl font-bold text-[#090E12] leading-tight [text-wrap:balance]">
                  Quatro gargalos que custam vendas toda semana.
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  O Venda Veículo foi desenhado exatamente para resolver o dia a dia de lojas de novos e seminovos sem complicar a rotina comercial.
                </p>
              </div>

              <div className="lg:col-span-8 divide-y divide-[#E2E7E5]">
                {PAIN_POINTS.map((item) => (
                  <div
                    key={item.number}
                    className="py-5 first:pt-0 last:pb-0 grid grid-cols-12 gap-4 items-baseline"
                  >
                    <span className="col-span-2 sm:col-span-1 font-mono text-sm font-semibold text-[#047857] tabular-nums">
                      {item.number}
                    </span>
                    <div className="col-span-10 sm:col-span-11 space-y-1.5">
                      <h4 className="font-display text-lg font-semibold text-[#090E12]">
                        {item.title}
                      </h4>
                      <p className="text-sm sm:text-[15px] text-slate-600 leading-relaxed max-w-[65ch]">
                        {item.description}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 3 — Product Screens Showcase (Real MVP Features Only) */}
        <section id="plataforma" className="bg-[#F6F8F7] border-b border-[#E2E7E5]">
          <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-20 sm:py-24 space-y-24">
            {/* Showcase 01: Interactive AI SDR Conversation */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
              <div className="lg:col-span-5 space-y-5">
                <p className="font-mono text-xs font-semibold text-[#047857] tabular-nums">
                  01 · Atendimento com IA
                </p>
                <h2 className="font-display text-[clamp(1.85rem,3vw,2.5rem)] font-bold text-[#090E12] leading-[1.1] [text-wrap:balance]">
                  Qualifica cada contato e prepara a agenda antes mesmo da loja abrir.
                </h2>
                <p className="text-[15px] text-slate-600 leading-relaxed">
                  Configure o nome, o tom de voz, as perguntas de qualificação e as regras da concessionária. A IA entende se a pessoa busca novo ou seminovo, pergunta sobre troca e pagamento, consulta somente carros disponíveis e sugere a etapa certa no funil.
                </p>

                <div className="pt-2 space-y-2.5 text-sm text-slate-700">
                  <div className="flex items-start gap-2.5">
                    <Check className="w-4 h-4 text-[#047857] shrink-0 mt-1" />
                    <span>Resumo automático do lead pronto para a equipe assumir</span>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <Check className="w-4 h-4 text-[#047857] shrink-0 mt-1" />
                    <span>Transferência humana clara quando há interesse em avançar</span>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <Check className="w-4 h-4 text-[#047857] shrink-0 mt-1" />
                    <span>Simulador integrado para testar a IA com o estoque real da loja</span>
                  </div>
                </div>

                {/* Interactive scenario selector */}
                <div className="pt-3">
                  <p className="text-xs font-medium text-slate-500 mb-2">
                    Testar cenário de atendimento
                  </p>
                  <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-white border border-[#E2E7E5] rounded-xl">
                    {AI_SCENARIOS.map((sc) => {
                      const active = sc.id === scenarioId;
                      return (
                        <button
                          key={sc.id}
                          type="button"
                          onClick={() => setScenarioId(sc.id as 'madrugada' | 'avista')}
                          className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                            active
                              ? 'bg-[#090E12] text-white'
                              : 'text-slate-600 hover:text-[#090E12] hover:bg-slate-100'
                          }`}
                        >
                          {sc.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Dark realistic CRM chat screen mockup */}
              <div className="lg:col-span-7">
                <div className="bg-[#090E12] rounded-2xl border border-[#1E2832] overflow-hidden shadow-xl shadow-slate-900/10">
                  {/* Mock window top bar */}
                  <div className="px-5 py-3.5 bg-[#0E151B] border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-3 min-w-0">
                      <BrandMark
                        name={activeScenario.storeName}
                        brandColor="#047857"
                        size="sm"
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-white truncate">
                          {activeScenario.customerName}
                        </p>
                        <p className="text-xs text-slate-400 truncate">
                          {activeScenario.storeName} · {activeScenario.source}
                        </p>
                      </div>
                    </div>
                    <span className="font-mono text-xs text-[#34D399] whitespace-nowrap">
                      SDR {activeScenario.aiName}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 xl:grid-cols-12">
                    {/* Conversation stream */}
                    <div className="xl:col-span-7 p-5 space-y-3.5 border-b xl:border-b-0 xl:border-r border-white/[0.08]">
                      {activeScenario.messages.map((msg, idx) => (
                        <div
                          key={idx}
                          className={`flex flex-col ${
                            msg.sender === 'ai' ? 'items-end' : 'items-start'
                          }`}
                        >
                          <div
                            className={`max-w-[92%] rounded-xl px-3.5 py-2.5 text-[13px] leading-relaxed ${
                              msg.sender === 'ai'
                                ? 'bg-[#047857] text-white rounded-tr-sm'
                                : 'bg-white/[0.07] text-slate-100 rounded-tl-sm'
                            }`}
                          >
                            {msg.text}
                          </div>
                          <span className="mt-1 font-mono text-[10px] text-slate-400 tabular-nums">
                            {msg.sender === 'ai' ? `${activeScenario.aiName} (IA)` : 'Cliente'} · {msg.time}
                          </span>
                        </div>
                      ))}
                    </div>

                    {/* Extracted lead qualification sidebar */}
                    <div className="xl:col-span-5 p-5 bg-[#0C1217] space-y-4">
                      <p className="text-xs font-semibold text-white">
                        Ficha extraída pela IA
                      </p>
                      <dl className="space-y-3 text-xs">
                        <div className="flex justify-between gap-3 border-b border-white/[0.06] pb-2">
                          <dt className="text-slate-400">Interesse</dt>
                          <dd className="text-slate-100 font-medium text-right">
                            {activeScenario.extracted.interest}
                          </dd>
                        </div>
                        <div className="flex justify-between gap-3 border-b border-white/[0.06] pb-2">
                          <dt className="text-slate-400">Veículo</dt>
                          <dd className="text-slate-100 font-medium text-right">
                            {activeScenario.extracted.vehicle}
                          </dd>
                        </div>
                        <div className="flex justify-between gap-3 border-b border-white/[0.06] pb-2">
                          <dt className="text-slate-400">Valor</dt>
                          <dd className="text-slate-100 font-mono font-medium tabular-nums text-right">
                            {activeScenario.extracted.budget}
                          </dd>
                        </div>
                        <div className="flex justify-between gap-3 border-b border-white/[0.06] pb-2">
                          <dt className="text-slate-400">Pagamento</dt>
                          <dd className="text-slate-100 font-medium text-right">
                            {activeScenario.extracted.payment}
                          </dd>
                        </div>
                        <div className="flex justify-between gap-3 border-b border-white/[0.06] pb-2">
                          <dt className="text-slate-400">Troca</dt>
                          <dd className="text-slate-100 font-medium text-right">
                            {activeScenario.extracted.tradeIn}
                          </dd>
                        </div>
                        <div className="flex justify-between gap-3 border-b border-white/[0.06] pb-2">
                          <dt className="text-slate-400">Etapa sugerida</dt>
                          <dd className="text-[#34D399] font-semibold text-right">
                            {activeScenario.extracted.stage}
                          </dd>
                        </div>
                        <div className="flex justify-between gap-3">
                          <dt className="text-slate-400">Responsável</dt>
                          <dd className="text-slate-100 font-medium text-right">
                            {activeScenario.extracted.seller}
                          </dd>
                        </div>
                      </dl>
                    </div>
                  </div>
                </div>
                <p className="mt-3 text-xs text-slate-500">
                  Tela ilustrativa baseada no simulador real e na ficha de qualificação do painel.
                </p>
              </div>
            </div>

            {/* Showcase 02: Sales Funnel Kanban Screen Preview */}
            <div className="space-y-8 pt-4 border-t border-[#E2E7E5]">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-end">
                <div className="lg:col-span-7 space-y-3">
                  <p className="font-mono text-xs font-semibold text-[#047857] tabular-nums">
                    02 · Funil de Vendas Kanban
                  </p>
                  <h2 className="font-display text-[clamp(1.85rem,3vw,2.5rem)] font-bold text-[#090E12] leading-[1.1] [text-wrap:balance]">
                    Todo lead com responsável, etapa clara e próximo passo visível.
                  </h2>
                </div>
                <p className="lg:col-span-5 text-[15px] text-slate-600 leading-relaxed">
                  Acompanhe do primeiro contato até a venda fechada ou perdida. Distribuição por roleta respeitando a especialidade de novos e seminovos de cada integrante da equipe.
                </p>
              </div>

              {/* Clean full-width Kanban UI preview */}
              <div className="bg-white border border-[#E2E7E5] rounded-2xl overflow-hidden shadow-sm">
                <div className="px-5 py-4 border-b border-[#E2E7E5] flex flex-wrap items-center justify-between gap-4 bg-[#FAFBFB]">
                  <div className="flex items-center gap-3">
                    <span className="font-display text-sm font-bold text-[#090E12]">
                      Funil comercial — Horizonte Motors
                    </span>
                    <span className="text-xs text-slate-500">Exemplo de visualização</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs font-mono tabular-nums text-slate-600">
                    <span>16 leads ativos</span>
                    <span aria-hidden="true" className="text-slate-300">·</span>
                    <span>2 visitas hoje</span>
                    <span aria-hidden="true" className="text-slate-300">·</span>
                    <span className="text-[#047857] font-semibold">Roleta ligada</span>
                  </div>
                </div>

                <div className="p-5 overflow-x-auto kanban-scroll">
                  <div className="grid grid-cols-5 gap-4 min-w-[920px]">
                    {KANBAN_PREVIEW_COLUMNS.map((col) => (
                      <div key={col.title} className="space-y-3">
                        <div className="flex items-center justify-between pb-2 border-b border-[#E2E7E5]">
                          <span className="text-xs font-semibold text-[#090E12]">
                            {col.title}
                          </span>
                          <span className="font-mono text-xs text-slate-500 tabular-nums">
                            {col.count}
                          </span>
                        </div>
                        <div className="space-y-2.5">
                          {col.cards.map((card) => (
                            <div
                              key={card.name}
                              className="p-3.5 rounded-xl bg-[#F6F8F7] border border-[#E2E7E5] space-y-2"
                            >
                              <p className="text-xs font-semibold text-[#090E12]">
                                {card.name}
                              </p>
                              <p className="text-xs text-slate-700">
                                {card.vehicle}
                              </p>
                              <div className="pt-2 border-t border-[#E2E7E5] flex items-center justify-between gap-2 text-[11px] text-slate-500">
                                <span className="truncate">{card.meta}</span>
                                <span className="font-medium text-[#047857] whitespace-nowrap shrink-0">
                                  {card.seller}
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Showcase 03: Integrated Inventory Grid */}
            <div id="estoque" className="space-y-8 pt-4 border-t border-[#E2E7E5] scroll-mt-20">
              <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
                <div className="space-y-3 max-w-2xl">
                  <p className="font-mono text-xs font-semibold text-[#047857] tabular-nums">
                    03 · Estoque Inteligente
                  </p>
                  <h2 className="font-display text-[clamp(1.85rem,3vw,2.5rem)] font-bold text-[#090E12] leading-[1.1] [text-wrap:balance]">
                    A IA só oferece o que realmente está disponível no pátio.
                  </h2>
                  <p className="text-[15px] text-slate-600 leading-relaxed">
                    Cadastre novos e seminovos com preço, km, câmbio, foto e status. Quando um veículo muda para reservado ou vendido, ele sai automaticamente das recomendações do atendimento.
                  </p>
                </div>

                {/* Working interactive filter tabs */}
                <div className="inline-flex items-center gap-1 p-1 bg-white border border-[#E2E7E5] rounded-xl self-start lg:self-auto">
                  {[
                    { id: 'todos', label: 'Todos' },
                    { id: 'novo', label: 'Novos 0 km' },
                    { id: 'seminovo', label: 'Seminovos' },
                  ].map((tab) => {
                    const active = stockFilter === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setStockFilter(tab.id as 'todos' | 'novo' | 'seminovo')}
                        className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                          active
                            ? 'bg-[#090E12] text-white'
                            : 'text-slate-600 hover:text-[#090E12] hover:bg-slate-100'
                        }`}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                {filteredVehicles.map((vehicle) => (
                  <article
                    key={vehicle.id}
                    className="bg-white border border-[#E2E7E5] rounded-2xl overflow-hidden flex flex-col"
                  >
                    <div className="aspect-[4/3] bg-slate-100 overflow-hidden">
                      <ImageWithFallback
                        src={vehicle.imageUrl}
                        alt={vehicle.title}
                        fallbackTitle={vehicle.title}
                        className="w-full h-full object-cover object-center"
                      />
                    </div>
                    <div className="p-4 flex-1 flex flex-col justify-between gap-4">
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                          <span>
                            {vehicle.condition === 'novo' ? 'Novo 0 km' : 'Seminovo'} · {vehicle.year}
                          </span>
                          <span
                            className={`font-semibold whitespace-nowrap ${
                              vehicle.status === 'disponivel'
                                ? 'text-[#047857]'
                                : 'text-amber-700'
                            }`}
                          >
                            {vehicle.status === 'disponivel' ? 'Disponível' : 'Reservado'}
                          </span>
                        </div>
                        <h3 className="font-display text-base font-bold text-[#090E12] leading-snug">
                          {vehicle.title}
                        </h3>
                        <p className="text-xs text-slate-500 font-mono tabular-nums">
                          {vehicle.mileage} · {vehicle.transmission}
                        </p>
                      </div>
                      <div className="pt-3 border-t border-[#E2E7E5] flex items-baseline justify-between gap-2">
                        <span className="font-mono text-lg font-semibold text-[#090E12] tabular-nums">
                          {vehicle.price}
                        </span>
                        <span className="text-[11px] text-slate-500">
                          {vehicle.status === 'disponivel' ? 'IA oferece' : 'IA oculta'}
                        </span>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            </div>

            {/* Showcase 04: Agenda, Team Permissions & White-Label Multi-Store */}
            <div className="pt-4 border-t border-[#E2E7E5] grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
              {/* Multi-store White-Label interactive preview */}
              <div className="lg:col-span-6 bg-white border border-[#E2E7E5] rounded-2xl p-6 sm:p-8 flex flex-col justify-between gap-6">
                <div className="space-y-3">
                  <div className="flex items-center gap-2 font-mono text-xs font-semibold text-[#047857] tabular-nums">
                    <Building2 className="w-4 h-4" />
                    <span>04 · Multi-loja White-Label</span>
                  </div>
                  <h3 className="font-display text-2xl font-bold text-[#090E12] leading-tight [text-wrap:balance]">
                    Cada concessionária entra com a própria logo, cor e IA.
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Alterne abaixo para ver como a identidade muda por loja dentro do mesmo portal de gestão, mantendo dados, equipes e canais totalmente isolados.
                  </p>
                </div>

                <div className="space-y-4">
                  <div className="inline-flex items-center gap-1 p-1 bg-[#F6F8F7] border border-[#E2E7E5] rounded-xl">
                    {WHITELABEL_DEMO_STORES.map((st) => {
                      const active = st.id === demoStoreId;
                      return (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() => setDemoStoreId(st.id as 'horizonte' | 'prime')}
                          className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                            active
                              ? 'bg-white text-[#090E12] shadow-sm'
                              : 'text-slate-600 hover:text-[#090E12]'
                          }`}
                        >
                          {st.name}
                        </button>
                      );
                    })}
                  </div>

                  {/* Mini store preview */}
                  <div className="rounded-xl border border-[#E2E7E5] overflow-hidden">
                    <div
                      style={{ backgroundColor: activeDemoStore.accent }}
                      className="px-4 py-3 text-white flex items-center justify-between gap-3 transition-colors duration-200"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <BrandMark
                          name={activeDemoStore.name}
                          brandColor="rgba(255,255,255,0.22)"
                          size="sm"
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-bold truncate">{activeDemoStore.name}</p>
                          <p className="text-[11px] text-white/85 truncate">
                            {activeDemoStore.city}
                          </p>
                        </div>
                      </div>
                      <span className="font-mono text-xs text-white/90 whitespace-nowrap">
                        IA {activeDemoStore.aiName} · {activeDemoStore.tone}
                      </span>
                    </div>
                    <div className="p-4 bg-[#FAFBFB] grid grid-cols-3 gap-4 text-center">
                      <div>
                        <p className="font-mono text-lg font-semibold text-[#090E12] tabular-nums">
                          {activeDemoStore.sellers}
                        </p>
                        <p className="text-xs text-slate-500">Equipe</p>
                      </div>
                      <div>
                        <p className="font-mono text-lg font-semibold text-[#090E12] tabular-nums">
                          {activeDemoStore.vehicles}
                        </p>
                        <p className="text-xs text-slate-500">Veículos</p>
                      </div>
                      <div>
                        <p className="font-mono text-lg font-semibold text-[#090E12] tabular-nums">
                          {activeDemoStore.leads}
                        </p>
                        <p className="text-xs text-slate-500">Leads ativos</p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Agenda & Team Visibility Control preview */}
              <div className="lg:col-span-6 bg-white border border-[#E2E7E5] rounded-2xl p-6 sm:p-8 flex flex-col justify-between gap-6">
                <div className="space-y-3">
                  <div className="flex items-center gap-2 font-mono text-xs font-semibold text-[#047857] tabular-nums">
                    <CalendarCheck2 className="w-4 h-4" />
                    <span>05 · Agenda e Controle da Equipe</span>
                  </div>
                  <h3 className="font-display text-2xl font-bold text-[#090E12] leading-tight [text-wrap:balance]">
                    Test-drives organizados e visibilidade sob medida para a gestão.
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Acompanhe visitas, avaliações de troca e reuniões em agenda única. Defina se a equipe comercial vê toda a carteira da loja ou apenas os próprios contatos.
                  </p>
                </div>

                <div className="space-y-4">
                  {/* Upcoming appointments sample */}
                  <div className="divide-y divide-[#E2E7E5] border border-[#E2E7E5] rounded-xl bg-[#FAFBFB]">
                    <div className="px-4 py-3 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#090E12] truncate">
                          Test-drive · Civic Touring 2024
                        </p>
                        <p className="text-xs text-slate-500 truncate">
                          Eduardo Mendes · Camila Ferreira
                        </p>
                      </div>
                      <span className="font-mono text-xs text-[#047857] font-semibold whitespace-nowrap tabular-nums">
                        Hoje 15:00
                      </span>
                    </div>
                    <div className="px-4 py-3 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#090E12] truncate">
                          Avaliação de troca · Onix LT 2019
                        </p>
                        <p className="text-xs text-slate-500 truncate">
                          Juliana Costa · Rodrigo Santos
                        </p>
                      </div>
                      <span className="font-mono text-xs text-slate-700 font-medium whitespace-nowrap tabular-nums">
                        Amanhã 10:30
                      </span>
                    </div>
                  </div>

                  {/* Interactive visibility toggle preview */}
                  <div className="flex items-center justify-between gap-4 p-4 rounded-xl border border-[#E2E7E5] bg-white">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#090E12]">
                        Equipe comercial vê todos os leads da loja
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {sellersSeeAll
                          ? 'Ligado: equipe acompanha toda a carteira da loja'
                          : 'Desligado: cada pessoa vê apenas os próprios leads'}
                      </p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={sellersSeeAll}
                      onClick={() => setSellersSeeAll((prev) => !prev)}
                      className={`relative w-11 h-6 rounded-full transition-colors shrink-0 cursor-pointer ${
                        sellersSeeAll ? 'bg-[#047857]' : 'bg-slate-300'
                      }`}
                    >
                      <span
                        className={`block w-5 h-5 bg-white rounded-full shadow-sm transition-transform duration-150 ${
                          sellersSeeAll ? 'translate-x-5.5' : 'translate-x-0.5'
                        }`}
                      />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 4 — Security, Real Delivery Scene & Final CTA */}
        <section id="seguranca" className="bg-[#090E12] text-white">
          <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-20 sm:py-24 space-y-16">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-stretch">
              <div className="lg:col-span-6 space-y-8 flex flex-col justify-center">
                <div className="space-y-3">
                  <p className="text-sm font-semibold text-[#34D399]">
                    Segurança e governança
                  </p>
                  <h2 className="font-display text-[clamp(1.9rem,3.3vw,2.85rem)] font-bold leading-[1.08] [text-wrap:balance]">
                    Agilidade para quem vende, controle completo para quem gerencia.
                  </h2>
                  <p className="text-[15px] text-slate-300 leading-relaxed max-w-[54ch]">
                    Cada ação respeita permissões reais validadas no servidor e no banco de dados. Nada de planilha solta ou acesso sem controle.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-2">
                  {TRUST_ITEMS.map((item) => {
                    const Icon = item.icon;
                    return (
                      <div key={item.title} className="space-y-2">
                        <Icon className="w-5 h-5 text-[#34D399]" />
                        <h3 className="font-display text-base font-semibold text-white">
                          {item.title}
                        </h3>
                        <p className="text-sm text-slate-300 leading-relaxed">
                          {item.description}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="lg:col-span-6">
                <div className="rounded-2xl overflow-hidden border border-white/10 bg-[#10171D] h-full min-h-[340px]">
                  <ImageWithFallback
                    src={DELIVERY_BAY_IMG}
                    alt="Equipe entregando chaves de um SUV moderno para clientes na área de entrega da concessionária"
                    fallbackTitle="Entrega de Veículos"
                    className="w-full h-full object-cover object-center"
                  />
                </div>
              </div>
            </div>

            {/* Closing conversion block */}
            <div className="pt-12 border-t border-white/10 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
              <div className="space-y-2.5 max-w-2xl">
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-white [text-wrap:balance]">
                  Acesse sua concessionária e acompanhe o atendimento de perto.
                </h2>
                <p className="text-sm sm:text-[15px] text-slate-300 leading-relaxed">
                  Entre com sua conta Google ou e-mail autorizado para gerenciar leads, estoque, agenda, equipe e regras da IA em um só lugar.
                </p>
                {errorMessage && (
                  <p className="text-sm text-red-300 pt-1">{errorMessage}</p>
                )}
              </div>

              <button
                type="button"
                onClick={openAuthModal}
                className="inline-flex items-center justify-center gap-2.5 px-7 py-4 text-sm sm:text-[15px] font-semibold text-[#090E12] bg-[#34D399] rounded-xl hover:bg-[#6EE7B7] active:scale-[0.99] transition-[background-color,transform] duration-150 cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>Acessar o painel</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="bg-[#090E12] border-t border-white/[0.08] text-slate-400">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs sm:text-sm">
          <div className="flex items-center gap-2.5 text-white">
            <BrandMark name={brandName} size="sm" variant="emblem" surface="dark" />
            <span className="font-display font-bold tracking-tight">{brandName}</span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span className="font-mono text-xs text-slate-400">
              vendaveiculo.nossacidade.com
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
            <a href="#diagnostico" className="hover:text-white transition-colors">
              Diagnóstico
            </a>
            <a href="#plataforma" className="hover:text-white transition-colors">
              Plataforma
            </a>
            <a href="#estoque" className="hover:text-white transition-colors">
              Estoque
            </a>
            <a href="#seguranca" className="hover:text-white transition-colors">
              Segurança
            </a>
          </div>
        </div>
      </footer>

      <AuthModal
        open={authModalOpen}
        brandName={brandName}
        onClose={() => setAuthModalOpen(false)}
        onGoogleSignIn={onSignIn}
        onEmailSignIn={onEmailSignIn}
        onEmailSignUp={onEmailSignUp}
        onPasswordReset={onPasswordReset}
        errorMessage={errorMessage}
        onClearError={onClearError}
      />
    </div>
  );
}
