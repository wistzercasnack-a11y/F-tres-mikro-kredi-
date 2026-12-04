import React, { useState } from 'react';
import { CheckCircle2, Eye, EyeOff, KeyRound, Lock, Mail, RefreshCw, ShieldCheck, User as UserIcon, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { isAdminEmail, OFFICIAL_LOGO } from '../types/fotres';
import {
  checkAuthLockout,
  clearAuthFailures,
  recordAuthFailure,
  sanitizeTextInput,
} from '../lib/security';

export const AuthModal: React.FC = () => {
  const {
    authModalOpen,
    setAuthModalOpen,
    signInWithGoogle,
    signInWithEmail,
    registerWithEmail,
    sendPasswordReset,
    refreshVerificationStatus,
  } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [needsVerificationCheck, setNeedsVerificationCheck] = useState(false);
  const [suggestAuthHelp, setSuggestAuthHelp] = useState(false);

  if (!authModalOpen) return null;

  const isEmbeddedWebView =
    typeof navigator !== 'undefined' &&
    /; wv\)|FBAN|FBAV|Instagram|WhatsApp|Line\/|Twitter|TikTok/i.test(navigator.userAgent);

  const isTypingAdminEmail = isAdminEmail(email);

  const handleGoogle = async () => {
    setError(null);
    setInfoMessage(null);
    setNeedsVerificationCheck(false);
    setSuggestAuthHelp(false);
    const lockStatus = checkAuthLockout('auth_login');
    if (lockStatus.locked) {
      setError(
        `🔒 Sekirite : Twòp move tantativ koneksyon. Kont lan bloke pou ${lockStatus.remainingMinutes} minit.`
      );
      return;
    }
    setLoading(true);
    try {
      await signInWithGoogle();
      clearAuthFailures('auth_login');
    } catch (err) {
      const raw = err instanceof Error ? err.message : '';
      if (raw.includes('popup-blocked')) {
        setError('Navigatè a bloke fenèt koneksyon Google la. Otorize pop-ups yo oswa itilize koneksyon Imèl & Modpas anba a.');
      } else if (raw.includes('popup-closed-by-user') || raw.includes('cancelled-popup-request')) {
        setError('Ou fèmen fenèt koneksyon Google la anvan l fini. Eseye ankò oswa konekte ak Imèl & Modpas.');
      } else if (raw.includes('web-storage-unsupported')) {
        setError('Navigatè sa a bloke koki twazyèm pati pou koneksyon Google. Louvri sit la dirèkteman nan Chrome oswa otorize cookies yo.');
      } else if (raw.includes('unauthorized-domain')) {
        setError('Domèn sa a poko otorize pou koneksyon Google rapid. Ou ka konekte touswit ak Imèl & Modpas anba a.');
      } else if (raw.includes('network-request-failed')) {
        setError('Pa gen koneksyon entènèt ki estab pou kontakte Google. Verifye rezo w epi eseye ankò.');
      } else if (raw.includes('access_denied') || raw.includes('disallowed_useragent') || raw.includes('blocked')) {
        setError(
          'Google bloke aksè nan navigatè sa a. Si w ap louvri sit la nan WhatsApp/Facebook oswa yon navigatè entegre, louvri l nan Chrome oswa itilize koneksyon anba a.'
        );
      } else {
        setError(raw || 'Koneksyon Google la pa t mache. Eseye ankò oswa itilize Imèl & Modpas anba a.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordReset = async () => {
    setError(null);
    setInfoMessage(null);
    const cleanEmail = email.trim();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setError('Tanpri antre adrès imèl ou anvan ou mande yon lyen pou kreye oswa chanje modpas.');
      return;
    }
    setLoading(true);
    try {
      await sendPasswordReset(cleanEmail);
      setInfoMessage(
        `Nou voye yon lyen nan bwat imèl ${cleanEmail} (verifye dosye Spam / Courrier indésirable tou) pou w mete yon nouvo modpas, oswa peze « Konekte ak Kont Google » anlè a!`
      );
      setSuggestAuthHelp(false);
    } catch (err) {
      const raw = err instanceof Error ? err.message : '';
      if (raw.includes('user-not-found')) {
        setError('Poko gen okenn kont ki anrejistre ak imèl sa a. Chwazi « Kreye Kont Fòtres » oswa « Konekte ak Kont Google ».');
      } else if (raw.includes('too-many-requests')) {
        setError('Nou deja voye yon imèl pou ou. Tann yon ti moman anvan ou eseye ankò.');
      } else {
        setError('Pa t kapab voye lyen chanjman modpas la kounye a. Peze « Konekte ak Kont Google » anlè a pou aksè imedya.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleCheckVerified = async () => {
    setError(null);
    setLoading(true);
    try {
      const ok = await refreshVerificationStatus();
      if (!ok) {
        setError('Adrès imèl la poko konfime. Klike sou lyen nou voye nan imèl ou a (oswa tcheke Spam), oubyen konekte ak Google.');
      }
    } catch {
      setError('Pa t kapab verifye estati imèl la. Eseye ankò oswa konekte ak Google.');
    } finally {
      setLoading(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);
    setNeedsVerificationCheck(false);
    setSuggestAuthHelp(false);
    const lockStatus = checkAuthLockout('auth_login');
    if (lockStatus.locked) {
      setError(
        `🔒 Sekirite : Twòp move tantativ koneksyon. Kont lan bloke pou ${lockStatus.remainingMinutes} minit.`
      );
      return;
    }
    const cleanEmail = email.trim();
    const cleanFullName = sanitizeTextInput(fullName, 100);
    if (!cleanEmail || password.length < 6) {
      setError('Tanpri antre yon imèl valid ak yon modpas omwen 6 karaktè.');
      return;
    }
    setLoading(true);
    try {
      if (mode === 'login') {
        await signInWithEmail(cleanEmail, password);
      } else {
        await registerWithEmail(cleanFullName, cleanEmail, password);
      }
      clearAuthFailures('auth_login');
    } catch (err) {
      const raw = err instanceof Error ? err.message : '';
      if (raw === 'UNVERIFIED_EMAIL') {
        setNeedsVerificationCheck(true);
        setInfoMessage(
          'Nou voye yon lyen verifikasyon nan imèl ou (tcheke bwat prensipal ak Spam). Klike sou lyen an epi peze bouton verifikasyon anba a, oswa konekte ak Kont Google.'
        );
      } else if (raw === 'ACCOUNT_CREATED_UNVERIFIED') {
        setNeedsVerificationCheck(true);
        setInfoMessage(
          'Kont ou kreye! Tcheke bwat imèl ou (ak Spam) pou konfime adrès la, epi peze bouton anba a — oswa konekte ak Google dirèkteman.'
        );
      } else if (raw.includes('email-already-in-use')) {
        setMode('login');
        setSuggestAuthHelp(true);
        setError(
          'Adrès imèl sa a deja gen yon kont Fòtres / Google! Peze « Konekte ak Kont Google » anlè a pou w antre dirèkteman, oswa konekte ak modpas ou anba a.'
        );
      } else if (raw.includes('operation-not-allowed')) {
        setError(
          'Koneksyon pa Imèl/Modpas poko aktive sou sistèm nan. Tanpri itilize bouton "Konekte ak Kont Google" anlè a pou aksè imedya.'
        );
      } else if (
        raw.includes('invalid-credential') ||
        raw.includes('wrong-password') ||
        raw.includes('user-not-found')
      ) {
        const failRes = recordAuthFailure('auth_login', 3, 15 * 60 * 1000);
        setSuggestAuthHelp(true);
        setError(
          failRes.locked
            ? `🔒 Sekirite : 3 move tantativ echwe. Koneksyon bloke pou ${failRes.remainingMinutes} minit.`
            : `Imèl oswa modpas la pa kòrèk (${failRes.attemptsLeft} esè ki rete anvan blokaj 15 minit). Si w te kreye kont la ak Google anvan, peze « Konekte ak Kont Google » oswa « Bliye modpas ou? ».`
        );
      } else if (raw.includes('weak-password')) {
        setError('Modpas la twò fèb. Tanpri mete yon modpas ki gen omwen 6 karaktè.');
      } else if (raw.includes('invalid-email')) {
        setError('Adrès imèl ou tape a pa valid. Verifye l byen.');
      } else if (raw.includes('too-many-requests')) {
        setSuggestAuthHelp(true);
        setError('Ou eseye twòp fwa rapid. Tann yon ti moman oswa peze « Konekte ak Kont Google » anlè a.');
      } else {
        setError(raw || 'Erè koneksyon. Eseye ankò.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="bg-white w-full max-w-md rounded-3xl shadow-2xl border border-slate-200 overflow-hidden max-h-[92vh] overflow-y-auto">
        <div className="p-6">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <img
                src={OFFICIAL_LOGO}
                alt="Logo Fòtres Mikro Kredi"
                className="w-12 h-12 rounded-2xl object-contain border border-slate-200 bg-white p-1 shrink-0"
              />
              <div>
                <h2 id="auth-modal-title" className="text-lg font-bold text-[#0B2241] leading-snug">
                  Konekte sou Kont Fòtres Mikro Kredi
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Delmas 24 &amp; Solino · Aksè Bous, Demand ak Verifikasyon
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setAuthModalOpen(false)}
              aria-label="Fèmen"
              className="w-9 h-9 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-500 shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {isEmbeddedWebView && (
            <div className="mt-4 p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800 leading-relaxed">
              Ou ap itilize yon navigatè entegre nan aplikasyon (eg. WhatsApp/Facebook). Si Google di « Aksè bloke », peze meni 3 pwen yo epi chwazi <strong>Louvri nan Chrome / Open in Browser</strong>.
            </div>
          )}

          <button
            type="button"
            disabled={loading}
            onClick={() => void handleGoogle()}
            className="mt-5 w-full h-12 rounded-2xl border border-slate-200 bg-white hover:bg-slate-50 text-[#0B2241] font-semibold text-sm flex items-center justify-center gap-3 shadow-xs transition-colors disabled:opacity-60"
          >
            <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"
              />
              <path
                fill="#FBBC05"
                d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
              />
            </svg>
            <span>Konekte ak Kont Google</span>
          </button>

          <div className="my-5 flex items-center gap-3">
            <div className="h-px bg-slate-200 flex-1" />
            <span className="text-[11px] font-semibold tracking-wider text-slate-400">
              OSWA KONEKTE AK IMÈL &amp; MODPAS
            </span>
            <div className="h-px bg-slate-200 flex-1" />
          </div>

          <div className="grid grid-cols-2 p-1 bg-slate-100 rounded-2xl mb-4">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
                setInfoMessage(null);
              }}
              className={`py-2.5 text-xs font-bold rounded-xl transition-all ${
                mode === 'login' ? 'bg-white text-[#0B2241] shadow-xs' : 'text-slate-600'
              }`}
            >
              Konekte ak Imèl
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError(null);
                setInfoMessage(null);
              }}
              className={`py-2.5 text-xs font-bold rounded-xl transition-all ${
                mode === 'register' ? 'bg-white text-[#0B2241] shadow-xs' : 'text-slate-600'
              }`}
            >
              Kreye Kont Fòtres
            </button>
          </div>

          <form onSubmit={(e) => void handleEmailSubmit(e)} className="space-y-3.5">
            {mode === 'register' && (
              <div>
                <label className="block text-xs font-bold text-[#0B2241] mb-1.5">
                  Non Konplè <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <UserIcon className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="eg: Jean-Baptiste Marie"
                    className="w-full h-11 pl-10 pr-4 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#0B2241]"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-[#0B2241] mb-1.5">
                Adrès Imèl / Gmail <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="eg: nonou@gmail.com"
                  className="w-full h-11 pl-10 pr-4 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#0B2241]"
                />
              </div>
              {isTypingAdminEmail && (
                <div className="mt-2 p-2.5 rounded-xl bg-sky-50 border border-sky-200 text-[11px] font-semibold text-[#0B2241] flex items-start gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#137A4B] shrink-0 mt-0.5" />
                  <span>
                    Imèl Administrasyon rekonèt! Peze bouton <strong>« Konekte ak Kont Google »</strong> anlè a pou w antre dirèkteman nan Espas Administrasyon an (oswa konekte ak modpas ou anba a).
                  </span>
                </div>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-bold text-[#0B2241]">
                  Modpas Kont Fòtres ou <span className="text-red-500">*</span>
                </label>
                {mode === 'login' && (
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => void handlePasswordReset()}
                    className="text-[11px] font-bold text-[#137A4B] hover:underline"
                  >
                    Bliye modpas ou?
                  </button>
                )}
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Omwen 6 karaktè"
                  className="w-full h-11 pl-10 pr-11 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#0B2241]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label="Afiche oswa kache modpas"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-1"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <p className="text-[11px] text-slate-500 mt-1.5 leading-relaxed">
                Pou sekirite w, kreye yon modpas espesyal pou Fòtres Mikro Kredi (pa mete modpas pèsonèl Gmail ou).
              </p>
            </div>

            {infoMessage && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 font-medium space-y-2">
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#137A4B] shrink-0 mt-0.5" />
                  <span>{infoMessage}</span>
                </div>
                {needsVerificationCheck && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => void handleCheckVerified()}
                      className="h-8 px-3 rounded-lg bg-[#137A4B] text-white text-[11px] font-bold inline-flex items-center gap-1"
                    >
                      <RefreshCw className="w-3 h-3" />
                      <span>Mwen konfime l — Antre Kounye a</span>
                    </button>
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => void handleGoogle()}
                      className="h-8 px-3 rounded-lg bg-white border border-slate-300 text-[#0B2241] text-[11px] font-bold"
                    >
                      Konekte ak Google pito
                    </button>
                  </div>
                )}
              </div>
            )}

            {error && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-medium space-y-2">
                <p>{error}</p>
                {suggestAuthHelp && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => void handleGoogle()}
                      className="h-8 px-3 rounded-lg bg-[#0B2241] text-[#FACC15] text-[11px] font-extrabold"
                    >
                      🔵 Konekte ak Kont Google
                    </button>
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => void handlePasswordReset()}
                      className="h-8 px-3 rounded-lg bg-white border border-slate-300 text-[#0B2241] text-[11px] font-bold inline-flex items-center gap-1"
                    >
                      <KeyRound className="w-3 h-3" />
                      <span>Voye Lyen Modpas</span>
                    </button>
                  </div>
                )}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full h-12 rounded-2xl bg-[#0B2241] hover:bg-[#14335d] text-white font-bold text-sm transition-colors disabled:opacity-60"
            >
              {loading
                ? 'Ap konekte...'
                : mode === 'login'
                  ? 'Konekte sou Kont Fòtres Mwen'
                  : 'Kreye Kont Fòtres Mwen'}
            </button>
          </form>

          <button
            type="button"
            onClick={() => setAuthModalOpen(false)}
            className="mt-4 w-full py-2 text-xs font-semibold text-slate-500 hover:text-[#0B2241]"
          >
            Kontinye gade sit la san konekte
          </button>
        </div>
      </div>
    </div>
  );
};
