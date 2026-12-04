import React, { useEffect, useRef, useState } from 'react';
import {
  Bot,
  Camera,
  ExternalLink,
  ImagePlus,
  Loader2,
  Phone,
  RotateCcw,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import { compressImageToDataUrl, MONCASH_NUMBER } from '../types/fotres';
import {
  fetchWithCookieRecovery,
  GroundingSource,
  isCookieRedirectResponse,
  parseFlexibleAssistantPayload,
} from '../lib/apiFetch';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  imageDataUrl?: string;
  sources?: GroundingSource[];
  isError?: boolean;
  isCookieSessionBlocked?: boolean;
  retryPayload?: {
    text: string;
    imageDataUrl?: string | null;
  };
}

interface AssistantModalProps {
  open: boolean;
  onOpen: () => void;
  onClose: () => void;
  initialPrompt?: string | null;
  onClearInitialPrompt?: () => void;
  hideTrigger?: boolean;
}

const WELCOME_MESSAGE: ChatMessage = {
  id: 'welcome',
  role: 'assistant',
  text: 'Bonjou! Mwen se Asistan Fòtres **Ilimite** Fòtres Mikro Kredi S.A.\n\nOu kapab **poze m NENPÒT kesyon sou sèvis nou yo** (Prè Rapid 5,000 ak 50,000,000 Goud a 30% enterè fiks, **Sòl Fòtres Gratis Pou Antre** 100G a 1,000G/jou, Pèman *202# MonCash/Natcash, **Sistèm Jackpot Fòtres (3 Nivo : MAX 10,000G, SILVER 5,000G, BRONZE 2,000G)**, Epay Bloke, Asirans, Kat Debi, Kondisyon Jeneral Itilizasyon, Tournoi du Savoir) **ak nenpòt sijè jeneral** (biznis, kalkil, lekòl, tradiksyon, ekri lèt/CV, oswa foto resi/dokiman) 24/7!',
};

const QUICK_QUESTIONS = [
  'Kijan pou m peye ak *202# sou MonCash oswa Natcash?',
  'Ki to enterè prè a (30% fiks) ak frè enskripsyon 157.50 Goud la?',
  'Kijan Sòl Fòtres (100G a 1,000G / 15 plas) mache?',
  'Ki adrès biwo Delmas 24 ak Solino yo?',
];

function getInstantFaqReply(rawMessage: string): string | null {
  const q = rawMessage
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();

  if (!q || q.length > 180) return null;

  // 1. *202# MonCash / Natcash payment instructions
  if (
    q.includes('*202#') ||
    ((q.includes('moncash') || q.includes('natcash')) &&
      (q.includes('peye') || q.includes('kijan') || q.includes('nimewo') || q.includes('voye')))
  ) {
    return (
      'Konpoze **`*202#`** sou telefòn ou pou w voye **157.50 Goud** dirèkteman sou **MonCash Digicel** `+509 4448-4688` (`44484688`) oswa **Natcash Natcom** `+509 4034-2846` (`40342846`). ' +
      'Apre transfè a, antre Nimewo ID Tranzaksyon SMS la epi voye foto klè resi a pou Sistèm Kontwòl Otomatik Biwo Fòtres Mikro Kredi a konfime ke kòd la koresponn ak resi a. ' +
      'Pa janm bay okenn ajan lajan kach nan men l pou enskripsyon sou sit la.'
    );
  }

  // 2. 30% fixed rate & 157.50 Goud registration fee
  if (
    q.includes('157.50') ||
    (q.includes('30%') && (q.includes('to') || q.includes('entere') || q.includes('pre') || q.includes('fre'))) ||
    (q.includes('to entere') && q.includes('pre'))
  ) {
    return (
      'To enterè prè a se **30% fiks** divize pa kantite mwa ou chwazi (**1 rive 12 mwa**; montan soti **5,000 rive 50,000,000 Goud**). ' +
      'Frè enskripsyon ak analiz la se **157.50 Goud** (150 Goud + 7.50 Goud Asirans Ti Machann) ki peye via **`*202#`** MonCash oswa Natcash. ' +
      'Touswit apre validasyon, ou pase tès evalyasyon 20 kesyon an (nòt minimòm 18/20).'
    );
  }

  // 3. Sòl Fòtres rules & payouts
  if (
    q.includes('sol fotres') ||
    (q.includes('sol') && (q.includes('15 plas') || q.includes('100g') || q.includes('1,000g') || q.includes('mache')))
  ) {
    return (
      '**Sòl Fòtres** se **Gratis pou antre (0 Goud)** ak **15 plas** pou chak gwoup epi moun touche **chak 8 jou** (5% frè biwo dedwi deja): ' +
      '**100 G/jou → 11,400 G**, **150 G → 17,100 G**, **250 G → 28,500 G**, **500 G → 57,000 G**, **1,000 G → 114,000 G**. ' +
      'Ou bezwen foto pyès idantite w ak selfie verifye pa Sistèm Kontwòl Otomatik Biwo Fòtres Mikro Kredi a pou enskri. Si yon manm fè **2 jou oswa plis** san l pa peye, yo retire l nan gwoup la.'
    );
  }

  // 4. Delmas 24 / Solino office addresses
  if (
    (q.includes('adres') || q.includes('kote') || q.includes('ki kote') || q.includes('biwo')) &&
    (q.includes('delmas') || q.includes('solino') || q.includes('biwo'))
  ) {
    return (
      'Biwo ofisyèl **Fòtres Mikro Kredi S.A.** yo se: **Sikisal #1 Delmas 24** (Ri Sen Lwi #14, toupre kafou Delmas 24 · `+509 4448-4688`) ak **Sikisal #2 Solino** (Kafou prensipal toupre mache a · `+509 4034-2846`), plis pwen sèvis **Delmas 30**. ' +
      'Biwo yo louvri **Lendi rive Samdi**.'
    );
  }

  return null;
}

