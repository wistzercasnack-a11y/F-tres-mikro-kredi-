import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  CalendarCheck2,
  Camera,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  ExternalLink,
  Eye,
  Lightbulb,
  Loader2,
  MapPin,
  RefreshCw,
  Search,
  ShieldCheck,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { updateLoanStatusAtomic } from '../lib/financialCounters';
import { syncRegisteredIdForLoanApp } from '../lib/idRegistry';
import { formatPhotoSizeKb, uploadCompressedDocumentImage } from '../lib/mediaStorage';
import { formatSubmissionError, runWithTrafficWaitingRoom } from '../lib/trafficGuard';
import {
  approveLoanDisbursementWithSchedule,
  rejectFieldInvestigationAndBlacklist,
  runAutoExpire48hLoanSweep,
  validateFieldSupervisionStep,
} from '../lib/loanWorkflow';
import {
  formatGoud,
  getHaitiTimeInfo,
  getLoanTestDeadlineInfo,
  resolveLoanWorkflowStage,
  type LoanApplication,
  type LoanWorkflowStage,
} from '../types/fotres';

interface LoanWorkflowDashboardProps {
  loanApplications: LoanApplication[];
  staffName: string;
  agentCode?: string;
  agentZone?: string;
  canAdminApprove: boolean;
  onToast?: (msg: string) => void;
}

type WorkflowFilter =
  | 'passed_all'
  | 'actionable'
  | 'sipevizyon_ankete_teren'
  | 'business_idea'
  | 'verifikasyon_administrasyon'
  | 'pre_apwouve_pou_retire'
  | 'tann_tes_evalyasyon'
  | 'closed'
  | 'all';

const QUICK_TIME_PRESETS = ['08:30 AM', '10:00 AM', '01:00 PM', '03:00 PM'];

