import React, { useEffect, useRef, useState } from 'react';
import {
  Bot,
  Camera,
  ImagePlus,
  Loader2,
  RotateCcw,
  Send,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  fetchWithCookieRecovery,
  parseFlexibleAssistantPayload,
} from '../lib/apiFetch';
import { compressImageToDataUrl, formatGoud } from '../types/fotres';

export interface AdminSiteSnapshot {
  generatedAtHaiti: {
    dateKey: string;
    dateLabel: string;
    timeLabel: string;
    periodSlot: string;
    countdown: string;
  };
  summary: {
    clientsCount: number;
    totalRegistrationsAllTime: number;
    todayRegistrationsCount: number;
    currentPeriod8hRegistrationsCount: number;
    loanApplications: {
      total: number;
      businessLoanCount: number;
      businessIdeaCount: number;
      pendingAnkou: number;
      qualifiedForTestPass: number;
      approvedDisbursed: number;
      blocked15Days: number;
      rejectedPaKalifye: number;
      totalDisbursedAllTimeGoud: number;
      todayDisbursedCount: number;
      todayDisbursedAmountGoud: number;
      idStatusCounts: {
        Bon: number;
        Espire: number;
        PaKle: number;
        PaValid: number;
        TannVerifikasyon: number;
      };
      duplicateIdKeysCount: number;
    };
    tournament: {
      registeredCount: number;
      maxCapacity: number;
      remainingSeats: number;
      todayCount: number;
      ankouCount: number;
      apwouveCount: number;
      paKalifyeCount: number;
    };
    blockedSavings: {
      totalReservations: number;
      todayCount: number;
      reservedCount: number;
      activeSignedCount: number;
      finishedPaidCount: number;
      canceledCount: number;
      totalPrincipalGoud: number;
      totalReturnGoud: number;
    };
    insuranceClaims: {
      total: number;
      ankouCount: number;
      pozPreCount: number;
      apwouveDebousmanCount: number;
      paKalifyeCount: number;
      totalApprovedAmountGoud: number;
    };
    loyalty: {
      profilesCount: number;
      qualified30PlusCount: number;
      pendingOpsCount: number;
      confirmedOpsCount: number;
      rejectedOpsCount: number;
      revertedOpsCount: number;
    };
    communications: {
      supportTotal: number;
      supportUnansweredNouvoCount: number;
      supportAnsweredCount: number;
      disciplineTotal: number;
      disciplineUnacknowledgedCount: number;
      groupPostsTotal: number;
      auditReceiptsTotal: number;
    };
    todayFinancialsGoud: {
      registrationsCount: number;
      loanRegCount: number;
      businessLoanAppsCount: number;
      businessIdeaAppsCount: number;
      tourneyCount: number;
      loanRegAmount: number;
      tourneyAmount: number;
      insuranceAmount: number;
      loanPaymentAmount: number;
      totalAmount: number;
      officeBreakdown: {
        delmas24: { count: number; amount: number };
        solino: { count: number; amount: number };
        mobile: { count: number };
      };
    };
    today8hPeriods: Array<{
      slot: string;
      isCurrent: boolean;
      registrationsCount: number;
      loanRegCount: number;
      tourneyCount: number;
      totalAmount: number;
      loanPaymentAmount: number;
      insuranceAmount: number;
    }>;
    allTimeRecordedPaymentsGoud: {
      totalCount: number;
      totalAmount: number;
      repaymentAmount: number;
      insurance2PercentAmount: number;
      tourneyManualAmount: number;
      registrationManualAmount: number;
    };
    debitCardActivationRule?: string;
    idArchiveSummary?: {
      totalArchivedIds: number;
      cinCount: number;
      licenseCount: number;
      passportCount: number;
    };
    partners?: {
      totalCount: number;
      activeCount: number;
      suspendedCount: number;
      totalPayableBalanceGoud: number;
      totalPaidOutGoud: number;
      totalSalesVolumeGoud: number;
    };
    dynamicCaisse?: {
      startingBalanceRule: string;
      carriedOverBalanceGoud: number;
      currentSlotInflowsGoud: number;
      currentSlotOutflowsGoud: number;
      expectedOfficeBalanceGoud: number;
      depositCashBalanceGoud: number;
      operationsProfitBalanceGoud: number;
      currentSlotExpensesGoud: number;
      totalRecordedExpensesCount: number;
    };
  };
  details: {
    recentLoanApplications: Array<{
      id: string;
      type: string;
      fullName: string;
      phone: string;
      zone: string;
      businessType: string;
      amount: number;
      months: number;
      monthlyPayment: number;
      status: string;
      idType: string;
      idVerificationStatus: string;
      paymentMethod: string;
      transactionCode: string;
      createdAtHaiti: string;
      isBlocked15Days: boolean;
      remainingCooldownDays: number;
    }>;
    recentTournamentRegistrations: Array<{
      id: string;
      fullName: string;
      age: number;
      grade: string;
      phone: string;
      ticketCode: string;
      status: string;
      paymentMethod: string;
      transactionCode: string;
      dataValidated: boolean;
      createdAtHaiti: string;
    }>;
    recentBlockedSavings: Array<{
      id: string;
      fullName: string;
      phone: string;
      preferredBranch: string;
      amount: number;
      months: number;
      totalInterest: number;
      totalReturn: number;
      status: string;
      createdAtHaiti: string;
    }>;
    recentInsuranceClaims: Array<{
      id: string;
      userName: string;
      phone: string;
      zone: string;
      hardshipType: string;
      incidentDate: string;
      status: string;
      fieldInvestigationStatus: string;
      pauseDays: number;
      approvedAmount: number;
      pickupBranch: string;
      createdAtHaiti: string;
    }>;
    pendingAndRecentLoyaltyOps: Array<{
      id: string;
      userName: string;
      operationType: string;
      amount: number;
      paymentMethod: string;
      transactionCode: string;
      status: string;
      agentNote: string;
      createdAtHaiti: string;
    }>;
    topLoyaltyProfiles: Array<{
      displayName: string;
      points: number;
      demandsAccumulated: number;
      prizeQualified: boolean;
    }>;
    recentSupportMessages: Array<{
      id: string;
      userName: string;
      phone: string;
      topic: string;
      message: string;
      status: string;
      adminReply: string;
      createdAtHaiti: string;
    }>;
    recentDisciplineMessages: Array<{
      id: string;
      targetUserName: string;
      agentName: string;
      message: string;
      acknowledged: boolean;
      createdAtHaiti: string;
    }>;
    recentPayments: Array<{
      id: string;
      userName: string;
      category: string;
      amount: number;
      method: string;
      dateKey: string;
      periodSlot: string;
      note: string;
    }>;
    clientsDirectory: Array<{
      displayName: string;
      email: string;
      phone: string;
      zone: string;
      walletBalance: number;
      totalLoanDisbursed: number;
      totalPaymentsMade: number;
    }>;
    duplicateIdAlerts: Array<{
      idType: string;
      count: number;
      applicantNames: string[];
    }>;
    partnerBusinesses?: Array<{
      partnerCode: string;
      businessName: string;
      businessType: string;
      ownerFullName: string;
      addressZone: string;
      status: string;
      balanceGoud: number;
      totalSalesCount: number;
      totalSalesVolumeGoud: number;
    }>;
  };
}