function renderFormattedText(text: string) {
  const lines = text.split('\n');
  return lines.map((line, lineIdx) => {
    const parts = line.split(/(\*\*[^*]+\*\*)/g);
    return (
      <React.Fragment key={lineIdx}>
        {parts.map((part, partIdx) => {
          if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
            return (
              <strong key={partIdx} className="font-extrabold">
                {part.slice(2, -2)}
              </strong>
            );
          }
          return <React.Fragment key={partIdx}>{part}</React.Fragment>;
        })}
        {lineIdx < lines.length - 1 && <br />}
      </React.Fragment>
    );
  });
}

export const AssistantModal: React.FC<AssistantModalProps> = ({
  open,
  onOpen,
  onClose,
  initialPrompt,
  onClearInitialPrompt,
  hideTrigger = false,
}) => {
  const [messages, setMessages] = useState<ChatMessage[]>([WELCOME_MESSAGE]);
  const [input, setInput] = useState('');
  const [pendingImage, setPendingImage] = useState<string | null>(null);
  const [compressingImage, setCompressingImage] = useState(false);
  const [imageError, setImageError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [streamingId, setStreamingId] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const bottomRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading, open, pendingImage]);

  const handleAttachFile = async (file: File | undefined | null) => {
    if (!file) return;
    setImageError(null);
    if (!file.type.startsWith('image/')) {
      setImageError('Tanpri chwazi yon fichye imaj (JPG, PNG, WEBP).');
      return;
    }
    setCompressingImage(true);
    try {
      const compressed = await compressImageToDataUrl(file, {
        maxWidth: 600,
        quality: 0.65,
      });
      setPendingImage(compressed);
    } catch (err) {
      setImageError(
        err instanceof Error ? err.message : 'Pa t kapab prepare foto a. Tanpri eseye yon lòt.'
      );
    } finally {
      setCompressingImage(false);
    }
  };

  const handleResetChat = () => {
    if (loading) return;
    setMessages([WELCOME_MESSAGE]);
    setInput('');
    setPendingImage(null);
    setImageError(null);
  };

  const sendMessage = async (textToSend: string, imageOverride?: string | null) => {
    const trimmed = textToSend.trim();
    const imgToSend = imageOverride !== undefined ? imageOverride : pendingImage;
    if ((!trimmed && !imgToSend) || loading || compressingImage) return;

    const instantReply = !imgToSend && trimmed ? getInstantFaqReply(trimmed) : null;
    if (instantReply) {
      const now = Date.now();
      const userMsg: ChatMessage = {
        id: `u_${now}`,
        role: 'user',
        text: trimmed,
      };
      const assistantMsg: ChatMessage = {
        id: `a_fast_${now + 1}`,
        role: 'assistant',
        text: instantReply,
      };
      setMessages((prev) => [...prev, userMsg, assistantMsg]);
      setInput('');
      setPendingImage(null);
      setImageError(null);
      return;
    }

    const userMsg: ChatMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      text: trimmed || (imgToSend ? 'Analize foto sa a pou mwen.' : ''),
      ...(imgToSend ? { imageDataUrl: imgToSend } : {}),
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setPendingImage(null);
    setImageError(null);
    setLoading(true);

    try {
      const historyPayload = nextHistory
        .slice(1, -1)
        .filter((m) => !m.isError)
        .slice(-20)
        .map((m) => ({
          role: m.role,
          text: m.text,
          ...(m.imageDataUrl ? { imageDataUrl: m.imageDataUrl } : {}),
        }));

      const requestNonStreamFallback = async (): Promise<{
        ok: boolean;
        status: number;
        reply?: string;
        error?: string;
        errorCode?: string;
        sources?: GroundingSource[];
        isCookieSessionBlocked?: boolean;
      }> => {
        const resFallback = await fetchWithCookieRecovery('/api/assistant', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: trimmed,
            imageDataUrl: imgToSend || undefined,
            history: historyPayload,
            stream: false,
          }),
        });
        const body = await parseFlexibleAssistantPayload(resFallback);
        return { ok: resFallback.ok && !body.isCookieSessionBlocked, status: resFallback.status, ...body };
      };

      const response = await fetchWithCookieRecovery('/api/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          imageDataUrl: imgToSend || undefined,
          history: historyPayload,
          stream: true,
        }),
      });

      const contentType = (response.headers.get('content-type') || '').toLowerCase();

      if (
        response.ok &&
        !isCookieRedirectResponse(response) &&
        contentType.includes('text/event-stream') &&
        response.body
      ) {
        const currentStreamId = `a_${Date.now()}`;
        let bubbleCreated = false;
        let streamErrorMsg: string | null = null;
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        const processEvents = (events: string[]): boolean => {
          for (const evt of events) {
            const dataLine = evt
              .split(/\r?\n/)
              .find((line) => line.startsWith('data: '));
            if (!dataLine) continue;
            try {
              const payload = JSON.parse(dataLine.slice(6)) as {
                delta?: string;
                done?: boolean;
                error?: string;
                sources?: GroundingSource[];
              };
              if (payload.error) {
                streamErrorMsg = payload.error;
                return true;
              }
              if (payload.delta) {
                if (!bubbleCreated) {
                  bubbleCreated = true;
                  setStreamingId(currentStreamId);
                  setMessages((prev) => [
                    ...prev,
                    { id: currentStreamId, role: 'assistant', text: payload.delta || '' },
                  ]);
                } else {
                  setMessages((prev) =>
                    prev.map((m) =>
                      m.id === currentStreamId ? { ...m, text: `${m.text}${payload.delta}` } : m
                    )
                  );
                }
              }
              if (payload.done && Array.isArray(payload.sources) && payload.sources.length > 0) {
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === currentStreamId ? { ...m, sources: payload.sources } : m
                  )
                );
              }
            } catch {
              // Ignore malformed partial SSE frames
            }
          }
          return false;
        };

        try {
          while (true) {
            const { value, done } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });
            const events = buffer.split(/\r?\n\r?\n/);
            buffer = events.pop() || '';
            if (processEvents(events)) break;
          }
          if (!streamErrorMsg && buffer.trim()) {
            processEvents([buffer]);
          }
        } catch {
          if (!bubbleCreated) {
            streamErrorMsg = 'Koneksyon difizyon Asistan Fòtres la koupe.';
          }
        }

        if (bubbleCreated && !streamErrorMsg) {
          return;
        }

        if (bubbleCreated && streamErrorMsg) {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === currentStreamId
                ? {
                    ...m,
                    text: streamErrorMsg || m.text,
                    isError: true,
                    retryPayload: { text: trimmed, imageDataUrl: imgToSend || null },
                  }
                : m
            )
          );
          return;
        }

        // Stream yielded no answer before closing or errored -> retry once via standard JSON mode
        const fallback = await requestNonStreamFallback();
        if (fallback.ok && fallback.reply) {
          setMessages((prev) => [
            ...prev,
            {
              id: currentStreamId,
              role: 'assistant',
              text: fallback.reply || '',
              sources: Array.isArray(fallback.sources) ? fallback.sources : undefined,
            },
          ]);
          return;
        }

        setMessages((prev) => [
          ...prev,
          {
            id: currentStreamId,
            role: 'assistant',
            text:
              fallback.error ||
              streamErrorMsg ||
              'Eskize m, mwen pa t resevwa okenn repons nan men sèvè a. Tanpri eseye ankò.',
            isError: true,
            isCookieSessionBlocked: fallback.isCookieSessionBlocked,
            retryPayload: { text: trimmed, imageDataUrl: imgToSend || null },
          },
        ]);
        return;
      }

      const data = await parseFlexibleAssistantPayload(response);

      if (data.isCookieSessionBlocked) {
        setMessages((prev) => [
          ...prev,
          {
            id: `a_${Date.now()}`,
            role: 'assistant',
            text:
              data.error ||
              'Sesyon navigatè a bloke nan aperçu mobil la. Klike sou « Rafrechi Paj la » anba a pou aktive Asistan Fòtres la.',
            isError: true,
            isCookieSessionBlocked: true,
            retryPayload: { text: trimmed, imageDataUrl: imgToSend || null },
          },
        ]);
        return;
      }

      if (
        (!response.ok || !data.reply) &&
        data.errorCode !== 'GEMINI_API_KEY_MISSING' &&
        (response.status >= 500 || response.status === 504 || response.status === 200)
      ) {
        const retryJson = await requestNonStreamFallback();
        if (retryJson.ok && retryJson.reply) {
          setMessages((prev) => [
            ...prev,
            {
              id: `a_${Date.now()}`,
              role: 'assistant',
              text: retryJson.reply || '',
              sources: Array.isArray(retryJson.sources) ? retryJson.sources : undefined,
            },
          ]);
          return;
        }
      }

      if (!response.ok || !data.reply) {
        const errText =
          data.error ||
          'Eskize m, Asistan Fòtres la jwenn yon ti pwoblèm momantanman. Tanpri eseye ankò oswa rele +509 4448-4688.';
        setMessages((prev) => [
          ...prev,
          {
            id: `a_${Date.now()}`,
            role: 'assistant',
            text: errText,
            isError: true,
            isCookieSessionBlocked: data.isCookieSessionBlocked,
            retryPayload: { text: trimmed, imageDataUrl: imgToSend || null },
          },
        ]);
        return;
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `a_${Date.now()}`,
          role: 'assistant',
          text: data.reply || '',
          sources: Array.isArray(data.sources) ? data.sources : undefined,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `a_${Date.now()}`,
          role: 'assistant',
          text: 'Koneksyon an koupe momantanman. Tanpri tcheke entènèt ou epi eseye ankò, oswa rele biwo Delmas 24 nan +509 4448-4688.',
          isError: true,
          retryPayload: { text: trimmed, imageDataUrl: imgToSend || null },
        },
      ]);
    } finally {
      setLoading(false);
      setStreamingId(null);
    }
  };

  useEffect(() => {
    if (open && initialPrompt) {
      const p = initialPrompt;
      onClearInitialPrompt?.();
      void sendMessage(p, null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialPrompt]);

  const handlePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (let i = 0; i < items.length; i++) {
      if (items[i].type.startsWith('image/')) {
        const file = items[i].getAsFile();
        if (file) {
          e.preventDefault();
          void handleAttachFile(file);
          return;
        }
      }
    }
  };

  return (
    <>
      {!open && !hideTrigger && (
        <button
          type="button"
          onClick={onOpen}
          className="fixed bottom-20 right-4 md:bottom-6 md:right-6 z-40 h-12 px-4 rounded-2xl bg-[#0B2241] hover:bg-[#14335d] text-white shadow-xl shadow-slate-900/20 flex items-center gap-2.5 text-xs font-bold transition-transform active:scale-95 no-print"
        >
          <Bot className="w-4 h-4 text-[#FACC15] shrink-0" />
          <span className="whitespace-nowrap">Asistan Fòtres</span>
        </button>
      )}

      {open && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-end md:items-center justify-center md:p-4 no-print"
          role="dialog"
          aria-modal="true"
          aria-label="Asistan Fòtres"
        >
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              const file = e.dataTransfer?.files?.[0];
              if (file) void handleAttachFile(file);
            }}
              className={`relative bg-white w-full md:max-w-xl h-[88vh] md:h-[680px] rounded-t-3xl md:rounded-3xl shadow-2xl flex flex-col overflow-hidden border transition-colors text-left ${
              isDragging ? 'border-[#f39c12] ring-4 ring-[#f39c12]/30' : 'border-slate-200'
            }`}
          >
            {/* Header */}
            <div className="bg-[#0B2241] text-white px-5 py-4 flex items-center justify-between gap-3 shrink-0 text-left">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center shrink-0">
                  <Sparkles className="w-5 h-5 text-[#FACC15]" />
                </div>
                <div className="min-w-0 text-left">
                  <h3 className="text-sm font-extrabold flex flex-wrap items-center gap-1.5">
                    <span>Asistan Fòtres</span>
                    <span className="px-2 py-0.5 rounded-md bg-[#f39c12] text-[#0B2241] text-[10px] font-extrabold">
                      Ilimite 24/7
                    </span>
                  </h3>
                  <p className="text-[11px] text-slate-300 leading-snug break-words">
                    Tout Sijè + Analiz Foto · Repons Rapid an Kreyòl
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={handleResetChat}
                  disabled={loading}
                  title="Nouvo Konvèsasyon"
                  aria-label="Nouvo Konvèsasyon"
                  className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 disabled:opacity-50 flex items-center justify-center text-white"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
                <a
                  href={`tel:${MONCASH_NUMBER.replace(/\s+/g, '')}`}
                  title="Rele Ajan Fòtres"
                  className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center text-[#FACC15]"
                >
                  <Phone className="w-4 h-4" />
                </a>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Fèmen"
                  className="w-9 h-9 rounded-xl hover:bg-white/10 flex items-center justify-center text-white"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#F8FAFC] text-left">
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-relaxed space-y-2 text-left ${
                      msg.role === 'user'
                        ? 'bg-[#0B2241] text-white rounded-br-sm'
                        : msg.isError
                          ? 'bg-red-50 text-red-800 border border-red-200 rounded-bl-sm'
                          : 'bg-white text-slate-800 border border-slate-200 shadow-2xs rounded-bl-sm'
                    }`}
                  >
                    {msg.imageDataUrl && (
                      <img
                        src={msg.imageDataUrl}
                        alt="Foto kliyan an voye"
                        className="w-full max-h-56 object-contain rounded-xl bg-black/10 border border-white/20"
                      />
                    )}
                    <div>{renderFormattedText(msg.text)}</div>
                    {msg.isError && (msg.retryPayload || msg.isCookieSessionBlocked) && (
                      <div className="pt-1 flex flex-wrap gap-2">
                        {msg.isCookieSessionBlocked && (
                          <>
                            <button
                              type="button"
                              onClick={() => window.location.reload()}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0B2241] hover:bg-[#14335d] text-white text-xs font-bold transition-colors"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                              <span>Rafrechi Paj la</span>
                            </button>
                            <a
                              href={typeof window !== 'undefined' ? window.location.href : '/'}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-red-300 hover:bg-red-100 text-red-800 text-xs font-bold transition-colors"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                              <span>Ouvri nan Nouvo Onglè</span>
                            </a>
                          </>
                        )}
                        {msg.retryPayload && (
                          <button
                            type="button"
                            disabled={loading}
                            onClick={() =>
                              void sendMessage(
                                msg.retryPayload?.text || '',
                                msg.retryPayload?.imageDataUrl ?? null
                              )
                            }
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-red-700 hover:bg-red-800 disabled:opacity-50 text-white text-xs font-bold transition-colors"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Reseye kounye a</span>
                          </button>
                        )}
                      </div>
                    )}
                    {msg.sources && msg.sources.length > 0 && (
                      <div className="pt-2 border-t border-slate-100 flex flex-wrap gap-1.5">
                        {msg.sources.map((src, idx) => (
                          <a
                            key={`${src.uri}_${idx}`}
                            href={src.uri}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 hover:bg-slate-200 text-[#0B2241] text-[10px] font-semibold max-w-[200px]"
                          >
                            <ExternalLink className="w-2.5 h-2.5 shrink-0" />
                            <span className="truncate">{src.title}</span>
                          </a>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ))}
              {loading && !streamingId && (
                <div className="flex justify-start">
                  <div className="bg-white border border-slate-200 rounded-2xl px-4 py-3 text-xs text-slate-600 flex items-center gap-2 shadow-2xs">
                    <Loader2 className="w-4 h-4 animate-spin text-[#0B2241]" />
                    <span>Asistan Fòtres la ap reflechi ak analize demann ou an...</span>
                  </div>
                </div>
              )}
              <div ref={bottomRef} />
            </div>

            {/* Composer & Photo Upload */}
            <div className="border-t border-slate-200 bg-white p-3 space-y-2.5 shrink-0">
              <div className="flex gap-2 overflow-x-auto pb-1">
                {QUICK_QUESTIONS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    disabled={loading}
                    onClick={() => void sendMessage(q, null)}
                    className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#0B2241] text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
                  >
                    {q}
                  </button>
                ))}
              </div>

              {imageError && (
                <div className="px-3 py-2 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-semibold flex items-center justify-between gap-2">
                  <span>{imageError}</span>
                  <button
                    type="button"
                    onClick={() => setImageError(null)}
                    className="text-red-700 hover:text-red-900"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {compressingImage && (
                <div className="px-3 py-2 rounded-xl bg-amber-50 border border-[#f39c12]/40 text-xs text-[#0B2241] font-bold flex items-center gap-2">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#f39c12]" />
                  <span>Ap optimize foto a pou analiz rapid...</span>
                </div>
              )}

              {pendingImage && !compressingImage && (
                <div className="flex items-center justify-between gap-3 p-2 rounded-2xl bg-slate-50 border border-[#0B2241]/20">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <img
                      src={pendingImage}
                      alt="Foto ki tache"
                      className="w-12 h-12 rounded-xl object-cover border border-slate-200 shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-[#0B2241] break-words">
                        Foto tache ak mesaj la ✓
                      </p>
                      <p className="text-[11px] text-slate-500 break-words">
                        Ekri kesyon w lan oswa peze Voye dirèkteman
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPendingImage(null)}
                    aria-label="Retire foto a"
                    className="w-8 h-8 rounded-xl bg-white border border-slate-200 hover:bg-red-50 text-slate-600 hover:text-red-600 flex items-center justify-center shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              {/* Hidden file inputs for photo gallery and direct mobile camera */}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  void handleAttachFile(file);
                }}
              />
              <input
                ref={cameraInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  void handleAttachFile(file);
                }}
              />

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void sendMessage(input);
                }}
                className="flex items-center gap-1.5 sm:gap-2"
              >
                <button
                  type="button"
                  disabled={loading || compressingImage}
                  onClick={() => fileInputRef.current?.click()}
                  title="Mete yon Foto (Galri / Fichye)"
                  aria-label="Mete yon Foto"
                  className="h-11 px-3 rounded-2xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[#0B2241] flex items-center gap-1.5 text-xs font-bold shrink-0 transition-colors disabled:opacity-50"
                >
                  <ImagePlus className="w-4 h-4 text-[#137A4B]" />
                  <span className="hidden sm:inline">Mete Foto</span>
                </button>
                <button
                  type="button"
                  disabled={loading || compressingImage}
                  onClick={() => cameraInputRef.current?.click()}
                  title="Pran yon Foto ak Kamera"
                  aria-label="Pran Foto"
                  className="w-11 h-11 rounded-2xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[#0B2241] flex items-center justify-center shrink-0 transition-colors disabled:opacity-50 sm:hidden"
                >
                  <Camera className="w-4 h-4 text-[#0B2241]" />
                </button>
                <textarea
                  rows={1}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onPaste={handlePaste}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      if (!loading && !compressingImage && (input.trim() || pendingImage)) {
                        void sendMessage(input);
                      }
                    }
                  }}
                  placeholder={
                    pendingImage
                      ? 'Kisa w vle mwen tcheke nan foto sa a?...'
                      : 'Poze NENPÒT kesyon oswa mete yon foto...'
                  }
                  className="flex-1 min-w-0 min-h-[44px] max-h-28 py-2.5 px-3.5 rounded-2xl border border-slate-200 bg-slate-50 text-sm resize-none focus:outline-none focus:border-[#0B2241] focus:bg-white"
                />
                <button
                  type="submit"
                  disabled={loading || compressingImage || (!input.trim() && !pendingImage)}
                  aria-label="Voye"
                  className="w-11 h-11 rounded-2xl bg-[#0B2241] hover:bg-[#14335d] disabled:bg-slate-300 text-white flex items-center justify-center transition-colors shrink-0"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
