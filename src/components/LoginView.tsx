import { useState } from 'react';
import {
  ArrowRight,
  Calendar,
  Car,
  MessageSquare,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import { SHOWROOM_IMAGE } from '../lib/seedData';
import { BrandMark } from './BrandMark';

interface LoginViewProps {
  brandName?: string;
  brandColor?: string;
  logoUrl?: string;
  onSignIn: () => Promise<void>;
  errorMessage?: string;
}

export function LoginView({
  brandName = 'Venda Veículo',
  brandColor = '#E6392A',
  logoUrl,
  onSignIn,
  errorMessage,
}: LoginViewProps) {
  const [submitting, setSubmitting] = useState(false);

  const handleClick = async () => {
    setSubmitting(true);
    try {
      await onSignIn();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F7F8] flex flex-col lg:grid lg:grid-cols-12 items-stretch">
      {/* Left login & editorial value proposition */}
      <div className="lg:col-span-5 xl:col-span-5 bg-white flex flex-col justify-between px-6 py-7 sm:px-10 md:px-14 lg:px-12 xl:px-16 border-b lg:border-b-0 lg:border-r border-[#E4E7EC]">
        {/* Top bar — single crisp brand zone */}
        <header className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <BrandMark
              name={brandName}
              brandColor={brandColor}
              logoUrl={logoUrl}
              size="md"
              variant="emblem"
            />
            <span className="font-display text-xl font-bold tracking-tight text-[#0B1220] whitespace-nowrap shrink-0">
              {brandName}
            </span>
          </div>
          <span className="text-xs font-medium text-slate-500 whitespace-nowrap shrink-0">
            Acesso comercial
          </span>
        </header>

        {/* Main hero & login block */}
        <div className="w-full max-w-md mx-auto lg:mx-0 my-10 lg:my-8">
          <p className="text-xs font-medium text-[#E6392A] mb-3 tracking-wide">
            Tradição de showroom com ritmo digital
          </p>
          <h1 className="font-display text-[clamp(2.1rem,3.6vw,3.15rem)] font-bold tracking-tight text-[#0B1220] leading-[1.06] [text-wrap:balance]">
            Venda mais carros, com elegância e velocidade
          </h1>
          <p className="mt-4 text-[15px] text-slate-600 leading-relaxed">
            O cliente chega no WhatsApp, é atendido em segundos com o estoque real da loja e cai direto na agenda da sua equipe pronto para fechar negócio.
          </p>

          {/* Primary Google Sign-In container */}
          <div className="mt-8 bg-[#F6F7F8] border border-[#E4E7EC] rounded-2xl p-6 space-y-4">
            <div>
              <h2 className="font-display text-base font-semibold text-[#0B1220]">
                Acessar sua concessionária
              </h2>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                Entre com a conta Google autorizada para gerenciar sua loja, equipe e atendimentos em um só lugar.
              </p>
            </div>

            {errorMessage && (
              <div className="p-3 rounded-lg border border-red-200 bg-red-50 text-xs text-red-800 leading-relaxed">
                {errorMessage}
              </div>
            )}

            <button
              type="button"
              onClick={handleClick}
              disabled={submitting}
              style={{ backgroundColor: brandColor }}
              className="w-full flex items-center justify-center gap-2.5 px-5 py-3.5 text-sm font-semibold text-white rounded-xl hover:brightness-95 active:scale-[0.99] disabled:opacity-60 transition-[filter,transform,opacity] duration-150 cursor-pointer whitespace-nowrap"
            >
              <span>{submitting ? 'Validando acesso...' : 'Entrar com conta Google'}</span>
              <ArrowRight className="w-4 h-4 shrink-0" />
            </button>

            <div className="flex items-start gap-2.5 text-xs text-slate-500 pt-1">
              <ShieldCheck className="w-4 h-4 text-[#0B1220]/70 shrink-0 mt-0.5" />
              <span className="leading-relaxed">
                Acesso seguro e isolado por concessionária para diretores, gerentes e vendedores.
              </span>
            </div>
          </div>

          {/* Unboxed refined capability pillars */}
          <div className="mt-8 grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3 gap-5 pt-6 border-t border-[#E4E7EC]">
            <div className="flex items-start gap-2.5">
              <MessageSquare className="w-4 h-4 text-[#E6392A] shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-semibold text-[#0B1220]">Atendimento IA</p>
                <p className="text-xs text-slate-500 mt-0.5">Resposta imediata</p>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <Calendar className="w-4 h-4 text-[#E6392A] shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-semibold text-[#0B1220]">Visitas prontas</p>
                <p className="text-xs text-slate-500 mt-0.5">Direto na agenda</p>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <Smartphone className="w-4 h-4 text-[#E6392A] shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-semibold text-[#0B1220]">Celular e PC</p>
                <p className="text-xs text-slate-500 mt-0.5">Ágil no pátio</p>
              </div>
            </div>
          </div>
        </div>

        {/* Clean footer metadata */}
        <footer className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500">
          <span className="font-mono text-[11px] text-slate-600">vendaveiculo.nossacidade.com</span>
          <span aria-hidden="true">·</span>
          <span>Novos e Seminovos</span>
          <span aria-hidden="true">·</span>
          <span>Multi-lojas</span>
        </footer>
      </div>

      {/* Right dusk showroom showcase */}
      <div className="lg:col-span-7 xl:col-span-7 relative min-h-[420px] lg:min-h-screen bg-[#0B1220] overflow-hidden flex flex-col justify-between">
        <img
          src={SHOWROOM_IMAGE}
          alt="Showroom contemporâneo ao entardecer com SUV branco e sedã escuro"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover object-center"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0B1220]/95 via-[#0B1220]/40 to-[#0B1220]/30" />

        {/* Quiet top editorial line over showroom */}
        <div className="relative z-10 flex items-center justify-between px-6 pt-7 sm:px-10 lg:px-12 text-xs text-white/80">
          <span>Showroom Digital</span>
          <span className="font-mono tabular-nums">Funil · Estoque · WhatsApp</span>
        </div>

        {/* Bottom anchored preview card + editorial statement */}
        <div className="relative z-10 p-6 sm:p-10 lg:p-12 xl:p-14 space-y-6 max-w-2xl">
          <div className="bg-white/95 backdrop-blur-md border border-white/50 rounded-2xl p-5 text-[#0B1220] max-w-md shadow-xl shadow-black/25">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <Car className="w-4 h-4 text-[#E6392A]" />
                <span className="text-xs font-semibold text-[#0B1220]">Atendimento no WhatsApp</span>
              </div>
              <span className="text-[11px] text-slate-500">Demonstração</span>
            </div>
            <div className="mt-3.5 space-y-2.5 text-xs leading-relaxed">
              <div className="bg-[#F6F7F8] text-slate-800 rounded-xl rounded-tl-sm px-3.5 py-2.5 max-w-[88%]">
                Tem SUV automático até R$ 190 mil? Tenho um HB20 2020 na troca.
              </div>
              <div
                style={{ backgroundColor: brandColor }}
                className="ml-auto text-white rounded-xl rounded-tr-sm px-3.5 py-2.5 max-w-[92%]"
              >
                Temos o Corolla Cross XRE 0 km pronta entrega por R$ 184.900. Quer agendar visita hoje para avaliarmos seu HB20?
              </div>
              <div className="pt-1.5 flex items-center justify-between text-[11px] text-slate-500 font-mono tabular-nums">
                <span>Etapa: Qualificado</span>
                <span>Roleta · Consultor</span>
              </div>
            </div>
          </div>

          <div className="text-white">
            <p className="font-display text-2xl sm:text-3xl font-semibold leading-[1.16] tracking-tight [text-wrap:balance]">
              Uma ferramenta marcante para acelerar a equipe jovem e preservar a segurança que todo dono de loja exige.
            </p>
            <p className="mt-3 text-sm text-slate-200/90 max-w-xl leading-relaxed">
              Identidade visual, regras comerciais e treinamento do robô SDR configurados por concessionária no Portal de Gestão.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