interface AdminChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  imageDataUrl?: string;
  isError?: boolean;
}

interface AdminAssistantPanelProps {
  siteSnapshot: AdminSiteSnapshot;
  variant?: 'inline' | 'modal';
  onClose?: () => void;
}

const ADMIN_QUICK_QUESTIONS = [
  'Konbyen enskripsyon ki fèt jodi a ak tout tan?',
  'Konbyen demann prè ki fèt epi kiyès ki ankou?',
  'Fè m yon bilan kòb ki antre jodi a ak pa tranch 8h',
  'Ki dosye, mesaj kliyan, oswa verifikasyon fidelite ki ijan kounye a?',
  'Ki sitiyasyon Tournoi du Savoir ak Epay Bloke yo?',
  'Èske gen pyès idantite doublon oswa kliyan ki bloke 15 jou?',
];

function renderFormattedText(text: string) {
  const lines = text.split('\n');
  return lines.map((line, lineIdx) => {
    const parts = line.split(/(\*\*[^*]+\*\*)/g);
    return (
      <React.Fragment key={lineIdx}>
        {parts.map((part, partIdx) => {
          if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
            return (
              <strong key={partIdx} className="font-bold">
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

export const AdminAssistantPanel: React.FC<AdminAssistantPanelProps> = ({
  siteSnapshot,
  variant = 'inline',
  onClose,
}) => {
  const { user, isAdmin } = useAuth();
  const [messages, setMessages] = useState<AdminChatMessage[]>([
    {
      id: 'admin_welcome',
      role: 'assistant',
      text: `Bonjou **${user?.displayName || 'Ajan Direksyon'}**! Mwen se **Asistan Dijital Administrasyon Fòtres**.\n\nMwen konekte dirèkteman ak tout chif sit la kounye a (**${siteSnapshot.summary.totalRegistrationsAllTime} enskripsyon total**, **${siteSnapshot.summary.loanApplications.total} demann prè/ide**, **${siteSnapshot.summary.clientsCount} kliyan**). Poze m nenpòt kesyon sou enskripsyon yo, demann yo, lajan ki antre jodi a, mesaj kliyan, pwen fidelite, oswa pyès idantite.`,
    },
  ]);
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
  }, [messages, loading, pendingImage]);

  if (!isAdmin || !user) return null;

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
    setMessages([
      {
        id: `admin_welcome_${Date.now()}`,
        role: 'assistant',
        text: `Konvèsasyon an rekòmanse ak dènye done sit la (**${siteSnapshot.summary.totalRegistrationsAllTime} enskripsyon total**, **${siteSnapshot.summary.loanApplications.total} demann prè/ide**, **${formatGoud(siteSnapshot.summary.todayFinancialsGoud.totalAmount)} G** jodi a). Ki sa ou vle verifye kounye a?`,
      },
    ]);
    setInput('');
    setPendingImage(null);
    setImageError(null);
  };

  const sendMessage = async (textToSend: string, imageOverride?: string | null) => {
    const trimmed = textToSend.trim();
    const imgToSend = imageOverride !== undefined ? imageOverride : pendingImage;
    if ((!trimmed && !imgToSend) || loading || compressingImage) return;

    const userMsg: AdminChatMessage = {
      id: `adm_u_${Date.now()}`,
      role: 'user',
      text: trimmed || (imgToSend ? 'Analize foto sa a pou administrasyon an.' : ''),
      ...(imgToSend ? { imageDataUrl: imgToSend } : {}),
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setPendingImage(null);
    setImageError(null);
    setLoading(true);

    try {
      const idToken = await user.getIdToken();
      const historyPayload = nextHistory
        .slice(1, -1)
        .filter((m) => !m.isError)
        .slice(-10)
        .map((m) => ({
          role: m.role,
          text: m.text,
          ...(m.imageDataUrl ? { imageDataUrl: m.imageDataUrl } : {}),
        }));

      const requestBody = (streamMode: boolean) =>
        JSON.stringify({
          message: trimmed,
          imageDataUrl: imgToSend || undefined,
          history: historyPayload,
          siteSnapshot,
          stream: streamMode,
        });

      const requestNonStreamFallback = async (): Promise<{
        ok: boolean;
        reply?: string;
        error?: string;
        errorCode?: string;
      }> => {
        try {
          const fallbackRes = await fetchWithCookieRecovery('/api/admin-assistant', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${idToken}`,
            },
            body: requestBody(false),
          });
          const parsed = await parseFlexibleAssistantPayload(fallbackRes);
          return {
            ok: fallbackRes.ok && Boolean(parsed.reply),
            reply: parsed.reply,
            error: parsed.error,
            errorCode: parsed.errorCode,
          };
        } catch {
          return { ok: false };
        }
      };

      const response = await fetchWithCookieRecovery('/api/admin-assistant', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: requestBody(true),
      });

      const contentType = (response.headers.get('content-type') || '').toLowerCase();

      if (response.ok && contentType.includes('text/event-stream') && response.body) {
        const currentStreamId = `adm_a_${Date.now()}`;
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
            streamErrorMsg = 'Koneksyon difizyon Asistan Administrasyon an koupe.';
          }
        }

        if (bubbleCreated && !streamErrorMsg) {
          return;
        }

        if (bubbleCreated && streamErrorMsg) {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === currentStreamId
                ? { ...m, text: streamErrorMsg || m.text, isError: true }
                : m
            )
          );
          return;
        }

        const fallback = await requestNonStreamFallback();
        if (fallback.ok && fallback.reply) {
          setMessages((prev) => [
            ...prev,
            { id: currentStreamId, role: 'assistant', text: fallback.reply || '' },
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
              'Eskize m, Asistan Administrasyon an pa t resevwa repons lan. Tanpri eseye ankò.',
            isError: true,
          },
        ]);
        return;
      }

      const data = await parseFlexibleAssistantPayload(response);

      if (
        (!response.ok || !data.reply) &&
        !data.isCookieSessionBlocked &&
        data.errorCode !== 'GEMINI_API_KEY_MISSING' &&
        (response.status >= 500 || response.status === 504 || response.status === 200)
      ) {
        const retryJson = await requestNonStreamFallback();
        if (retryJson.ok && retryJson.reply) {
          setMessages((prev) => [
            ...prev,
            { id: `adm_a_${Date.now()}`, role: 'assistant', text: retryJson.reply || '' },
          ]);
          return;
        }
      }

      if (!response.ok || !data.reply) {
        const errText =
          data.error ||
          'Asistan Administrasyon an jwenn yon ti pwoblèm momantanman. Tanpri eseye ankò.';
        setMessages((prev) => [
          ...prev,
          { id: `adm_a_${Date.now()}`, role: 'assistant', text: errText, isError: true },
        ]);
        return;
      }

      setMessages((prev) => [
        ...prev,
        { id: `adm_a_${Date.now()}`, role: 'assistant', text: data.reply || '' },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `adm_a_${Date.now()}`,
          role: 'assistant',
          text: 'Koneksyon ak sèvè administrasyon an koupe momantanman. Tanpri tcheke entènèt ou epi eseye ankò.',
          isError: true,
        },
      ]);
    } finally {
      setLoading(false);
      setStreamingId(null);
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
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

  const containerClass =
    variant === 'modal'
      ? `relative bg-white w-full md:max-w-2xl h-[88vh] md:h-[700px] rounded-t-3xl md:rounded-3xl shadow-2xl flex flex-col overflow-hidden border transition-colors text-left ${
          isDragging ? 'border-[#f39c12] ring-4 ring-[#f39c12]/30' : 'border-slate-200'
        }`
      : `relative bg-white rounded-3xl border border-slate-200 flex flex-col overflow-hidden transition-colors text-left ${
          isDragging ? 'border-[#f39c12] ring-4 ring-[#f39c12]/25' : ''
        }`;

  return (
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
      className={containerClass}
    >
      {/* Top Bar */}
      <div className="bg-[#0B2241] text-white px-5 py-4 flex items-center justify-between gap-4 shrink-0 text-left">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center shrink-0">
            <Bot className="w-5 h-5 text-[#FACC15]" />
          </div>
          <div className="min-w-0 text-left">
            <div className="flex items-center gap-2 min-w-0">
              <h2 className="text-sm sm:text-base font-extrabold truncate">
                Asistan Dijital Administrasyon
              </h2>
              <ShieldCheck className="w-4 h-4 text-[#2ecc71] shrink-0" aria-hidden="true" />
            </div>
            <p className="text-[11px] text-slate-300 truncate tabular-nums">
              Aksè Ajan Sèlman · Done Sit la An Dirèk ({siteSnapshot.generatedAtHaiti.timeLabel})
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleResetChat}
            disabled={loading}
            title="Nouvo Konvèsasyon"
            className="h-9 px-3 rounded-xl bg-white/10 hover:bg-white/20 disabled:opacity-50 text-xs font-bold text-white flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Reyinisyalize</span>
          </button>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Fèmen"
              className="w-9 h-9 rounded-xl hover:bg-white/10 flex items-center justify-center text-white shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>
      </div>

      {/* Live Unboxed Operational Metadata Strip */}
      <div className="px-5 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 tabular-nums shrink-0 text-left">
        <span>
          Enskripsyon Total:{' '}
          <strong className="text-[#0B2241]">{siteSnapshot.summary.totalRegistrationsAllTime}</strong>
        </span>
        <span aria-hidden="true">·</span>
        <span>
          Jodi a:{' '}
          <strong className="text-[#0B2241]">{siteSnapshot.summary.todayRegistrationsCount}</strong>
        </span>
        <span aria-hidden="true">·</span>
        <span>
          Demann Prè/Ide:{' '}
          <strong className="text-[#0B2241]">{siteSnapshot.summary.loanApplications.total}</strong>{' '}
          ({siteSnapshot.summary.loanApplications.pendingAnkou} ankou)
        </span>
        <span aria-hidden="true">·</span>
        <span>
          Tournoi:{' '}
          <strong className="text-[#0B2241]">
            {siteSnapshot.summary.tournament.registeredCount} / {siteSnapshot.summary.tournament.maxCapacity}
          </strong>
        </span>
        <span aria-hidden="true">·</span>
        <span>
          Lajan Jodi a:{' '}
          <strong className="text-[#137A4B]">
            {formatGoud(siteSnapshot.summary.todayFinancialsGoud.totalAmount)} G
          </strong>
        </span>
      </div>

      {/* Messages Feed */}
      <div
        className={`flex-1 overflow-y-auto p-4 sm:p-5 space-y-3 bg-[#F8FAFC] text-left ${
          variant === 'inline' ? 'min-h-[380px] max-h-[540px]' : ''
        }`}
      >
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            <div
              className={`max-w-[90%] rounded-2xl px-4 py-3 text-sm leading-relaxed space-y-2 tabular-nums text-left ${
                msg.role === 'user'
                  ? 'bg-[#0B2241] text-white rounded-br-sm'
                  : msg.isError
                    ? 'bg-red-50 text-red-800 border border-red-200 rounded-bl-sm'
                    : 'bg-white text-slate-800 border border-slate-200 rounded-bl-sm'
              }`}
            >
              {msg.imageDataUrl && (
                <img
                  src={msg.imageDataUrl}
                  alt="Dokiman ajan an voye"
                  className="w-full max-h-56 object-contain rounded-xl bg-black/5 border border-slate-200"
                />
              )}
              <div>{renderFormattedText(msg.text)}</div>
            </div>
          </div>
        ))}
        {loading && !streamingId && (
          <div className="flex justify-start">
            <div className="bg-white border border-slate-200 rounded-2xl px-4 py-3 text-xs text-slate-600 flex items-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-[#0B2241]" />
              <span>Asistan Administrasyon an ap kalkile ak verifye done sit la...</span>
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Quick Prompts & Composer */}
      <div className="border-t border-slate-200 bg-white p-3.5 sm:p-4 space-y-2.5 shrink-0">
        <div className="flex gap-2 overflow-x-auto pb-1">
          {ADMIN_QUICK_QUESTIONS.map((q) => (
            <button
              key={q}
              type="button"
              disabled={loading}
              onClick={() => void sendMessage(q, null)}
              className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-[#0B2241] text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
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
            <span>Ap prepare imaj la pou analiz...</span>
          </div>
        )}

        {pendingImage && !compressingImage && (
          <div className="flex items-center justify-between gap-3 p-2 rounded-2xl bg-slate-50 border border-[#0B2241]/20">
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src={pendingImage}
                alt="Foto tache"
                className="w-12 h-12 rounded-xl object-cover border border-slate-200 shrink-0"
              />
              <div className="min-w-0">
                <p className="text-xs font-bold text-[#0B2241] truncate">Foto tache ✓</p>
                <p className="text-[11px] text-slate-500 truncate">
                  Ekri kesyon w lan oswa peze Voye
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
          className="flex items-center gap-2"
        >
          <button
            type="button"
            disabled={loading || compressingImage}
            onClick={() => fileInputRef.current?.click()}
            title="Mete yon Foto"
            aria-label="Mete yon Foto"
            className="h-11 px-3 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[#0B2241] flex items-center gap-1.5 text-xs font-bold whitespace-nowrap shrink-0 transition-colors disabled:opacity-50"
          >
            <ImagePlus className="w-4 h-4 text-[#137A4B]" />
            <span className="hidden sm:inline">Mete Foto</span>
          </button>
          <button
            type="button"
            disabled={loading || compressingImage}
            onClick={() => cameraInputRef.current?.click()}
            title="Pran yon Foto"
            aria-label="Pran Foto"
            className="w-11 h-11 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[#0B2241] flex items-center justify-center shrink-0 transition-colors disabled:opacity-50 sm:hidden"
          >
            <Camera className="w-4 h-4 text-[#0B2241]" />
          </button>
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onPaste={handlePaste}
            placeholder="Mande asistan an: konbyen enskripsyon, konbyen demann, kòb jodi a..."
            className="flex-1 min-w-0 h-11 px-3.5 rounded-xl border border-slate-200 bg-slate-50 text-sm focus:outline-none focus:border-[#0B2241] focus:bg-white"
          />
          <button
            type="submit"
            disabled={loading || compressingImage || (!input.trim() && !pendingImage)}
            aria-label="Voye"
            className="h-11 px-4 rounded-xl bg-[#0B2241] hover:bg-[#14335d] disabled:bg-slate-300 text-white flex items-center justify-center gap-1.5 text-xs font-bold whitespace-nowrap shrink-0 transition-colors"
          >
            <Send className="w-4 h-4" />
            <span className="hidden sm:inline">Mande</span>
          </button>
        </form>
      </div>
    </div>
  );
};
