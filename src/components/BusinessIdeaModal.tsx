import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Camera,
  CheckCircle2,
  Clock,
  Headphones,
  Loader2,
  Search,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react';
import { checkBlacklistStatusForClient } from '../lib/blacklist';
import { serverTimestamp } from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';
import { OperationType, reportFirestoreError } from '../lib/firebase';
import { runWithTrafficWaitingRoom, useWaitingRoomCooldown } from '../lib/trafficGuard';
import { saveOrUpdateClientIdArchiveEntry } from '../lib/idArchive';
import {
  checkClientRegistrationEligibility,
  checkTransactionCodeAvailability,
  submitLoanApplicationWithIdCheck,
  type IdDuplicateCheckResult,
  type TransactionCodeCheckResult,
} from '../lib/idRegistry';
import { enqueueLoyaltyOperation } from '../lib/loyalty';
import { uploadCompressedDocumentImage } from '../lib/mediaStorage';
import { saveOrUpdateOfficeReceiptArchiveEntry } from '../lib/officeReceiptArchive';
import {
  buildReceiptVerifySignature,
  RECEIPT_MISMATCH_ERROR,
  verifyReceiptWithVision,
} from '../lib/receiptVerification';
import {
  analyzeIdClarityLocally,
  BUSINESS_IDEA_LOGO,
  calculateLoan,
  checkIdExpiryDate,
  compressIdPhotoFast,
  DUPLICATE_CLIENT_ALERT,
  DUPLICATE_TRANSACTION_ALERT,
  EXPIRED_ID_ALERT,
  formatGoud,
  generateClientCode,
  generateSafeId,
  getHaitiTimeInfo,
  getLoanTestCooldown,
  getLoanTestDeadlineInfo,
  LOAN_MAX_AMOUNT,
  LOAN_TEST_DEADLINE_MS,
  MONCASH_NUMBER,
  NATCASH_NUMBER,
  normalizePhoneDigits,
  normalizeTransactionCode,
  ZONES,
  type AuthorizedAgent,
  type BlacklistAppointment,
  type BlacklistEntry,
  type IdVerificationStatus,
  type LoanApplication,
  type LoyaltyOperation,
} from '../types/fotres';
import { checkOfficeSeparationConflict } from '../lib/officeSeparation';
import { BlacklistBlockAndAppointmentPanel } from './BlacklistBlockAndAppointmentPanel';
import { Payment202GuideBox } from './Payment202GuideBox';
import {
  sanitizeAddressInput,
  sanitizePhoneInput,
  sanitizeTextInput,
  sanitizeTransactionCodeInput,
} from '../lib/security';

function generateLoanReferenceCode(): string {
  const num = Math.floor(100000 + Math.random() * 900000);
  return `FMK-${num}`;
}

function getEvaluationAppointmentLabel(baseDate = new Date()): string {
  const target = new Date(baseDate.getTime());
  let addedBusinessDays = 0;
  while (addedBusinessDays < 2) {
    target.setDate(target.getDate() + 1);
    if (target.getDay() !== 0) {
      addedBusinessDays++;
    }
  }
  const formattedDate = target.toLocaleDateString('fr-HT', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'America/Port-au-Prince',
  });
  return `${formattedDate} a 9:00 AM`;
}

interface BusinessIdeaModalProps {
  open: boolean;
  defaultZone: string;
  loanApplications: LoanApplication[];
  loyaltyOperations?: LoyaltyOperation[];
  blacklistEntries?: BlacklistEntry[];
  blacklistAppointments?: BlacklistAppointment[];
  authorizedAgents?: AuthorizedAgent[];
  onClose: () => void;
  onSuccessToWallet: () => void;
  onOpenAgentSupport: (topic?: string) => void;
  onStartEvaluationTest?: (app: LoanApplication) => void;
}

const PRESENTATION_METHODS = [
  'Soumèt dirèkteman sou sit web la',
  'M ap pase nan Biwo Delmas 24 (Ri Sen Lwi #14)',
  'M ap pase nan Biwo Solino (Kafou prensipal)',
];

