import { useEffect, useState, type FormEvent } from 'react';
import { ArrowRight, CheckCircle2, Eye, EyeOff, Lock, Mail, X } from 'lucide-react';
import { BrandMark } from './BrandMark';

type AuthMode = 'login' | 'signup' | 'reset';

interface AuthModalProps {
  open: boolean;
  brandName?: string;
  onClose: () => void;
  onGoogleSignIn: () => Promise<void>;
  onEmailSignIn: (email: string, password: string) => Promise<void>;
  onEmailSignUp: (email: string, password: string) => Promise<void>;
  onPasswordReset: (email: string) => Promise<boolean>;
  errorMessage?: string;
  onClearError?: () => void;
}

export function AuthModal({
  open,
  brandName = 'Venda Veículo',
  onClose,
  onGoogleSignIn,
  onEmailSignIn,
  onEmailSignUp,
  onPasswordReset,
  errorMessage,
  onClearError,
}: AuthModalProps) {
  const [mode, setMode] = useState<AuthMode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [localError, setLocalError] = useState('');
  const [resetSent, setResetSent] = useState(false);
  const [submitting, setSubmitting] = useState<'idle' | 'google' | 'email'>('idle');

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) {
      setLocalError('');
      setResetSent(false);
      setPassword('');
      setConfirmPassword('');
      setShowPassword(false);
      setSubmitting('idle');
    }
  }, [open]);

  if (!open) return null;

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setLocalError('');
    setResetSent(false);
    onClearError?.();
  };

  const handleGoogle = async () => {
    setLocalError('');
    setSubmitting('google');
    try {
      await onGoogleSignIn();
    } finally {
      setSubmitting('idle');
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLocalError('');
    setResetSent(false);
    onClearError?.();

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
      setLocalError('Informe um endereço de e-mail válido.');
      return;
    }

    if (mode === 'reset') {
      setSubmitting('email');
      try {
        const ok = await onPasswordReset(cleanEmail);
        if (ok) setResetSent(true);
      } finally {
        setSubmitting('idle');
      }
      return;
    }

    if (mode === 'signup') {
      if (password.length < 8) {
        setLocalError('A senha precisa ter pelo menos 8 caracteres.');
        return;
      }
      if (password !== confirmPassword) {
        setLocalError('As senhas digitadas não coincidem.');
        return;
      }
      setSubmitting('email');
      try {
        await onEmailSignUp(cleanEmail, password);
      } finally {
        setSubmitting('idle');
      }
      return;
    }

    if (!password) {
      setLocalError('Informe sua senha.');
      return;
    }

    setSubmitting('email');
    try {
      await onEmailSignIn(cleanEmail, password);
    } finally {
      setSubmitting('idle');
    }
  };

  const displayedError = localError || errorMessage;
  const isBusy = submitting !== 'idle';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#090E12]/75 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-md bg-white border border-[#E2E7E5] rounded-2xl shadow-2xl shadow-black/30 overflow-hidden">
        {/* Top header */}
        <div className="px-6 pt-6 pb-4 flex items-center justify-between gap-4 border-b border-[#E2E7E5]">
          <div className="flex items-center gap-2.5 min-w-0">
            <BrandMark name={brandName} size="sm" variant="emblem" surface="light" />
            <div className="min-w-0">
              <h2
                id="auth-modal-title"
                className="font-display text-lg font-bold text-[#090E12] leading-tight truncate"
              >
                Acessar {brandName}
              </h2>
              <p className="text-xs text-slate-500">
                Entre com Google ou e-mail autorizado
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar janela de acesso"
            className="p-2 text-slate-500 hover:text-[#090E12] hover:bg-slate-100 rounded-lg transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Google Sign-In button */}
          <button
            type="button"
            onClick={() => void handleGoogle()}
            disabled={isBusy}
            className="w-full flex items-center justify-center gap-3 px-4 py-3 text-sm font-semibold text-[#090E12] bg-white border border-[#CBD5E1] rounded-xl hover:bg-[#F6F8F7] disabled:opacity-60 transition-colors cursor-pointer"
          >
            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="#34A853"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="#FBBC05"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"
              />
              <path
                fill="#EA4335"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
              />
            </svg>
            <span>
              {submitting === 'google' ? 'Conectando ao Google...' : 'Continuar com Google'}
            </span>
          </button>

          {/* Hairline divider */}
          <div className="flex items-center gap-3 text-xs text-slate-400">
            <span className="h-px flex-1 bg-[#E2E7E5]" />
            <span>ou use seu e-mail</span>
            <span className="h-px flex-1 bg-[#E2E7E5]" />
          </div>

          {/* Mode switch tabs */}
          <div className="grid grid-cols-2 gap-1 p-1 bg-[#F6F8F7] border border-[#E2E7E5] rounded-xl">
            <button
              type="button"
              onClick={() => switchMode('login')}
              className={`py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                mode === 'login' || mode === 'reset'
                  ? 'bg-white text-[#090E12] shadow-sm'
                  : 'text-slate-600 hover:text-[#090E12]'
              }`}
            >
              Já tenho senha
            </button>
            <button
              type="button"
              onClick={() => switchMode('signup')}
              className={`py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                mode === 'signup'
                  ? 'bg-white text-[#090E12] shadow-sm'
                  : 'text-slate-600 hover:text-[#090E12]'
              }`}
            >
              Primeiro acesso
            </button>
          </div>

          {/* Error or reset confirmation */}
          {displayedError && (
            <div
              role="alert"
              className="p-3 rounded-xl border border-red-200 bg-red-50 text-xs text-red-800 leading-relaxed"
            >
              {displayedError}
            </div>
          )}

          {resetSent && (
            <div
              role="status"
              className="p-3 rounded-xl border border-emerald-200 bg-emerald-50 text-xs text-emerald-900 flex items-start gap-2 leading-relaxed"
            >
              <CheckCircle2 className="w-4 h-4 text-[#047857] shrink-0 mt-0.5" />
              <span>
                Se este e-mail estiver cadastrado, enviaremos um link para redefinir a senha. Confira também a caixa de spam.
              </span>
            </div>
          )}

          {/* Email / Password Form */}
          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5">
            <div>
              <label
                htmlFor="auth-email"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                E-mail
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="auth-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nome@sualoja.com.br"
                  className="w-full pl-9 pr-3.5 py-2.5 text-sm text-[#090E12] bg-white border border-[#CBD5E1] rounded-xl focus:border-[#047857] transition-colors"
                />
              </div>
            </div>

            {mode !== 'reset' && (
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="auth-password"
                    className="block text-xs font-medium text-slate-700"
                  >
                    {mode === 'signup' ? 'Crie uma senha (mínimo 8 caracteres)' : 'Senha'}
                  </label>
                  {mode === 'login' && (
                    <button
                      type="button"
                      onClick={() => switchMode('reset')}
                      className="text-xs font-medium text-[#047857] hover:underline cursor-pointer"
                    >
                      Esqueci minha senha
                    </button>
                  )}
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={mode === 'signup' ? 'Mínimo 8 caracteres' : 'Digite sua senha'}
                    className="w-full pl-9 pr-10 py-2.5 text-sm text-[#090E12] bg-white border border-[#CBD5E1] rounded-xl focus:border-[#047857] transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                    className="p-1.5 text-slate-400 hover:text-[#090E12] absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            )}

            {mode === 'signup' && (
              <div>
                <label
                  htmlFor="auth-password-confirm"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Confirmar senha
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="auth-password-confirm"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Repita a senha"
                    className="w-full pl-9 pr-3.5 py-2.5 text-sm text-[#090E12] bg-white border border-[#CBD5E1] rounded-xl focus:border-[#047857] transition-colors"
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={isBusy}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-semibold text-white bg-[#047857] rounded-xl hover:bg-[#065F46] disabled:opacity-60 transition-colors cursor-pointer"
            >
              <span>
                {submitting === 'email'
                  ? 'Processando...'
                  : mode === 'signup'
                    ? 'Criar senha e confirmar e-mail'
                    : mode === 'reset'
                      ? 'Enviar link de recuperação'
                      : 'Entrar com e-mail'}
              </span>
              <ArrowRight className="w-4 h-4 shrink-0" />
            </button>

            {mode === 'reset' && (
              <button
                type="button"
                onClick={() => switchMode('login')}
                className="w-full py-1.5 text-xs font-medium text-slate-600 hover:text-[#090E12] cursor-pointer"
              >
                Voltar para entrar com senha
              </button>
            )}
          </form>

          <p className="text-[11px] text-slate-500 leading-relaxed text-center">
            {mode === 'signup'
              ? 'No primeiro acesso, você receberá um link para confirmar seu e-mail. Só entram e-mails previamente liberados pela gestão da loja.'
              : 'As senhas são protegidas pelo Firebase Authentication. O acesso é liberado apenas para e-mails autorizados.'}
          </p>
        </div>
      </div>
    </div>
  );
}
