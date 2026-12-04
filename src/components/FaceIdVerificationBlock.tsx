import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  Loader2,
  ScanFace,
  ShieldAlert,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import { saveOrUpdateClientIdArchiveEntry } from '../lib/idArchive';
import {
  checkClientRegistrationEligibility,
  type IdDuplicateCheckResult,
} from '../lib/idRegistry';
import { compressImageToJpegBlobAndDataUrl, uploadCompressedDocumentImage } from '../lib/mediaStorage';
import { formatSubmissionError } from '../lib/trafficGuard';
import {
  ALL_THREE_VERIFIED_MSG,
  analyzeIdClarityLocally,
  checkIdExpiryDate,
  DUPLICATE_CLIENT_ALERT,
  EXPIRED_ID_ALERT,
  type IdArchiveSourceModule,
  type IdVerificationStatus,
  type LoanApplication,
} from '../types/fotres';

export interface FaceIdVerificationResult {
  idPhotoPreview: string;
  selfiePhotoPreview: string;
  faceVerified: boolean;
  faceMatchSummary: string;
  idVerificationStatus?: IdVerificationStatus;
  idVerificationNote?: string;
  detectedIdNumber?: string;
  detectedExpiryDate?: string;
  detectedIdType?: string;
  typeMismatch?: boolean;
  duplicateBlocked?: boolean;
  duplicateMessage?: string;
  isExpired?: boolean;
  allConditionsVerified?: boolean;
}

export interface FaceIdArchiveContext {
  enabled?: boolean;
  sourceModule: IdArchiveSourceModule;
  fullName?: string;
  phone?: string;
  idNumber?: string;
  idExpiryDate?: string;
  clientCode?: string;
  submittedByEmail?: string;
  onArchived?: (archiveId: string) => void;
}

interface FaceIdVerificationBlockProps {
  userId: string;
  idType: 'CIN' | 'Lisans Kondwi' | 'Paspò';
  idNumber?: string;
  idExpiryDate?: string;
  phone?: string;
  enableClientDuplicateCheck?: boolean;
  requireNewClient?: boolean;
  isOfficeAgent?: boolean;
  localApplications?: LoanApplication[];
  value: FaceIdVerificationResult;
  onChange: (next: FaceIdVerificationResult) => void;
  title?: string;
  compact?: boolean;
  archiveContext?: FaceIdArchiveContext;
}

