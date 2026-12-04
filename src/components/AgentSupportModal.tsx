import React, { useEffect, useState } from 'react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import {
  AlertCircle,
  Bot,
  CheckCircle2,
  Headphones,
  Mail,
  MessageCircle,
  Phone,
  Send,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { db, OperationType, reportFirestoreError } from '../lib/firebase';
import { runWithTrafficWaitingRoom, useWaitingRoomCooldown } from '../lib/trafficGuard';
import {
  formatTimestampHaiti,
  generateSafeId,
  MONCASH_NUMBER,
  NATCASH_NUMBER,
  OFFICIAL_LOGO,
  SUPPORT_GMAIL,
  type SupportMessage,
} from '../types/fotres';

interface AgentSupportModalProps {
  open: boolean;
  onClose: () => void;
  onOpenAssistant: (prompt?: string) => void;
  supportMessages: SupportMessage[];
  defaultTopic?: string;
}

const TOPICS = [
  'Prè Biznis (1,000 - 5,000,000 G)',
  'Ide Biznis (Nouvo Pwojè)',
  'Pyès Idantite (CIN / Lisans / Paspò)',
  'Sèvis Asirans Ti Machann',
  'Tournoi du Savoir (500 G)',
  'Peman / Ranbousman nan Biwo',
  'Lòt Kesyon pou Ajan',
];