function format24hTo12h(hhmm: string): string {
  const m = /^(\d{2}):(\d{2})$/.exec(hhmm.trim());
  if (!m) return hhmm.trim().slice(0, 20);
  const hour24 = Number(m[1]);
  const minute = m[2];
  const suffix = hour24 >= 12 ? 'PM' : 'AM';
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${String(hour12).padStart(2, '0')}:${minute} ${suffix}`;
}

function format12hTo24h(label: string): string {
  const m = /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i.exec((label || '').trim());
  if (!m) return '10:00';
  let hour = Number(m[1]);
  const minute = m[2];
  const suffix = m[3].toUpperCase();
  if (suffix === 'PM' && hour < 12) hour += 12;
  if (suffix === 'AM' && hour === 12) hour = 0;
  return `${String(hour).padStart(2, '0')}:${minute}`;
}

function getStageBadge(stage: LoanWorkflowStage) {
  switch (stage) {
    case 'tann_tes_evalyasyon':
      return {
        label: '1. Ap Tann Tès Evalyasyon (48h)',
        cls: 'bg-amber-50 text-amber-800 border-amber-200',
      };
    case 'sipevizyon_ankete_teren':
      return {
        label: '2. Sipèvizyon Anketè Teren',
        cls: 'bg-sky-50 text-sky-800 border-sky-200',
      };
    case 'verifikasyon_administrasyon':
      return {
        label: '3. Verifikasyon Administrasyon',
        cls: 'bg-indigo-50 text-indigo-800 border-indigo-200',
      };
    case 'pre_apwouve_pou_retire':
      return {
        label: '✅ Prè Apwouve — Dat & Lè Retrè Fikse',
        cls: 'bg-emerald-50 text-[#137A4B] border-emerald-200',
      };
    case 'anile_48h_ekspire':
      return {
        label: '🚫 Anile (48h Tès Ekspire)',
        cls: 'bg-red-50 text-red-700 border-red-200',
      };
    case 'echwe_tes_bloke':
      return {
        label: '⏳ Echwe Tès (Bloke 15 Jou)',
        cls: 'bg-orange-50 text-orange-800 border-orange-200',
      };
    default:
      return {
        label: '❌ Rejte / Pa Kalifye',
        cls: 'bg-red-50 text-red-700 border-red-200',
      };
  }
}

export const LoanWorkflowDashboard: React.FC<LoanWorkflowDashboardProps> = ({
  loanApplications,
  staffName,
  agentCode,
  agentZone,
  canAdminApprove,
  onToast,
}) => {
  const defaultDateKey = useMemo(() => getHaitiTimeInfo().dateKey, []);
  const [filter, setFilter] = useState<WorkflowFilter>(
    canAdminApprove ? 'passed_all' : 'sipevizyon_ankete_teren'
  );
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [sweeping, setSweeping] = useState(false);
  const [expandedDocsId, setExpandedDocsId] = useState<string | null>(null);
  const [editingScheduleId, setEditingScheduleId] = useState<string | null>(null);
  const [confirmRejectBlacklistId, setConfirmRejectBlacklistId] = useState<string | null>(null);

  // Live GPS + Haiti Timestamp auto-capture
  const [autoGpsCoords, setAutoGpsCoords] = useState<string>('');
  const [autoGpsTimeLabel, setAutoGpsTimeLabel] = useState<string>(() => {
    const h = getHaitiTimeInfo();
    return `${h.dateLabel} · ${h.timeLabel}`;
  });
  const [gpsStatus, setGpsStatus] = useState<'loading' | 'ready' | 'fallback'>('loading');
  const [gpsManualNotice, setGpsManualNotice] = useState<string | null>(null);
  const [fieldGpsCoordsById, setFieldGpsCoordsById] = useState<Record<string, string>>({});
  const gpsFieldInputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  const activateManualGpsMode = (targetAppId?: string) => {
    setGpsStatus('fallback');
    setGpsManualNotice('GPS manyèl aktive : tape zòn ak pwen repè a');
    if (targetAppId) {
      setTimeout(() => {
        gpsFieldInputRefs.current[targetAppId]?.focus();
      }, 50);
    }
  };

  const requestGpsFix = (targetAppId?: string, showNoticeOnFallback = false) => {
    const h = getHaitiTimeInfo();
    setAutoGpsTimeLabel(`${h.dateLabel} · ${h.timeLabel}`);
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      if (showNoticeOnFallback || targetAppId) {
        activateManualGpsMode(targetAppId);
      } else {
        setGpsStatus('fallback');
      }
      return;
    }
    setGpsStatus('loading');
    if (showNoticeOnFallback || targetAppId) {
      setGpsManualNotice(null);
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude.toFixed(5);
        const lng = pos.coords.longitude.toFixed(5);
        const acc = Math.round(pos.coords.accuracy || 0);
        const coordsStr = `${lat}, ${lng} (±${acc}m)`;
        setAutoGpsCoords(coordsStr);
        setGpsStatus('ready');
        setGpsManualNotice(null);
        if (targetAppId) {
          setFieldGpsCoordsById((prev) => ({ ...prev, [targetAppId]: coordsStr }));
        }
      },
      () => {
        if (showNoticeOnFallback || targetAppId) {
          activateManualGpsMode(targetAppId);
        } else {
          setGpsStatus('fallback');
        }
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 }
    );
  };

  useEffect(() => {
    requestGpsFix(undefined, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Field Investigator Form Draft States per Application ID
  const [fieldDossierNoById, setFieldDossierNoById] = useState<Record<string, string>>({});
  const [fieldConfirmedNameById, setFieldConfirmedNameById] = useState<Record<string, string>>({});
  const [fieldHomeAddressById, setFieldHomeAddressById] = useState<Record<string, string>>({});
  const [fieldDurationById, setFieldDurationById] = useState<Record<string, string>>({});
  const [fieldHousingStatusById, setFieldHousingStatusById] = useState<
    Record<string, 'Se Mèt Kay la (Pwopriyetè)' | 'Se Lwe li Lwe l (Lokasyon)'>
  >({});
  const [fieldHousePhotoById, setFieldHousePhotoById] = useState<Record<string, string>>({});

  const [fieldBizLocTypeById, setFieldBizLocTypeById] = useState<
    Record<
      string,
      'Li gen yon Lokal / Plas Fiks' | 'Li pa gen Lokal Fiks (Machann nan lari / Mache)'
    >
  >({});
  const [fieldBizAddressById, setFieldBizAddressById] = useState<Record<string, string>>({});
  const [fieldBizDurationById, setFieldBizDurationById] = useState<Record<string, string>>({});
  const [fieldInventoryById, setFieldInventoryById] = useState<Record<string, string>>({});
  const [fieldRepayCapById, setFieldRepayCapById] = useState<Record<string, string>>({});
  const [fieldBusinessPhotoById, setFieldBusinessPhotoById] = useState<Record<string, string>>({});
  const [fieldPresencePhotoById, setFieldPresencePhotoById] = useState<Record<string, string>>({});

  const [fieldN1NameById, setFieldN1NameById] = useState<Record<string, string>>({});
  const [fieldN1OpinionById, setFieldN1OpinionById] = useState<Record<string, string>>({});
  const [fieldN2NameById, setFieldN2NameById] = useState<Record<string, string>>({});
  const [fieldN2OpinionById, setFieldN2OpinionById] = useState<Record<string, string>>({});

  const [fieldGuarNameById, setFieldGuarNameById] = useState<Record<string, string>>({});
  const [fieldGuarPhoneById, setFieldGuarPhoneById] = useState<Record<string, string>>({});
  const [fieldGuarAddrById, setFieldGuarAddrById] = useState<Record<string, string>>({});
  const [fieldGuarRelById, setFieldGuarRelById] = useState<Record<string, string>>({});

  const [fieldRecById, setFieldRecById] = useState<
    Record<string, 'Rekòmande pou Prè' | 'Pa Rekòmande (Risk Wo)'>
  >({});
  const [photoUploadingKey, setPhotoUploadingKey] = useState<string | null>(null);
  const [fieldNoteById, setFieldNoteById] = useState<Record<string, string>>({});
  const [pickupDateById, setPickupDateById] = useState<Record<string, string>>({});
  const [pickupTimeById, setPickupTimeById] = useState<Record<string, string>>({});
  const [pickupBranchById, setPickupBranchById] = useState<
    Record<string, 'Biwo Delmas 24' | 'Biwo Solino'>
  >({});
  const [adminNoteById, setAdminNoteById] = useState<Record<string, string>>({});

  const counts = useMemo(() => {
    let waitTest = 0;
    let fieldStep = 0;
    let adminStep = 0;
    let readyPickup = 0;
    let closed = 0;
    let expired48hPending = 0;
    let ideasCount = 0;

    for (const app of loanApplications) {
      if (app.type === 'business_idea') ideasCount += 1;
      const stage = resolveLoanWorkflowStage(app);
      if (stage === 'tann_tes_evalyasyon') {
        waitTest += 1;
        if (getLoanTestDeadlineInfo(app).isExpired) expired48hPending += 1;
      } else if (stage === 'sipevizyon_ankete_teren') {
        fieldStep += 1;
      } else if (stage === 'verifikasyon_administrasyon') {
        adminStep += 1;
      } else if (stage === 'pre_apwouve_pou_retire') {
        readyPickup += 1;
      } else {
        closed += 1;
      }
    }

    return {
      waitTest,
      fieldStep,
      adminStep,
      actionable: fieldStep + adminStep,
      passedAll: fieldStep + adminStep + readyPickup,
      readyPickup,
      closed,
      expired48hPending,
      ideasCount,
    };
  }, [loanApplications]);

  const filteredApps = useMemo(() => {
    const q = search.trim().toLowerCase();
    const stagePriority: Record<LoanWorkflowStage, number> = {
      sipevizyon_ankete_teren: 1,
      verifikasyon_administrasyon: 2,
      pre_apwouve_pou_retire: 3,
      tann_tes_evalyasyon: 4,
      echwe_tes_bloke: 5,
      anile_48h_ekspire: 6,
      rejet_final: 7,
    };

    return loanApplications
      .filter((app) => {
        const stage = resolveLoanWorkflowStage(app);
        if (filter === 'business_idea') {
          if (app.type !== 'business_idea') return false;
        } else if (filter === 'passed_all') {
          if (
            stage !== 'sipevizyon_ankete_teren' &&
            stage !== 'verifikasyon_administrasyon' &&
            stage !== 'pre_apwouve_pou_retire'
          ) {
            return false;
          }
        } else if (filter === 'actionable') {
          if (stage !== 'sipevizyon_ankete_teren' && stage !== 'verifikasyon_administrasyon') {
            return false;
          }
        } else if (filter === 'closed') {
          if (
            stage !== 'anile_48h_ekspire' &&
            stage !== 'echwe_tes_bloke' &&
            stage !== 'rejet_final'
          ) {
            return false;
          }
        } else if (filter !== 'all' && stage !== filter) {
          return false;
        }

        if (!q) return true;
        const hay = [
          app.fullName,
          app.phone,
          app.id,
          app.clientCode,
          app.zone,
          app.address,
          app.businessType,
          app.idNumber,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        return hay.includes(q);
      })
      .sort((a, b) => {
        const pa = stagePriority[resolveLoanWorkflowStage(a)] || 99;
        const pb = stagePriority[resolveLoanWorkflowStage(b)] || 99;
        return pa - pb;
      });
  }, [loanApplications, filter, search]);

  const handleSweepExpired48h = async () => {
    setSweeping(true);
    try {
      const cancelled = await runAutoExpire48hLoanSweep(loanApplications);
      onToast?.(
        cancelled > 0
          ? `🧹 ${cancelled} demann prè ki depase 48 èdtan san tès anile otomatikman.`
          : '✅ Pa gen okenn demann prè ki depase delè 48 èdtan pou moman an.'
      );
    } catch (err) {
      onToast?.(err instanceof Error ? err.message : 'Erè pandan verifikasyon delè 48h la.');
    } finally {
      setSweeping(false);
    }
  };

  const handleCaptureFieldPhoto = async (
    app: LoanApplication,
    kind: 'house' | 'business' | 'presence',
    file: File | undefined
  ) => {
    if (!file) return;
    const key = `${app.id}_${kind}`;
    setPhotoUploadingKey(key);
    try {
      const up = await uploadCompressedDocumentImage(file, {
        userId: app.userId || 'field',
        folder: 'ids',
      });
      const resolvedUrl = up.url || up.dataUrl;
      const sizeLabel = formatPhotoSizeKb(up.byteSize);
      if (kind === 'house') {
        setFieldHousePhotoById((prev) => ({ ...prev, [app.id]: resolvedUrl }));
        onToast?.(`📸 Foto 1 (Fasad Kay Kliyan an) konprese a ${sizeLabel} epi anrejistre!`);
      } else if (kind === 'business') {
        setFieldBusinessPhotoById((prev) => ({ ...prev, [app.id]: resolvedUrl }));
        onToast?.(`📸 Foto 2 (Biznis / Machandiz) konprese a ${sizeLabel} epi anrejistre!`);
      } else {
        setFieldPresencePhotoById((prev) => ({ ...prev, [app.id]: resolvedUrl }));
        onToast?.(`📸 Foto 3 (Kliyan Devan Kay/Biznis) konprese a ${sizeLabel} epi anrejistre!`);
      }
      requestGpsFix();
    } catch (err) {
      onToast?.(formatSubmissionError(err, 'Erè pandan chajman foto teren an.'));
    } finally {
      setPhotoUploadingKey((prev) => (prev === key ? null : prev));
    }
  };

  const handleValidateField = async (app: LoanApplication) => {
    setBusyId(app.id);
    try {
      const resolvedCode = (agentCode || staffName || 'AJAN-TEREN').trim();
      const resolvedZone = (agentZone || app.zone || 'Biwo Fòtres').trim();
      const h = getHaitiTimeInfo();
      const submitTimestampLabel = `${h.dateLabel} · ${h.timeLabel}`;

      await runWithTrafficWaitingRoom(() =>
        validateFieldSupervisionStep({
          app,
          agentCode: resolvedCode,
          agentZone: resolvedZone,
          fieldDossierNumber: (fieldDossierNoById[app.id] ?? app.fieldDossierNumber ?? app.clientCode ?? app.id).trim(),
          fieldClientConfirmedName: (fieldConfirmedNameById[app.id] ?? app.fieldClientConfirmedName ?? app.fullName).trim(),
          fieldHomeAddress: (fieldHomeAddressById[app.id] ?? app.fieldHomeAddress ?? app.address ?? '').trim(),
          fieldResidenceDuration: (fieldDurationById[app.id] ?? app.fieldResidenceDuration ?? '').trim(),
          fieldHousingStatus:
            fieldHousingStatusById[app.id] ??
            app.fieldHousingStatus ??
            'Se Lwe li Lwe l (Lokasyon)',
          fieldHousePhotoUrl: (fieldHousePhotoById[app.id] ?? app.fieldHousePhotoUrl ?? '').trim(),
          fieldBusinessLocationType:
            fieldBizLocTypeById[app.id] ??
            app.fieldBusinessLocationType ??
            'Li gen yon Lokal / Plas Fiks',
          fieldBusinessAddress: (fieldBizAddressById[app.id] ?? app.fieldBusinessAddress ?? '').trim(),
          fieldBusinessDuration: (fieldBizDurationById[app.id] ?? app.fieldBusinessDuration ?? '').trim(),
          fieldInventoryValueGoud: Number(fieldInventoryById[app.id] ?? app.fieldInventoryValueGoud ?? 0),
          fieldRepaymentCapacity: (fieldRepayCapById[app.id] ?? app.fieldRepaymentCapacity ?? '').trim(),
          fieldBusinessPhotoUrl: (fieldBusinessPhotoById[app.id] ?? app.fieldBusinessPhotoUrl ?? '').trim(),
          fieldClientPresencePhotoUrl: (
            fieldPresencePhotoById[app.id] ??
            app.fieldClientPresencePhotoUrl ??
            ''
          ).trim(),
          fieldNeighbor1Name: (fieldN1NameById[app.id] ?? app.fieldNeighbor1Name ?? '').trim(),
          fieldNeighbor1Opinion: (fieldN1OpinionById[app.id] ?? app.fieldNeighbor1Opinion ?? '').trim(),
          fieldNeighbor2Name: (fieldN2NameById[app.id] ?? app.fieldNeighbor2Name ?? '').trim(),
          fieldNeighbor2Opinion: (fieldN2OpinionById[app.id] ?? app.fieldNeighbor2Opinion ?? '').trim(),
          fieldGuarantorName: (fieldGuarNameById[app.id] ?? app.fieldGuarantorName ?? app.guarantorName ?? '').trim(),
          fieldGuarantorPhone: (fieldGuarPhoneById[app.id] ?? app.fieldGuarantorPhone ?? app.guarantorPhone ?? '').trim(),
          fieldGuarantorAddress: (fieldGuarAddrById[app.id] ?? app.fieldGuarantorAddress ?? '').trim(),
          fieldGuarantorRelation: (fieldGuarRelById[app.id] ?? app.fieldGuarantorRelation ?? '').trim(),
          fieldGpsCoords:
            (fieldGpsCoordsById[app.id] ?? app.fieldGpsCoords ?? autoGpsCoords).trim() ||
            `Zòn ${resolvedZone}`,
          fieldGpsTimestampLabel: submitTimestampLabel,
          fieldRecommendation:
            fieldRecById[app.id] ?? app.fieldRecommendation ?? 'Rekòmande pou Prè',
          note: (fieldNoteById[app.id] ?? '').trim(),
        })
      );
      onToast?.(
        `✅ Ankèt Teren (${resolvedCode}) valide ak 3 foto + GPS + vwazinaj + garanti pou ${app.fullName}! Dosye a voye bay Administrasyon.`
      );
    } catch (err) {
      onToast?.(formatSubmissionError(err, 'Erè pandan validasyon anketè teren an.'));
    } finally {
      setBusyId(null);
    }
  };

  const handleRejectAndBlacklist = async (app: LoanApplication) => {
    setBusyId(app.id);
    setConfirmRejectBlacklistId(null);
    try {
      const reason =
        (adminNoteById[app.id] || fieldNoteById[app.id] || '').trim() ||
        'Dosye rejte apre verifikasyon teren (fo enfòmasyon oswa risk wo).';
      const res = await rejectFieldInvestigationAndBlacklist({
        app,
        agentCode: agentCode || staffName || 'ANKETE-TEREN',
        agentZone: agentZone || app.zone || 'Biwo Fòtres',
        reason,
        isAdminAction: canAdminApprove,
      });
      onToast?.(
        res.addedToBlacklist
          ? `🚫 Dosye ${app.fullName} rejte epi mete sou Lis Nwa a imedyatman.`
          : `🚫 Dosye ${app.fullName} rejte kòm Pa Kalifye.`
      );
    } catch (err) {
      onToast?.(formatSubmissionError(err, 'Erè pandan rejè dosye a.'));
    } finally {
      setBusyId(null);
    }
  };

  const handleAdminApproveSchedule = async (app: LoanApplication) => {
    const dateVal = (pickupDateById[app.id] || app.disbursementDate || defaultDateKey).trim();
    const timeVal = (pickupTimeById[app.id] || app.disbursementTime || '10:00 AM').trim();
    const branchVal =
      pickupBranchById[app.id] ||
      (app.disbursementBranch === 'Biwo Solino' ? 'Biwo Solino' : 'Biwo Delmas 24');
    const customNote = (adminNoteById[app.id] || '').trim();

    setBusyId(app.id);
    try {
      await runWithTrafficWaitingRoom(() =>
        approveLoanDisbursementWithSchedule({
          app,
          disbursementDate: dateVal,
          disbursementTime: timeVal,
          disbursementBranch: branchVal,
          adminNote: customNote,
          approvedBy: staffName || 'Administrasyon Fòtres',
        })
      );
      setEditingScheduleId(null);
      onToast?.(
        `🏦 Dosye ${app.fullName} valide! Kliyan an wè dat ak lè retrè kòb la (${dateVal} a ${timeVal} · ${branchVal}) dirèkteman sou kont li.`
      );
    } catch (err) {
      onToast?.(formatSubmissionError(err, 'Erè pandan validasyon Administrasyon an.'));
    } finally {
      setBusyId(null);
    }
  };

  const handleRejectApplication = async (app: LoanApplication) => {
    setBusyId(app.id);
    try {
      const reason =
        (adminNoteById[app.id] || fieldNoteById[app.id] || '').trim() ||
        'Dosye a pa valide apre verifikasyon anketè teren / administrasyon an.';
      await updateLoanStatusAtomic({
        app,
        nextStatus: 'Pa Kalifye',
        adminNote: reason.slice(0, 500),
        evaluator: staffName || 'Administrasyon Fòtres',
        nextFailedAtMs: 0,
        workflowStage: 'rejet_final',
      });
      await syncRegisteredIdForLoanApp(app, 'Pa Kalifye');
      onToast?.(`❌ Dosye ${app.fullName} make kòm Pa Kalifye.`);
    } catch (err) {
      onToast?.(err instanceof Error ? err.message : 'Erè pandan rejè dosye a.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="bg-white rounded-3xl border-2 border-[#0B2241]/15 p-5 sm:p-6 shadow-xs space-y-5 text-left no-print">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-left">
        <div className="flex items-start gap-3 text-left">
          <div className="w-11 h-11 rounded-2xl bg-[#0B2241] text-[#FACC15] flex items-center justify-center shrink-0">
            <ClipboardCheck className="w-5 h-5" />
          </div>
          <div className="text-left">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#137A4B] text-left">
              {canAdminApprove
                ? 'Espas Jesyon Sekirize · Anketè Teren & Administrasyon'
                : `Espas Anketè Teren · Kòd: ${agentCode || 'ANKETE-01'} · Zòn: ${agentZone || 'Biwo Fòtres'}`}
            </p>
            <h2 className="text-base sm:text-xl font-extrabold text-[#0B2241] text-left">
              {canAdminApprove
                ? '🗺️ Tablodbò Suivi Prè : Kliyan ki Pase Tès la → Teren → Biwo'
                : '📍 Espas Travay Anketè Teren (Dosye, Pwojè Ide Biznis & 3 Kamera An Dirèk)'}
            </h2>
            <p className="text-xs text-slate-600 mt-0.5 text-left">
              {canAdminApprove
                ? 'Wè tout kliyan ki pase Tès Evalyasyon Kredi a (ansanm ak nòt yo), revize 3 foto teren yo, vwazinaj ak garanti a, epi fikse dat ak lè retrè kòb la.'
                : 'Verifye kay ak biznis kliyan an, kesyone 2 vwazen, konfime garanti a epi pran tout 3 foto an dirèk (Fasad Kay, Biznis/Machandiz, ak Kliyan devan Kay/Biznis) ak GPS otomatik.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => requestGpsFix(undefined, true)}
            className={`inline-flex items-center gap-1.5 h-10 px-3.5 rounded-xl border text-xs font-extrabold whitespace-nowrap ${
              gpsStatus === 'ready'
                ? 'bg-emerald-50 border-emerald-200 text-[#137A4B]'
                : 'bg-sky-50 border-sky-200 text-sky-900'
            }`}
          >
            <MapPin className="w-3.5 h-3.5 shrink-0" />
            <span>
              {gpsStatus === 'loading'
                ? 'Ap chèche GPS...'
                : gpsStatus === 'ready'
                  ? `GPS: ${autoGpsCoords}`
                  : `GPS (${agentZone || 'Teren'})`}
            </span>
          </button>

          <button
            type="button"
            onClick={() => void handleSweepExpired48h()}
            disabled={sweeping}
            className="inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-extrabold whitespace-nowrap disabled:opacity-60"
          >
            {sweeping ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <RefreshCw className="w-3.5 h-3.5" />
            )}
            <span>Anile Demann &gt; 48h San Tès ({counts.expired48hPending})</span>
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-left">
        <div className="p-3 rounded-2xl bg-sky-50 border border-sky-200">
          <p className="text-[11px] font-bold text-sky-900">1. Sipèvizyon Teren</p>
          <p className="text-lg font-extrabold text-sky-700 tabular-nums">{counts.fieldStep}</p>
        </div>
        <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200">
          <p className="text-[11px] font-bold text-amber-900">💡 Ide Biznis</p>
          <p className="text-lg font-extrabold text-amber-700 tabular-nums">{counts.ideasCount}</p>
        </div>
        <div className="p-3 rounded-2xl bg-indigo-50 border border-indigo-200">
          <p className="text-[11px] font-bold text-indigo-900">2. Verif. Administrasyon</p>
          <p className="text-lg font-extrabold text-indigo-700 tabular-nums">{counts.adminStep}</p>
        </div>
        <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200">
          <p className="text-[11px] font-bold text-emerald-900">✅ Dat Retrè Fikse</p>
          <p className="text-lg font-extrabold text-[#137A4B] tabular-nums">{counts.readyPickup}</p>
        </div>
        <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200">
          <p className="text-[11px] font-bold text-slate-700">⏳ Ap Tann Tès (48h)</p>
          <p className="text-lg font-extrabold text-slate-700 tabular-nums">{counts.waitTest}</p>
        </div>
        <div className="p-3 rounded-2xl bg-red-50 border border-red-200">
          <p className="text-[11px] font-bold text-red-900">🚫 Anile / Rejte</p>
          <p className="text-lg font-extrabold text-red-700 tabular-nums">{counts.closed}</p>
        </div>
      </div>

      {/* Search & Filter Tabs */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'sipevizyon_ankete_teren', label: `🗺️ Dosye Pou Vizite (${counts.fieldStep})` },
              { id: 'business_idea', label: `💡 Pwojè Ide Biznis (${counts.ideasCount})` },
              { id: 'passed_all', label: `🎓 Pase Tès la (${counts.passedAll})` },
              { id: 'verifikasyon_administrasyon', label: `🏦 Admin (${counts.adminStep})` },
              { id: 'pre_apwouve_pou_retire', label: `✅ Dat Retrè Fikse (${counts.readyPickup})` },
              { id: 'tann_tes_evalyasyon', label: `⏳ Tès 48h (${counts.waitTest})` },
              { id: 'closed', label: `🚫 Fèmen (${counts.closed})` },
              { id: 'all', label: `Tout (${loanApplications.length})` },
            ] as Array<{ id: WorkflowFilter; label: string }>
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`h-9 px-3 rounded-xl text-xs font-extrabold border whitespace-nowrap transition-colors ${
                filter === tab.id
                  ? 'bg-[#0B2241] text-[#FACC15] border-[#0B2241]'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Chèche non, telefòn, zòn, N° dosye..."
            className="w-full h-9 pl-9 pr-3 rounded-xl border border-slate-200 text-xs focus:border-[#0B2241] focus:outline-none"
          />
        </div>
      </div>

      {/* Dossier List */}
      {filteredApps.length === 0 ? (
        <div className="p-8 rounded-2xl bg-slate-50 border border-slate-200 text-left space-y-1">
          <p className="text-sm font-bold text-[#0B2241]">
            Pa gen okenn dosye nan kategori sa a pou moman an.
          </p>
          <p className="text-xs text-slate-500">
            Tout kliyan ki soumèt demann prè oswa Pwojè Ide Biznis epi pase Tès Evalyasyon Kredi a ap parèt la a otomatikman.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredApps.map((app) => {
            const stage = resolveLoanWorkflowStage(app);
            const badge = getStageBadge(stage);
            const deadline = getLoanTestDeadlineInfo(app);
            const isBusy = busyId === app.id;
            const currentDossierNo =
              fieldDossierNoById[app.id] ?? app.fieldDossierNumber ?? app.clientCode ?? app.id;
            const currentConfirmedName =
              fieldConfirmedNameById[app.id] ?? app.fieldClientConfirmedName ?? app.fullName;
            const currentHomeAddr =
              fieldHomeAddressById[app.id] ?? app.fieldHomeAddress ?? app.address ?? '';
            const currentDuration =
              fieldDurationById[app.id] ?? app.fieldResidenceDuration ?? '';
            const currentHousingStatus =
              fieldHousingStatusById[app.id] ??
              app.fieldHousingStatus ??
              'Se Lwe li Lwe l (Lokasyon)';
            const currentHousePhoto =
              fieldHousePhotoById[app.id] ?? app.fieldHousePhotoUrl ?? '';

            const currentBizLocType =
              fieldBizLocTypeById[app.id] ??
              app.fieldBusinessLocationType ??
              'Li gen yon Lokal / Plas Fiks';
            const currentBizAddr =
              fieldBizAddressById[app.id] ?? app.fieldBusinessAddress ?? '';
            const currentBizDuration =
              fieldBizDurationById[app.id] ?? app.fieldBusinessDuration ?? '';
            const currentInventoryVal =
              fieldInventoryById[app.id] ??
              (app.fieldInventoryValueGoud ? String(app.fieldInventoryValueGoud) : '');
            const currentRepayCap =
              fieldRepayCapById[app.id] ?? app.fieldRepaymentCapacity ?? '';
            const currentBizPhoto =
              fieldBusinessPhotoById[app.id] ?? app.fieldBusinessPhotoUrl ?? '';
            const currentPresencePhoto =
              fieldPresencePhotoById[app.id] ?? app.fieldClientPresencePhotoUrl ?? '';

            const currentN1Name = fieldN1NameById[app.id] ?? app.fieldNeighbor1Name ?? '';
            const currentN1Opinion = fieldN1OpinionById[app.id] ?? app.fieldNeighbor1Opinion ?? '';
            const currentN2Name = fieldN2NameById[app.id] ?? app.fieldNeighbor2Name ?? '';
            const currentN2Opinion = fieldN2OpinionById[app.id] ?? app.fieldNeighbor2Opinion ?? '';

            const currentGuarName =
              fieldGuarNameById[app.id] ?? app.fieldGuarantorName ?? app.guarantorName ?? '';
            const currentGuarPhone =
              fieldGuarPhoneById[app.id] ?? app.fieldGuarantorPhone ?? app.guarantorPhone ?? '';
            const currentGuarAddr =
              fieldGuarAddrById[app.id] ?? app.fieldGuarantorAddress ?? '';
            const currentGuarRel =
              fieldGuarRelById[app.id] ?? app.fieldGuarantorRelation ?? '';

            const currentRec =
              fieldRecById[app.id] ?? app.fieldRecommendation ?? 'Rekòmande pou Prè';
            const currentFieldNote = fieldNoteById[app.id] ?? '';
            const currentGpsCoords =
              fieldGpsCoordsById[app.id] ?? app.fieldGpsCoords ?? autoGpsCoords ?? '';
            const currentDate = pickupDateById[app.id] ?? app.disbursementDate ?? defaultDateKey;
            const currentTime = pickupTimeById[app.id] ?? app.disbursementTime ?? '10:00 AM';
            const currentBranch =
              pickupBranchById[app.id] ??
              (app.disbursementBranch === 'Biwo Solino' ? 'Biwo Solino' : 'Biwo Delmas 24');
            const currentAdminNote = adminNoteById[app.id] ?? '';
            const docsOpen = expandedDocsId === app.id;
            const isEditingSchedule = editingScheduleId === app.id;
            const confidentialAgentBadge = app.fieldAgentCode
              ? `${app.fieldAgentCode}${app.fieldAgentZone ? ` (${app.fieldAgentZone})` : ''}`
              : app.fieldSupervisorName || 'ANKETÈ-TEREN';

            const step1Done =
              stage === 'sipevizyon_ankete_teren' ||
              stage === 'verifikasyon_administrasyon' ||
              stage === 'pre_apwouve_pou_retire';
            const step2Done =
              stage === 'verifikasyon_administrasyon' || stage === 'pre_apwouve_pou_retire';
            const step3Done = stage === 'pre_apwouve_pou_retire';

            return (
              <div
                key={app.id}
                className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4 sm:p-5 space-y-4 text-left"
              >
                {/* Header */}
                <div className="flex flex-wrap items-start justify-between gap-2 text-left">
                  <div className="space-y-1 text-left">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm sm:text-base font-extrabold text-[#0B2241]">
                        {app.fullName}
                      </span>
                      {app.type === 'business_idea' && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-extrabold px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 border border-amber-300">
                          <Lightbulb className="w-3 h-3" /> Pwojè Ide Biznis
                        </span>
                      )}
                      <span className="text-[11px] font-mono px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-600">
                        {app.id}
                      </span>
                      {app.clientCode && (
                        <span className="text-[11px] font-mono px-2 py-0.5 rounded-md bg-[#0B2241] text-[#FACC15] font-bold">
                          {app.clientCode}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-600 tabular-nums text-left">
                      Tel: <strong>{app.phone}</strong> · Zòn: <strong>{app.zone}</strong> · Adrès:{' '}
                      <strong>{app.address}</strong>
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {typeof app.testScore === 'number' && (() => {
                      const totalQ = app.testTotalQuestions || 20;
                      const pct = Math.round((app.testScore / totalQ) * 100);
                      return (
                        <span
                          className={`px-2.5 py-1 rounded-lg border text-xs font-extrabold ${
                            pct >= 90 && !app.testCheated
                              ? 'bg-emerald-50 text-[#137A4B] border-emerald-200'
                              : 'bg-orange-50 text-orange-800 border-orange-200'
                          }`}
                        >
                          📝 Nòt Tès: {app.testScore}/{totalQ} - {pct}%
                        </span>
                      );
                    })()}
                    <span className={`px-2.5 py-1 rounded-lg border text-xs font-extrabold ${badge.cls}`}>
                      {badge.label}
                    </span>
                  </div>
                </div>

                {/* Loan Specs */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 bg-white rounded-xl border border-slate-200 p-3 text-xs tabular-nums text-left">
                  <div>
                    <span className="text-slate-500 block">Tip &amp; Biznis</span>
                    <strong className="text-[#0B2241]">
                      {app.type === 'business_idea' ? 'Ide Biznis' : 'Prè Biznis'} ·{' '}
                      {app.businessType}
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Montan Prè Mande</span>
                    <strong className="text-[#137A4B]">{formatGoud(app.amount)} Goud</strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Plan Ranbousman</span>
                    <strong className="text-[#0B2241]">
                      {app.months} Mwa ({formatGoud(app.monthlyPayment)} G/m)
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Pyès Idantite</span>
                    <strong className="text-[#0B2241]">
                      {app.idType} · {app.idNumber}
                    </strong>
                  </div>
                </div>

                {/* Toggle client ID/Selfie/Project details */}
                {(app.idPhotoPreview || app.selfiePhotoPreview || app.projectDetails) && (
                  <div className="text-left">
                    <button
                      type="button"
                      onClick={() => setExpandedDocsId(docsOpen ? null : app.id)}
                      className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#0B2241] hover:text-[#137A4B]"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>
                        {docsOpen
                          ? 'Kache Pyès Idantite, Selfie & Detay Pwojè'
                          : 'Gade Pyès Idantite, Selfie & Detay Pwojè Kliyan an'}
                      </span>
                    </button>
                    {docsOpen && (
                      <div className="mt-2 p-3 rounded-xl bg-white border border-slate-200 space-y-2.5 text-xs text-left">
                        {app.projectDetails && (
                          <p className="text-slate-700">
                            <strong>Detay Biznis / Pwojè:</strong> {app.projectDetails}
                          </p>
                        )}
                        <div className="flex flex-wrap gap-3">
                          {app.idPhotoPreview && (
                            <div>
                              <p className="text-[10px] font-bold text-slate-500 mb-1">
                                Foto {app.idType}
                              </p>
                              <img
                                src={app.idPhotoPreview}
                                alt={app.idType}
                                className="h-24 rounded-lg border border-slate-200 object-contain bg-slate-50 p-1"
                              />
                            </div>
                          )}
                          {app.selfiePhotoPreview && (
                            <div>
                              <p className="text-[10px] font-bold text-slate-500 mb-1">Selfie</p>
                              <img
                                src={app.selfiePhotoPreview}
                                alt="Selfie"
                                className="h-24 rounded-lg border border-slate-200 object-contain bg-slate-50 p-1"
                              />
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* 3-Step Visual Bar */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs text-left">
                  <div
                    className={`p-2.5 rounded-xl border flex items-center gap-2 ${
                      step1Done
                        ? 'bg-emerald-50 border-emerald-200 text-[#137A4B]'
                        : stage === 'tann_tes_evalyasyon'
                          ? 'bg-amber-50 border-amber-300 text-amber-900'
                          : 'bg-red-50 border-red-200 text-red-700'
                    }`}
                  >
                    {step1Done ? (
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                    ) : (
                      <Clock className="w-4 h-4 shrink-0" />
                    )}
                    <div className="text-left">
                      <p className="font-extrabold">1) Tès Evalyasyon Kredi (48h)</p>
                      <p className="text-[11px]">
                        {step1Done
                          ? `Pase (${app.testScore ?? 18}/${app.testTotalQuestions || 20} - ${Math.round(((app.testScore ?? 18) / (app.testTotalQuestions || 20)) * 100)}%)`
                          : deadline.hasDeadline
                            ? deadline.isExpired
                              ? 'Delè 48h ekspire!'
                              : `Rete ${deadline.remainingHours}h ${deadline.remainingMinutes}m`
                            : 'Fèmen'}
                      </p>
                    </div>
                  </div>

                  <div
                    className={`p-2.5 rounded-xl border flex items-center gap-2 ${
                      step2Done
                        ? 'bg-emerald-50 border-emerald-200 text-[#137A4B]'
                        : stage === 'sipevizyon_ankete_teren'
                          ? 'bg-sky-50 border-sky-300 text-sky-950'
                          : 'bg-white border-slate-200 text-slate-500'
                    }`}
                  >
                    {step2Done ? (
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                    ) : (
                      <MapPin className="w-4 h-4 shrink-0" />
                    )}
                    <div className="text-left">
                      <p className="font-extrabold">2) Sipèvizyon Anketè Teren</p>
                      <p className="text-[11px]">
                        {step2Done
                          ? `Valide pa ${confidentialAgentBadge}`
                          : stage === 'sipevizyon_ankete_teren'
                            ? 'Ankou — Ap tann vizit teren'
                            : 'Ap tann Etap 1'}
                      </p>
                    </div>
                  </div>

                  <div
                    className={`p-2.5 rounded-xl border flex items-center gap-2 ${
                      step3Done
                        ? 'bg-emerald-50 border-emerald-200 text-[#137A4B]'
                        : stage === 'verifikasyon_administrasyon'
                          ? 'bg-indigo-50 border-indigo-300 text-indigo-950'
                          : 'bg-white border-slate-200 text-slate-500'
                    }`}
                  >
                    {step3Done ? (
                      <CalendarCheck2 className="w-4 h-4 shrink-0" />
                    ) : (
                      <Building2 className="w-4 h-4 shrink-0" />
                    )}
                    <div className="text-left">
                      <p className="font-extrabold">3) Verifikasyon Administrasyon</p>
                      <p className="text-[11px]">
                        {step3Done
                          ? `${app.disbursementDate || ''} · ${app.disbursementTime || ''}`
                          : stage === 'verifikasyon_administrasyon'
                            ? 'Prè pou Dat/Lè Retrè Kòb'
                            : 'Ap tann Etap 2'}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Stage 2: Complete Field Investigator Form + 3 Live Cameras + GPS + Decisions */}
                {stage === 'sipevizyon_ankete_teren' && (
                  <div className="rounded-2xl bg-sky-50/90 border border-sky-200 p-4 space-y-4 text-left">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-left">
                      <div className="flex items-center gap-2 text-xs font-extrabold text-sky-950">
                        <UserCheck className="w-4 h-4 text-sky-700 shrink-0" />
                        <span>
                          Etap 2 : Rapò Ankèt Teren Konplè (GPS + 3 Foto An Dirèk + Vwazinaj + Garanti)
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2.5 py-1 rounded-lg bg-emerald-100 text-[#137A4B] text-[11px] font-mono font-bold">
                          🕒 {autoGpsTimeLabel} · 📍 {autoGpsCoords || `Zòn ${agentZone || 'Teren'}`}
                        </span>
                        <span className="px-2.5 py-1 rounded-lg bg-[#0B2241] text-[#FACC15] text-[11px] font-mono font-extrabold">
                          {(agentCode || staffName || 'AJAN-TEREN')} {agentZone ? `(${agentZone})` : ''}
                        </span>
                      </div>
                    </div>

                    {/* Block 1: Enfòmasyon Kliyan & Adrès */}
                    <div className="rounded-xl bg-white border border-sky-200 p-3.5 space-y-3 text-left">
                      <p className="text-xs font-extrabold text-[#0B2241]">
                        1. Enfòmasyon Kliyan &amp; Adrès Kay la
                      </p>
                      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                        <div>
                          <label className="block text-[11px] font-bold text-slate-700 mb-1">
                            Nimewo Dosye (FMK / ID) *
                          </label>
                          <input
                            type="text"
                            value={currentDossierNo}
                            onChange={(e) =>
                              setFieldDossierNoById((prev) => ({
                                ...prev,
                                [app.id]: e.target.value,
                              }))
                            }
                            className="w-full h-9 px-3 rounded-xl border border-slate-300 bg-white text-xs font-mono text-[#0B2241]"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-slate-700 mb-1">
                            Non Konplè Kliyan an *
                          </label>
                          <input
                            type="text"
                            value={currentConfirmedName}
                            onChange={(e) =>
                              setFieldConfirmedNameById((prev) => ({
                                ...prev,
                                [app.id]: e.target.value,
                              }))
                            }
                            className="w-full h-9 px-3 rounded-xl border border-slate-300 bg-white text-xs font-bold text-[#0B2241]"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-slate-700 mb-1">
                            Konbyen tan l ap viv la ? *
                          </label>
                          <input
                            type="text"
                            value={currentDuration}
                            onChange={(e) =>
                              setFieldDurationById((prev) => ({
                                ...prev,
                                [app.id]: e.target.value,
                              }))
                            }
                            placeholder="Egz: 2 zan, 5 an"
                            className="w-full h-9 px-3 rounded-xl border border-slate-300 bg-white text-xs text-[#0B2241]"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-slate-700 mb-1">
                            Estati Lojman an *
                          </label>
                          <select
                            value={currentHousingStatus}
                            onChange={(e) =>
                              setFieldHousingStatusById((prev) => ({
                                ...prev,
                                [app.id]: e.target.value as
                                  | 'Se Mèt Kay la (Pwopriyetè)'
                                  | 'Se Lwe li Lwe l (Lokasyon)',
                              }))
                            }
                            className="w-full h-9 px-3 rounded-xl border border-slate-300 bg-white text-xs font-bold text-[#0B2241]"
                          >
                            <option value="Se Mèt Kay la (Pwopriyetè)">
                              Se Mèt Kay la (Pwopriyetè)
                            </option>
                            <option value="Se Lwe li Lwe l (Lokasyon)">
                              Se Lwe li Lwe l (Lokasyon)
                            </option>
                          </select>
                        </div>
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">
                          Adrès Egzak (Katye / Ri / Nimewo / Pwen repè) *
                        </label>
                        <input
                          type="text"
                          value={currentHomeAddr}
                          onChange={(e) =>
                            setFieldHomeAddressById((prev) => ({
                              ...prev,
                              [app.id]: e.target.value,
                            }))
                          }
                          placeholder="Katye, ri, nimewo, pwen repè (Delmas 24, Delmas 30, Solino...)"
                          className="w-full h-9 px-3 rounded-xl border border-slate-300 bg-white text-xs text-[#0B2241]"
                        />
                      </div>

                      <div className="space-y-1.5 text-left">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <label className="block text-[11px] font-bold text-slate-700">
                            Kowòdone GPS Teren
                          </label>
                          <a
                            href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                              currentGpsCoords.trim() ||
                                currentHomeAddr.trim() ||
                                app.zone ||
                                'Delmas, Port-au-Prince, Haiti'
                            )}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[11px] font-bold text-sky-700 hover:text-[#0B2241] underline underline-offset-2"
                          >
                            <ExternalLink className="w-3 h-3 shrink-0" />
                            <span>Ouvri sou Google Maps</span>
                          </a>
                        </div>
                        <div className="flex gap-1.5">
                          <input
                            ref={(el) => {
                              gpsFieldInputRefs.current[app.id] = el;
                            }}
                            type="text"
                            value={currentGpsCoords}
                            onChange={(e) =>
                              setFieldGpsCoordsById((prev) => ({
                                ...prev,
                                [app.id]: e.target.value,
                              }))
                            }
                            placeholder="Lat, Lng oswa tape zòn ak pwen repè a"
                            className="flex-1 h-9 px-3 rounded-xl border border-slate-300 bg-white text-xs font-mono text-[#0B2241]"
                          />
                          <button
                            type="button"
                            onClick={() => requestGpsFix(app.id, true)}
                            className="h-9 px-3 rounded-xl bg-sky-700 hover:bg-sky-800 text-white text-xs font-extrabold inline-flex items-center gap-1 shrink-0"
                          >
                            <MapPin className="w-3.5 h-3.5 shrink-0" />
                            <span>GPS</span>
                          </button>
                        </div>
                        {gpsManualNotice && (
                          <p className="text-[11px] font-bold text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5 text-left">
                            📍 {gpsManualNotice}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Block 2: Evalyasyon Biznis la */}
                    <div className="rounded-xl bg-white border border-sky-200 p-3.5 space-y-3 text-left">
                      <p className="text-xs font-extrabold text-[#0B2241]">
                        2. Evalyasyon Biznis Kliyan an
                      </p>
                      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                        <div>
                          <label className="block text-[11px] font-bold text-slate-700 mb-1">
                            Kalite Komès / Lokal *
                          </label>
                          <select
                            value={currentBizLocType}
                            onChange={(e) =>
                              setFieldBizLocTypeById((prev) => ({
                                ...prev,
                                [app.id]: e.target.value as
                                  | 'Li gen yon Lokal / Plas Fiks'
                                  | 'Li pa gen Lokal Fiks (Machann nan lari / Mache)',
                              }))
                            }
                            className="w-full h-9 px-3 rounded-xl border border-slate-300 bg-white text-xs font-bold text-[#0B2241]"
                          >
                            <option value="Li gen yon Lokal / Plas Fiks">
                              Li gen yon Lokal / Plas Fiks
                            </option>
                            <option value="Li pa gen Lokal Fiks (Machann nan lari / Mache)">
                              Li pa gen Lokal Fiks (Machann nan lari / Mache)
                            </option>
                          </select>
                        </div>

                        <div>
                          <label className="block text-[11px] font-bold text-slate-700 mb-1">
                            Adrès oswa Zòn Kote l Vann nan *
                          </label>
                          <input
                            type="text"
                            value={currentBizAddr}
                            onChange={(e) =>
                              setFieldBizAddressById((prev) => ({
                                ...prev,
                                [app.id]: e.target.value,
                              }))
                            }
                            placeholder="Egz: Mache Solino, Delmas 24..."
                            className="w-full h-9 px-3 rounded-xl border border-slate-300 bg-white text-xs text-[#0B2241]"
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-bold text-slate-700 mb-1">
                            Konbyen tan nan Biznis la ? *
                          </label>
                          <input
                            type="text"
                            value={currentBizDuration}
                            onChange={(e) =>
                              setFieldBizDurationById((prev) => ({
                                ...prev,
                                [app.id]: e.target.value,
                              }))
                            }
                            placeholder="Egz: 3 zan nan komès la"
                            className="w-full h-9 px-3 rounded-xl border border-slate-300 bg-white text-xs text-[#0B2241]"
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-bold text-slate-700 mb-1">
                            Estimasyon Valè Machandiz yo (Goud) *
                          </label>
                          <input
                            type="number"
                            min={1}
                            value={currentInventoryVal}
                            onChange={(e) =>
                              setFieldInventoryById((prev) => ({
                                ...prev,
                                [app.id]: e.target.value,
                              }))
                            }
                            placeholder="Egz: 45000"
                            className="w-full h-9 px-3 rounded-xl border border-slate-300 bg-white text-xs font-bold text-[#0B2241]"
                          />
                        </div>

                        <div className="sm:col-span-2">
                          <label className="block text-[11px] font-bold text-slate-700 mb-1">
                            Kapasite Ranbousman Kliyan an *
                          </label>
                          <input
                            type="text"
                            value={currentRepayCap}
                            onChange={(e) =>
                              setFieldRepayCapById((prev) => ({
                                ...prev,
                                [app.id]: e.target.value,
                              }))
                            }
                            placeholder="Egz: Bon woulman chak jou (~3,500 G/jou), ka peye tranch mwa a san pwoblèm"
                            className="w-full h-9 px-3 rounded-xl border border-slate-300 bg-white text-xs text-[#0B2241]"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Block 3: Ankèt Vwazinaj (2 Vwazen oswa Machann) */}
                    <div className="rounded-xl bg-white border border-sky-200 p-3.5 space-y-3 text-left">
                      <p className="text-xs font-extrabold text-[#0B2241]">
                        3. Ankèt Vwazinaj (2 Vwazen oswa Machann nan Zòn nan)
                      </p>
                      <div className="grid sm:grid-cols-2 gap-3">
                        <div className="space-y-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                          <label className="block text-[11px] font-bold text-slate-700">
                            Non Vwazen / Machann #1 *
                          </label>
                          <input
                            type="text"
                            value={currentN1Name}
                            onChange={(e) =>
                              setFieldN1NameById((prev) => ({ ...prev, [app.id]: e.target.value }))
                            }
                            placeholder="Non premye temwen an"
                            className="w-full h-9 px-3 rounded-xl border border-slate-300 bg-white text-xs text-[#0B2241]"
                          />
                          <input
                            type="text"
                            value={currentN1Opinion}
                            onChange={(e) =>
                              setFieldN1OpinionById((prev) => ({
                                ...prev,
                                [app.id]: e.target.value,
                              }))
                            }
                            placeholder="Avi sou serye ak onètete kliyan an..."
                            className="w-full h-9 px-3 rounded-xl border border-slate-300 bg-white text-xs text-[#0B2241]"
                          />
                        </div>

                        <div className="space-y-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                          <label className="block text-[11px] font-bold text-slate-700">
                            Non Vwazen / Machann #2 *
                          </label>
                          <input
                            type="text"
                            value={currentN2Name}
                            onChange={(e) =>
                              setFieldN2NameById((prev) => ({ ...prev, [app.id]: e.target.value }))
                            }
                            placeholder="Non dezyèm temwen an"
                            className="w-full h-9 px-3 rounded-xl border border-slate-300 bg-white text-xs text-[#0B2241]"
                          />
                          <input
                            type="text"
                            value={currentN2Opinion}
                            onChange={(e) =>
                              setFieldN2OpinionById((prev) => ({
                                ...prev,
                                [app.id]: e.target.value,
                              }))
                            }
                            placeholder="Avi sou serye ak onètete kliyan an..."
                            className="w-full h-9 px-3 rounded-xl border border-slate-300 bg-white text-xs text-[#0B2241]"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Block 4: Verifikasyon Garanti / Avalizè */}
                    <div className="rounded-xl bg-white border border-sky-200 p-3.5 space-y-3 text-left">
                      <p className="text-xs font-extrabold text-[#0B2241]">
                        4. Verifikasyon Garanti / Avalizè
                      </p>
                      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                        <div>
                          <label className="block text-[11px] font-bold text-slate-700 mb-1">
                            Non Konplè Garanti a *
                          </label>
                          <input
                            type="text"
                            value={currentGuarName}
                            onChange={(e) =>
                              setFieldGuarNameById((prev) => ({
                                ...prev,
                                [app.id]: e.target.value,
                              }))
                            }
                            placeholder="Non moun ki siyen garanti a"
                            className="w-full h-9 px-3 rounded-xl border border-slate-300 bg-white text-xs text-[#0B2241]"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-slate-700 mb-1">
                            Telefòn Garanti a *
                          </label>
                          <input
                            type="tel"
                            value={currentGuarPhone}
                            onChange={(e) =>
                              setFieldGuarPhoneById((prev) => ({
                                ...prev,
                                [app.id]: e.target.value,
                              }))
                            }
                            placeholder="+509 XXXX-XXXX"
                            className="w-full h-9 px-3 rounded-xl border border-slate-300 bg-white text-xs text-[#0B2241]"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-slate-700 mb-1">
                            Adrès Garanti a *
                          </label>
                          <input
                            type="text"
                            value={currentGuarAddr}
                            onChange={(e) =>
                              setFieldGuarAddrById((prev) => ({
                                ...prev,
                                [app.id]: e.target.value,
                              }))
                            }
                            placeholder="Katye / Ri garanti a"
                            className="w-full h-9 px-3 rounded-xl border border-slate-300 bg-white text-xs text-[#0B2241]"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-slate-700 mb-1">
                            Lyen li ak Kliyan an *
                          </label>
                          <input
                            type="text"
                            value={currentGuarRel}
                            onChange={(e) =>
                              setFieldGuarRelById((prev) => ({
                                ...prev,
                                [app.id]: e.target.value,
                              }))
                            }
                            placeholder="Egz: Sè, Frè, Mari, Patnè..."
                            className="w-full h-9 px-3 rounded-xl border border-slate-300 bg-white text-xs text-[#0B2241]"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Block 5: 3 Kamera An Dirèk Obligatwa + Rekòmandasyon */}
                    <div className="rounded-xl bg-white border border-sky-200 p-3.5 space-y-3 text-left">
                      <p className="text-xs font-extrabold text-[#0B2241]">
                        5. 3 Foto An Dirèk Obligatwa (Kamera Telefòn nan Sèlman)
                      </p>
                      <div className="grid sm:grid-cols-3 gap-3 items-start">
                        {/* Foto 1 */}
                        <div className="space-y-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                          <label className="block text-[11px] font-bold text-slate-700">
                            Foto 1 * : Fasad Kay Kliyan an (koulè kay la, baryè a, antre a)
                          </label>
                          <label className="inline-flex items-center gap-2 h-9 px-3 rounded-xl bg-[#0B2241] hover:bg-[#13325b] text-[#FACC15] text-xs font-extrabold cursor-pointer">
                            {photoUploadingKey === `${app.id}_house` ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Camera className="w-3.5 h-3.5" />
                            )}
                            <span>{currentHousePhoto ? '📷 Repran Foto 1' : '📷 Pran Foto 1 (Kay)'}</span>
                            <input
                              type="file"
                              accept="image/*"
                              capture="environment"
                              onChange={(e) => {
                                const f = e.target.files?.[0];
                                e.target.value = '';
                                void handleCaptureFieldPhoto(app, 'house', f);
                              }}
                              className="hidden"
                            />
                          </label>
                          {currentHousePhoto && (
                            <img
                              src={currentHousePhoto}
                              alt="Foto 1 Fasad Kay"
                              className="h-24 w-full rounded-xl border border-emerald-300 object-cover bg-white"
                            />
                          )}
                        </div>

                        {/* Foto 2 */}
                        <div className="space-y-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                          <label className="block text-[11px] font-bold text-slate-700">
                            Foto 2 * : Biznis / Machandiz Kliyan an (sa l ap vann toutbon)
                          </label>
                          <label className="inline-flex items-center gap-2 h-9 px-3 rounded-xl bg-[#137A4B] hover:bg-[#0f643d] text-white text-xs font-extrabold cursor-pointer">
                            {photoUploadingKey === `${app.id}_business` ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Camera className="w-3.5 h-3.5" />
                            )}
                            <span>{currentBizPhoto ? '📷 Repran Foto 2' : '📷 Pran Foto 2 (Biznis)'}</span>
                            <input
                              type="file"
                              accept="image/*"
                              capture="environment"
                              onChange={(e) => {
                                const f = e.target.files?.[0];
                                e.target.value = '';
                                void handleCaptureFieldPhoto(app, 'business', f);
                              }}
                              className="hidden"
                            />
                          </label>
                          {currentBizPhoto && (
                            <img
                              src={currentBizPhoto}
                              alt="Foto 2 Biznis"
                              className="h-24 w-full rounded-xl border border-emerald-300 object-cover bg-white"
                            />
                          )}
                        </div>

                        {/* Foto 3 */}
                        <div className="space-y-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                          <label className="block text-[11px] font-bold text-slate-700">
                            Foto 3 * : Kliyan an devan Kay li oswa Biznis li (prèv prezans)
                          </label>
                          <label className="inline-flex items-center gap-2 h-9 px-3 rounded-xl bg-sky-700 hover:bg-sky-800 text-white text-xs font-extrabold cursor-pointer">
                            {photoUploadingKey === `${app.id}_presence` ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Camera className="w-3.5 h-3.5" />
                            )}
                            <span>
                              {currentPresencePhoto ? '📷 Repran Foto 3' : '📷 Pran Foto 3 (Kliyan)'}
                            </span>
                            <input
                              type="file"
                              accept="image/*"
                              capture="environment"
                              onChange={(e) => {
                                const f = e.target.files?.[0];
                                e.target.value = '';
                                void handleCaptureFieldPhoto(app, 'presence', f);
                              }}
                              className="hidden"
                            />
                          </label>
                          {currentPresencePhoto && (
                            <img
                              src={currentPresencePhoto}
                              alt="Foto 3 Kliyan Devan Kay/Biznis"
                              className="h-24 w-full rounded-xl border border-emerald-300 object-cover bg-white"
                            />
                          )}
                        </div>
                      </div>

                      <div className="grid sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[11px] font-bold text-slate-700 mb-1">
                            Rekòmandasyon Anketè Teren an *
                          </label>
                          <select
                            value={currentRec}
                            onChange={(e) =>
                              setFieldRecById((prev) => ({
                                ...prev,
                                [app.id]: e.target.value as
                                  | 'Rekòmande pou Prè'
                                  | 'Pa Rekòmande (Risk Wo)',
                              }))
                            }
                            className="w-full h-9 px-3 rounded-xl border border-slate-300 bg-white text-xs font-bold text-[#0B2241]"
                          >
                            <option value="Rekòmande pou Prè">Rekòmande pou Prè</option>
                            <option value="Pa Rekòmande (Risk Wo)">
                              Pa Rekòmande (Risk Wo)
                            </option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-slate-700 mb-1">
                            Konsta / Rezon Rejè (si genyen)
                          </label>
                          <input
                            type="text"
                            value={currentFieldNote}
                            onChange={(e) =>
                              setFieldNoteById((prev) => ({
                                ...prev,
                                [app.id]: e.target.value,
                              }))
                            }
                            placeholder="Egz: Tout bagay verifye e konfòm / oswa rezon si w ap rejte..."
                            className="w-full h-9 px-3 rounded-xl border border-slate-300 bg-white text-xs text-[#0B2241]"
                          />
                        </div>
                      </div>
                    </div>

                    {/* 2 Decision Buttons */}
                    <div className="flex flex-wrap items-center gap-2.5 text-left">
                      <button
                        type="button"
                        disabled={isBusy || Boolean(photoUploadingKey)}
                        onClick={() => void handleValidateField(app)}
                        className="h-10 px-4 rounded-xl bg-[#137A4B] hover:bg-[#0f643d] disabled:opacity-60 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        {isBusy ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        )}
                        <span>✅ Valide Ankèt la (Voye bay Administrasyon)</span>
                      </button>

                      {confirmRejectBlacklistId === app.id ? (
                        <div className="flex flex-wrap items-center gap-2 bg-red-50 border border-red-300 rounded-xl px-3 py-1.5">
                          <span className="text-[11px] font-extrabold text-red-800">
                            Konfime rejè + ajoute sou Lis Nwa ?
                          </span>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleRejectAndBlacklist(app)}
                            className="h-8 px-3 rounded-lg bg-[#dc2626] hover:bg-red-700 text-white text-xs font-extrabold"
                          >
                            Wi, Rejte &amp; Lis Nwa
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmRejectBlacklistId(null)}
                            className="h-8 px-2.5 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-bold"
                          >
                            Anile
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => setConfirmRejectBlacklistId(app.id)}
                          className="h-10 px-4 rounded-xl border border-red-300 bg-red-50 hover:bg-[#dc2626] hover:text-white text-red-700 text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>🚫 Rejte Dosye a / Mete sou Lis Nwa</span>
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {/* Stage 3: Administration Verification & Pickup Schedule */}
                {(stage === 'verifikasyon_administrasyon' ||
                  (stage === 'pre_apwouve_pou_retire' && isEditingSchedule && canAdminApprove)) && (
                  <div className="rounded-2xl bg-indigo-50/80 border border-indigo-200 p-4 space-y-3 text-left">
                    <div className="text-xs space-y-1.5">
                      <p className="font-extrabold text-indigo-950 flex items-center gap-1.5">
                        <ShieldCheck className="w-4 h-4 text-indigo-700 shrink-0" />
                        <span>
                          Etap 3 : Verifikasyon Direksyon Administrasyon &amp; Dat / Lè Egzak Pou Vin Pran Kòb la
                        </span>
                      </p>
                      <div className="bg-white/90 rounded-xl p-3 border border-indigo-100 space-y-1.5 text-[11px] text-indigo-950">
                        <p>
                          <strong>Rapò Anketè ({confidentialAgentBadge}) :</strong>{' '}
                          {app.fieldSupervisionNote || 'Ankèt teren soumèt'}{' '}
                          {app.fieldSupervisionAtLabel ? `(${app.fieldSupervisionAtLabel})` : ''}
                          {app.fieldGpsCoords ? ` · 📍 GPS: ${app.fieldGpsCoords}` : ''}
                        </p>
                        {(app.fieldHomeAddress || app.fieldBusinessAddress) && (
                          <p className="text-slate-700">
                            🏠 Kay: <strong>{app.fieldHomeAddress}</strong> ({app.fieldHousingStatus || 'Lojman'}, {app.fieldResidenceDuration || ''}) · 🏪 Biznis: <strong>{app.fieldBusinessAddress}</strong> ({app.fieldBusinessLocationType || ''}{app.fieldBusinessDuration ? `, ${app.fieldBusinessDuration}` : ''}) · Estòk: <strong>{app.fieldInventoryValueGoud ? `${formatGoud(app.fieldInventoryValueGoud)} G` : 'N/A'}</strong> · Rekòmandasyon: <strong>{app.fieldRecommendation || 'Rekòmande pou Prè'}</strong>
                          </p>
                        )}
                        {(app.fieldNeighbor1Name || app.fieldNeighbor2Name) && (
                          <p className="text-slate-700">
                            👥 Vwazinaj: <strong>{app.fieldNeighbor1Name}</strong> ({app.fieldNeighbor1Opinion}) | <strong>{app.fieldNeighbor2Name}</strong> ({app.fieldNeighbor2Opinion})
                          </p>
                        )}
                        {app.fieldGuarantorName && (
                          <p className="text-slate-700">
                            🛡️ Garanti: <strong>{app.fieldGuarantorName}</strong> ({app.fieldGuarantorRelation}) · Tel: <strong>{app.fieldGuarantorPhone}</strong> · Adrès: {app.fieldGuarantorAddress}
                          </p>
                        )}
                      </div>
                    </div>

                    {canAdminApprove ? (
                      <div className="space-y-3">
                        {/* 5 Photos Side-by-Side ONLY for Direction Administration */}
                        <div className="rounded-xl bg-white border border-indigo-200 p-3 space-y-2 text-left">
                          <p className="text-[11px] font-extrabold text-[#0B2241]">
                            📸 5 Foto Dosye pou Kontwòl Final Direksyon Administrasyon :
                          </p>
                          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                            <div className="rounded-lg border border-slate-200 bg-slate-50 p-2 space-y-1">
                              <p className="text-[10px] font-bold text-slate-600">1. Foto Kay Kliyan</p>
                              {app.fieldHousePhotoUrl ? (
                                <img
                                  src={app.fieldHousePhotoUrl}
                                  alt="Foto Kay Kliyan"
                                  className="h-24 w-full rounded object-cover bg-white"
                                />
                              ) : (
                                <p className="text-[10px] text-slate-400">Pa gen foto</p>
                              )}
                            </div>
                            <div className="rounded-lg border border-slate-200 bg-slate-50 p-2 space-y-1">
                              <p className="text-[10px] font-bold text-slate-600">2. Foto Biznis</p>
                              {app.fieldBusinessPhotoUrl ? (
                                <img
                                  src={app.fieldBusinessPhotoUrl}
                                  alt="Foto Biznis"
                                  className="h-24 w-full rounded object-cover bg-white"
                                />
                              ) : (
                                <p className="text-[10px] text-slate-400">Pa gen foto</p>
                              )}
                            </div>
                            <div className="rounded-lg border border-slate-200 bg-slate-50 p-2 space-y-1">
                              <p className="text-[10px] font-bold text-slate-600">3. Kliyan Devan Kay/Biznis</p>
                              {app.fieldClientPresencePhotoUrl ? (
                                <img
                                  src={app.fieldClientPresencePhotoUrl}
                                  alt="Foto Kliyan Prezans"
                                  className="h-24 w-full rounded object-cover bg-white"
                                />
                              ) : (
                                <p className="text-[10px] text-slate-400">Pa gen foto</p>
                              )}
                            </div>
                            <div className="rounded-lg border border-slate-200 bg-slate-50 p-2 space-y-1">
                              <p className="text-[10px] font-bold text-slate-600">4. Foto Kat ID</p>
                              {app.idPhotoPreview ? (
                                <img
                                  src={app.idPhotoPreview}
                                  alt="Foto Kat ID"
                                  className="h-24 w-full rounded object-cover bg-white"
                                />
                              ) : (
                                <p className="text-[10px] text-slate-400">Pa gen foto</p>
                              )}
                            </div>
                            <div className="rounded-lg border border-slate-200 bg-slate-50 p-2 space-y-1">
                              <p className="text-[10px] font-bold text-slate-600">5. Foto Resi 157.50G</p>
                              {app.receiptPhotoPreview && app.receiptPhotoPreview !== 'BIWO_KACH_157_50G' ? (
                                <img
                                  src={app.receiptPhotoPreview}
                                  alt="Foto Resi"
                                  className="h-24 w-full rounded object-cover bg-white"
                                />
                              ) : (
                                <p className="text-[10px] text-slate-500 font-semibold">
                                  {app.receiptPhotoPreview === 'BIWO_KACH_157_50G' ? 'Peye Kach Biwo' : 'Pa gen foto'}
                                </p>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="grid sm:grid-cols-4 gap-2.5 text-xs">
                          <div>
                            <label className="block text-[11px] font-bold text-slate-700 mb-1">
                              Dat Egzak Pou Vin Pran Kòb la *
                            </label>
                            <input
                              type="date"
                              value={currentDate}
                              onChange={(e) =>
                                setPickupDateById((prev) => ({ ...prev, [app.id]: e.target.value }))
                              }
                              className="w-full h-9 px-3 rounded-xl border border-indigo-200 bg-white font-bold text-[#0B2241]"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-bold text-slate-700 mb-1">
                              Lè Egzak Retrè nan Biwo a *
                            </label>
                            <input
                              type="time"
                              value={format12hTo24h(currentTime)}
                              onChange={(e) =>
                                setPickupTimeById((prev) => ({
                                  ...prev,
                                  [app.id]: format24hTo12h(e.target.value),
                                }))
                              }
                              className="w-full h-9 px-3 rounded-xl border border-indigo-200 bg-white font-bold text-[#0B2241]"
                            />
                            <div className="flex flex-wrap gap-1 mt-1">
                              {QUICK_TIME_PRESETS.map((preset) => (
                                <button
                                  key={preset}
                                  type="button"
                                  onClick={() =>
                                    setPickupTimeById((prev) => ({ ...prev, [app.id]: preset }))
                                  }
                                  className={`px-1.5 py-0.5 rounded text-[10px] font-bold border ${
                                    currentTime === preset
                                      ? 'bg-[#0B2241] text-[#FACC15] border-[#0B2241]'
                                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                                  }`}
                                >
                                  {preset}
                                </button>
                              ))}
                            </div>
                          </div>
                          <div>
                            <label className="block text-[11px] font-bold text-slate-700 mb-1">
                              Biwo Fòtres *
                            </label>
                            <select
                              value={currentBranch}
                              onChange={(e) =>
                                setPickupBranchById((prev) => ({
                                  ...prev,
                                  [app.id]: e.target.value as 'Biwo Delmas 24' | 'Biwo Solino',
                                }))
                              }
                              className="w-full h-9 px-2.5 rounded-xl border border-indigo-200 bg-white font-bold text-[#0B2241]"
                            >
                              <option value="Biwo Delmas 24">Biwo Delmas 24</option>
                              <option value="Biwo Solino">Biwo Solino</option>
                            </select>
                          </div>
                          <div>
                            <label className="block text-[11px] font-bold text-slate-700 mb-1">
                              Nòt pou Kliyan an (Opsyonèl)
                            </label>
                            <input
                              type="text"
                              value={currentAdminNote}
                              onChange={(e) =>
                                setAdminNoteById((prev) => ({ ...prev, [app.id]: e.target.value }))
                              }
                              placeholder="Egz: Pote orijinal CIN ou..."
                              className="w-full h-9 px-3 rounded-xl border border-indigo-200 bg-white text-[#0B2241]"
                            />
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleAdminApproveSchedule(app)}
                            className="h-10 px-4 rounded-xl bg-[#137A4B] hover:bg-[#0f643d] disabled:opacity-60 text-white text-xs font-extrabold flex items-center gap-1.5 shadow-xs"
                          >
                            {isBusy ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <CalendarCheck2 className="w-3.5 h-3.5 text-[#FACC15]" />
                            )}
                            <span>🏦 Valide Administrasyon &amp; Fikse Dat/Lè Retrè Kòb la</span>
                          </button>
                          {isEditingSchedule ? (
                            <button
                              type="button"
                              onClick={() => setEditingScheduleId(null)}
                              className="h-10 px-3.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold"
                            >
                              Anile Chanjman
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleRejectApplication(app)}
                              className="h-10 px-3.5 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-bold flex items-center gap-1.5"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              <span>Rejte Dosye a</span>
                            </button>
                          )}
                        </div>
                      </div>
                    ) : (
                      <p className="text-xs font-bold text-indigo-900 bg-white rounded-xl px-3 py-2 border border-indigo-200">
                        ⏳ Etap Anketè Teren an deja fini. Administrasyon ap verifye dosye a epi
                        fikse dat ak lè pou kliyan an vin pran kòb la nan Espas Admin lan.
                      </p>
                    )}
                  </div>
                )}

                {stage === 'pre_apwouve_pou_retire' && !isEditingSchedule && (
                  <div className="rounded-2xl bg-emerald-50 border border-emerald-300 p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="space-y-0.5 text-emerald-950">
                      <p className="font-extrabold">
                        🎉 Kòb Prè Pou Retire nan {app.disbursementBranch || 'Biwo Fòtres'} :{' '}
                        <span className="text-[#137A4B]">
                          {app.disbursementDate || 'Konfime'} a {app.disbursementTime || 'Biwo'}
                        </span>
                      </p>
                      <p className="text-[11px] text-emerald-800">
                        Valide pa {app.adminApprovedBy || 'Administrasyon Fòtres'}{' '}
                        {app.adminApprovalAtLabel ? `(${app.adminApprovalAtLabel})` : ''}
                        {' · '}Afiche otomatikman sou kont kliyan an.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {(app.fieldAgentCode || app.fieldSupervisorName) && (
                        <span className="px-2.5 py-1 rounded-lg bg-white border border-emerald-200 text-[11px] font-bold text-emerald-900">
                          Anketè: {confidentialAgentBadge}
                        </span>
                      )}
                      {canAdminApprove && (
                        <button
                          type="button"
                          onClick={() => setEditingScheduleId(app.id)}
                          className="h-8 px-3 rounded-lg border border-emerald-300 bg-white hover:bg-emerald-100 text-[#0B2241] text-[11px] font-extrabold"
                        >
                          ✏️ Modifye Dat/Lè
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {stage === 'tann_tes_evalyasyon' && deadline.isExpired && (
                  <div className="rounded-xl bg-red-50 border border-red-200 p-3 flex flex-wrap items-center justify-between gap-2 text-xs text-red-800">
                    <span className="font-bold flex items-center gap-1.5">
                      <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
                      <span>
                        Delè 48 èdtan pou pase Tès Evalyasyon Kredi a deja fini (
                        {deadline.deadlineLabel}).
                      </span>
                    </span>
                    <button
                      type="button"
                      disabled={sweeping}
                      onClick={() => void handleSweepExpired48h()}
                      className="h-8 px-3 rounded-lg bg-red-600 hover:bg-red-700 text-white font-extrabold text-[11px]"
                    >
                      Anile Demann Ekspire sa a
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