export const FaceIdVerificationBlock: React.FC<FaceIdVerificationBlockProps> = ({
  userId,
  idType,
  idNumber = '',
  idExpiryDate = '',
  phone = '',
  enableClientDuplicateCheck = false,
  requireNewClient = false,
  isOfficeAgent = false,
  localApplications = [],
  value,
  onChange,
  title = 'VERIFIKASYON OTOMATIK KONPLÈ (ANTI-DOUBLON + EKSPIRASYON + REKONÈSANS FIGI)',
  compact = false,
  archiveContext,
}) => {
  const [idRawBase64, setIdRawBase64] = useState('');
  const [selfieRawBase64, setSelfieRawBase64] = useState('');
  const [busyId, setBusyId] = useState(false);
  const [busySelfie, setBusySelfie] = useState(false);
  const [verifyingFace, setVerifyingFace] = useState(false);
  const [checkingDuplicate, setCheckingDuplicate] = useState(false);
  const [duplicateResult, setDuplicateResult] = useState<IdDuplicateCheckResult | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);

  const latestValueRef = useRef(value);
  latestValueRef.current = value;
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const archiveIdRef = useRef<string | null>(null);
  const archiveContextRef = useRef(archiveContext);
  archiveContextRef.current = archiveContext;

  useEffect(() => {
    if (!value.idPhotoPreview) {
      archiveIdRef.current = null;
    }
  }, [value.idPhotoPreview]);

  const effectiveExpiry = (idExpiryDate || value.detectedExpiryDate || '').trim();
  const manualExpiryCheck = checkIdExpiryDate(effectiveExpiry);
  const cardExpired = Boolean(
    value.isExpired || value.idVerificationStatus === 'Espire' || manualExpiryCheck.expired
  );
  const typeMismatch = Boolean(value.typeMismatch || value.idVerificationStatus === 'Pa Koresponn');
  const duplicateBlocked = Boolean(enableClientDuplicateCheck && duplicateResult?.isBlocked);
  const conditionAPassed = Boolean(
    enableClientDuplicateCheck
      ? duplicateResult?.checked &&
          !duplicateResult.isBlocked &&
          value.idPhotoPreview &&
          value.idVerificationStatus === 'Bon' &&
          !typeMismatch
      : value.idPhotoPreview && value.idVerificationStatus === 'Bon' && !typeMismatch
  );
  const conditionBPassed = Boolean(
    value.idPhotoPreview && value.idVerificationStatus === 'Bon' && !cardExpired && !typeMismatch
  );
  const conditionCPassed = Boolean(value.selfiePhotoPreview && value.faceVerified);
  const allThreePassed = Boolean(
    conditionAPassed &&
      conditionBPassed &&
      conditionCPassed &&
      !duplicateBlocked &&
      !cardExpired &&
      !typeMismatch
  );

  // Sync computed flags cleanly to parent without infinite loop
  useEffect(() => {
    const cur = latestValueRef.current;
    const nextMsg = duplicateResult?.isBlocked ? duplicateResult.message : '';
    if (
      Boolean(cur.duplicateBlocked) !== duplicateBlocked ||
      (cur.duplicateMessage || '') !== nextMsg ||
      Boolean(cur.isExpired) !== cardExpired ||
      Boolean(cur.allConditionsVerified) !== allThreePassed
    ) {
      onChangeRef.current({
        ...cur,
        duplicateBlocked,
        duplicateMessage: nextMsg,
        isExpired: cardExpired,
        allConditionsVerified: allThreePassed,
      });
    }
  }, [duplicateBlocked, duplicateResult?.message, cardExpired, allThreePassed]);

  // Re-verify uploaded ID photo automatically if user switches idType (CIN / Lisans Kondwi / Paspò)
  const lastVerifiedTypeRef = useRef<string>(idType);
  useEffect(() => {
    if (lastVerifiedTypeRef.current === idType) return;
    lastVerifiedTypeRef.current = idType;
    if (!idRawBase64) return;
    let cancelled = false;
    setBusyId(true);
    void fetch('/api/verify-id', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        imageDataUrl: idRawBase64,
        idType,
        expiryDate: idExpiryDate,
      }),
    })
      .then(async (res) => {
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as {
          valid?: boolean;
          status?: IdVerificationStatus;
          isExpired?: boolean;
          typeMatches?: boolean;
          detectedIdType?: string;
          summary?: string;
          detectedIdNumber?: string;
          detectedExpiryDate?: string;
        };
        if (cancelled) return;
        const isMismatch = data.status === 'Pa Koresponn' || data.typeMatches === false;
        const cur = latestValueRef.current;
        onChangeRef.current({
          ...cur,
          idVerificationStatus: data.status || (data.valid ? 'Bon' : 'Pa Klè'),
          idVerificationNote: data.summary || '',
          detectedIdType: data.detectedIdType,
          typeMismatch: isMismatch,
          detectedIdNumber: isMismatch ? '' : data.detectedIdNumber || cur.detectedIdNumber,
          detectedExpiryDate: isMismatch ? '' : data.detectedExpiryDate || cur.detectedExpiryDate,
          isExpired: Boolean(data.isExpired || data.status === 'Espire'),
        });
      })
      .finally(() => {
        if (!cancelled) setBusyId(false);
      });
    return () => {
      cancelled = true;
    };
  }, [idType, idRawBase64, idExpiryDate]);

  // Run Condition A (ID + Phone anti-duplicate check) whenever inputs or OCR result change
  useEffect(() => {
    if (!enableClientDuplicateCheck) {
      setDuplicateResult(null);
      setCheckingDuplicate(false);
      return;
    }

    const candidateId = idNumber.trim() || (value.detectedIdNumber || '').trim();
    const cleanPhone = phone.trim();
    const hasId = candidateId.replace(/[^a-zA-Z0-9]/g, '').length >= 4;
    const hasPhone = cleanPhone.replace(/\D/g, '').length >= 7;

    if (!hasId && !hasPhone) {
      setDuplicateResult(null);
      setCheckingDuplicate(false);
      return;
    }

    let cancelled = false;
    setCheckingDuplicate(true);
    const timer = window.setTimeout(() => {
      void checkClientRegistrationEligibility({
        idType,
        idNumber: candidateId,
        detectedIdNumber: value.detectedIdNumber,
        phone: cleanPhone,
        currentUserId: userId,
        isVerified: true,
        isOfficeAgent,
        requireBrandNew: requireNewClient,
        localApplications,
      })
        .then((res) => {
          if (!cancelled) {
            setDuplicateResult(res);
            setCheckingDuplicate(false);
          }
        })
        .catch(() => {
          if (!cancelled) {
            setCheckingDuplicate(false);
          }
        });
    }, 280);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [
    enableClientDuplicateCheck,
    idType,
    idNumber,
    value.detectedIdNumber,
    phone,
    userId,
    isOfficeAgent,
    requireNewClient,
    localApplications,
  ]);

  const runFaceCompare = async (
    idDataUrl: string,
    selfieDataUrl: string,
    latestState: FaceIdVerificationResult
  ) => {
    if (!idDataUrl || !selfieDataUrl) return;
    setVerifyingFace(true);
    setLocalError(null);
    try {
      const res = await fetch('/api/verify-face', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          idImageDataUrl: idDataUrl,
          selfieImageDataUrl: selfieDataUrl,
        }),
      });
      const json = (await res.json()) as {
        match?: boolean;
        summary?: string;
        confidence?: number;
      };
      const updatedState: FaceIdVerificationResult = {
        ...latestState,
        faceVerified: Boolean(res.ok && json.match),
        faceMatchSummary:
          json.summary ||
          (res.ok && json.match
            ? '✅ IDANTITE KONFIME PA SISTÈM KONTWÒL OTOMATIK BIWO A (Menm Moun nan)'
            : '🚨 ERÈ SEKIRITE : Figi ki sou selfie a pa koresponn ak foto ki sou kat idantite a !'),
      };
      onChange(updatedState);

      const arch = archiveContextRef.current;
      if (arch?.enabled && updatedState.idPhotoPreview) {
        void saveOrUpdateClientIdArchiveEntry({
          archiveId: archiveIdRef.current,
          userId,
          clientCode: arch.clientCode,
          fullName: arch.fullName,
          phone: arch.phone ?? phone,
          idType,
          idNumber: arch.idNumber || idNumber || updatedState.detectedIdNumber,
          idExpiryDate: arch.idExpiryDate || idExpiryDate || updatedState.detectedExpiryDate,
          idVerificationStatus: updatedState.idVerificationStatus,
          idVerificationNote: updatedState.idVerificationNote,
          idPhotoPreview: updatedState.idPhotoPreview,
          selfiePhotoPreview: updatedState.selfiePhotoPreview,
          faceVerified: updatedState.faceVerified,
          faceMatchSummary: updatedState.faceMatchSummary,
          sourceModule: arch.sourceModule,
          submittedByEmail: arch.submittedByEmail,
        }).then((savedId) => {
          if (savedId) {
            archiveIdRef.current = savedId;
            arch.onArchived?.(savedId);
          }
        });
      }
    } catch {
      onChange({
        ...latestState,
        faceVerified: false,
        faceMatchSummary:
          '🚨 ERÈ SEKIRITE : Verifikasyon figi otomatik la pa reyisi kounye a. Tanpri eseye ankò.',
      });
    } finally {
      setVerifyingFace(false);
    }
  };

  const handleIdUpload = async (file: File) => {
    setBusyId(true);
    setLocalError(null);
    try {
      const compressed = await compressImageToJpegBlobAndDataUrl(file);
      setIdRawBase64(compressed.dataUrl);

      const localClarity = await analyzeIdClarityLocally(compressed.dataUrl);
      const uploaded = await uploadCompressedDocumentImage(file, {
        userId: userId || 'anon',
        folder: 'ids',
        precompressed: compressed,
      });

      let idStatus: IdVerificationStatus = localClarity.isClear ? 'Tann Verifikasyon' : 'Pa Klè';
      let idNote = localClarity.isClear ? '' : localClarity.reason || '';
      let detectedId = value.detectedIdNumber || '';
      let detectedExpiry = value.detectedExpiryDate || '';
      let detectedType = value.detectedIdType || '';
      let isTypeMismatch = false;
      let isCardExpired = checkIdExpiryDate(idExpiryDate).expired;

      if (isCardExpired) {
        idStatus = 'Espire';
        idNote = EXPIRED_ID_ALERT;
      } else if (localClarity.isClear) {
        try {
          const res = await fetch('/api/verify-id', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              imageDataUrl: compressed.dataUrl,
              idType,
              expiryDate: idExpiryDate,
            }),
          });
          if (res.ok) {
            const data = (await res.json()) as {
              valid?: boolean;
              status?: IdVerificationStatus;
              isExpired?: boolean;
              typeMatches?: boolean;
              detectedIdType?: string;
              summary?: string;
              detectedIdNumber?: string;
              detectedExpiryDate?: string;
            };
            idStatus = data.status || (data.valid ? 'Bon' : 'Pa Klè');
            idNote = data.summary || '';
            if (data.detectedIdType) detectedType = data.detectedIdType;
            isTypeMismatch = idStatus === 'Pa Koresponn' || data.typeMatches === false;
            if (isTypeMismatch) {
              detectedId = '';
              detectedExpiry = '';
            } else {
              if (data.detectedIdNumber) detectedId = data.detectedIdNumber.trim();
              if (data.detectedExpiryDate) detectedExpiry = data.detectedExpiryDate.trim();
            }
            if (
              !isTypeMismatch &&
              (data.isExpired ||
                idStatus === 'Espire' ||
                checkIdExpiryDate(detectedExpiry || idExpiryDate).expired)
            ) {
              isCardExpired = true;
              idStatus = 'Espire';
              idNote = EXPIRED_ID_ALERT;
            }
          }
        } catch {
          // Non-blocking fallback
        }
      }

      if (enableClientDuplicateCheck && (detectedId || idNumber.trim() || phone.trim())) {
        setCheckingDuplicate(true);
        try {
          const immediateDup = await checkClientRegistrationEligibility({
            idType,
            idNumber: idNumber.trim() || detectedId,
            detectedIdNumber: detectedId,
            phone: phone.trim(),
            currentUserId: userId,
            isVerified: true,
            isOfficeAgent,
            requireBrandNew: requireNewClient,
            localApplications,
          });
          setDuplicateResult(immediateDup);
        } finally {
          setCheckingDuplicate(false);
        }
      }

      const nextState: FaceIdVerificationResult = {
        ...value,
        idPhotoPreview: uploaded.url || compressed.dataUrl,
        faceVerified: false,
        faceMatchSummary: '',
        idVerificationStatus: idStatus,
        idVerificationNote: idNote,
        detectedIdNumber: detectedId,
        detectedExpiryDate: detectedExpiry,
        detectedIdType: detectedType,
        typeMismatch: isTypeMismatch,
        isExpired: isCardExpired,
      };
      onChange(nextState);

      const arch = archiveContextRef.current;
      if (arch?.enabled && nextState.idPhotoPreview) {
        const savedId = await saveOrUpdateClientIdArchiveEntry({
          archiveId: null,
          userId,
          clientCode: arch.clientCode,
          fullName: arch.fullName,
          phone: arch.phone ?? phone,
          idType,
          idNumber: arch.idNumber || idNumber || detectedId,
          idExpiryDate: arch.idExpiryDate || idExpiryDate || detectedExpiry,
          idVerificationStatus: idStatus,
          idVerificationNote: idNote,
          idPhotoPreview: nextState.idPhotoPreview,
          selfiePhotoPreview: nextState.selfiePhotoPreview,
          faceVerified: false,
          faceMatchSummary: '',
          sourceModule: arch.sourceModule,
          submittedByEmail: arch.submittedByEmail,
        });
        if (savedId) {
          archiveIdRef.current = savedId;
          arch.onArchived?.(savedId);
        }
      }

      if (selfieRawBase64) {
        await runFaceCompare(compressed.dataUrl, selfieRawBase64, nextState);
      }
    } catch (err) {
      setLocalError(formatSubmissionError(err, 'Erè nan chajman foto kat idantite a.'));
    } finally {
      setBusyId(false);
    }
  };

  const handleSelfieUpload = async (file: File) => {
    setBusySelfie(true);
    setLocalError(null);
    try {
      const compressed = await compressImageToJpegBlobAndDataUrl(file);
      setSelfieRawBase64(compressed.dataUrl);

      const uploaded = await uploadCompressedDocumentImage(file, {
        userId: userId || 'anon',
        folder: 'selfies',
        precompressed: compressed,
      });

      const nextState: FaceIdVerificationResult = {
        ...value,
        selfiePhotoPreview: uploaded.url || compressed.dataUrl,
        faceVerified: false,
        faceMatchSummary: '',
      };
      onChange(nextState);

      const arch = archiveContextRef.current;
      if (arch?.enabled && nextState.idPhotoPreview) {
        void saveOrUpdateClientIdArchiveEntry({
          archiveId: archiveIdRef.current,
          userId,
          clientCode: arch.clientCode,
          fullName: arch.fullName,
          phone: arch.phone ?? phone,
          idType,
          idNumber: arch.idNumber || idNumber || nextState.detectedIdNumber,
          idExpiryDate: arch.idExpiryDate || idExpiryDate || nextState.detectedExpiryDate,
          idVerificationStatus: nextState.idVerificationStatus,
          idVerificationNote: nextState.idVerificationNote,
          idPhotoPreview: nextState.idPhotoPreview,
          selfiePhotoPreview: nextState.selfiePhotoPreview,
          faceVerified: false,
          faceMatchSummary: '',
          sourceModule: arch.sourceModule,
          submittedByEmail: arch.submittedByEmail,
        }).then((savedId) => {
          if (savedId) {
            archiveIdRef.current = savedId;
            arch.onArchived?.(savedId);
          }
        });
      }

      if (idRawBase64) {
        await runFaceCompare(idRawBase64, compressed.dataUrl, nextState);
      }
    } catch (err) {
      setLocalError(formatSubmissionError(err, 'Erè nan chajman selfie a.'));
    } finally {
      setBusySelfie(false);
    }
  };

  return (
    <div className="rounded-2xl border border-[#0b3c5d]/20 bg-slate-50/90 p-3.5 sm:p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ScanFace className="w-5 h-5 text-[#0b3c5d]" />
          <h4 className="text-xs sm:text-sm font-extrabold text-[#0b3c5d]">{title}</h4>
        </div>
        {allThreePassed ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-extrabold text-[#10b981]">
            <ShieldCheck className="w-3.5 h-3.5" />
            3/3 Kondisyon Konfime
          </span>
        ) : (
          value.faceMatchSummary && (
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                value.faceVerified
                  ? 'bg-emerald-100 text-[#10b981]'
                  : 'bg-red-100 text-[#dc2626]'
              }`}
            >
              {value.faceVerified ? (
                <ShieldCheck className="w-3.5 h-3.5" />
              ) : (
                <ShieldAlert className="w-3.5 h-3.5" />
              )}
              {value.faceVerified ? 'Figi Konfime' : 'Rekonèsans Echwe'}
            </span>
          )
        )}
      </div>

      <div className={`grid gap-3 ${compact ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1 md:grid-cols-2'}`}>
        {/* Photo 1: ID Card */}
        <div className="rounded-xl border border-slate-200 bg-white p-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-[#0b3c5d]">
              📸 Foto 1 : Kat Idantite ({idType}) *
            </span>
            {busyId && <Loader2 className="w-4 h-4 animate-spin text-[#f39c12]" />}
          </div>
          <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[#0b3c5d]/30 bg-slate-50 px-3 py-2.5 text-xs font-bold text-[#0b3c5d] hover:bg-slate-100 transition-colors">
            <Upload className="w-4 h-4 text-[#f39c12]" />
            <span>{value.idPhotoPreview ? 'Chanje Foto Kat la' : 'Pran / Chwazi Foto Kat la'}</span>
            <input
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleIdUpload(f);
                e.currentTarget.value = '';
              }}
            />
          </label>
          {value.idPhotoPreview && (
            <div className="overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
              <img
                src={value.idPhotoPreview}
                alt="Kat Idantite"
                className="h-32 w-full object-cover"
              />
            </div>
          )}
          {value.detectedIdNumber && (
            <p className="text-[11px] font-mono font-bold text-[#0b3c5d]">
              Nimewo Detekte sou Kat la : {value.detectedIdNumber}
            </p>
          )}
          {value.detectedExpiryDate && (
            <p className="text-[11px] font-mono font-bold text-slate-600">
              Dat Ekspirasyon Detekte : {value.detectedExpiryDate}
            </p>
          )}
          {value.idVerificationNote && (
            <p
              className={`text-[11px] font-bold ${
                cardExpired || typeMismatch
                  ? 'text-[#dc2626]'
                  : value.idVerificationStatus === 'Bon'
                    ? 'text-[#10b981]'
                    : 'text-amber-700'
              }`}
            >
              {cardExpired ? EXPIRED_ID_ALERT : value.idVerificationNote}
            </p>
          )}
        </div>

        {/* Photo 2: Live Selfie */}
        <div className="rounded-xl border border-slate-200 bg-white p-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-[#0b3c5d]">
              🤳 Foto 2 : Selfie Figi An Dirèk *
            </span>
            {busySelfie && <Loader2 className="w-4 h-4 animate-spin text-[#f39c12]" />}
          </div>
          <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[#10b981]/40 bg-emerald-50/40 px-3 py-2.5 text-xs font-bold text-[#0b3c5d] hover:bg-emerald-50 transition-colors">
            <Camera className="w-4 h-4 text-[#10b981]" />
            <span>
              {value.selfiePhotoPreview ? 'Reprean Selfie Figi ou' : 'Ouvè Kamera pou Selfie'}
            </span>
            <input
              type="file"
              accept="image/*"
              capture="user"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleSelfieUpload(f);
                e.currentTarget.value = '';
              }}
            />
          </label>
          {value.selfiePhotoPreview && (
            <div className="overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
              <img
                src={value.selfiePhotoPreview}
                alt="Selfie Kliyan"
                className="h-32 w-full object-cover"
              />
            </div>
          )}
          <p className="text-[11px] text-slate-500">
            Asire w figi w klè devan limyè san linèt nwa ni kaskèt.
          </p>
        </div>
      </div>

      {/* Explicit 3-Condition Alert & Verification Matrix */}
      {enableClientDuplicateCheck && (
        <div className="rounded-xl border border-slate-200 bg-white p-3 space-y-2">
          <div className="text-[11px] font-extrabold uppercase tracking-wide text-[#0b3c5d]">
            🛡️ Kontwòl 3 Kondisyon Obligatwa (Sistèm Kontwòl Otomatik + Baz Done)
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px]">
            {/* Condition A */}
            <div
              className={`rounded-lg border px-2.5 py-2 font-bold flex items-center gap-1.5 ${
                duplicateBlocked
                  ? 'border-red-400 bg-red-50 text-[#dc2626]'
                  : conditionAPassed
                    ? 'border-emerald-300 bg-emerald-50 text-[#10b981]'
                    : 'border-slate-200 bg-slate-50 text-slate-600'
              }`}
            >
              {checkingDuplicate ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0 text-[#f39c12]" />
              ) : duplicateBlocked ? (
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              ) : conditionAPassed ? (
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <ShieldCheck className="w-3.5 h-3.5 shrink-0 text-slate-400" />
              )}
              <span>
                {checkingDuplicate
                  ? 'A. Ap tcheke doublon...'
                  : duplicateBlocked
                    ? 'A. DEJA ENSKRI!'
                    : conditionAPassed
                      ? 'A. Poko Enskri ✓'
                      : 'A. Anti-Doublon'}
              </span>
            </div>

            {/* Condition B */}
            <div
              className={`rounded-lg border px-2.5 py-2 font-bold flex items-center gap-1.5 ${
                cardExpired
                  ? 'border-red-400 bg-red-50 text-[#dc2626]'
                  : conditionBPassed
                    ? 'border-emerald-300 bg-emerald-50 text-[#10b981]'
                    : 'border-slate-200 bg-slate-50 text-slate-600'
              }`}
            >
              {busyId ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0 text-[#f39c12]" />
              ) : cardExpired ? (
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              ) : conditionBPassed ? (
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <ShieldCheck className="w-3.5 h-3.5 shrink-0 text-slate-400" />
              )}
              <span>
                {cardExpired
                  ? 'B. KAT EKSPIRE!'
                  : conditionBPassed
                    ? 'B. Poko Ekspire ✓'
                    : 'B. Dat Ekspirasyon'}
              </span>
            </div>

            {/* Condition C */}
            <div
              className={`rounded-lg border px-2.5 py-2 font-bold flex items-center gap-1.5 ${
                value.selfiePhotoPreview && value.faceMatchSummary && !value.faceVerified
                  ? 'border-red-400 bg-red-50 text-[#dc2626]'
                  : conditionCPassed
                    ? 'border-emerald-300 bg-emerald-50 text-[#10b981]'
                    : 'border-slate-200 bg-slate-50 text-slate-600'
              }`}
            >
              {verifyingFace ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0 text-[#f39c12]" />
              ) : value.selfiePhotoPreview && value.faceMatchSummary && !value.faceVerified ? (
                <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
              ) : conditionCPassed ? (
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <ScanFace className="w-3.5 h-3.5 shrink-0 text-slate-400" />
              )}
              <span>
                {verifyingFace
                  ? 'C. Ap konpare figi...'
                  : conditionCPassed
                    ? 'C. Figi Konfime ✓'
                    : value.selfiePhotoPreview && value.faceMatchSummary && !value.faceVerified
                      ? 'C. Figi Pa Matche!'
                      : 'C. Rekonèsans Figi'}
              </span>
            </div>
          </div>

          {typeMismatch && (
            <div className="flex items-start gap-2 rounded-xl border-2 border-red-500 bg-red-50 px-3 py-2.5 text-xs font-extrabold text-[#dc2626]">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                {value.idVerificationNote ||
                  `🚨 ERÈ TIP PYÈS IDANTITE : Foto a pa koresponn ak « ${idType} » ou chwazi a ! Sistèm nan pa ka aksepte l.`}
              </span>
            </div>
          )}

          {duplicateBlocked && (
            <div className="flex items-start gap-2 rounded-xl border-2 border-red-500 bg-red-50 px-3 py-2.5 text-xs font-extrabold text-[#dc2626]">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{duplicateResult?.message || DUPLICATE_CLIENT_ALERT}</span>
            </div>
          )}

          {cardExpired && (
            <div className="flex items-start gap-2 rounded-xl border-2 border-red-500 bg-red-50 px-3 py-2.5 text-xs font-extrabold text-[#dc2626]">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{EXPIRED_ID_ALERT}</span>
            </div>
          )}

          {allThreePassed && (
            <div className="flex items-center gap-2 rounded-xl border-2 border-[#10b981] bg-emerald-50 px-3 py-2.5 text-xs sm:text-sm font-extrabold text-[#065f46]">
              <ShieldCheck className="w-5 h-5 shrink-0 text-[#10b981]" />
              <span>{ALL_THREE_VERIFIED_MSG}</span>
            </div>
          )}
        </div>
      )}

      {!enableClientDuplicateCheck && (cardExpired || typeMismatch) && (
        <div className="flex items-start gap-2 rounded-xl border-2 border-red-500 bg-red-50 px-3 py-2.5 text-xs font-extrabold text-[#dc2626]">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            {typeMismatch
              ? value.idVerificationNote ||
                `🚨 ERÈ TIP PYÈS IDANTITE : Foto a pa koresponn ak « ${idType} » !`
              : EXPIRED_ID_ALERT}
          </span>
        </div>
      )}

      {verifyingFace && (
        <div className="flex items-center gap-2 rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-xs font-bold text-amber-800">
          <Loader2 className="w-4 h-4 animate-spin shrink-0" />
          <span>Sistèm Kontwòl Otomatik Biwo Fòtres Mikro Kredi a ap konpare figi ki sou kat idantite a ak selfie a...</span>
        </div>
      )}

      {!verifyingFace && value.faceMatchSummary && (
        <div
          className={`flex items-start gap-2 rounded-xl border px-3 py-2.5 text-xs font-bold ${
            value.faceVerified
              ? 'bg-emerald-50 border-emerald-200 text-[#10b981]'
              : 'bg-red-50 border-red-200 text-[#dc2626]'
          }`}
        >
          {value.faceVerified ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          ) : (
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
          )}
          <div className="flex-1">
            <p>{value.faceMatchSummary}</p>
          </div>
          {idRawBase64 && selfieRawBase64 && !value.faceVerified && (
            <button
              type="button"
              onClick={() => void runFaceCompare(idRawBase64, selfieRawBase64, value)}
              className="shrink-0 rounded-lg bg-[#0b3c5d] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#0B2241]"
            >
              Re-verifye
            </button>
          )}
        </div>
      )}

      {localError && (
        <div className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs font-bold text-[#dc2626]">
          {localError}
        </div>
      )}
    </div>
  );
};
