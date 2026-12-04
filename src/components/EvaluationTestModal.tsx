import React, { useCallback, useEffect, useRef, useState } from 'react';
import { doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Clock,
  Lock,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Timer,
  X,
  XCircle,
} from 'lucide-react';
import {
  EVAL_PASS_SCORE,
  EVAL_QUESTION_SECONDS,
  EVAL_QUIZ_COUNT,
  EVAL_TOTAL_SECONDS,
  pickRandomizedEvaluationQuiz,
  type RandomizedEvaluationQuestion,
} from '../data/evaluationQuestions';
import { db, logFirestoreListenerError, OperationType } from '../lib/firebase';
import { syncRegisteredIdForLoanApp } from '../lib/idRegistry';
import {
  formatGoud,
  getHaitiTimeInfo,
  TEST_FAIL_COOLDOWN_MS,
  type LoanApplication,
  type LoanStatus,
} from '../types/fotres';

type TestPhase = 'intro' | 'running' | 'passed' | 'failed' | 'cheated';

interface EvaluationTestModalProps {
  open: boolean;
  app: LoanApplication | null;
  previewMode?: boolean;
  onClose: () => void;
}

function formatSecondsMmSs(totalSec: number): string {
  const safe = Math.max(0, Math.floor(totalSec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export const EvaluationTestModal: React.FC<EvaluationTestModalProps> = ({
  open,
  app,
  previewMode = false,
  onClose,
}) => {
  const [phase, setPhase] = useState<TestPhase>('intro');
  const [questions, setQuestions] = useState<RandomizedEvaluationQuestion[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [timeLeft, setTimeLeft] = useState(EVAL_QUESTION_SECONDS);
  const [totalTimeLeft, setTotalTimeLeft] = useState(EVAL_TOTAL_SECONDS);
  const [score, setScore] = useState(0);
  const [savingResult, setSavingResult] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [cheatReason, setCheatReason] = useState<string>('');
  const [unlockDateText, setUnlockDateText] = useState<string>('');

  const finishedRef = useRef(false);
  const scoreRef = useRef(0);
  const currentIdxRef = useRef(0);
  const questionsRef = useRef<RandomizedEvaluationQuestion[]>([]);

  useEffect(() => {
    if (open) {
      setPhase('intro');
      setQuestions([]);
      questionsRef.current = [];
      setCurrentIdx(0);
      currentIdxRef.current = 0;
      setTimeLeft(EVAL_QUESTION_SECONDS);
      setTotalTimeLeft(EVAL_TOTAL_SECONDS);
      setScore(0);
      scoreRef.current = 0;
      setSavingResult(false);
      setSaveError(null);
      setCheatReason('');
      setUnlockDateText('');
      finishedRef.current = false;
    }
  }, [open, app?.id]);

  const persistResult = useCallback(
    async (outcome: 'passed' | 'failed' | 'cheated', finalScore: number) => {
      const nowMs = Date.now();
      const unlockInfo = getHaitiTimeInfo(new Date(nowMs + TEST_FAIL_COOLDOWN_MS));
      setUnlockDateText(unlockInfo.dateLabel);

      if (previewMode || !app) {
        return;
      }

      setSavingResult(true);
      setSaveError(null);
      const nextStatus: LoanStatus =
        outcome === 'passed' ? '🎉 Kalifye pou Prè' : '⏳ Pa Pase Tès la (Bloke 15 Jou)';

      const pct = Math.round((finalScore / EVAL_QUIZ_COUNT) * 100);
      const adminNote =
        outcome === 'passed'
          ? `✅ Kliyan pase Tès Evalyasyon Kredi a ak ${finalScore}/${EVAL_QUIZ_COUNT} (${pct}%). Kounye a dosye a nan etap : Sipèvizyon Anketè Teren.`
          : outcome === 'cheated'
            ? `🚫 TÈS ANILE POU TRICHRI : Sistèm anti-trichri a detekte chanjman fenèt/aplikasyon pandan egzamen an (${finalScore}/${EVAL_QUIZ_COUNT} · ${pct}%). Demann anile epi kont bloke 15 jou (jouk ${unlockInfo.dateLabel}).`
            : `⏳ Kliyan pa pase Tès Evalyasyon Kredi a (${finalScore}/${EVAL_QUIZ_COUNT} · ${pct}%). Demann lan anile otomatikman epi kont bloke pou 15 jou (jouk ${unlockInfo.dateLabel}).`;

      try {
        await updateDoc(doc(db, 'loanApplications', app.id), {
          status: nextStatus,
          workflowStage:
            outcome === 'passed' ? 'sipevizyon_ankete_teren' : 'echwe_tes_bloke',
          ...(outcome === 'passed' ? { fieldSupervisionStatus: 'Ankou' as const } : {}),
          testFailedAtMs: outcome === 'passed' ? 0 : nowMs,
          testEvaluatedBy:
            outcome === 'cheated'
              ? 'Sistèm Anti-Trichri Otomatik'
              : 'Tès Evalyasyon Kredi Otomatik',
          testScore: finalScore,
          testTotalQuestions: EVAL_QUIZ_COUNT,
          testCheated: outcome === 'cheated',
          testTakenAtMs: nowMs,
          adminNote,
          updatedAt: serverTimestamp(),
        });
        await syncRegisteredIdForLoanApp(app, nextStatus);
      } catch (err) {
        logFirestoreListenerError(err, OperationType.UPDATE, `loanApplications/${app.id}`);
        setSaveError(
          err instanceof Error
            ? err.message
            : 'Erè pandan anrejistreman rezilta tès la nan baz done a.'
        );
      } finally {
        setSavingResult(false);
      }
    },
    [app, previewMode]
  );

  const handleCheatDetected = useCallback(
    (reason: string) => {
      if (finishedRef.current) return;
      finishedRef.current = true;
      setCheatReason(reason);
      setPhase('cheated');
      void persistResult('cheated', scoreRef.current);
    },
    [persistResult]
  );

  const finishQuiz = useCallback(
    (finalScore: number) => {
      if (finishedRef.current) return;
      finishedRef.current = true;
      const outcome: 'passed' | 'failed' = finalScore >= EVAL_PASS_SCORE ? 'passed' : 'failed';
      setPhase(outcome);
      void persistResult(outcome, finalScore);
    },
    [persistResult]
  );

  const advanceQuestion = useCallback(
    (addedPoint: number) => {
      if (finishedRef.current) return;
      const nextScore = scoreRef.current + addedPoint;
      scoreRef.current = nextScore;
      setScore(nextScore);

      const nextIdx = currentIdxRef.current + 1;
      if (nextIdx >= questionsRef.current.length) {
        finishQuiz(nextScore);
        return;
      }
      currentIdxRef.current = nextIdx;
      setCurrentIdx(nextIdx);
      setTimeLeft(EVAL_QUESTION_SECONDS);
    },
    [finishQuiz]
  );

  // Strict 2-minute (120s) per-question countdown & 40-minute total exam timer
  useEffect(() => {
    if (!open || phase !== 'running') return;
    const interval = window.setInterval(() => {
      setTotalTimeLeft((prevTotal) => {
        if (prevTotal <= 1) {
          window.setTimeout(() => finishQuiz(scoreRef.current), 0);
          return 0;
        }
        return prevTotal - 1;
      });
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.setTimeout(() => advanceQuestion(0), 0);
          return EVAL_QUESTION_SECONDS;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [open, phase, advanceQuestion, finishQuiz]);

  // Strict Anti-Cheat Listeners (visibilitychange, window blur, copy/cut/select shortcuts)
  useEffect(() => {
    if (!open || phase !== 'running') return;

    const onVisibilityChange = () => {
      if (document.hidden) {
        handleCheatDetected(
          'Ou chanje onglè oswa minimize navigatè a pandan egzamen an t ap dewoule.'
        );
      }
    };

    let blurTimer: number | null = null;
    const onWindowBlur = () => {
      if (blurTimer) window.clearTimeout(blurTimer);
      blurTimer = window.setTimeout(() => {
        if (document.hidden || !document.hasFocus()) {
          handleCheatDetected(
            'Ou soti nan fenèt tès la (lòt aplikasyon / kalkilatris / asistan ekstèn) pandan egzamen an.'
          );
        }
      }, 1200);
    };

    const onCopyOrCut = (e: ClipboardEvent) => {
      e.preventDefault();
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      if (
        ((e.ctrlKey || e.metaKey) && ['c', 'x', 'a', 's', 'u', 'p'].includes(key)) ||
        key === 'f12' ||
        key === 'printscreen'
      ) {
        e.preventDefault();
      }
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('blur', onWindowBlur);
    document.addEventListener('copy', onCopyOrCut);
    document.addEventListener('cut', onCopyOrCut);
    window.addEventListener('keydown', onKeyDown);

    return () => {
      if (blurTimer) window.clearTimeout(blurTimer);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('blur', onWindowBlur);
      document.removeEventListener('copy', onCopyOrCut);
      document.removeEventListener('cut', onCopyOrCut);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, phase, handleCheatDetected]);

  const handleStartTest = () => {
    const picked = pickRandomizedEvaluationQuiz(EVAL_QUIZ_COUNT, app?.userId || 'guest');
    questionsRef.current = picked;
    setQuestions(picked);
    currentIdxRef.current = 0;
    setCurrentIdx(0);
    scoreRef.current = 0;
    setScore(0);
    setTimeLeft(EVAL_QUESTION_SECONDS);
    setTotalTimeLeft(EVAL_TOTAL_SECONDS);
    finishedRef.current = false;
    setPhase('running');
  };

  if (!open) return null;

  const currentQuestion = questions[currentIdx];
  const timerPct = Math.max(0, Math.min(100, Math.round((timeLeft / EVAL_QUESTION_SECONDS) * 100)));
  const pctScore = Math.round((score / EVAL_QUIZ_COUNT) * 100);

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Tès Evalyasyon Kredi ak Sekirite Anti-Trichri"
    >
      <div
        className={`bg-white w-full max-w-2xl rounded-3xl shadow-2xl border border-slate-200 overflow-hidden my-auto ${
          phase === 'running' ? 'select-none' : ''
        }`}
        onCopy={phase === 'running' ? (e) => e.preventDefault() : undefined}
        onCut={phase === 'running' ? (e) => e.preventDefault() : undefined}
        onPaste={phase === 'running' ? (e) => e.preventDefault() : undefined}
        onContextMenu={phase === 'running' ? (e) => e.preventDefault() : undefined}
        onDragStart={phase === 'running' ? (e) => e.preventDefault() : undefined}
      >
        {/* Top Header */}
        <div className="bg-[#0B2241] text-white px-5 sm:px-6 py-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-white/10 text-[#FACC15] flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-[10px] font-extrabold uppercase tracking-widest text-[#FACC15]">
                {previewMode
                  ? 'Espas Pratik & Dekouvèt · San Konte sou Demann Prè'
                  : 'Etap Final Obligatwa · Sekirite Anti-Trichri Aktif'}
              </p>
              <h2 className="text-sm sm:text-base font-extrabold leading-snug break-words">
                📝 Tès Evalyasyon Kredi Fòtres Mikro Kredi
              </h2>
            </div>
          </div>

          {phase !== 'running' && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Fèmen Tès la"
              className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center shrink-0 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* INTRO PHASE */}
        {phase === 'intro' && (
          <div className="p-5 sm:p-6 space-y-5">
            {app && (
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <p className="text-slate-500 font-semibold">Kandida / Kliyan :</p>
                  <p className="text-sm font-extrabold text-[#0B2241]">{app.fullName}</p>
                </div>
                <div className="text-right">
                  <p className="text-slate-500 font-semibold">Dosye {app.id}</p>
                  <p className="font-extrabold text-[#137A4B] tabular-nums">
                    Demand: {formatGoud(app.amount)} Goud ({app.months} mwa)
                  </p>
                </div>
              </div>
            )}

            <div className="rounded-2xl bg-red-50 border-2 border-red-200 p-4 space-y-2.5 text-xs text-red-950">
              <p className="font-extrabold text-sm text-red-700 flex items-center gap-2">
                <ShieldAlert className="w-5 h-5 shrink-0" />
                <span>RÈG ESTRIK TÈS EVALYASYON KREDI A (ETAP FINAL OBLIGATWA) :</span>
              </p>
              <ul className="space-y-1.5 leading-relaxed font-medium">
                <li>
                  • <strong>20 Kesyon Pratik Aleyatwa (pami 75 kesyon nan bank lan) :</strong>{' '}
                  Sistèm nan chwazi 20 kesyon pratik diferan o aza (san gwo kalkil konplike, sèlman
                  bon sans ak refleksyon ti machann) epi li melanje lòd 4 repons yo (A, B, C, D).
                </li>
                <li>
                  • <strong>Revèy 2 Minit pa Kesyon (40 Minit Total) :</strong> Chak kesyon gen{' '}
                  <strong>2 minit (120 segonn) estrik</strong>. Si 2 minit lan fini sou yon kesyon,
                  sistèm nan pase nan pwochen kesyon an otomatikman.
                </li>
                <li>
                  • <strong>Nòt Minimòm Pou Valide Demann nan :</strong> Ou dwe fè omwen{' '}
                  <strong>18 sou 20 (90%)</strong>. Touswit ou reyisi, dosye w la pase nan etap{' '}
                  <strong>« Sipèvizyon Anketè Teren »</strong> epi voye bay ajan biwo yo ak nòt ou
                  a.
                </li>
                <li>
                  • <strong>Konsekans si w Echwe (&lt; 18/20 · 90%) :</strong> Demann prè a{' '}
                  <strong className="text-red-700">anile otomatikman epi kont ou bloke pou 15 jou</strong>{' '}
                  anvan w ka refè yon nouvo demann ak tès la.
                </li>
                <li>
                  • <strong>Sekirite Anti-Trichri :</strong> Pa kite fenèt sa a (pa chanje onglè oswa
                  ouvri lòt aplikasyon) epi pa eseye kopye — sinon tès la anile epi kont lan bloke 15
                  jou!
                </li>
              </ul>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-3 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="h-11 px-5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold"
              >
                Poko Pare (Fèmen)
              </button>
              <button
                type="button"
                onClick={handleStartTest}
                className="h-12 px-6 rounded-2xl bg-[#137A4B] hover:bg-[#0f643d] text-white text-sm font-extrabold flex items-center gap-2 shadow-sm transition-colors"
              >
                <Sparkles className="w-4 h-4 text-[#FACC15]" />
                <span>🚀 Kòmanse Tès Evalyasyon Kredi a Kounye a</span>
              </button>
            </div>
          </div>
        )}

        {/* RUNNING QUIZ PHASE */}
        {phase === 'running' && currentQuestion && (
          <div className="p-5 sm:p-6 space-y-5 select-none">
            {/* Security notice + Question Progress + Countdown */}
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-3 py-1.5 rounded-xl bg-[#0B2241] text-[#FACC15] text-xs font-extrabold tabular-nums">
                  Kesyon {currentIdx + 1} / {questions.length}
                </span>
                <span className="px-2.5 py-1 rounded-xl bg-slate-100 border border-slate-200 text-slate-700 text-[11px] font-bold">
                  {currentQuestion.category}
                </span>
                <span className="px-2.5 py-1 rounded-xl bg-red-50 border border-red-200 text-red-700 text-[11px] font-bold flex items-center gap-1">
                  <Lock className="w-3 h-3 shrink-0" />
                  <span>Anti-Trichri</span>
                </span>
              </div>

              <div className="flex items-center gap-2">
                <span className="px-2.5 py-1.5 rounded-xl bg-slate-100 border border-slate-200 text-[#0B2241] text-xs font-bold tabular-nums">
                  Total: {formatSecondsMmSs(totalTimeLeft)}
                </span>
                <div
                  className={`px-3.5 py-1.5 rounded-xl border-2 text-sm font-extrabold tabular-nums flex items-center gap-1.5 transition-colors ${
                    timeLeft <= 20
                      ? 'bg-red-600 text-white border-red-700 ring-2 ring-red-400'
                      : 'bg-amber-50 text-[#0B2241] border-[#f39c12]'
                  }`}
                >
                  <Timer className="w-4 h-4 shrink-0" />
                  <span>{formatSecondsMmSs(timeLeft)}</span>
                </div>
              </div>
            </div>

            {/* Linear 2-min (120s) progress bar */}
            <div className="w-full h-2.5 rounded-full bg-slate-100 overflow-hidden">
              <div
                className={`h-full transition-all duration-500 ${
                  timeLeft <= 20 ? 'bg-red-600' : 'bg-[#137A4B]'
                }`}
                style={{ width: `${timerPct}%` }}
              />
            </div>

            {/* Question Card */}
            <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-4">
              <p className="text-base sm:text-lg font-extrabold text-[#0B2241] leading-snug">
                {currentQuestion.question}
              </p>

              <div className="space-y-2.5">
                {currentQuestion.shuffledOptions.map((option, optIdx) => {
                  const letter = ['A', 'B', 'C', 'D'][optIdx] || String(optIdx + 1);
                  return (
                    <button
                      key={`${currentQuestion.id}_${optIdx}`}
                      type="button"
                      onClick={() => {
                        const isRight = option === currentQuestion.correctAnswer;
                        advanceQuestion(isRight ? 1 : 0);
                      }}
                      className="w-full p-4 rounded-2xl border-2 border-slate-200 bg-white hover:border-[#0B2241] hover:bg-blue-50/40 text-left transition-all flex items-start gap-3 group"
                    >
                      <span className="w-7 h-7 rounded-lg bg-[#0B2241] group-hover:bg-[#137A4B] text-[#FACC15] text-xs font-extrabold flex items-center justify-center shrink-0 mt-0.5 transition-colors">
                        {letter}
                      </span>
                      <span className="text-xs sm:text-sm font-bold text-slate-800 leading-snug pt-0.5">
                        {option}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <p className="text-[11px] text-left text-slate-500 font-semibold">
              Ou gen 2 minit ({EVAL_QUESTION_SECONDS} segonn) pou kesyon sa a (40 minit total). Chwazi repons lan ak refleksyon!
            </p>
          </div>
        )}

        {/* PASSED RESULT */}
        {phase === 'passed' && (
          <div className="p-6 text-left space-y-4">
            <div className="w-16 h-16 rounded-2xl bg-emerald-100 text-[#137A4B] flex items-center justify-center">
              <Award className="w-9 h-9" />
            </div>
            <div className="space-y-2.5">
              <span className="inline-block px-3.5 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-[#137A4B] text-sm font-extrabold tabular-nums">
                🎉 NÒT OU : {score}/{EVAL_QUIZ_COUNT} - {pctScore}% · PASE AK SIKSÈ
              </span>
              <h3 className="text-xl font-extrabold text-[#0B2241]">
                Felisitasyon ! Ou pase Tès Evalyasyon an avèk siksè.
              </h3>
              <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 text-left text-xs sm:text-sm text-emerald-950 leading-relaxed space-y-2 max-w-lg mx-auto">
                <p className="font-bold">
                  Felisitasyon ! Ou pase Tès Evalyasyon an avèk siksè ({score}/{EVAL_QUIZ_COUNT} ·{' '}
                  {pctScore}%).
                </p>
                <p>
                  Kounye a, dosye w la nan etap :{' '}
                  <strong className="text-[#137A4B]">Sipèvizyon Anketè Teren</strong>. Apre vizit ak
                  analiz anketè teren an, dosye a ap pase nan{' '}
                  <strong className="text-[#0B2241]">Verifikasyon Administrasyon</strong> an pou yo
                  di w kilè pou w vin pran kòb la nan biwo a.
                </p>
              </div>
            </div>

            {previewMode && (
              <p className="text-[11px] font-bold text-blue-700 bg-blue-50 border border-blue-200 rounded-xl p-2.5">
                Mòd Aperçu Administrasyon : Okenn dosye kliyan reyèl pa modifye.
              </p>
            )}
            {saveError && (
              <p className="text-xs font-bold text-red-700 bg-red-50 border border-red-200 rounded-xl p-3">
                {saveError}
              </p>
            )}

            <button
              type="button"
              disabled={savingResult}
              onClick={onClose}
              className="h-12 px-7 rounded-2xl bg-[#137A4B] hover:bg-[#0f643d] text-white text-sm font-extrabold inline-flex items-center gap-2 disabled:opacity-60"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{savingResult ? 'Ap anrejistre rezilta a...' : 'Fèmen & Retounen nan Bous la'}</span>
            </button>
          </div>
        )}

        {/* FAILED RESULT (< 9 / 10) */}
        {phase === 'failed' && (
          <div className="p-6 text-left space-y-4">
            <div className="w-16 h-16 rounded-2xl bg-orange-100 text-orange-700 flex items-center justify-center">
              <Clock className="w-9 h-9" />
            </div>
            <div className="space-y-2">
              <span className="inline-block px-3.5 py-1.5 rounded-full bg-orange-50 border border-orange-300 text-orange-800 text-sm font-extrabold tabular-nums">
                ⏳ NÒT OU : {score}/{EVAL_QUIZ_COUNT} - {pctScore}% · PA PASE TÈS LA
              </span>
              <h3 className="text-xl font-extrabold text-[#0B2241]">
                Ou Pa Pase Tès la — Nòt Minimòm nan se {EVAL_PASS_SCORE}/{EVAL_QUIZ_COUNT} (90%)
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed max-w-lg mx-auto">
                Ou fè <strong>{score} sou {EVAL_QUIZ_COUNT} ({pctScore}%)</strong>. Dapre règleman
                Fòtres Mikro Kredi a, demann prè w la{' '}
                <strong className="text-red-700">anile otomatikman</strong> epi kont ou{' '}
                <strong className="text-orange-800">bloke pou 15 jou</strong>.
              </p>
              {unlockDateText && (
                <div className="inline-block rounded-2xl bg-orange-50 border border-orange-200 px-4 py-2.5 text-xs text-orange-950 font-bold">
                  📅 Dat egzak ou ka retounen refè yon nouvo demann ak tès la apre 15 jou a fini :{' '}
                  <strong className="text-[#0B2241]">{unlockDateText}</strong>
                </div>
              )}
            </div>

            {previewMode && (
              <p className="text-[11px] font-bold text-blue-700 bg-blue-50 border border-blue-200 rounded-xl p-2.5">
                Mòd Aperçu Administrasyon : Okenn dosye kliyan reyèl pa modifye.
              </p>
            )}
            {saveError && (
              <p className="text-xs font-bold text-red-700 bg-red-50 border border-red-200 rounded-xl p-3">
                {saveError}
              </p>
            )}

            <button
              type="button"
              disabled={savingResult}
              onClick={onClose}
              className="h-12 px-7 rounded-2xl bg-[#0B2241] hover:bg-[#14335d] text-white text-sm font-extrabold inline-flex items-center gap-2 disabled:opacity-60"
            >
              <span>{savingResult ? 'Ap anrejistre blokaj 15 jou a...' : 'Konprann — Fèmen'}</span>
            </button>
          </div>
        )}

        {/* CHEATED RESULT (visibilitychange / window blur) */}
        {phase === 'cheated' && (
          <div className="p-6 text-left space-y-4">
            <div className="w-16 h-16 rounded-2xl bg-red-100 text-red-600 flex items-center justify-center">
              <XCircle className="w-9 h-9" />
            </div>
            <div className="space-y-2">
              <span className="inline-block px-3.5 py-1.5 rounded-full bg-red-600 text-white text-xs font-extrabold">
                🚫 TÈS ANILE POU TRICHRI · {score}/{EVAL_QUIZ_COUNT} ({pctScore}%) · BLOKE 15 JOU
              </span>
              <h3 className="text-xl font-extrabold text-red-700">
                Deteksyon Chanjman Fenèt / Aplikasyon !
              </h3>
              <p className="text-xs sm:text-sm text-slate-700 leading-relaxed max-w-lg mx-auto">
                {cheatReason ||
                  'Sistèm anti-trichri a detekte ou soti nan paj tès la pandan egzamen an.'}{' '}
                Demann prè a anile otomatikman epi kont ou bloke pou <strong>15 jou</strong>.
              </p>
              {unlockDateText && (
                <div className="inline-block rounded-2xl bg-red-50 border border-red-200 px-4 py-2.5 text-xs text-red-900 font-bold">
                  📅 Dat egzak ou ka retounen refè yon nouvo demann ak tès la :{' '}
                  <strong>{unlockDateText}</strong>
                </div>
              )}
            </div>

            {previewMode && (
              <p className="text-[11px] font-bold text-blue-700 bg-blue-50 border border-blue-200 rounded-xl p-2.5">
                Mòd Aperçu Administrasyon : Deteksyon anti-trichri a fonksyone nòmalman (okenn kont pa bloke).
              </p>
            )}
            {saveError && (
              <p className="text-xs font-bold text-red-700 bg-red-50 border border-red-200 rounded-xl p-3">
                {saveError}
              </p>
            )}

            <button
              type="button"
              disabled={savingResult}
              onClick={onClose}
              className="h-12 px-7 rounded-2xl bg-red-600 hover:bg-red-700 text-white text-sm font-extrabold inline-flex items-center gap-2 disabled:opacity-60"
            >
              <AlertTriangle className="w-4 h-4" />
              <span>{savingResult ? 'Ap aplike blokaj 15 jou a...' : 'Fèmen'}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