export const BusinessIdeaModal: React.FC<BusinessIdeaModalProps> = ({
  open,
  defaultZone,
  loanApplications,
  loyaltyOperations = [],
  blacklistEntries = [],
  blacklistAppointments = [],
  authorizedAgents = [],
  onClose,
  onSuccessToWallet,
  onOpenAgentSupport,
  onStartEvaluationTest,
}) => {
  const { user, profile, setAuthModalOpen } = useAuth();

  const [fullName, setFullName] = useState(profile?.displayName || '');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [zone, setZone] = useState(defaultZone || 'Delmas 24');
  const [presentationMethod, setPresentationMethod] = useState(PRESENTATION_METHODS[0]);
  const [businessType, setBusinessType] = useState('');
  const [address, setAddress] = useState('');
  const [projectDetails, setProjectDetails] = useState('');
  const [idType, setIdType] = useState<'CIN' | 'Lisans Kondwi' | 'Paspò'>('CIN');
  const [idNumber, setIdNumber] = useState('');
  const [detectedIdNumber, setDetectedIdNumber] = useState('');
  const [idExpiryDate, setIdExpiryDate] = useState('');
  const [idPhotoPreview, setIdPhotoPreview] = useState('');
  const [idVerifyPayload, setIdVerifyPayload] = useState('');
  const [idPhotoBaseValid, setIdPhotoBaseValid] = useState(false);
  const [idVerifying, setIdVerifying] = useState(false);
  const [idVerifyProgress, setIdVerifyProgress] = useState(0);
  const [idVerifyFeedback, setIdVerifyFeedback] = useState<{
    valid: boolean;
    status: IdVerificationStatus;
    detectedIdType?: string;
    typeMatches?: boolean;
    summary: string;
  } | null>(null);
  const [idCheckingDuplicate, setIdCheckingDuplicate] = useState(false);
  const [idDuplicateResult, setIdDuplicateResult] = useState<IdDuplicateCheckResult | null>(null);
  const [amount, setAmount] = useState('25000');
  const [months, setMonths] = useState(5);
  const [paymentMethod, setPaymentMethod] = useState<'MonCash' | 'Natcash'>('MonCash');
  const [transactionCode, setTransactionCode] = useState('');
  const [txChecking, setTxChecking] = useState(false);
  const [txCheckResult, setTxCheckResult] = useState<TransactionCodeCheckResult | null>(null);
  const [generatedLoanRef, setGeneratedLoanRef] = useState<string | null>(null);
  const [evaluationAppointmentLabel, setEvaluationAppointmentLabel] = useState<string | null>(null);
  const [receiptPhotoPreview, setReceiptPhotoPreview] = useState('');
  const [receiptVerifyDataUrl, setReceiptVerifyDataUrl] = useState('');
  const [receiptVerifying, setReceiptVerifying] = useState(false);
  const [receiptVerifiedSig, setReceiptVerifiedSig] = useState('');
  const [receiptVerifyError, setReceiptVerifyError] = useState<string | null>(null);
  const [acceptedIdValidity, setAcceptedIdValidity] = useState(false);
  const [acceptedBusinessActive, setAcceptedBusinessActive] = useState(false);
  const [acceptedFieldAgent, setAcceptedFieldAgent] = useState(false);
  const [acceptedRepaymentCapacity, setAcceptedRepaymentCapacity] = useState(false);
  const [acceptedAccurateInfo, setAcceptedAccurateInfo] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { cooldownSeconds, isWaitingRoomActive, handleSubmissionError } = useWaitingRoomCooldown(5);
  const [createdId, setCreatedId] = useState<string | null>(null);
  const [lastSubmittedApp, setLastSubmittedApp] = useState<LoanApplication | null>(null);
  const [blacklistCheck, setBlacklistCheck] = useState<{
    isBlacklisted: boolean;
    entryId: string;
    debtAmountGoud: number;
    reasonSummary: string;
  }>({
    isBlacklisted: false,
    entryId: '',
    debtAmountGoud: 0,
    reasonSummary: '',
  });
  const idArchiveIdRef = useRef<string | null>(null);
  const receiptArchiveIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (profile?.displayName && !fullName) setFullName(profile.displayName);
    if (profile?.phone && !phone) setPhone(profile.phone);
  }, [profile]);

  useEffect(() => {
    if (!open || !user || !user.emailVerified || !idPhotoPreview || idArchiveIdRef.current) return;
    void saveOrUpdateClientIdArchiveEntry({
      userId: user.uid,
      clientCode: profile?.clientCode || generateClientCode(user.uid),
      userEmail: user.email || '',
      fullName: fullName.trim() || profile?.displayName || user.displayName || 'Kliyan Ide Biznis',
      phone: phone.trim() || profile?.phone || '',
      idType,
      idNumber: idNumber.trim() || detectedIdNumber.trim(),
      idExpiryDate: idExpiryDate.trim(),
      idVerificationStatus: idVerifyFeedback?.status || 'Tann Verifikasyon',
      idVerificationNote: idVerifyFeedback?.summary || '',
      idPhotoPreview,
      sourceModule: 'Ide Biznis',
      submittedByEmail: user.email || '',
    }).then((savedId) => {
      if (savedId) idArchiveIdRef.current = savedId;
    });
  }, [
    open,
    user,
    profile?.clientCode,
    profile?.displayName,
    profile?.phone,
    idPhotoPreview,
    idType,
    idNumber,
    detectedIdNumber,
    idExpiryDate,
    idVerifyFeedback?.status,
    idVerifyFeedback?.summary,
    fullName,
    phone,
  ]);

  useEffect(() => {
    if (!open) return;
    const candidate = idNumber.trim() || detectedIdNumber.trim();
    const hasId = candidate.replace(/[^a-zA-Z0-9]/g, '').length >= 4;
    const hasPhone = phone.replace(/\D/g, '').length >= 7;
    if (!hasId && !hasPhone) {
      setIdDuplicateResult(null);
      setIdCheckingDuplicate(false);
      return;
    }

    let cancelled = false;
    setIdCheckingDuplicate(true);
    const timer = window.setTimeout(() => {
      void (async () => {
        const res = await checkClientRegistrationEligibility({
          idType,
          idNumber: candidate,
          detectedIdNumber: detectedIdNumber.trim(),
          phone: phone.trim(),
          currentUserId: user?.uid,
          isVerified: Boolean(user?.emailVerified),
          localApplications: loanApplications,
        });
        if (!cancelled) {
          setIdDuplicateResult(res);
          setIdCheckingDuplicate(false);
        }
      })();
    }, 320);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [open, idType, idNumber, detectedIdNumber, phone, user?.uid, user?.emailVerified, loanApplications]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    void checkBlacklistStatusForClient({
      profile,
      activeBlacklistEntries: blacklistEntries,
      idNumber: idNumber.trim() || detectedIdNumber.trim(),
      phone: phone.trim(),
      isVerified: Boolean(user?.emailVerified),
    }).then((res) => {
      if (!cancelled) {
        setBlacklistCheck({
          isBlacklisted: res.isBlacklisted,
          entryId: res.entryId,
          debtAmountGoud: res.debtAmountGoud,
          reasonSummary: res.reasonSummary,
        });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [open, profile, blacklistEntries, idNumber, detectedIdNumber, phone, user?.emailVerified]);

  useEffect(() => {
    if (!open) return;
    const clean = transactionCode.trim();
    const norm = normalizeTransactionCode(clean);
    if (!receiptVerifyDataUrl || clean.length < 6 || norm.length < 6) {
      setReceiptVerifyError(null);
      return;
    }

    const sig = buildReceiptVerifySignature({
      paymentMethod,
      transactionCode: clean,
      receiptDataUrl: receiptVerifyDataUrl,
      expectedAmount: 157.5,
    });
    if (receiptVerifiedSig === sig) {
      return;
    }

    let cancelled = false;
    setReceiptVerifying(true);
    setReceiptVerifyError(null);
    const timer = window.setTimeout(() => {
      void (async () => {
        const res = await verifyReceiptWithVision({
          receiptImageDataUrl: receiptVerifyDataUrl,
          transactionCode: clean,
          paymentMethod,
          expectedAmount: 157.5,
        });
        if (cancelled) return;
        setReceiptVerifying(false);
        if (res.verified) {
          setReceiptVerifiedSig(sig);
          setReceiptVerifyError(null);
        } else {
          setReceiptVerifiedSig('');
          setReceiptVerifyError(res.error || RECEIPT_MISMATCH_ERROR);
        }
      })();
    }, 450);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      setReceiptVerifying(false);
    };
  }, [open, paymentMethod, transactionCode, receiptVerifyDataUrl, receiptVerifiedSig]);

  if (!open) return null;

  const calc = calculateLoan(Math.max(1000, Number(amount) || 25000), months);
  const testCooldown = getLoanTestCooldown(loanApplications, user?.uid);
  const isClientBlacklisted =
    blacklistCheck.isBlacklisted ||
    idDuplicateResult?.reasonCode === 'blacklisted' ||
    profile?.clientStatus === '🔴 Lis Nwa';

  const runIdeaIdVerification = async (
    imageDataUrl: string,
    selectedType: 'CIN' | 'Lisans Kondwi' | 'Paspò',
    expiry: string
  ) => {
    setIdVerifying(true);
    setIdVerifyProgress((p) => (p > 40 ? p : 50));
    const progressTimer = window.setInterval(() => {
      setIdVerifyProgress((prev) => (prev < 94 ? prev + 11 : prev));
    }, 90);

    try {
      const expiryCheck = checkIdExpiryDate(expiry);
      if (expiryCheck.expired) {
        setIdPhotoBaseValid(false);
        setIdVerifyProgress(100);
        setIdVerifyFeedback({
          valid: false,
          status: 'Espire',
          summary: EXPIRED_ID_ALERT,
        });
        return;
      }
      const localClarity = await analyzeIdClarityLocally(imageDataUrl);
      if (!localClarity.isClear) {
        setIdPhotoBaseValid(false);
        setIdVerifyProgress(100);
        setIdVerifyFeedback({
          valid: false,
          status: 'Pa Klè',
          summary:
            localClarity.reason ||
            '⚠️ PYÈS LA MAL PARÈT : Foto a twò flou, twò nwa, oswa koupe. Tanpri pran yon lòt foto ki pi klè.',
        });
        return;
      }
      const res = await fetch('/api/verify-id', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageDataUrl,
          idType: selectedType,
          expiryDate: expiry,
        }),
      });
      const result = (await res.json()) as {
        valid?: boolean;
        status?: IdVerificationStatus;
        isClear?: boolean;
        isAuthentic?: boolean;
        typeMatches?: boolean;
        detectedIdType?: string;
        detectedIdNumber?: string;
        detectedExpiryDate?: string;
        summary?: string;
      };
      setIdVerifyProgress(100);
      const detectedExpiryCheck = checkIdExpiryDate(result.detectedExpiryDate || expiry);
      const status: IdVerificationStatus =
        result.status === 'Pa Koresponn' || result.typeMatches === false
          ? 'Pa Koresponn'
          : detectedExpiryCheck.expired
            ? 'Espire'
            : result.status || (result.valid ? 'Bon' : 'Pa Klè');
      const typeMatches = status !== 'Pa Koresponn' && result.typeMatches !== false;

      if (typeMatches && result.detectedExpiryDate && !expiry) {
        setIdExpiryDate(result.detectedExpiryDate);
      }
      if (typeMatches && result.detectedIdNumber) {
        const cleanDetected = result.detectedIdNumber.trim();
        setDetectedIdNumber(cleanDetected);
        if (!idNumber.trim() && cleanDetected) {
          setIdNumber(cleanDetected);
        }
        void checkClientRegistrationEligibility({
          idType: selectedType,
          idNumber: idNumber.trim() || cleanDetected,
          detectedIdNumber: cleanDetected,
          phone: phone.trim(),
          currentUserId: user?.uid,
          isVerified: Boolean(user?.emailVerified),
          localApplications: loanApplications,
        }).then((ocrDup) => {
          setIdDuplicateResult(ocrDup);
        });
      } else if (!typeMatches) {
        setDetectedIdNumber('');
      }
      if (!res.ok) {
        setIdPhotoBaseValid(false);
        setIdVerifyFeedback({
          valid: false,
          status: result.status || 'Pa Klè',
          detectedIdType: result.detectedIdType,
          typeMatches: false,
          summary:
            result.summary ||
            '⚠️ PYÈS LA MAL PARÈT : Verifikasyon an pa reyisi kounye a. Tanpri reprean yon foto ki klè.',
        });
        return;
      }
      const isValid =
        Boolean(result.valid) &&
        status === 'Bon' &&
        typeMatches &&
        !detectedExpiryCheck.expired;
      setIdPhotoBaseValid(
        Boolean(
          isValid &&
            result.isClear !== false &&
            result.isAuthentic !== false &&
            typeMatches &&
            !detectedExpiryCheck.expired
        )
      );
      setIdVerifyFeedback({
        valid: isValid,
        status,
        detectedIdType: result.detectedIdType,
        typeMatches,
        summary:
          status === 'Espire'
            ? EXPIRED_ID_ALERT
            : result.summary ||
              (isValid
                ? `✅ PYÈS LA BON (${selectedType}) : Kat ou a klè, otantik, epi li poko ekspire. Ou ka kontinye enskripsyon w lan !`
                : '⚠️ PYÈS LA MAL PARÈT : Foto a twò flou, twò nwa, oswa koupe. Tanpri pran yon lòt foto ki pi klè.'),
      });
    } catch (err) {
      setIdPhotoBaseValid(false);
      setIdVerifyFeedback({
        valid: false,
        status: 'Pa Klè',
        summary:
          '⚠️ PYÈS LA MAL PARÈT : Erè koneksyon pandan analiz pyès la. Tanpri eseye ankò.',
      });
      setError(err instanceof Error ? err.message : 'Erè nan verifikasyon foto pyès la.');
    } finally {
      window.clearInterval(progressTimer);
      setIdVerifying(false);
    }
  };

  const handleIdPhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setIdVerifying(true);
    setIdVerifyProgress(25);
    setIdVerifyFeedback(null);
    setIdPhotoBaseValid(false);
    idArchiveIdRef.current = null;
    try {
      const [{ verifyDataUrl }, uploaded] = await Promise.all([
        compressIdPhotoFast(file),
        uploadCompressedDocumentImage(file, {
          userId: user?.uid || 'anon',
          folder: 'ids',
        }),
      ]);
      setIdVerifyProgress(55);
      setIdPhotoPreview(uploaded.url);
      setIdVerifyPayload(verifyDataUrl);
      if (user && user.emailVerified && uploaded.url) {
        void saveOrUpdateClientIdArchiveEntry({
          userId: user.uid,
          clientCode: profile?.clientCode || generateClientCode(user.uid),
          userEmail: user.email || '',
          fullName: fullName.trim() || profile?.displayName || user.displayName || 'Kliyan Ide Biznis',
          phone: phone.trim() || profile?.phone || '',
          idType,
          idNumber: idNumber.trim() || detectedIdNumber.trim(),
          idExpiryDate: idExpiryDate.trim(),
          idVerificationStatus: 'Tann Verifikasyon',
          idPhotoPreview: uploaded.url,
          sourceModule: 'Ide Biznis',
          submittedByEmail: user.email || '',
        }).then((savedId) => {
          if (savedId) idArchiveIdRef.current = savedId;
        });
      }
      await runIdeaIdVerification(verifyDataUrl, idType, idExpiryDate);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erè nan chajman imaj pyès idantite a.');
      setIdVerifying(false);
    }
  };

  const handleReceiptChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setReceiptVerifyError(null);
    setReceiptVerifiedSig('');
    receiptArchiveIdRef.current = null;
    try {
      const uploaded = await uploadCompressedDocumentImage(file, {
        userId: user?.uid || 'anon',
        folder: 'receipts',
      });
      setReceiptPhotoPreview(uploaded.url);
      setReceiptVerifyDataUrl(uploaded.dataUrl);
      if (user && user.emailVerified && uploaded.url) {
        const haitiNow = getHaitiTimeInfo();
        void saveOrUpdateOfficeReceiptArchiveEntry({
          userId: user.uid,
          clientCode: profile?.clientCode || generateClientCode(user.uid),
          fullName: fullName.trim() || profile?.displayName || user.displayName || 'Kliyan Ide Biznis',
          phone: phone.trim() || profile?.phone || '',
          loanCode: generatedLoanRef || profile?.clientCode || generateClientCode(user.uid),
          paymentMethod,
          transactionCode: transactionCode.trim() || 'Poko antre',
          amountGoud: 157.5,
          receiptPhotoPreview: uploaded.url,
          sourceModule: 'Ide Biznis',
          paymentDateLabel: haitiNow.dateLabel,
          paymentTimeLabel: haitiNow.timeLabel,
          submittedByEmail: user.email || '',
        }).then((savedId) => {
          if (savedId) receiptArchiveIdRef.current = savedId;
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erè nan chajman imaj resi a.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!user || !user.emailVerified) {
      setAuthModalOpen(true);
      setError('Tanpri konekte ak kont Google oswa imèl verifye w anvan ou soumèt Ide Biznis la.');
      return;
    }

    if (isClientBlacklisted) {
      setError(
        '🚫 Kont ou bloke sou Lis Nwa a akoz yon prè ki poko peye, kidonk ou pa elijib pou yon nouvo prè pou moman an. Tanpri pran randevou anlè a pou w regilarize sitiyasyon w.'
      );
      return;
    }

    const officeConflict = checkOfficeSeparationConflict({
      targetZoneOrBranch: zone,
      userEmail: user.email,
      phone,
      fullName,
      authorizedAgents,
    });
    if (officeConflict.blocked) {
      setError(officeConflict.message);
      return;
    }

    if (testCooldown.isBlocked) {
      setError(
        `⏳ Ou pa t pase dènye tès evalyasyon an. Tanpri tann ${testCooldown.remainingDays} jou ankò (apre delè 15 jou a) pou w ka re-enskri epi fè yon lòt demann.`
      );
      return;
    }

    if (
      fullName.trim().length < 2 ||
      phone.trim().length < 4 ||
      businessType.trim().length < 2 ||
      address.trim().length < 2 ||
      projectDetails.trim().length < 5
    ) {
      setError('Tanpri ranpli tout chan obligatwa pou pwojè Ide Biznis ou a.');
      return;
    }

    if (!idNumber.trim() || !idPhotoPreview) {
      setError(`Tanpri antre nimewo ${idType} ou a epi mete yon foto klè pyès idantite w.`);
      return;
    }

    setIdCheckingDuplicate(true);
    const liveDup = await checkClientRegistrationEligibility({
      idType,
      idNumber: idNumber.trim(),
      detectedIdNumber: detectedIdNumber.trim(),
      phone: phone.trim(),
      currentUserId: user.uid,
      isVerified: Boolean(user.emailVerified),
      localApplications: loanApplications,
    });
    setIdDuplicateResult(liveDup);
    setIdCheckingDuplicate(false);
    if (liveDup.isBlocked) {
      setError(liveDup.message || DUPLICATE_CLIENT_ALERT);
      return;
    }

    const expiryCheck = checkIdExpiryDate(idExpiryDate);
    if (expiryCheck.expired || idVerifyFeedback?.status === 'Espire') {
      setError(EXPIRED_ID_ALERT);
      return;
    }

    if (idVerifying) {
      setError('⚡ Analiz pyès la an kou... Tanpri tann yon segonn.');
      return;
    }

    if (
      !idVerifyFeedback ||
      !idVerifyFeedback.valid ||
      idVerifyFeedback.status !== 'Bon' ||
      idVerifyFeedback.typeMatches === false
    ) {
      setError(
        idVerifyFeedback?.summary ||
          '⚠️ PYÈS LA MAL PARÈT : Foto pyès la dwe verifye ak estati "✅ PYÈS LA BON" epi koresponn ak tip pyès ou chwazi a anvan ou ka soumèt demand lan.'
      );
      return;
    }

    const cleanTx = transactionCode.trim();
    const normTx = normalizeTransactionCode(cleanTx);
    const selectedOfficeNum = paymentMethod === 'MonCash' ? MONCASH_NUMBER : NATCASH_NUMBER;
    if (cleanTx.length < 6 || normTx.length < 6) {
      setError(
        `Pou pèman ${paymentMethod} sou ${selectedOfficeNum}, tanpri antre Nimewo ID Tranzaksyon (kòd SMS) la — minimòm 6 karaktè.`
      );
      return;
    }

    if (!receiptPhotoPreview || !receiptVerifyDataUrl) {
      setReceiptVerifyError(RECEIPT_MISMATCH_ERROR);
      setError(RECEIPT_MISMATCH_ERROR);
      return;
    }

    setTxChecking(true);
    const liveTxCheck = await checkTransactionCodeAvailability({
      transactionCode: cleanTx,
      isVerified: Boolean(user.emailVerified),
      localApplications: loanApplications,
    });
    setTxCheckResult(liveTxCheck);
    setTxChecking(false);
    if (!liveTxCheck.available) {
      setError(liveTxCheck.message || DUPLICATE_TRANSACTION_ALERT);
      return;
    }

    const currentSig = buildReceiptVerifySignature({
      paymentMethod,
      transactionCode: cleanTx,
      receiptDataUrl: receiptVerifyDataUrl,
      expectedAmount: 157.5,
    });
    if (receiptVerifiedSig !== currentSig) {
      setReceiptVerifying(true);
      const ocrRes = await verifyReceiptWithVision({
        receiptImageDataUrl: receiptVerifyDataUrl,
        transactionCode: cleanTx,
        paymentMethod,
        expectedAmount: 157.5,
      });
      setReceiptVerifying(false);
      if (!ocrRes.verified) {
        const msg = ocrRes.error || RECEIPT_MISMATCH_ERROR;
        setReceiptVerifiedSig('');
        setReceiptVerifyError(msg);
        setError(msg);
        return;
      }
      setReceiptVerifiedSig(currentSig);
      setReceiptVerifyError(null);
    }

    if (
      !acceptedIdValidity ||
      !acceptedBusinessActive ||
      !acceptedFieldAgent ||
      !acceptedRepaymentCapacity ||
      !acceptedAccurateInfo
    ) {
      setError('Ou dwe koche tout 5 kaz kondisyon obligatwa yo anvan ou voye pwojè Ide Biznis la.');
      return;
    }

    const cleanFullName = sanitizeTextInput(fullName, 100);
    const cleanPhone = sanitizePhoneInput(phone);
    const cleanBusinessType = sanitizeTextInput(businessType, 120);
    const cleanAddress = sanitizeAddressInput(address);
    const cleanProjectDetails = sanitizeTextInput(projectDetails, 1000);
    const cleanIdNumber = sanitizeTextInput(idNumber, 60);
    const cleanSanitizedTx = sanitizeTransactionCodeInput(cleanTx) || cleanTx.slice(0, 80);

    const loanRef = generatedLoanRef || generateLoanReferenceCode();
    const apptLabel = evaluationAppointmentLabel || getEvaluationAppointmentLabel();
    setGeneratedLoanRef(loanRef);
    setEvaluationAppointmentLabel(apptLabel);
    setSubmitting(true);
    const appId = generateSafeId('idea');
    const payload: LoanApplication = {
      id: appId,
      userId: user.uid,
      clientCode: profile?.clientCode || generateClientCode(user.uid),
      userEmail: (user.email || 'kliyan@fotres.ht').slice(0, 120),
      type: 'business_idea',
      fullName: cleanFullName,
      phone: cleanPhone,
      phoneNormalized: normalizePhoneDigits(cleanPhone),
      zone: zone.slice(0, 60),
      businessType: cleanBusinessType,
      address: cleanAddress,
      monthlyRevenue: 0,
      projectDetails: cleanProjectDetails,
      presentationMethod: presentationMethod.slice(0, 100),
      idType,
      idNumber: cleanIdNumber,
      idExpiryDate: idExpiryDate.trim().slice(0, 20),
      idVerificationStatus: idVerifyFeedback?.status || 'Bon',
      idVerificationNote: (idVerifyFeedback?.summary || '').slice(0, 300),
      idPhotoPreview: idPhotoPreview.slice(0, 350000),
      amount: calc.amount,
      months: calc.months,
      monthlyPayment: calc.monthlyPayment,
      totalRepayment: calc.totalRepayment,
      paymentMethod,
      transactionCode: cleanSanitizedTx,
      receiptPhotoPreview: receiptPhotoPreview.slice(0, 350000),
      loanReferenceCode: loanRef,
      evaluationAppointmentDate: apptLabel,
      acceptedTerms: true,
      acceptedDiscipline: true,
      status: 'Ankou',
      workflowStage: 'tann_tes_evalyasyon',
      testDeadlineMs: Date.now() + LOAN_TEST_DEADLINE_MS,
      adminNote: '',
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    try {
      payload.createdAt = serverTimestamp();
      payload.updatedAt = serverTimestamp();
      await runWithTrafficWaitingRoom(() =>
        submitLoanApplicationWithIdCheck(payload, detectedIdNumber)
      );
      await saveOrUpdateClientIdArchiveEntry({
        archiveId: idArchiveIdRef.current,
        userId: user.uid,
        clientCode: payload.clientCode,
        userEmail: payload.userEmail,
        fullName: payload.fullName,
        phone: payload.phone,
        idType: payload.idType,
        idNumber: payload.idNumber,
        idExpiryDate: payload.idExpiryDate,
        idVerificationStatus: payload.idVerificationStatus,
        idVerificationNote: payload.idVerificationNote,
        idPhotoPreview: payload.idPhotoPreview,
        sourceModule: 'Ide Biznis',
        sourceRecordId: appId,
        submittedByEmail: payload.userEmail,
      });
      await enqueueLoyaltyOperation({
        userId: user.uid,
        userName: payload.fullName,
        phone: payload.phone,
        operationType: 'demand_no_loan',
        sourceRefId: appId,
        paymentMethod,
        transactionCode: payload.transactionCode,
        receiptPhotoPreview: payload.receiptPhotoPreview,
        amount: 157.5,
        agentNote: `Kòd Prè: ${loanRef} · Ide Biznis (${formatGoud(payload.amount)} G) · ID Tx: ${payload.transactionCode}`,
      });
      if (payload.receiptPhotoPreview) {
        const haitiNow = getHaitiTimeInfo();
        await saveOrUpdateOfficeReceiptArchiveEntry({
          archiveId: receiptArchiveIdRef.current,
          userId: user.uid,
          clientCode: payload.clientCode,
          fullName: payload.fullName,
          phone: payload.phone,
          loanCode: loanRef,
          paymentMethod,
          transactionCode: payload.transactionCode,
          amountGoud: 157.5,
          receiptPhotoPreview: payload.receiptPhotoPreview,
          sourceModule: 'Ide Biznis',
          sourceRecordId: appId,
          paymentDateLabel: haitiNow.dateLabel,
          paymentTimeLabel: haitiNow.timeLabel,
          submittedByEmail: payload.userEmail,
        });
        receiptArchiveIdRef.current = null;
      }
      const localSnapshot: LoanApplication = {
        ...payload,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      setLastSubmittedApp(localSnapshot);
      setCreatedId(appId);
    } catch (err) {
      if (
        err instanceof Error &&
        (err.message.startsWith('🚫') ||
          err.message.startsWith('🚨') ||
          err.message.startsWith('⚠️'))
      ) {
        setError(err.message);
      } else {
        reportFirestoreError(err, OperationType.CREATE, `loanApplications/${appId}`);
        setError(
          handleSubmissionError(
            err,
            'Pa t kapab anrejistre pwojè Ide Biznis la kounye a. Tanpri eseye ankò.'
          )
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 no-print"
      role="dialog"
      aria-modal="true"
      aria-label="Ide Biznis (Finansman Nouvo Pwojè)"
    >
      <div className="bg-white w-full max-w-lg rounded-3xl shadow-2xl border border-slate-200 max-h-[92vh] overflow-y-auto">
        <div className="sticky top-0 bg-white/95 backdrop-blur-xs border-b border-slate-200 px-6 py-4 flex items-center justify-between gap-3 z-10">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src={BUSINESS_IDEA_LOGO}
              alt="Logo Ide Biznis Fòtres"
              className="h-10 w-14 rounded-xl border border-slate-200 bg-white p-0.5 object-contain shrink-0"
            />
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-extrabold text-[#0B2241] leading-snug break-words">
                Ide Biznis (Finansman Nouvo Pwojè)
              </h2>
              <p className="text-[11px] text-slate-500">
                Anketè teren vizite lokal la nan 15 jou · 30% Fiks
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenAgentSupport('Ide Biznis (Nouvo Pwojè)');
              }}
              className="h-8 px-2.5 rounded-lg bg-[#137A4B] text-white text-[11px] font-bold flex items-center gap-1"
            >
              <Headphones className="w-3.5 h-3.5 text-[#FACC15]" />
              <span>Ajan</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fèmen"
              className="w-9 h-9 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-500 shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-6">
          {createdId ? (
            <div className="space-y-4 py-2 text-left">
              <div className="text-left space-y-2">
                <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-[#137A4B] flex items-center justify-center">
                  <CheckCircle2 className="w-8 h-8" />
                </div>
                <span className="inline-block px-3 py-1 rounded-full bg-emerald-100 text-[#137A4B] text-[11px] font-extrabold">
                  Dosye {createdId}
                </span>
                <h3 className="text-xl font-extrabold text-[#0B2241]">
                  Demann prè w la anrejistre !
                </h3>
                <p className="text-xs sm:text-sm text-slate-700 font-semibold">
                  Kounye a, ou rete 3 etap pou w jwenn kòb la :
                </p>
              </div>

              {(() => {
                const liveSubmittedApp =
                  loanApplications.find((a) => a.id === createdId) || lastSubmittedApp;
                const matchingLoyaltyOp = loyaltyOperations.find(
                  (op) => op.sourceRefId === createdId
                );
                const isPaymentAdminValidated =
                  matchingLoyaltyOp?.status === '✅ Kòb Konfime' ||
                  Boolean(
                    liveSubmittedApp &&
                      (liveSubmittedApp.adminApprovedBy ||
                        liveSubmittedApp.disbursementDate ||
                        liveSubmittedApp.status === '🎉 Kalifye pou Prè' ||
                        liveSubmittedApp.status === 'Apwouve')
                  );
                if (isPaymentAdminValidated) {
                  return (
                    <div className="p-3.5 rounded-2xl bg-emerald-50 border-l-4 border-[#137A4B] border-y border-r border-emerald-200 text-left space-y-1 text-xs text-slate-800">
                      <p className="font-extrabold text-[#137A4B]">
                        Konfimasyon Pèman Valide, Kòd Prè &amp; Randevou Biwo Dèlma 24 / Solino
                      </p>
                      <p>
                        <strong>Kòd Prè Inik Ou :</strong>{' '}
                        <span className="font-mono-tabular font-extrabold text-[#0B2241]">
                          {liveSubmittedApp?.loanReferenceCode ||
                            generatedLoanRef ||
                            liveSubmittedApp?.clientCode ||
                            createdId}
                        </span>
                      </p>
                      <p>
                        <strong>Metòd &amp; ID Tranzaksyon :</strong>{' '}
                        {liveSubmittedApp?.paymentMethod || paymentMethod} — ID:{' '}
                        <span className="font-mono-tabular font-bold">
                          {liveSubmittedApp?.transactionCode || transactionCode}
                        </span>
                      </p>
                      <p>
                        <strong>Dat Randevou Tès Evalyasyon Biwo Dèlma 24 / Solino :</strong>{' '}
                        <span className="font-bold text-[#0B2241]">
                          {liveSubmittedApp?.evaluationAppointmentDate ||
                            evaluationAppointmentLabel ||
                            getEvaluationAppointmentLabel()}
                        </span>
                      </p>
                    </div>
                  );
                }
                return (
                  <div className="p-3.5 rounded-2xl bg-amber-50 border-l-4 border-amber-500 border-y border-r border-amber-200 text-left space-y-1 text-xs text-slate-800">
                    <p className="font-extrabold text-amber-900">
                      ⏳ Ap Tann Validasyon Administrasyon
                    </p>
                    <p>
                      <strong>Metòd &amp; ID Tranzaksyon Verifye :</strong>{' '}
                      {liveSubmittedApp?.paymentMethod || paymentMethod} — ID:{' '}
                      <span className="font-mono-tabular font-bold">
                        {liveSubmittedApp?.transactionCode || transactionCode}
                      </span>
                    </p>
                    <p className="text-[11px] text-amber-950 leading-relaxed pt-0.5">
                      Foto resi a ak kòd tranzaksyon an verifye pa Sistèm Kontwòl Otomatik Biwo
                      Fòtres Mikro Kredi a avèk siksè. <strong>Kòd Prè inik ou a</strong> ak{' '}
                      <strong>Dat Randevou biwo Dèlma 24 / Solino a</strong> ap debloke epi parèt
                      touswit apre Administrasyon an valide pèman 157.50 Goud la.
                    </p>
                  </div>
                );
              })()}

              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3.5 space-y-2 text-left text-xs">
                <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-300">
                  <p className="font-extrabold text-[#0B2241]">
                    1) Tès Evalyasyon Kredi a (Ou gen 48 èdtan pou w pase l)
                  </p>
                  {lastSubmittedApp && (
                    <p className="text-[11px] text-amber-900 mt-0.5 font-semibold">
                      ⏳ Delè maksimòm: {getLoanTestDeadlineInfo(lastSubmittedApp).deadlineLabel}
                    </p>
                  )}
                </div>
                <div className="p-2.5 rounded-xl bg-white border border-slate-200 font-bold text-[#0B2241]">
                  2) Sipèvizyon Anketè Teren an
                </div>
                <div className="p-2.5 rounded-xl bg-white border border-slate-200 font-bold text-[#0B2241]">
                  3) Verifikasyon Administrasyon an
                </div>
              </div>

              <div className="space-y-2.5">
                {lastSubmittedApp && onStartEvaluationTest && (
                  <button
                    type="button"
                    onClick={() => {
                      const snap = lastSubmittedApp;
                      setCreatedId(null);
                      setLastSubmittedApp(null);
                      onClose();
                      onStartEvaluationTest(snap);
                    }}
                    className="w-full h-12 rounded-xl bg-[#137A4B] hover:bg-[#0f643d] text-white font-extrabold text-xs sm:text-sm px-4 shadow-md"
                  >
                    Peze isit la pou w pase Tès Evalyasyon an kounye a
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setCreatedId(null);
                    setLastSubmittedApp(null);
                    onClose();
                    onSuccessToWallet();
                  }}
                  className="w-full h-11 rounded-xl bg-[#0B2241] hover:bg-[#14335d] text-[#FACC15] font-extrabold text-xs sm:text-sm px-4"
                >
                  Pase tès la pi ta (nan Bous mwen · 48h)
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
              {isClientBlacklisted && (
                <BlacklistBlockAndAppointmentPanel
                  blacklistEntryId={blacklistCheck.entryId}
                  debtAmountGoud={blacklistCheck.debtAmountGoud}
                  reasonSummary={
                    blacklistCheck.reasonSummary ||
                    (idDuplicateResult?.reasonCode === 'blacklisted' ? idDuplicateResult.message : '')
                  }
                  defaultFullName={fullName || profile?.displayName || ''}
                  defaultPhone={phone || profile?.phone || ''}
                  defaultDossierOrCin={idNumber || profile?.clientCode || ''}
                  existingAppointments={blacklistAppointments}
                  onRequestSignIn={() => setAuthModalOpen(true)}
                />
              )}

              {testCooldown.isBlocked && (
                <div className="p-3.5 rounded-2xl bg-orange-50 border-2 border-orange-300 text-xs text-orange-950 flex items-start gap-2">
                  <Clock className="w-4 h-4 text-orange-600 shrink-0 mt-0.5" />
                  <p className="font-extrabold leading-relaxed">
                    ⏳ Ou pa t pase dènye tès evalyasyon an. Tanpri tann {testCooldown.remainingDays}{' '}
                    jou ankò (apre delè 15 jou a) pou w ka re-enskri epi fè yon lòt demann.
                  </p>
                </div>
              )}
              <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
                <img
                  src={BUSINESS_IDEA_LOGO}
                  alt="Fòtres Mikro Kredi — Ide Biznis"
                  className="w-full aspect-[3/2] object-contain"
                />
              </div>
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#0B2241] mb-1">
                    Non Konplè <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="eg: Pierre Jean"
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#0B2241] mb-1">
                    Telefòn <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+509 XXXX-XXXX"
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#0B2241] mb-1">
                    Zòn Kote Pwojè a Ap Ye <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={zone}
                    onChange={(e) => setZone(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm bg-white"
                  >
                    {ZONES.map((z) => (
                      <option key={z} value={z}>
                        {z}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#0B2241] mb-1">
                    Fason ou vle prezante l <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={presentationMethod}
                    onChange={(e) => setPresentationMethod(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm bg-white"
                  >
                    {PRESENTATION_METHODS.map((pm) => (
                      <option key={pm} value={pm}>
                        {pm}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#0B2241] mb-1">
                    Tit / Tip Ide Biznis la <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={businessType}
                    onChange={(e) => setBusinessType(e.target.value)}
                    placeholder="eg: Ti Boutik Pwodwi Kosmetik"
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#0B2241] mb-1">
                    Adrès Lokal la <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="eg: Delmas 30, Ri ..."
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#0B2241] mb-1">
                  Eksplikasyon Pwojè Ide Biznis la <span className="text-red-500">*</span>
                </label>
                <textarea
                  required
                  rows={3}
                  value={projectDetails}
                  onChange={(e) => setProjectDetails(e.target.value)}
                  placeholder="Eksplike kisa w pral vann oswa kreye, ki kote lokal la ye, ak kijan w ap ranbouse..."
                  className="w-full p-3.5 rounded-xl border border-slate-200 text-sm"
                />
              </div>

              {/* ID Card + Expiry + Auto Verification */}
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
                <p className="text-xs font-extrabold text-[#0B2241]">
                  Verifikasyon Pyès Idantite (CIN / NIF / Paspò) <span className="text-red-500">*</span>
                </p>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block text-[11px] font-bold text-[#0B2241] mb-1">Pyès</label>
                    <select
                      value={idType}
                      onChange={(e) => {
                        const next = e.target.value as 'CIN' | 'Lisans Kondwi' | 'Paspò';
                        setIdType(next);
                        setDetectedIdNumber('');
                        const verifyImg = idVerifyPayload || idPhotoPreview;
                        if (verifyImg) {
                          void runIdeaIdVerification(verifyImg, next, idExpiryDate);
                        }
                      }}
                      className="w-full h-10 px-2 rounded-xl border border-slate-200 text-xs bg-white"
                    >
                      <option value="CIN">CIN / NIF</option>
                      <option value="Lisans Kondwi">Pèmi / Lisans</option>
                      <option value="Paspò">Paspò</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-[#0B2241] mb-1">
                      Nimewo <span className="text-red-500">*</span>
                    </label>
                    <div className="flex gap-1">
                      <input
                        type="text"
                        required
                        value={idNumber}
                        onChange={(e) => setIdNumber(e.target.value)}
                        placeholder="Nimewo pyès"
                        className="w-full h-10 px-2 rounded-xl border border-slate-200 bg-white text-xs font-mono-tabular"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (!idNumber.trim() && !phone.trim()) return;
                          setIdCheckingDuplicate(true);
                          void checkClientRegistrationEligibility({
                            idType,
                            idNumber: idNumber.trim(),
                            detectedIdNumber: detectedIdNumber.trim(),
                            phone: phone.trim(),
                            currentUserId: user?.uid,
                            isVerified: Boolean(user?.emailVerified),
                            localApplications: loanApplications,
                          }).then((res) => {
                            setIdDuplicateResult(res);
                            setIdCheckingDuplicate(false);
                          });
                        }}
                        className="px-2 h-10 rounded-xl bg-white border border-slate-200 hover:bg-slate-100 text-[#0B2241]"
                        title="Verifye si pyès oswa telefòn sa a enskri deja"
                      >
                        <Search className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-[#0B2241] mb-1">
                      Dat Ekspirasyon
                    </label>
                    <input
                      type="date"
                      value={idExpiryDate}
                      onChange={(e) => {
                        const val = e.target.value;
                        setIdExpiryDate(val);
                        const exp = checkIdExpiryDate(val);
                        if (exp.expired) {
                          setIdVerifyFeedback({
                            valid: false,
                            status: 'Espire',
                            summary: EXPIRED_ID_ALERT,
                          });
                        } else if (idPhotoBaseValid) {
                          setIdVerifyFeedback({
                            valid: true,
                            status: 'Bon',
                            summary:
                              '✅ PYÈS LA BON : Kat ou a klè, otantik, epi li poko ekspire. Ou ka kontinye enskripsyon w lan !',
                          });
                        } else if (idVerifyPayload || idPhotoPreview) {
                          void runIdeaIdVerification(idVerifyPayload || idPhotoPreview, idType, val);
                        } else if (idVerifyFeedback?.status === 'Espire') {
                          setIdVerifyFeedback(null);
                        }
                      }}
                      className="w-full h-10 px-2 rounded-xl border border-slate-200 bg-white text-[11px]"
                    />
                  </div>
                </div>

                {idCheckingDuplicate && (
                  <div className="p-2.5 rounded-xl bg-white border border-slate-200 text-[11px] font-bold text-[#0b3c5d] flex items-center gap-1.5">
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#f39c12] shrink-0" />
                    <span>Ap verifye si {idType} sa a pa enskri ak yon demand deja...</span>
                  </div>
                )}

                {!idCheckingDuplicate && idDuplicateResult?.checked && (
                  <div
                    className={`p-2.5 rounded-xl border-2 text-[11px] font-bold flex items-start gap-2 ${
                      idDuplicateResult.isBlocked
                        ? 'bg-red-50 border-red-400 text-red-900'
                        : idDuplicateResult.isDuplicate
                          ? 'bg-amber-50 border-amber-300 text-amber-950'
                          : 'bg-emerald-50 border-[#2ecc71]/70 text-emerald-950'
                    }`}
                  >
                    {idDuplicateResult.isBlocked ? (
                      <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                    ) : idDuplicateResult.isDuplicate ? (
                      <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4 text-[#2ecc71] shrink-0 mt-0.5" />
                    )}
                    <p className="leading-relaxed">{idDuplicateResult.message}</p>
                  </div>
                )}

                <label className="h-10 px-3 rounded-xl border border-dashed border-slate-300 bg-white hover:border-[#0B2241] flex items-center justify-center gap-2 text-xs font-bold text-[#0B2241] cursor-pointer">
                  <Camera className="w-4 h-4 shrink-0" />
                  <span>
                    {idPhotoPreview ? `Chanje Foto ${idType} la ✓` : `Chwazi Foto Klè ${idType} la *`}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => void handleIdPhotoChange(e)}
                    className="hidden"
                  />
                </label>

                {idVerifying && (
                  <div className="p-3 rounded-xl bg-[#0b3c5d]/5 border border-[#0b3c5d]/20 space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] font-extrabold text-[#0b3c5d]">
                      <span className="flex items-center gap-1.5">
                        <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0 text-[#f39c12]" />
                        <span>⚡ Analiz rapid pyès la an kou... (~1 segonn)</span>
                      </span>
                      <span className="tabular-nums">{idVerifyProgress}%</span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-slate-200 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#0b3c5d] via-[#f39c12] to-[#2ecc71] transition-all duration-200"
                        style={{ width: `${Math.max(18, idVerifyProgress)}%` }}
                      />
                    </div>
                  </div>
                )}

                {idVerifyFeedback && !idVerifying && (
                  <div
                    className={`p-3 rounded-xl border-2 text-xs font-bold flex items-start gap-2 ${
                      idVerifyFeedback.valid && idVerifyFeedback.status === 'Bon'
                        ? 'bg-emerald-50 border-[#2ecc71] text-emerald-950'
                        : idVerifyFeedback.status === 'Espire' ||
                            idVerifyFeedback.status === 'Pa Koresponn'
                          ? 'bg-red-50 border-red-500 text-red-950'
                          : 'bg-orange-50 border-orange-400 text-orange-950'
                    }`}
                  >
                    {idVerifyFeedback.valid && idVerifyFeedback.status === 'Bon' ? (
                      <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-[#2ecc71]" />
                    ) : idVerifyFeedback.status === 'Espire' ||
                      idVerifyFeedback.status === 'Pa Koresponn' ? (
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-orange-600" />
                    )}
                    <div className="flex-1 space-y-1.5">
                      <p className="leading-relaxed">{idVerifyFeedback.summary}</p>
                      {idVerifyFeedback.status === 'Pa Koresponn' &&
                        (idVerifyFeedback.detectedIdType === 'CIN' ||
                          idVerifyFeedback.detectedIdType === 'Lisans Kondwi' ||
                          idVerifyFeedback.detectedIdType === 'Paspò') && (
                          <button
                            type="button"
                            onClick={() => {
                              const targetType = idVerifyFeedback.detectedIdType as
                                | 'CIN'
                                | 'Lisans Kondwi'
                                | 'Paspò';
                              setIdType(targetType);
                              const verifyImg = idVerifyPayload || idPhotoPreview;
                              if (verifyImg) {
                                void runIdeaIdVerification(verifyImg, targetType, idExpiryDate);
                              }
                            }}
                            className="h-8 px-3 rounded-lg bg-[#0B2241] hover:bg-[#14335d] text-white text-[11px] font-extrabold inline-flex items-center"
                          >
                            Chanje pou « {idVerifyFeedback.detectedIdType} » epi Re-verifye
                          </button>
                        )}
                    </div>
                  </div>
                )}
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#0B2241] mb-1">
                    Kapital Ou Mande (Goud) <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    min={1000}
                    max={LOAN_MAX_AMOUNT}
                    required
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm font-bold tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#0B2241] mb-1">
                    Dire (Mwa) <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={months}
                    onChange={(e) => setMonths(Number(e.target.value))}
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm font-bold bg-white"
                  >
                    {Array.from({ length: 12 }, (_, idx) => idx + 1).map((m) => (
                      <option key={m} value={m}>
                        {m} Mwa ({formatGoud(calculateLoan(calc.amount, m).monthlyPayment)} G/m)
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-3 text-left">
                <div>
                  <p className="text-xs font-extrabold text-[#0B2241]">
                    Frè Etid Dosye 157.50 Goud (*202#)
                  </p>
                  <p className="text-[11px] text-slate-600 mt-0.5 leading-relaxed">
                    Voye <strong>157.50 Goud</strong> sou nimewo biwo a (
                    <strong className="tabular-nums">{MONCASH_NUMBER}</strong> pou MonCash oswa{' '}
                    <strong className="tabular-nums">{NATCASH_NUMBER}</strong> pou Natcash), epi
                    antre <strong>Nimewo ID Tranzaksyon (kòd SMS)</strong> la (minimòm 6 karaktè).
                  </p>
                </div>
                <Payment202GuideBox selectedMethod={paymentMethod} amountLabel="157.50 Goud" />
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setPaymentMethod('MonCash');
                      setReceiptVerifyError(null);
                    }}
                    className={`p-2.5 rounded-xl border text-left text-xs ${
                      paymentMethod === 'MonCash'
                        ? 'bg-[#0B2241] text-white border-[#0B2241]'
                        : 'bg-white text-[#0B2241] border-slate-200'
                    }`}
                  >
                    <p className="font-bold">MonCash</p>
                    <p className="font-mono-tabular">{MONCASH_NUMBER}</p>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPaymentMethod('Natcash');
                      setReceiptVerifyError(null);
                    }}
                    className={`p-2.5 rounded-xl border text-left text-xs ${
                      paymentMethod === 'Natcash'
                        ? 'bg-[#0B2241] text-white border-[#0B2241]'
                        : 'bg-white text-[#0B2241] border-slate-200'
                    }`}
                  >
                    <p className="font-bold">Natcash</p>
                    <p className="font-mono-tabular">{NATCASH_NUMBER}</p>
                  </button>
                </div>

                {(() => {
                  const currentSig = buildReceiptVerifySignature({
                    paymentMethod,
                    transactionCode: transactionCode.trim(),
                    receiptDataUrl: receiptVerifyDataUrl,
                    expectedAmount: 157.5,
                  });
                  const isReceiptVerifiedMatch = Boolean(
                    !receiptVerifying &&
                      !receiptVerifyError &&
                      receiptVerifiedSig &&
                      receiptVerifiedSig === currentSig &&
                      (!txCheckResult || txCheckResult.available)
                  );
                  const hasTxOrReceiptError = Boolean(
                    (txCheckResult?.checked && !txCheckResult.available) || receiptVerifyError
                  );
                  return (
                    <>
                      <div className="grid sm:grid-cols-2 gap-2">
                        <input
                          type="text"
                          required
                          minLength={6}
                          value={transactionCode}
                          onChange={(e) => {
                            setTransactionCode(sanitizeTransactionCodeInput(e.target.value));
                            setTxCheckResult(null);
                            setReceiptVerifiedSig('');
                            setReceiptVerifyError(null);
                          }}
                          placeholder="ID Tranzaksyon (chif & lèt sèlman) *"
                          className={`w-full h-10 px-3 rounded-xl border text-xs font-mono-tabular focus:outline-none ${
                            hasTxOrReceiptError
                              ? 'border-red-500 bg-red-50/40 text-red-900'
                              : isReceiptVerifiedMatch
                                ? 'border-emerald-500 bg-emerald-50/30'
                                : 'border-slate-300 bg-white'
                          }`}
                        />
                        <label
                          className={`min-h-10 py-2 px-3 rounded-xl border flex items-center gap-2 text-xs font-bold cursor-pointer ${
                            hasTxOrReceiptError
                              ? 'border-red-500 bg-red-50 text-red-700'
                              : isReceiptVerifiedMatch
                                ? 'border-emerald-500 bg-emerald-50/40 text-[#137A4B]'
                                : 'border-slate-300 bg-white text-[#0B2241]'
                          }`}
                        >
                          <Upload className="w-3.5 h-3.5 shrink-0" />
                          <span className="leading-snug text-left">
                            {receiptPhotoPreview ? 'Resi chaje ✓' : 'Foto resi 157.50G (Obligatwa) *'}
                          </span>
                          <input
                            type="file"
                            accept="image/*"
                            onChange={(e) => void handleReceiptChange(e)}
                            className="hidden"
                          />
                        </label>
                      </div>
                      {!txChecking && txCheckResult?.checked && !txCheckResult.available && (
                        <p className="text-[11px] font-extrabold text-red-600">
                          {txCheckResult.message}
                        </p>
                      )}
                      {receiptVerifying && (
                        <p className="text-[11px] text-[#0B2241] font-semibold flex items-center gap-1">
                          <Loader2 className="w-3 h-3 animate-spin" />
                          <span>
                            Sistèm Kontwòl Otomatik Biwo Fòtres Mikro Kredi a ap li foto resi a ak
                            verifye kòd tranzaksyon an...
                          </span>
                        </p>
                      )}
                      {!receiptVerifying && receiptVerifyError && (
                        <p className="text-[11px] font-extrabold text-red-600">{receiptVerifyError}</p>
                      )}
                      {isReceiptVerifiedMatch && (
                        <p className="text-[11px] font-extrabold text-[#137A4B]">
                          ✅ Foto resi {paymentMethod} la verifye pa Sistèm Kontwòl Otomatik Biwo
                          Fòtres Mikro Kredi a epi koresponn ak kòd tranzaksyon an !
                        </p>
                      )}
                    </>
                  );
                })()}
              </div>

              <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-2.5 text-left">
                <p className="text-[11px] font-extrabold text-[#0B2241] uppercase tracking-wider">
                  5 Kondisyon Obligatwa Anvan Pèman &amp; Soumèt Pwojè a :
                </p>
                <label className="flex items-start gap-2.5 cursor-pointer text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={acceptedIdValidity}
                    onChange={(e) => setAcceptedIdValidity(e.target.checked)}
                    className="mt-0.5 w-4 h-4 rounded accent-[#0B2241]"
                  />
                  <span>
                    <strong>1.</strong> Pyès idantite m nan (CIN / Pèmi / Paspò) klè, otantik, epi
                    poko ekspire.
                  </span>
                </label>
                <label className="flex items-start gap-2.5 cursor-pointer text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={acceptedBusinessActive}
                    onChange={(e) => setAcceptedBusinessActive(e.target.checked)}
                    className="mt-0.5 w-4 h-4 rounded accent-[#0B2241]"
                  />
                  <span>
                    <strong>2.</strong> Mwen gen yon pwojè biznis reyèl ak yon lokal nan Pòtoprens
                    kote anketè teren ka vizite m nan 15 jou.
                  </span>
                </label>
                <label className="flex items-start gap-2.5 cursor-pointer text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={acceptedFieldAgent}
                    onChange={(e) => setAcceptedFieldAgent(e.target.checked)}
                    className="mt-0.5 w-4 h-4 rounded accent-[#0B2241]"
                  />
                  <span>
                    <strong>3.</strong> Mwen konprann to enterè a se <strong>30% fiks</strong> ak
                    tès evalyasyon 20 kesyon (nòt minimòm 18/20) pou dosye a pase.
                  </span>
                </label>
                <label className="flex items-start gap-2.5 cursor-pointer text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={acceptedRepaymentCapacity}
                    onChange={(e) => setAcceptedRepaymentCapacity(e.target.checked)}
                    className="mt-0.5 w-4 h-4 rounded accent-[#0B2241]"
                  />
                  <span>
                    <strong>4.</strong> Mwen angaje m pou m ranbouse vèsman yo alè nan Biwo Delmas
                    24 oswa Solino selon kalandriye a.
                  </span>
                </label>
                <label className="flex items-start gap-2.5 cursor-pointer text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={acceptedAccurateInfo}
                    onChange={(e) => setAcceptedAccurateInfo(e.target.checked)}
                    className="mt-0.5 w-4 h-4 rounded accent-[#0B2241]"
                  />
                  <span>
                    <strong>5.</strong> Tout enfòmasyon ak foto resi 157.50 Goud la veridik, frè a
                    pa remèt dèyè, e okenn ajan pa pran lajan kach nan men m.
                  </span>
                </label>
              </div>

              {error && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-semibold flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={
                  submitting ||
                  isWaitingRoomActive ||
                  idVerifying ||
                  idCheckingDuplicate ||
                  txChecking ||
                  receiptVerifying ||
                  Boolean(receiptVerifyError) ||
                  Boolean(txCheckResult?.checked && !txCheckResult.available) ||
                  isClientBlacklisted ||
                  Boolean(idDuplicateResult?.isBlocked) ||
                  (Boolean(idPhotoPreview) &&
                    (!idVerifyFeedback?.valid || idVerifyFeedback.status !== 'Bon'))
                }
                className="w-full h-12 rounded-2xl bg-[#137A4B] hover:bg-[#0f643d] disabled:bg-slate-400 disabled:cursor-not-allowed text-white font-extrabold text-sm"
              >
                {isClientBlacklisted
                  ? '🚫 Bloke sou Lis Nwa — Pran Randevou'
                  : isWaitingRoomActive
                    ? `⏳ Sal Datant: Tanpri tann ${cooldownSeconds} segonn...`
                    : submitting
                      ? 'Ap voye pwojè a...'
                      : 'Voye Pwojè Ide Biznis & Ale nan Tès Evalyasyon an'}
              </button>

              <div className="p-4 rounded-2xl bg-slate-50 border border-[#0b3c5d]/20 text-xs text-slate-700 space-y-1.5 leading-relaxed">
                <p className="font-extrabold text-[#0b3c5d]">
                  📋 PWOSESIS EVALYASYON PRÈ (20 KESYON ALEYATWA · 2 MINIT/KESYON · NÒT 18/20 - 90%) :
                </p>
                <p>
                  <strong>1.</strong> Touswit ou fin soumèt pwojè a, sistèm nan voye w dirèkteman nan{' '}
                  <strong>Tès Evalyasyon Kredi</strong> a (20 kesyon pratik aleyatwa pami 75
                  kesyon nan bank lan — san gwo kalkil, 2 minit pa kesyon, 40 minit total).
                </p>
                <p>
                  <strong>2.</strong> Si w fè omwen <strong>18 sou 20 (90%)</strong>, dosye w la pase
                  nan etap <strong>« Sipèvizyon Anketè Teren »</strong> epi voye bay ajan biwo yo ak
                  nòt ou a.
                </p>
                <p>
                  <strong>3.</strong> Si w fè mwens pase <strong>18/20 (90%)</strong>, demann lan
                  anile otomatikman epi kont lan bloke pou <strong>15 jou</strong> anvan ou ka refè
                  yon nouvo demann.
                </p>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};