export const AgentSupportModal: React.FC<AgentSupportModalProps> = ({
  open,
  onClose,
  onOpenAssistant,
  supportMessages,
  defaultTopic,
}) => {
  const { user, profile, setAuthModalOpen } = useAuth();
  const [topic, setTopic] = useState(defaultTopic || TOPICS[0]);
  const [phone, setPhone] = useState(profile?.phone || '');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentSuccess, setSentSuccess] = useState(false);
  const { cooldownSeconds, isWaitingRoomActive, handleSubmissionError } = useWaitingRoomCooldown(5);

  useEffect(() => {
    if (defaultTopic) setTopic(defaultTopic);
  }, [defaultTopic]);

  useEffect(() => {
    if (profile?.phone && !phone) setPhone(profile.phone);
  }, [profile, phone]);

  if (!open) return null;

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSentSuccess(false);

    if (!user || !user.emailVerified) {
      setAuthModalOpen(true);
      setError('Tanpri konekte ak kont Google oswa imèl verifye w pou voye yon mesaj dirèk bay ajan an.');
      return;
    }

    if (phone.trim().length < 4 || message.trim().length < 3) {
      setError('Tanpri ekri nimewo telefòn ou ak mesaj ou pou ajan Fòtres la ka reponn ou rapidman.');
      return;
    }

    setSubmitting(true);
    const msgId = generateSafeId('sup');
    const payload: SupportMessage = {
      id: msgId,
      userId: user.uid,
      userName: (profile?.displayName || user.displayName || user.email || 'Kliyan Fòtres').slice(0, 100),
      userEmail: (user.email || 'kliyan@fotres.ht').slice(0, 120),
      phone: phone.trim().slice(0, 30),
      topic: topic.slice(0, 100),
      message: message.trim().slice(0, 1500),
      adminReply: '',
      replyAgentName: '',
      status: 'Nouvo',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      await runWithTrafficWaitingRoom(() =>
        setDoc(doc(db, 'supportMessages', msgId), payload)
      );
      setMessage('');
      setSentSuccess(true);
    } catch (err) {
      reportFirestoreError(err, OperationType.CREATE, `supportMessages/${msgId}`);
      setError(
        handleSubmissionError(
          err,
          'Pa t kapab voye mesaj la kounye a. Tanpri eseye ankò.'
        )
      );
    } finally {
      setSubmitting(false);
    }
  };

  const clientDisplayName =
    profile?.displayName || user?.displayName || user?.email || 'Kliyan Fòtres';
  const gmailSubject = encodeURIComponent(`[Fòtres Mikro Kredi] ${topic}`);
  const gmailBody = encodeURIComponent(
    `Bonjou Ekip Fòtres Mikro Kredi,\n\nNon: ${clientDisplayName}\nTelefòn: ${phone.trim() || 'Pa presize'}\nSijè: ${topic}\n\nMesaj:\n${message.trim() || '(Ekri mesaj ou a la a)'}\n`
  );
  const gmailComposeUrl = `mailto:${SUPPORT_GMAIL}?subject=${gmailSubject}&body=${gmailBody}`;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 no-print"
      role="dialog"
      aria-modal="true"
      aria-label="Pale ak yon Ajan Fòtres Mikro Kredi"
    >
      <div className="bg-white w-full max-w-lg rounded-3xl shadow-2xl border border-slate-200 max-h-[92vh] overflow-y-auto">
        <div className="sticky top-0 bg-[#0B2241] text-white px-6 py-4 flex items-center justify-between gap-3 z-10">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={OFFICIAL_LOGO}
              alt="Logo Fòtres"
              className="w-10 h-10 rounded-xl bg-white p-1 object-contain shrink-0"
            />
            <div className="min-w-0">
              <h2 className="text-base font-extrabold leading-tight flex items-center gap-1.5">
                <Headphones className="w-4 h-4 text-[#FACC15] shrink-0" />
                <span>Pale ak yon Ajan Fòtres</span>
              </h2>
              <p className="text-[11px] text-slate-300 leading-snug break-words">
                Rele dirèk, WhatsApp, Gmail oswa ekri yon ajan nan Biwo Delmas 24 &amp; Solino
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fèmen"
            className="w-9 h-9 rounded-full hover:bg-white/10 flex items-center justify-center text-white shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Direct Call, WhatsApp & Gmail Buttons */}
          <div className="grid grid-cols-2 gap-2.5">
            <a
              href="tel:+50944484688"
              className="p-3 rounded-2xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-left space-y-1 transition-colors"
            >
              <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-[#137A4B]">
                <Phone className="w-3.5 h-3.5" />
                <span>Rele Delmas 24</span>
              </span>
              <p className="text-xs font-extrabold text-[#0B2241] tabular-nums">{MONCASH_NUMBER}</p>
            </a>

            <a
              href="tel:+50940342846"
              className="p-3 rounded-2xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-left space-y-1 transition-colors"
            >
              <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-[#137A4B]">
                <Phone className="w-3.5 h-3.5" />
                <span>Rele Solino</span>
              </span>
              <p className="text-xs font-extrabold text-[#0B2241] tabular-nums">{NATCASH_NUMBER}</p>
            </a>

            <a
              href="https://wa.me/50944484688"
              target="_blank"
              rel="noopener noreferrer"
              className="p-3 rounded-2xl bg-[#137A4B] hover:bg-[#0f643d] text-white text-left space-y-1 transition-colors"
            >
              <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-[#FACC15]">
                <MessageCircle className="w-3.5 h-3.5" />
                <span>WhatsApp Ajan</span>
              </span>
              <p className="text-xs font-extrabold">Ekri sou WhatsApp</p>
            </a>

            <a
              href={gmailComposeUrl}
              className="p-3 rounded-2xl bg-blue-50 hover:bg-blue-100 border border-blue-200 text-left space-y-1 transition-colors"
            >
              <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-[#0B2241]">
                <Mail className="w-3.5 h-3.5 text-red-600" />
                <span>Voye Imèl / Gmail</span>
              </span>
              <p className="text-[11px] font-extrabold text-[#0B2241] break-all">{SUPPORT_GMAIL}</p>
            </a>
          </div>

          {/* Direct Message to Fòtres Agent Form */}
          <form
            onSubmit={(e) => void handleSend(e)}
            className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3"
          >
            <div>
              <h3 className="text-sm font-extrabold text-[#0B2241]">
                Voye yon Mesaj Dirèk bay yon Ajan sou Sit la
              </h3>
              <p className="text-[11px] text-slate-600 mt-0.5">
                Ajan administrasyon an ap resevwa mesaj ou touswit epi reponn ou nan Bous ou oswa
                rele w.
              </p>
            </div>

            <div className="grid sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-bold text-[#0B2241] mb-1">Sijè</label>
                <select
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold"
                >
                  {TOPICS.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#0B2241] mb-1">
                  Telefòn Ou <span className="text-red-500">*</span>
                </label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+509 XXXX-XXXX"
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#0B2241] mb-1">
                Mesaj Ou Pou Ajan an <span className="text-red-500">*</span>
              </label>
              <textarea
                required
                rows={3}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Ekri kesyon w oswa pwoblèm ou genyen an la a (eg: Mwen bezwen èd ak dosye prè mwen, pyès mwen oswa Tournoi du Savoir)..."
                className="w-full p-3 rounded-xl border border-slate-200 bg-white text-xs"
              />
            </div>

            {error && (
              <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-semibold flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {sentSuccess && (
              <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-[#137A4B] font-bold flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  Mesaj ou a voye bay ajan Fòtres la! Ou ka swiv repons li anba a oswa nan onglet Bous
                  ou.
                </span>
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              <button
                type="submit"
                disabled={submitting || isWaitingRoomActive}
                className="flex-1 h-11 px-4 rounded-xl bg-[#0B2241] hover:bg-[#14335d] disabled:bg-slate-400 text-[#FACC15] font-extrabold text-xs flex items-center justify-center gap-2 whitespace-nowrap"
              >
                <Send className="w-4 h-4" />
                <span>
                  {isWaitingRoomActive
                    ? `⏳ Tann ${cooldownSeconds}s...`
                    : submitting
                      ? 'Ap voye...'
                      : 'Voye Mesaj Bay Ajan'}
                </span>
              </button>
              <a
                href={gmailComposeUrl}
                className="h-11 px-3.5 rounded-xl border border-blue-200 bg-blue-50 hover:bg-blue-100 text-[#0B2241] font-extrabold text-xs flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                <Mail className="w-4 h-4 text-red-600" />
                <span>Voye pa Gmail</span>
              </a>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAssistant();
                }}
                className="h-11 px-4 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-[#0B2241] font-bold text-xs flex items-center gap-1.5 whitespace-nowrap"
              >
                <Bot className="w-4 h-4 text-[#137A4B]" />
                <span>Asistan Fòtres 24/7</span>
              </button>
            </div>
          </form>

          {/* Existing Client Messages & Agent Replies */}
          {supportMessages.length > 0 && (
            <div className="space-y-2.5">
              <p className="text-xs font-extrabold text-[#0B2241]">
                Konvèsasyon Ou Ak Ajan Yo ({supportMessages.length})
              </p>
              <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                {supportMessages.map((m) => {
                  const dt = formatTimestampHaiti(m.createdAt);
                  return (
                    <div
                      key={m.id}
                      className="p-3 rounded-2xl border border-slate-200 bg-white space-y-1.5 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-extrabold text-[#0B2241] break-words">{m.topic}</span>
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-bold shrink-0 ${
                            m.status === 'Reponn'
                              ? 'bg-emerald-100 text-[#137A4B]'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {m.status}
                        </span>
                      </div>
                      <p className="text-slate-700">{m.message}</p>
                      {dt && (
                        <p className="text-[10px] text-slate-400">
                          {dt.dateLabel} · {dt.timeLabel}
                        </p>
                      )}
                      {m.adminReply && (
                        <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-950 space-y-0.5">
                          <p className="font-extrabold text-[11px] text-[#137A4B]">
                            Repons Ekip Fòtres:
                          </p>
                          <p>{m.adminReply}</p>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
