import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Camera,
  CheckCircle2,
  Clock,
  Copy,
  FileCheck2,
  Headphones,
  Loader2,
  Lock,
  Receipt,
  ScanFace,
  Search,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Upload,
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
import { recordDigitalReceiptAtomic } from '../lib/financialCounters';
import { enqueueLoyaltyOperation } from '../lib/loyalty';
import { uploadCompressedDocumentImage } from '../lib/mediaStorage';
import { saveOrUpdateOfficeReceiptArchiveEntry } from '../lib/officeReceiptArchive';
import {
  buildReceiptVerifySignature,
  RECEIPT_MISMATCH_ERROR,
  verifyReceiptWithVision,
} from '../lib/receiptVerification';
import {
  ALL_THREE_VERIFIED_MSG,
  analyzeIdClarityLocally,
  calculateLoan,
  checkIdExpiryDate,
  compressIdPhotoFast,
  DUPLICATE_CLIENT_ALERT,
  DUPLICATE_TRANSACTION_ALERT,
  EXPIRED_ID_ALERT,
  formatGoud,
  formatGoudDecimal,
  generateClientCode,
  generateReceiptNumber,
  generateSafeId,
  getHaitiTimeInfo,
  getLoanTestCooldown,
  getLoanTestDeadlineInfo,
  LOAN_MAX_AMOUNT,
  LOAN_MIN_AMOUNT,
  LOAN_TEST_DEADLINE_MS,
  MONCASH_NUMBER,
  NATCASH_NUMBER,
  normalizePhoneDigits,
  normalizeTransactionCode,
  ZONES,
  type AppTab,
  type AuthorizedAgent,
  type BlacklistAppointment,
  type BlacklistEntry,
  type DigitalReceipt,
  type IdVerificationStatus,
  type LoanApplication,
  type LoyaltyOperation,
} from '../types/fotres';
import { checkOfficeSeparationConflict } from '../lib/officeSeparation';
import { BlacklistBlockAndAppointmentPanel } from './BlacklistBlockAndAppointmentPanel';
import { DigitalReceiptModal } from './DigitalReceiptModal';
import { LoanAmountSelector } from './LoanAmountSelector';
import { Payment202GuideBox } from './Payment202GuideBox';
import { SignaturePad } from './SignaturePad';
import {
  sanitizeAddressInput,
  sanitizePhoneInput,
  sanitizeTextInput,
  sanitizeTransactionCodeInput,
} from '../lib/security';

interface DemandViewProps {
  selectedZone: string;
  prefilledAmount: number;
  prefilledMonths: number;
  loanApplications: LoanApplication[];
  loyaltyOperations?: LoyaltyOperation[];
  blacklistEntries?: BlacklistEntry[];
  blacklistAppointments?: BlacklistAppointment[];
  authorizedAgents?: AuthorizedAgent[];
  onNavigateTab: (tab: AppTab) => void;
  onOpenAgentSupport: (topic?: string) => void;
  onStartEvaluationTest?: (app?: LoanApplication | null) => void;
}

function normalizeHaitianPhone8(rawPhone: string): string {
  const digits = rawPhone.replace(/\D/g, '');
  if (digits.length === 11 && digits.startsWith('509')) {
    return digits.slice(3);
  }
  return digits;
}

function isValidHaitianPhone(rawPhone: string): boolean {
  return /^[2345]\d{7}$/.test(normalizeHaitianPhone8(rawPhone));
}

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

export const DemandView: React.FC<DemandViewProps> = ({
  selectedZone,
  prefilledAmount,
  prefilledMonths,
  loanApplications,
  loyaltyOperations = [],
  blacklistEntries = [],
  blacklistAppointments = [],
  authorizedAgents = [],
  onNavigateTab,
  onOpenAgentSupport,
  onStartEvaluationTest,
}) => {
  const { user, profile, setAuthModalOpen } = useAuth();

  const [fullName, setFullName] = useState(profile?.displayName || '');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [zone, setZone] = useState(selectedZone || profile?.zone || 'Delmas 24');
  const [businessType, setBusinessType] = useState('');
  const [address, setAddress] = useState('');
  const [monthlyRevenue, setMonthlyRevenue] = useState('25000');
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

  // Dual Face Verification (ID + Live Selfie)
  const [selfiePhotoPreview, setSelfiePhotoPreview] = useState('');
  const [selfieVerifyPayload, setSelfieVerifyPayload] = useState('');
  const [faceVerifying, setFaceVerifying] = useState(false);
  const [faceVerified, setFaceVerified] = useState(false);
  const [faceMatchSummary, setFaceMatchSummary] = useState('');

  const [amountInput, setAmountInput] = useState<string>(
    String(
      prefilledAmount >= LOAN_MIN_AMOUNT && prefilledAmount <= LOAN_MAX_AMOUNT
        ? Math.round(prefilledAmount)
        : 25000
    )
  );
  const [months, setMonths] = useState<number>(prefilledMonths || 5);
  const [lastSubmittedAmount, setLastSubmittedAmount] = useState<number | null>(null);

  const [paymentMethod, setPaymentMethod] = useState<'MonCash' | 'Natcash'>('MonCash');
  const [transactionCode, setTransactionCode] = useState('');
  const [txChecking, setTxChecking] = useState(false);
  const [txCheckResult, setTxCheckResult] = useState<TransactionCodeCheckResult | null>(null);
  const [receiptPhotoPreview, setReceiptPhotoPreview] = useState('');
  const [receiptVerifyDataUrl, setReceiptVerifyDataUrl] = useState('');
  const [receiptVerifying, setReceiptVerifying] = useState(false);
  const [receiptVerifiedSig, setReceiptVerifiedSig] = useState('');
  const [receiptVerifyError, setReceiptVerifyError] = useState<string | null>(null);
  const [copiedNum, setCopiedNum] = useState(false);
  const [paymentFeedback, setPaymentFeedback] = useState<{
    tone: 'success' | 'error' | 'info';
    title: string;
    message: string;
    methodLabel?: string;
  } | null>(null);
  const [generatedLoanRef, setGeneratedLoanRef] = useState<string | null>(null);
  const [evaluationAppointmentLabel, setEvaluationAppointmentLabel] = useState<string | null>(null);

  // Client + Guarantor Signatures
  const [clientSignatureDataUrl, setClientSignatureDataUrl] = useState('');
  const [guarantorName, setGuarantorName] = useState('');
  const [guarantorPhone, setGuarantorPhone] = useState('');
  const [guarantorSignatureDataUrl, setGuarantorSignatureDataUrl] = useState('');

  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [acceptedDiscipline, setAcceptedDiscipline] = useState(false);
  const [acceptedInsuranceRule, setAcceptedInsuranceRule] = useState(false);
  const [acceptedIdValidity, setAcceptedIdValidity] = useState(false);
  const [acceptedBusinessActive, setAcceptedBusinessActive] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { cooldownSeconds, isWaitingRoomActive, handleSubmissionError } = useWaitingRoomCooldown(5);
  const [submittedAppId, setSubmittedAppId] = useState<string | null>(null);
  const [lastSubmittedApp, setLastSubmittedApp] = useState<LoanApplication | null>(null);
  const [createdReceipt, setCreatedReceipt] = useState<DigitalReceipt | null>(null);
  const [receiptModalOpen, setReceiptModalOpen] = useState(false);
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
    const clean = transactionCode.trim();
    const norm = normalizeTransactionCode(clean);
    if (!clean) {
      setTxCheckResult(null);
      setTxChecking(false);
      return;
    }
    if (clean.length < 6 || norm.length < 6) {
      setTxCheckResult({
        checked: false,
        available: false,
        txKey: '',
        message: '⚠️ Nimewo ID Tranzaksyon (kòd SMS) la dwe gen omwen 6 karaktè (lèt oswa chif).',
      });
      setTxChecking(false);
      return;
    }

    let cancelled = false;
    setTxChecking(true);
    const timer = window.setTimeout(() => {
      void (async () => {
        const res = await checkTransactionCodeAvailability({
          transactionCode: clean,
          isVerified: Boolean(user?.emailVerified),
          localApplications: loanApplications,
        });
        if (!cancelled) {
          setTxCheckResult(res);
          setTxChecking(false);
        }
      })();
    }, 300);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [transactionCode, user?.emailVerified, loanApplications]);

  useEffect(() => {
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
  }, [paymentMethod, transactionCode, receiptVerifyDataUrl, receiptVerifiedSig]);

  // Flush uploaded ID photo to Administration archive as soon as client is signed in & email-verified
  useEffect(() => {
    if (!user || !user.emailVerified || !idPhotoPreview || idArchiveIdRef.current) return;
    void saveOrUpdateClientIdArchiveEntry({
      userId: user.uid,
      clientCode: profile?.clientCode || generateClientCode(user.uid),
      userEmail: user.email || '',
      fullName: fullName.trim() || profile?.displayName || user.displayName || 'Kliyan Fòtres',
      phone: phone.trim() || profile?.phone || '',
      idType,
      idNumber: idNumber.trim() || detectedIdNumber.trim(),
      idExpiryDate: idExpiryDate.trim(),
      idVerificationStatus: idVerifyFeedback?.status || 'Tann Verifikasyon',
      idVerificationNote: idVerifyFeedback?.summary || '',
      idPhotoPreview,
      selfiePhotoPreview: selfiePhotoPreview || undefined,
      faceVerified,
      faceMatchSummary,
      sourceModule: 'Demann Prè',
      submittedByEmail: user.email || '',
    }).then((savedId) => {
      if (savedId) idArchiveIdRef.current = savedId;
    });
  }, [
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
    selfiePhotoPreview,
    faceVerified,
    faceMatchSummary,
    fullName,
    phone,
  ]);

  useEffect(() => {
    if (prefilledAmount >= LOAN_MIN_AMOUNT && prefilledAmount <= LOAN_MAX_AMOUNT) {
      setAmountInput(String(Math.round(prefilledAmount)));
    }
    setMonths(prefilledMonths || 5);
  }, [prefilledAmount, prefilledMonths]);

  useEffect(() => {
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
  }, [idType, idNumber, detectedIdNumber, phone, user?.uid, user?.emailVerified, loanApplications]);

  useEffect(() => {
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
  }, [profile, blacklistEntries, idNumber, detectedIdNumber, phone, user?.emailVerified]);

  const parsedAmount = Number(amountInput);
  const numericAmount = Number.isFinite(parsedAmount)
    ? Math.max(LOAN_MIN_AMOUNT, Math.min(LOAN_MAX_AMOUNT, Math.round(parsedAmount)))
    : LOAN_MIN_AMOUNT;
  const calc = calculateLoan(numericAmount, months);
  const testCooldown = getLoanTestCooldown(loanApplications, user?.uid);
  const isClientBlacklisted =
    blacklistCheck.isBlacklisted ||
    idDuplicateResult?.reasonCode === 'blacklisted' ||
    profile?.clientStatus === '🔴 Lis Nwa';

  const runFullIdVerification = async (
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
        // Check duplicate ID + phone in background without delaying verification badge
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
      setError(err instanceof Error ? err.message : 'Erè nan verifikasyon foto pyès idantite a.');
    } finally {
      window.clearInterval(progressTimer);
      setIdVerifying(false);
    }
  };

  const runFaceComparison = async (idImg: string, selfieImg: string) => {
    if (!idImg || !selfieImg) return;
    setFaceVerifying(true);
    setFaceVerified(false);
    setFaceMatchSummary('');
    try {
      const res = await fetch('/api/verify-face', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          idImageDataUrl: idImg,
          selfieImageDataUrl: selfieImg,
        }),
      });
      const json = (await res.json()) as {
        match?: boolean;
        summary?: string;
      };
      const matched = Boolean(res.ok && json.match);
      const summaryText =
        json.summary ||
        (matched
          ? '✅ IDANTITE KONFIME PA SISTÈM KONTWÒL OTOMATIK BIWO A (Menm Moun nan)'
          : '🚨 ERÈ SEKIRITE : Figi ki sou selfie a pa koresponn ak foto ki sou kat idantite a !');
      setFaceVerified(matched);
      setFaceMatchSummary(summaryText);
      if (user?.emailVerified && idPhotoPreview) {
        void saveOrUpdateClientIdArchiveEntry({
          archiveId: idArchiveIdRef.current,
          userId: user.uid,
          clientCode: profile?.clientCode || generateClientCode(user.uid),
          userEmail: user.email || '',
          fullName: fullName.trim() || profile?.displayName || user.displayName || 'Kliyan Fòtres',
          phone: phone.trim() || profile?.phone || '',
          idType,
          idNumber: idNumber.trim() || detectedIdNumber.trim(),
          idExpiryDate: idExpiryDate.trim(),
          idVerificationStatus: idVerifyFeedback?.status || 'Tann Verifikasyon',
          idVerificationNote: idVerifyFeedback?.summary || '',
          idPhotoPreview,
          selfiePhotoPreview: selfiePhotoPreview || undefined,
          faceVerified: matched,
          faceMatchSummary: summaryText,
          sourceModule: 'Demann Prè',
          submittedByEmail: user.email || '',
        }).then((savedId) => {
          if (savedId) idArchiveIdRef.current = savedId;
        });
      }
    } catch {
      setFaceVerified(false);
      setFaceMatchSummary(
        '🚨 ERÈ SEKIRITE : Verifikasyon figi a nan Sistèm Kontwòl Otomatik Biwo Fòtres Mikro Kredi a pa reyisi kounye a. Tanpri eseye ankò.'
      );
    } finally {
      setFaceVerifying(false);
    }
  };

  const handleIdPhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setIdVerifying(true);
    setIdVerifyProgress(25);
    setIdVerifyFeedback(null);
    setIdPhotoBaseValid(false);
    setFaceVerified(false);
    setFaceMatchSummary('');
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
          fullName: fullName.trim() || profile?.displayName || user.displayName || 'Kliyan Fòtres',
          phone: phone.trim() || profile?.phone || '',
          idType,
          idNumber: idNumber.trim() || detectedIdNumber.trim(),
          idExpiryDate: idExpiryDate.trim(),
          idVerificationStatus: 'Tann Verifikasyon',
          idPhotoPreview: uploaded.url,
          selfiePhotoPreview: selfiePhotoPreview || undefined,
          sourceModule: 'Demann Prè',
          submittedByEmail: user.email || '',
        }).then((savedId) => {
          if (savedId) idArchiveIdRef.current = savedId;
        });
      }
      await runFullIdVerification(verifyDataUrl, idType, idExpiryDate);
      if (selfieVerifyPayload) {
        await runFaceComparison(verifyDataUrl, selfieVerifyPayload);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erè nan chajman foto pyès idantite a.');
      setIdVerifying(false);
    }
  };

  const handleSelfiePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setFaceVerifying(true);
    setFaceVerified(false);
    setFaceMatchSummary('');
    try {
      const [{ verifyDataUrl }, uploaded] = await Promise.all([
        compressIdPhotoFast(file),
        uploadCompressedDocumentImage(file, {
          userId: user?.uid || 'anon',
          folder: 'selfies',
        }),
      ]);
      setSelfiePhotoPreview(uploaded.url);
      setSelfieVerifyPayload(verifyDataUrl);
      if (user?.emailVerified && idPhotoPreview && uploaded.url) {
        void saveOrUpdateClientIdArchiveEntry({
          archiveId: idArchiveIdRef.current,
          userId: user.uid,
          clientCode: profile?.clientCode || generateClientCode(user.uid),
          userEmail: user.email || '',
          fullName: fullName.trim() || profile?.displayName || user.displayName || 'Kliyan Fòtres',
          phone: phone.trim() || profile?.phone || '',
          idType,
          idNumber: idNumber.trim() || detectedIdNumber.trim(),
          idExpiryDate: idExpiryDate.trim(),
          idVerificationStatus: idVerifyFeedback?.status || 'Tann Verifikasyon',
          idVerificationNote: idVerifyFeedback?.summary || '',
          idPhotoPreview,
          selfiePhotoPreview: uploaded.url,
          sourceModule: 'Demann Prè',
          submittedByEmail: user.email || '',
        }).then((savedId) => {
          if (savedId) idArchiveIdRef.current = savedId;
        });
      }
      const idImg = idVerifyPayload || idPhotoPreview;
      if (idImg) {
        await runFaceComparison(idImg, verifyDataUrl);
      } else {
        setFaceVerifying(false);
        setFaceMatchSummary(
          'Tanpri mete foto kat idantite w anlè a pou Sistèm Kontwòl Otomatik Biwo Fòtres Mikro Kredi a konpare figi w otomatikman.'
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erè nan chajman selfie figi a.');
      setFaceVerifying(false);
    }
  };

  const handleReceiptUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setReceiptVerifyError(null);
    setReceiptVerifiedSig('');
    setPaymentFeedback(null);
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
          fullName: fullName.trim() || profile?.displayName || user.displayName || 'Kliyan Fòtres',
          phone: phone.trim() || profile?.phone || '',
          loanCode: generatedLoanRef || profile?.clientCode || generateClientCode(user.uid),
          paymentMethod,
          transactionCode: transactionCode.trim() || 'Poko antre',
          amountGoud: 157.5,
          receiptPhotoPreview: uploaded.url,
          sourceModule: 'Demann Prè',
          paymentDateLabel: haitiNow.dateLabel,
          paymentTimeLabel: haitiNow.timeLabel,
          submittedByEmail: user.email || '',
        }).then((savedId) => {
          if (savedId) receiptArchiveIdRef.current = savedId;
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erè nan chajman foto resi peman an.');
    }
  };

  const handleCopyPaymentNumber = async () => {
    const num = paymentMethod === 'MonCash' ? MONCASH_NUMBER : NATCASH_NUMBER;
    try {
      await navigator.clipboard.writeText(num);
      setCopiedNum(true);
      window.setTimeout(() => setCopiedNum(false), 2500);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  const handleVerifyTransactionCode = async () => {
    setError(null);
    if (fullName.trim().length < 2 || !isValidHaitianPhone(phone)) {
      setPaymentFeedback({
        tone: 'error',
        title: 'Verifye Non ak Telefòn Ou',
        message:
          'Tanpri antre non konplè ou ak yon nimewo telefòn ayisyen valid (8 chif) nan Seksyon 01.',
      });
      return;
    }

    const cleanCode = transactionCode.trim();
    const normCode = normalizeTransactionCode(cleanCode);
    const officeNumber = paymentMethod === 'MonCash' ? MONCASH_NUMBER : NATCASH_NUMBER;
    if (cleanCode.length < 6 || normCode.length < 6) {
      setPaymentFeedback({
        tone: 'error',
        title: `ID Tranzaksyon ${paymentMethod} Pa Valid`,
        message: `Tanpri voye 157.50 Goud la sou ${paymentMethod} biwo a (${officeNumber}), epi antre Nimewo ID Tranzaksyon SMS la (minimòm 6 karaktè).`,
      });
      return;
    }

    if (!receiptPhotoPreview || !receiptVerifyDataUrl) {
      setReceiptVerifyError(RECEIPT_MISMATCH_ERROR);
      setPaymentFeedback({
        tone: 'error',
        title: 'Foto Resi Pèman Obligatwa',
        message: RECEIPT_MISMATCH_ERROR,
      });
      return;
    }

    setTxChecking(true);
    setReceiptVerifying(true);
    const availability = await checkTransactionCodeAvailability({
      transactionCode: cleanCode,
      isVerified: Boolean(user?.emailVerified),
      localApplications: loanApplications,
    });
    setTxCheckResult(availability);
    setTxChecking(false);

    if (!availability.available) {
      setReceiptVerifying(false);
      setPaymentFeedback({
        tone: 'error',
        title: 'ID Tranzaksyon Deja Itilize',
        message: availability.message || DUPLICATE_TRANSACTION_ALERT,
      });
      return;
    }

    const ocrRes = await verifyReceiptWithVision({
      receiptImageDataUrl: receiptVerifyDataUrl,
      transactionCode: cleanCode,
      paymentMethod,
      expectedAmount: 157.5,
    });
    setReceiptVerifying(false);

    if (!ocrRes.verified) {
      const msg = ocrRes.error || RECEIPT_MISMATCH_ERROR;
      setReceiptVerifiedSig('');
      setReceiptVerifyError(msg);
      setPaymentFeedback({
        tone: 'error',
        title: 'Verifikasyon Foto Resi a Echwe',
        message: msg,
      });
      return;
    }

    const sig = buildReceiptVerifySignature({
      paymentMethod,
      transactionCode: cleanCode,
      receiptDataUrl: receiptVerifyDataUrl,
      expectedAmount: 157.5,
    });
    setReceiptVerifiedSig(sig);
    setReceiptVerifyError(null);
    setPaymentFeedback({
      tone: 'success',
      title: `Foto Resi & ID Tranzaksyon ${paymentMethod} Verifye !`,
      message: `Foto resi a ak ID Tranzaksyon ${cleanCode} koresponn. Fini Seksyon 05 la epi soumèt demand lan. Kòd Prè w la ak Dat Randevou biwo Dèlma 24 / Solino a ap jenere sèlman apre Administrasyon an valide pèman w lan.`,
      methodLabel: `${paymentMethod} (ID Tx: ${cleanCode})`,
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!user || !user.emailVerified) {
      setAuthModalOpen(true);
      setError('Tanpri konekte ak kont Google oswa imèl verifye w anvan ou soumèt demand prè a.');
      return;
    }

    if (isClientBlacklisted) {
      setError(
        '🚫 Kont ou bloke sou Lis Nwa a akoz yon prè ki poko peye, kidonk ou pa elijib pou yon nouvo prè pou moman an. Tanpri pran randevou anba a pou w regilarize sitiyasyon w.'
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
      businessType.trim().length < 2 ||
      address.trim().length < 2
    ) {
      setError('Tanpri ranpli tout enfòmasyon pèsonèl ak aktivite komèsyal ou yo.');
      return;
    }

    if (!isValidHaitianPhone(phone)) {
      setError('Nimewo telefòn nan pa valid. Mete yon nimewo ayisyen ki gen 8 chif (eg: +509 4448-4688).');
      return;
    }

    if (!idNumber.trim() || !idPhotoPreview) {
      setError(`Tanpri antre nimewo ${idType} la epi mete yon foto klè pyès idantite w.`);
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

    if (!selfiePhotoPreview) {
      setError(
        'Tanpri pran yon Selfie figi w an dirèk pou verifye pa Sistèm Kontwòl Otomatik Biwo Fòtres Mikro Kredi a ak kat idantite w la.'
      );
      return;
    }

    if (faceVerifying) {
      setError(
        '⚡ Sistèm Kontwòl Otomatik Biwo Fòtres Mikro Kredi a ap verifye selfie w la... Tanpri tann yon segonn.'
      );
      return;
    }

    if (!faceVerified) {
      setError(
        faceMatchSummary ||
          '🚨 ERÈ SEKIRITE : Figi ki sou selfie a pa koresponn ak foto ki sou kat idantite a ! Tanpri repran selfie w la klè.'
      );
      return;
    }

    const rawAmt = Math.round(Number(amountInput));
    if (!Number.isFinite(rawAmt) || rawAmt < LOAN_MIN_AMOUNT || rawAmt > LOAN_MAX_AMOUNT) {
      setError('Tanpri chwazi yon montan prè ant 5,000 Goud ak 50,000,000 Goud.');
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
        setPaymentFeedback({
          tone: 'error',
          title: 'Verifikasyon Foto Resi a Echwe',
          message: msg,
        });
        return;
      }
      setReceiptVerifiedSig(currentSig);
      setReceiptVerifyError(null);
    }

    if (!clientSignatureDataUrl) {
      setError('Tanpri siyen ak dwèt ou nan kaz siyati Kliyan an nan seksyon 05 lan.');
      return;
    }

    if (guarantorName.trim().length < 2 || guarantorPhone.trim().length < 4 || !guarantorSignatureDataUrl) {
      setError('Tanpri antre Non, Telefòn, ak Siyati Garan / Aval la nan seksyon 05 lan.');
      return;
    }

    if (
      !acceptedTerms ||
      !acceptedDiscipline ||
      !acceptedInsuranceRule ||
      !acceptedIdValidity ||
      !acceptedBusinessActive
    ) {
      setError('Ou dwe koche tout 5 kaz kondisyon obligatwa yo nan seksyon 05 lan anvan ou voye demand lan.');
      return;
    }

    const cleanFullName = sanitizeTextInput(fullName, 100);
    const cleanPhone = sanitizePhoneInput(phone);
    const cleanBusinessType = sanitizeTextInput(businessType, 120);
    const cleanAddress = sanitizeAddressInput(address);
    const cleanProjectDetails = sanitizeTextInput(projectDetails, 1000);
    const cleanIdNumber = sanitizeTextInput(idNumber, 60);
    const cleanSanitizedTx = sanitizeTransactionCodeInput(cleanTx) || cleanTx.slice(0, 80);
    const cleanGuarantorName = sanitizeTextInput(guarantorName, 100);
    const cleanGuarantorPhone = sanitizePhoneInput(guarantorPhone);

    const finalCalc = calculateLoan(rawAmt, months);
    const loanRef = generatedLoanRef || generateLoanReferenceCode();
    const apptLabel = evaluationAppointmentLabel || getEvaluationAppointmentLabel();
    setGeneratedLoanRef(loanRef);
    setEvaluationAppointmentLabel(apptLabel);
    setSubmitting(true);
    const appId = generateSafeId('loan');
    const clientCode = profile?.clientCode || generateClientCode(user.uid);
    const receiptNum = generateReceiptNumber();
    const haitiNow = getHaitiTimeInfo();

    const payload: LoanApplication = {
      id: appId,
      userId: user.uid,
      clientCode,
      userEmail: (user.email || 'kliyan@fotres.ht').slice(0, 120),
      type: 'business_loan',
      fullName: cleanFullName,
      phone: cleanPhone,
      phoneNormalized: normalizePhoneDigits(cleanPhone),
      zone: zone.slice(0, 60),
      businessType: cleanBusinessType,
      address: cleanAddress,
      monthlyRevenue: Math.max(0, Number(monthlyRevenue) || 0),
      projectDetails: cleanProjectDetails,
      presentationMethod: 'Fòmilè Ofisyèl Sou Sit la',
      idType,
      idNumber: cleanIdNumber,
      idExpiryDate: idExpiryDate.trim().slice(0, 20),
      idVerificationStatus: idVerifyFeedback?.status || 'Bon',
      idVerificationNote: (idVerifyFeedback?.summary || '').slice(0, 300),
      idPhotoPreview: idPhotoPreview.slice(0, 350000),
      selfiePhotoPreview: selfiePhotoPreview.slice(0, 350000),
      faceVerified: true,
      faceMatchSummary: faceMatchSummary.slice(0, 250),
      clientSignatureDataUrl: clientSignatureDataUrl.slice(0, 200000),
      guarantorName: cleanGuarantorName,
      guarantorPhone: cleanGuarantorPhone,
      guarantorSignatureDataUrl: guarantorSignatureDataUrl.slice(0, 200000),
      officeReceiptNumber: receiptNum,
      amount: finalCalc.amount,
      months: finalCalc.months,
      monthlyPayment: finalCalc.monthlyPayment,
      totalRepayment: finalCalc.totalRepayment,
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

    const receipt: DigitalReceipt = {
      id: generateSafeId('rec'),
      receiptNumber: receiptNum,
      userId: user.uid,
      clientCode,
      clientName: payload.fullName,
      clientPhone: payload.phone,
      operationType: 'Enskripsyon Prè 157.50G',
      amount: 157.5,
      newBalance: 0,
      loyaltyPoints: 0,
      agentName: 'Fòmilè Sou Sit la',
      branch: zone.slice(0, 60),
      dateLabel: haitiNow.dateLabel,
      timeLabel: haitiNow.timeLabel,
      notes: `Demand Prè ${formatGoud(finalCalc.amount)} G (${formatGoudDecimal(finalCalc.haitianDollars)} Dola Ayisyen) · ID Tx: ${payload.transactionCode} (Ap tann validasyon Administrasyon)`,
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
        clientCode,
        userEmail: payload.userEmail,
        fullName: payload.fullName,
        phone: payload.phone,
        idType: payload.idType,
        idNumber: payload.idNumber,
        idExpiryDate: payload.idExpiryDate,
        idVerificationStatus: payload.idVerificationStatus,
        idVerificationNote: payload.idVerificationNote,
        idPhotoPreview: payload.idPhotoPreview,
        selfiePhotoPreview: payload.selfiePhotoPreview,
        faceVerified: true,
        faceMatchSummary: payload.faceMatchSummary,
        sourceModule: 'Demann Prè',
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
        agentNote: `Kòd Prè: ${loanRef} · Demand Prè Biznis (${formatGoud(finalCalc.amount)} G) · ID Tx: ${payload.transactionCode}`,
      });
      if (payload.receiptPhotoPreview) {
        await saveOrUpdateOfficeReceiptArchiveEntry({
          archiveId: receiptArchiveIdRef.current,
          userId: user.uid,
          clientCode,
          fullName: payload.fullName,
          phone: payload.phone,
          loanCode: loanRef,
          paymentMethod,
          transactionCode: payload.transactionCode,
          amountGoud: 157.5,
          receiptPhotoPreview: payload.receiptPhotoPreview,
          sourceModule: 'Demann Prè',
          sourceRecordId: appId,
          paymentDateLabel: haitiNow.dateLabel,
          paymentTimeLabel: haitiNow.timeLabel,
          submittedByEmail: payload.userEmail,
        });
      }
      await recordDigitalReceiptAtomic(receipt);
      const localAppSnapshot: LoanApplication = {
        ...payload,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      setLastSubmittedAmount(finalCalc.amount);
      setLastSubmittedApp(localAppSnapshot);
      setCreatedReceipt(receipt);
      setSubmittedAppId(appId);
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
            'Pa t kapab anrejistre demand prè a kounye a. Tanpri eseye ankò.'
          )
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (submittedAppId) {
    const liveSubmittedApp =
      loanApplications.find((a) => a.id === submittedAppId) || lastSubmittedApp;
    const isStillWaitingTest = !liveSubmittedApp || liveSubmittedApp.status === 'Ankou';
    const deadlineInfo = liveSubmittedApp ? getLoanTestDeadlineInfo(liveSubmittedApp) : null;
    const matchingLoyaltyOp = loyaltyOperations.find((op) => op.sourceRefId === submittedAppId);
    const isPaymentAdminValidated =
      matchingLoyaltyOp?.status === '✅ Kòb Konfime' ||
      Boolean(
        liveSubmittedApp &&
          (liveSubmittedApp.adminApprovedBy ||
            liveSubmittedApp.disbursementDate ||
            liveSubmittedApp.status === '🎉 Kalifye pou Prè' ||
            liveSubmittedApp.status === 'Apwouve')
      );
    return (
      <div className="max-w-2xl mx-auto bg-white rounded-3xl border-2 border-emerald-200 p-6 sm:p-8 shadow-md space-y-5 text-left">
        <div className="flex flex-col items-start text-left space-y-2.5">
          <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-[#137A4B] flex items-center justify-center">
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <span className="px-3 py-1 rounded-full bg-emerald-100 text-[#137A4B] text-[11px] font-extrabold uppercase tracking-wider">
            Dosye {submittedAppId} · {formatGoud(lastSubmittedAmount || calc.amount)} Goud
          </span>
          <h2 className="text-xl sm:text-2xl font-extrabold text-[#0B2241]">
            Demann prè w la anrejistre !
          </h2>
          <p className="text-sm text-slate-700 font-semibold">
            Kounye a, ou rete 3 etap pou w jwenn kòb la :
          </p>
        </div>

        {/* Konfimasyon Pèman & Dat Evalyasyon Biwo (Kòd Prè & Randevou sèlman apre Administrasyon valide) */}
        {isPaymentAdminValidated ? (
          <div className="p-4 rounded-2xl bg-emerald-50 border-l-4 border-[#137A4B] border-y border-r border-emerald-200 text-left space-y-1.5 text-xs sm:text-sm text-slate-800">
            <p className="font-extrabold text-[#137A4B] flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>Konfimasyon Pèman Valide, Kòd Prè &amp; Randevou Biwo Dèlma 24 / Solino</span>
            </p>
            <p>
              <strong>Kliyan :</strong> {liveSubmittedApp?.fullName || fullName}
            </p>
            <p>
              <strong>Kòd Prè Inik Ou :</strong>{' '}
              <span className="font-mono-tabular font-extrabold text-[#0B2241] text-sm sm:text-base">
                {liveSubmittedApp?.loanReferenceCode ||
                  generatedLoanRef ||
                  liveSubmittedApp?.clientCode ||
                  submittedAppId}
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
              <strong>Dat Randevou Tès Evalyasyon nan Biwo Dèlma 24 / Solino :</strong>{' '}
              <span className="font-bold text-[#0B2241]">
                {liveSubmittedApp?.evaluationAppointmentDate ||
                  evaluationAppointmentLabel ||
                  getEvaluationAppointmentLabel()}
              </span>
            </p>
          </div>
        ) : (
          <div className="p-4 rounded-2xl bg-amber-50 border-l-4 border-amber-500 border-y border-r border-amber-200 text-left space-y-1.5 text-xs sm:text-sm text-slate-800">
            <p className="font-extrabold text-amber-900 flex items-center gap-1.5">
              <Clock className="w-4 h-4 shrink-0 text-amber-600" />
              <span>⏳ Ap Tann Validasyon Administrasyon</span>
            </p>
            <p>
              <strong>Kliyan :</strong> {liveSubmittedApp?.fullName || fullName}
            </p>
            <p>
              <strong>Metòd &amp; ID Tranzaksyon Verifye :</strong>{' '}
              {liveSubmittedApp?.paymentMethod || paymentMethod} — ID:{' '}
              <span className="font-mono-tabular font-bold">
                {liveSubmittedApp?.transactionCode || transactionCode}
              </span>
            </p>
            <p className="text-xs text-amber-950 leading-relaxed pt-1">
              Foto resi w la ak kòd tranzaksyon an verifye pa Sistèm Kontwòl Otomatik Biwo Fòtres
              Mikro Kredi a avèk siksè. <strong>Kòd Prè inik ou a</strong> ak{' '}
              <strong>Dat Randevou biwo Dèlma 24 / Solino a</strong> ap debloke epi parèt touswit
              apre Administrasyon an fin valide pèman 157.50 Goud la.
            </p>
          </div>
        )}

        {/* 3 Etap Suivi Card */}
        <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 sm:p-5 space-y-3 text-left">
          <div className="flex items-start gap-3 p-3 rounded-xl bg-amber-50 border border-amber-300">
            <span className="w-7 h-7 rounded-lg bg-[#0B2241] text-[#FACC15] text-xs font-extrabold flex items-center justify-center shrink-0">
              1
            </span>
            <div className="space-y-0.5">
              <p className="text-xs sm:text-sm font-extrabold text-[#0B2241]">
                1) Tès Evalyasyon Kredi a (Ou gen 48 èdtan pou w pase l)
              </p>
              <p className="text-[11px] text-amber-900 font-semibold">
                {deadlineInfo?.hasDeadline
                  ? `⏳ Delè maksimòm: ${deadlineInfo.deadlineLabel} (Rete ${deadlineInfo.remainingHours}h ${deadlineInfo.remainingMinutes}m). Si 48 èdtan yo pase san w pa fè tès la, demann prè a ap anile otomatikman.`
                  : '20 kesyon pratik aleyatwa (san gwo kalkil) · 2 minit pa kesyon (40 minit total) · Nòt pou pase: 18/20 (90%).'}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3 p-3 rounded-xl bg-white border border-slate-200">
            <span className="w-7 h-7 rounded-lg bg-slate-200 text-[#0B2241] text-xs font-extrabold flex items-center justify-center shrink-0">
              2
            </span>
            <div>
              <p className="text-xs sm:text-sm font-extrabold text-[#0B2241]">
                2) Sipèvizyon Anketè Teren an
              </p>
              <p className="text-[11px] text-slate-600">
                Touswit ou pase tès la (18/20 - 90% oswa plis), anketè teren an ap vizite w ak analize biznis ou.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3 p-3 rounded-xl bg-white border border-slate-200">
            <span className="w-7 h-7 rounded-lg bg-slate-200 text-[#0B2241] text-xs font-extrabold flex items-center justify-center shrink-0">
              3
            </span>
            <div>
              <p className="text-xs sm:text-sm font-extrabold text-[#0B2241]">
                3) Verifikasyon Administrasyon an
              </p>
              <p className="text-[11px] text-slate-600">
                Administrasyon an valide dosye a epi li afiche dat ak lè egzak pou w vin pran kòb la nan biwo a.
              </p>
            </div>
          </div>
        </div>

        {/* 2 Bouton Chwa Klè */}
        {isStillWaitingTest && (
          <div className="grid sm:grid-cols-2 gap-3 pt-1">
            {liveSubmittedApp && onStartEvaluationTest && (
              <button
                type="button"
                onClick={() => onStartEvaluationTest(liveSubmittedApp)}
                className="h-13 px-4 rounded-2xl bg-[#137A4B] hover:bg-[#0f643d] text-white font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-md transition-colors"
              >
                <FileCheck2 className="w-5 h-5 shrink-0" />
                <span>Peze isit la pou w pase Tès Evalyasyon an kounye a</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigateTab('bous')}
              className="h-13 px-4 rounded-2xl bg-[#0B2241] hover:bg-[#14335d] text-[#FACC15] font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-sm transition-colors"
            >
              <Clock className="w-5 h-5 shrink-0" />
              <span>Pase tès la pi ta (nan Bous mwen · 48h)</span>
            </button>
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-2.5 pt-1 border-t border-slate-100">
          {createdReceipt && (
            <button
              type="button"
              onClick={() => setReceiptModalOpen(true)}
              className="flex-1 h-11 rounded-2xl bg-[#10b981] hover:bg-[#059669] text-white font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2"
            >
              <Receipt className="w-4 h-4" />
              <span>Wè Resi {createdReceipt.receiptNumber}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigateTab('bous')}
            className="flex-1 h-11 rounded-2xl border border-slate-200 hover:bg-slate-50 text-[#0B2241] font-bold text-xs sm:text-sm"
          >
            Swiv Dosye nan Bous Mwen
          </button>
          <button
            type="button"
            onClick={() => {
              setSubmittedAppId(null);
              setLastSubmittedApp(null);
              setCreatedReceipt(null);
              setReceiptModalOpen(false);
              setGeneratedLoanRef(null);
              setEvaluationAppointmentLabel(null);
              setPaymentFeedback(null);
              setTransactionCode('');
              setTxCheckResult(null);
              setReceiptPhotoPreview('');
              receiptArchiveIdRef.current = null;
            }}
            className="flex-1 h-11 rounded-2xl border border-slate-200 hover:bg-slate-50 text-slate-600 font-bold text-xs sm:text-sm"
          >
            Fè Yon Lòt Demand
          </button>
        </div>

        <DigitalReceiptModal
          receipt={receiptModalOpen ? createdReceipt : null}
          onClose={() => setReceiptModalOpen(false)}
        />
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-[#137A4B]">
            Fòmilè Ofisyèl Fòtres Mikro Kredi S.A.
          </p>
          <h1 className="text-xl sm:text-2xl font-extrabold text-[#0B2241] mt-0.5">
            Fè Demand Prè Biznis Ou
          </h1>
          <p className="text-xs text-slate-600 mt-1">
            Tout enfòmasyon ak foto pyès idantite w yo sekirize dirèkteman nan sistèm biwo Fòtres la.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {onStartEvaluationTest && (
            <button
              type="button"
              onClick={() => onStartEvaluationTest(null)}
              className="h-10 px-4 rounded-xl bg-[#0B2241] hover:bg-[#14335d] text-[#FACC15] text-xs font-extrabold flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <FileCheck2 className="w-3.5 h-3.5" />
              <span>📝 Espas Tès Evalyasyon</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => onOpenAgentSupport('Prè Biznis (5,000 - 50,000,000 G)')}
            className="h-10 px-4 rounded-xl bg-[#137A4B] hover:bg-[#0f643d] text-white text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Headphones className="w-3.5 h-3.5 text-[#FACC15]" />
            <span>Pale ak yon Ajan</span>
          </button>
          {!user && (
            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className="h-10 px-4 rounded-xl bg-[#0B2241] text-white text-xs font-bold flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              <Lock className="w-3.5 h-3.5 text-[#FACC15]" />
              <span>Konekte Anvan</span>
            </button>
          )}
        </div>
      </div>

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
        <div className="rounded-3xl bg-orange-50 border-2 border-orange-300 p-5 shadow-xs flex items-start gap-3">
          <Clock className="w-6 h-6 text-orange-600 shrink-0 mt-0.5" />
          <div className="space-y-1 text-xs sm:text-sm text-orange-950">
            <p className="font-extrabold">
              ⏳ Ou pa t pase dènye tès evalyasyon an. Tanpri tann {testCooldown.remainingDays} jou ankò
              (apre delè 15 jou a) pou w ka re-enskri epi fè yon lòt demann.
            </p>
            {testCooldown.unlockDateLabel && (
              <p className="text-xs text-orange-800">
                Dat ou ap ka re-enskri (157.50 Goud — konte pou Fidelite 7 demann = +1 Pwen):{' '}
                <strong>{testCooldown.unlockDateLabel}</strong>
              </p>
            )}
          </div>
        </div>
      )}

      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-6">
        {/* 01. Idantite W & Aktivite Komèsyal */}
        <section className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-4">
          <h2 className="text-base sm:text-lg font-extrabold text-[#0B2241]">
            01. Idantite W &amp; Aktivite Komèsyal
          </h2>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#0B2241] mb-1.5">
                Non Konplè <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="eg: Jean-Baptiste Roseline"
                className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#0B2241]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#0B2241] mb-1.5">
                Nimero Telefòn (WhatsApp) <span className="text-red-500">*</span>
              </label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+509 XXXX-XXXX"
                className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#0B2241]"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#0B2241] mb-1.5">
                Zòn Kote Komès la Ye <span className="text-red-500">*</span>
              </label>
              <select
                value={zone}
                onChange={(e) => setZone(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:border-[#0B2241]"
              >
                {ZONES.map((z) => (
                  <option key={z} value={z}>
                    {z}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#0B2241] mb-1.5">
                Tip Komès / Aktivite <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                value={businessType}
                onChange={(e) => setBusinessType(e.target.value)}
                placeholder="eg: Vant Fwi, Atelye Kouti, Depo Pwovizyon"
                className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#0B2241]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#0B2241] mb-1.5">
              Adrès egzak kote w rete ak kote w ap vann nan <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              required
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="eg: Mache Solino, Ri Sen Lwi #14 (Pou anketè teren an)"
              className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#0B2241]"
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#0B2241] mb-1.5">
                Revni Estimasyon Pa Mwa (Goud) <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                min={0}
                required
                value={monthlyRevenue}
                onChange={(e) => setMonthlyRevenue(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm tabular-nums focus:outline-none focus:border-[#0B2241]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#0B2241] mb-1.5">
                Detay Sou Kijan W Ap Itilize Prè a
              </label>
              <input
                type="text"
                value={projectDetails}
                onChange={(e) => setProjectDetails(e.target.value)}
                placeholder="Opsyonèl: eg. Achte stok diri ak lwil"
                className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#0B2241]"
              />
            </div>
          </div>
        </section>

        {/* 02. Verifikasyon Pyès Idantite (CIN / NIF / Paspò) */}
        <section className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-4">
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-[#0B2241]">
              02. Verifikasyon Pyès Idantite (CIN / NIF / Paspò)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Konpresyon rapid sou mobil + verifikasyon entèlijan sou 4 kritè (klète, tip pyès
              CIN / Lisans / Paspò, otantisite, ak dat ekspirasyon).
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            {([
              { value: 'CIN', label: 'CIN / NIF' },
              { value: 'Lisans Kondwi', label: 'Pèmi / Lisans' },
              { value: 'Paspò', label: 'Paspò' },
            ] as const).map((item) => {
              const active = idType === item.value;
              return (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => {
                    setIdType(item.value);
                    setDetectedIdNumber('');
                    const verifyImg = idVerifyPayload || idPhotoPreview;
                    if (verifyImg) {
                      void runFullIdVerification(verifyImg, item.value, idExpiryDate);
                    } else {
                      setIdVerifyFeedback(null);
                    }
                  }}
                  className={`h-12 px-2 rounded-2xl border text-xs font-extrabold transition-all ${
                    active
                      ? 'bg-[#0B2241] text-white border-[#0B2241]'
                      : 'bg-white text-[#0B2241] border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#0B2241] mb-1.5">
                Nimewo {idType === 'Paspò' ? 'Paspò la' : idType === 'CIN' ? 'CIN / NIF nan' : 'Lisans Kondwi a'}{' '}
                <span className="text-red-500">*</span>
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  required
                  value={idNumber}
                  onChange={(e) => setIdNumber(e.target.value)}
                  placeholder={
                    idType === 'Paspò' ? 'PP-9482184' : idType === 'CIN' ? '001-234-567-8' : 'DL-884120'
                  }
                  className="flex-1 h-11 px-3.5 rounded-xl border border-slate-200 text-sm font-mono-tabular focus:outline-none focus:border-[#0B2241]"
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
                  className="h-11 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#0B2241] text-xs font-extrabold flex items-center gap-1.5 shrink-0"
                  title="Verifye nan sistèm nan si nimewo pyès oswa telefòn sa a deja enskri"
                >
                  <Search className="w-3.5 h-3.5" />
                  <span>Verifye</span>
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#0B2241] mb-1.5">
                Dat Ekspirasyon {idType} la (Detekte oswa Tape)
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
                    void runFullIdVerification(idVerifyPayload || idPhotoPreview, idType, val);
                  } else if (idVerifyFeedback?.status === 'Espire') {
                    setIdVerifyFeedback(null);
                  }
                }}
                className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#0B2241]"
              />
            </div>
          </div>

          {idCheckingDuplicate && (
            <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 text-xs font-bold text-[#0b3c5d] flex items-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-[#f39c12] shrink-0" />
              <span>Ap verifye nan sistèm nan si {idType} sa a pa enskri ak yon demand deja...</span>
            </div>
          )}

          {!idCheckingDuplicate && idDuplicateResult?.checked && (
            <div
              className={`p-3.5 rounded-2xl border-2 text-xs font-bold flex items-start gap-2.5 ${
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

          <div>
            <label className="block text-xs font-bold text-[#0B2241] mb-1.5">
              Foto Pyès Idantite Ou ({idType}) <span className="text-red-500">*</span> (Analiz
              Otomatik &lt; 2 segonn)
            </label>

            <label className="block rounded-2xl border-2 border-dashed border-slate-300 hover:border-[#0B2241] bg-slate-50/70 p-5 text-left cursor-pointer transition-colors">
              <input
                type="file"
                accept="image/*"
                onChange={(e) => void handleIdPhotoUpload(e)}
                className="hidden"
              />
              {idPhotoPreview ? (
                <div className="space-y-3 text-left">
                  <img
                    src={idPhotoPreview}
                    alt={`Aperçu ${idType}`}
                    className="max-h-44 rounded-xl object-contain border border-slate-200 bg-white"
                  />
                  <span className="inline-block text-xs font-bold text-[#0B2241] underline">
                    Chanje Foto {idType} la
                  </span>
                </div>
              ) : (
                <div className="space-y-2 py-2 text-left">
                  <Camera className="w-8 h-8 text-slate-400" />
                  <p className="text-sm font-bold text-[#0B2241]">
                    Chwazi Foto / Pran Foto Kat {idType} la
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Konpresyon otomatik 800px · Fòma JPG, PNG oswa WEBP ki klè epi byen kadre
                  </p>
                </div>
              )}
            </label>

            {idVerifying && (
              <div className="mt-3 p-3.5 rounded-2xl bg-[#0b3c5d]/5 border border-[#0b3c5d]/20 space-y-2">
                <div className="flex items-center justify-between text-xs font-extrabold text-[#0b3c5d]">
                  <span className="flex items-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin shrink-0 text-[#f39c12]" />
                    <span>⚡ Analiz rapid pyès la an kou... (~1 segonn)</span>
                  </span>
                  <span className="tabular-nums">{idVerifyProgress}%</span>
                </div>
                <div className="w-full h-2.5 rounded-full bg-slate-200 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#0b3c5d] via-[#f39c12] to-[#2ecc71] transition-all duration-200"
                    style={{ width: `${Math.max(18, idVerifyProgress)}%` }}
                  />
                </div>
              </div>
            )}

            {idVerifyFeedback && !idVerifying && (
              <div
                className={`mt-3 p-4 rounded-2xl border-2 text-xs sm:text-sm font-bold flex items-start gap-2.5 ${
                  idVerifyFeedback.valid && idVerifyFeedback.status === 'Bon'
                    ? 'bg-emerald-50 border-[#2ecc71] text-emerald-950'
                    : idVerifyFeedback.status === 'Espire' ||
                        idVerifyFeedback.status === 'Pa Koresponn'
                      ? 'bg-red-50 border-red-500 text-red-950'
                      : 'bg-orange-50 border-orange-400 text-orange-950'
                }`}
              >
                {idVerifyFeedback.valid && idVerifyFeedback.status === 'Bon' ? (
                  <ShieldCheck className="w-5 h-5 shrink-0 mt-0.5 text-[#2ecc71]" />
                ) : idVerifyFeedback.status === 'Pa Koresponn' ? (
                  <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5 text-red-600" />
                ) : idVerifyFeedback.status === 'Espire' ? (
                  <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-red-600" />
                ) : (
                  <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5 text-orange-600" />
                )}
                <div className="flex-1 space-y-2">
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
                            void runFullIdVerification(verifyImg, targetType, idExpiryDate);
                          }
                        }}
                        className="h-9 px-3.5 rounded-xl bg-[#0B2241] hover:bg-[#14335d] text-white text-xs font-extrabold inline-flex items-center gap-1.5"
                      >
                        <span>
                          Chanje tip pyès la pou « {idVerifyFeedback.detectedIdType} » epi Re-verifye
                        </span>
                      </button>
                    )}
                </div>
              </div>
            )}
          </div>

          {/* Live Selfie + Automatic Face Comparison */}
          <div className="pt-2 border-t border-slate-200 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <label className="block text-xs font-bold text-[#0B2241]">
                Selfie Figi Ou an Dirèk (Konparezon ak Foto Kat {idType} la){' '}
                <span className="text-red-500">*</span>
              </label>
              <span className="text-[11px] font-bold text-[#10b981]">Obligatwa pou Sekirite</span>
            </div>

            <label className="block rounded-2xl border-2 border-dashed border-slate-300 hover:border-[#0B2241] bg-slate-50/70 p-4 text-left cursor-pointer transition-colors">
              <input
                type="file"
                accept="image/*"
                capture="user"
                onChange={(e) => void handleSelfiePhotoUpload(e)}
                className="hidden"
              />
              {selfiePhotoPreview ? (
                <div className="grid grid-cols-2 gap-3 items-center max-w-md text-left">
                  <div className="text-left space-y-1">
                    <p className="text-[10px] font-bold text-slate-500 uppercase">Foto Kat ID</p>
                    {idPhotoPreview ? (
                      <img
                        src={idPhotoPreview}
                        alt="Kat ID"
                        className="h-24 w-full object-contain rounded-xl border border-slate-200 bg-white"
                      />
                    ) : (
                      <div className="h-24 rounded-xl bg-slate-100 flex items-center justify-center text-[10px] text-slate-400">
                        Chaje Kat la
                      </div>
                    )}
                  </div>
                  <div className="text-left space-y-1">
                    <p className="text-[10px] font-bold text-slate-500 uppercase">Selfie Ou</p>
                    <img
                      src={selfiePhotoPreview}
                      alt="Selfie Kliyan"
                      className="h-24 w-full object-cover rounded-xl border border-slate-200 bg-white"
                    />
                  </div>
                  <span className="col-span-2 text-xs font-bold text-[#0B2241] underline">
                    Repran yon Lòt Selfie
                  </span>
                </div>
              ) : (
                <div className="space-y-1.5 py-1 text-left">
                  <ScanFace className="w-8 h-8 text-[#0b3c5d]" />
                  <p className="text-sm font-bold text-[#0B2241]">
                    Pran yon Selfie Klè Ak Kamera Telefòn Ou
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Sistèm Kontwòl Otomatik Biwo Fòtres Mikro Kredi a ap verifye si figi ou koresponn
                    egzakteman ak foto ki sou pyès idantite w la
                  </p>
                </div>
              )}
            </label>

            {faceVerifying && (
              <div className="p-3 rounded-2xl bg-[#0b3c5d]/5 border border-[#0b3c5d]/20 text-xs font-extrabold text-[#0b3c5d] flex items-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin text-[#f39c12] shrink-0" />
                <span>
                  ⚡ Sistèm Kontwòl Otomatik Biwo Fòtres Mikro Kredi a ap konpare figi selfie a ak foto
                  pyès idantite w la...
                </span>
              </div>
            )}

            {!faceVerifying && faceMatchSummary && (
              <div
                className={`p-3.5 rounded-2xl border-2 text-xs sm:text-sm font-bold flex items-start gap-2.5 ${
                  faceVerified
                    ? 'bg-emerald-50 border-[#10b981] text-emerald-950'
                    : 'bg-red-50 border-red-500 text-red-950'
                }`}
              >
                {faceVerified ? (
                  <ShieldCheck className="w-5 h-5 text-[#10b981] shrink-0 mt-0.5" />
                ) : (
                  <ShieldAlert className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                )}
                <p className="leading-relaxed">{faceMatchSummary}</p>
              </div>
            )}

            {/* Rezime 3 Kondisyon Obligatwa yo */}
            <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-3.5 space-y-2">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px] font-bold">
                <div
                  className={`rounded-xl border px-2.5 py-2 flex items-center gap-1.5 ${
                    idDuplicateResult?.isBlocked
                      ? 'border-red-300 bg-red-50 text-[#dc2626]'
                      : idDuplicateResult?.checked && idVerifyFeedback?.status === 'Bon'
                        ? 'border-emerald-300 bg-emerald-50 text-[#10b981]'
                        : 'border-slate-200 bg-white text-slate-600'
                  }`}
                >
                  {idDuplicateResult?.isBlocked ? (
                    <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span>
                    A. Anti-Doublon:{' '}
                    {idCheckingDuplicate
                      ? 'Ap tcheke...'
                      : idDuplicateResult?.isBlocked
                        ? 'BLOKE (Deja Enskri)'
                        : idDuplicateResult?.checked
                          ? 'Nouvo Kliyan ✓'
                          : 'An atant'}
                  </span>
                </div>

                <div
                  className={`rounded-xl border px-2.5 py-2 flex items-center gap-1.5 ${
                    idVerifyFeedback?.status === 'Espire' || checkIdExpiryDate(idExpiryDate).expired
                      ? 'border-red-300 bg-red-50 text-[#dc2626]'
                      : idVerifyFeedback?.valid && idVerifyFeedback.status === 'Bon'
                        ? 'border-emerald-300 bg-emerald-50 text-[#10b981]'
                        : 'border-slate-200 bg-white text-slate-600'
                  }`}
                >
                  {idVerifyFeedback?.status === 'Espire' || checkIdExpiryDate(idExpiryDate).expired ? (
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span>
                    B. Dat Ekspirasyon:{' '}
                    {idVerifyFeedback?.status === 'Espire' || checkIdExpiryDate(idExpiryDate).expired
                      ? 'KAT EKSPIRE'
                      : idVerifyFeedback?.valid && idVerifyFeedback.status === 'Bon'
                        ? 'Poko Ekspire ✓'
                        : 'An atant'}
                  </span>
                </div>

                <div
                  className={`rounded-xl border px-2.5 py-2 flex items-center gap-1.5 ${
                    faceVerified
                      ? 'border-emerald-300 bg-emerald-50 text-[#10b981]'
                      : selfiePhotoPreview && !faceVerifying
                        ? 'border-red-300 bg-red-50 text-[#dc2626]'
                        : 'border-slate-200 bg-white text-slate-600'
                  }`}
                >
                  {faceVerified ? (
                    <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <ScanFace className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span>
                    C. Figi Kat vs Selfie:{' '}
                    {faceVerifying
                      ? 'Ap konpare...'
                      : faceVerified
                        ? 'Menm Moun ✓'
                        : selfiePhotoPreview
                          ? 'Pa Koresponn'
                          : 'An atant'}
                  </span>
                </div>
              </div>

              {idDuplicateResult?.isBlocked && (
                <div className="rounded-xl border-2 border-[#dc2626] bg-red-50 px-3 py-2 text-xs font-extrabold text-[#dc2626]">
                  {idDuplicateResult.message || DUPLICATE_CLIENT_ALERT}
                </div>
              )}

              {(idVerifyFeedback?.status === 'Espire' || checkIdExpiryDate(idExpiryDate).expired) && (
                <div className="rounded-xl border-2 border-[#dc2626] bg-red-50 px-3 py-2 text-xs font-extrabold text-[#dc2626]">
                  {EXPIRED_ID_ALERT}
                </div>
              )}

              {!idCheckingDuplicate &&
                !idVerifying &&
                !faceVerifying &&
                !idDuplicateResult?.isBlocked &&
                idDuplicateResult?.checked &&
                idVerifyFeedback?.valid &&
                idVerifyFeedback.status === 'Bon' &&
                !checkIdExpiryDate(idExpiryDate).expired &&
                faceVerified && (
                  <div className="rounded-xl border-2 border-[#10b981] bg-emerald-50 px-3 py-2.5 text-xs sm:text-sm font-extrabold text-[#10b981] flex items-center gap-2">
                    <ShieldCheck className="w-5 h-5 shrink-0" />
                    <span>{ALL_THREE_VERIFIED_MSG}</span>
                  </div>
                )}
            </div>
          </div>
        </section>

        {/* 03. Chwazi Montan Prè W (5,000 - 50,000,000 Goud) & Dire Ranbousman */}
        <section className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-[#0B2241]">
                03. Chwazi Montan Prè W &amp; Dire Ranbousman
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Tape montan egzak ou vle prete a oswa glise ba a (soti 5,000 Goud rive 50,000,000 Goud).
              </p>
            </div>
            <span className="px-3 py-1 rounded-xl bg-amber-100 text-[#0B2241] text-xs font-extrabold tabular-nums">
              5,000 G – 50,000,000 G · 30% Fiks
            </span>
          </div>

          <LoanAmountSelector
            rawInput={amountInput}
            onChangeRawInput={setAmountInput}
            months={months}
          />

          <div>
            <label className="block text-xs font-bold text-[#0B2241] mb-1.5">
              Dire Ranbousman an (Mwa) <span className="text-red-500">*</span>
            </label>
            <select
              value={months}
              onChange={(e) => setMonths(Number(e.target.value))}
              className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm font-bold bg-white focus:outline-none focus:border-[#0B2241] tabular-nums"
            >
              {Array.from({ length: 12 }, (_, idx) => idx + 1).map((m) => {
                const mCalc = calculateLoan(calc.amount, m);
                return (
                  <option key={m} value={m}>
                    {m} Mwa ({(30 / m).toFixed(2)}% pa mwa · {formatGoud(mCalc.monthlyPayment)} G / mwa)
                  </option>
                );
              })}
            </select>
          </div>
        </section>

        {/* 04. Frè Enskripsyon 157.50 Goud (150 G + 5% Asirans) */}
        <section className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-[#0B2241]">
                04. Frè Enskripsyon 157.50 Goud (*202#)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                150 Goud frè dosye + 5% (7.50 Goud) pou Kès Asirans Ti Machann ={' '}
                <strong className="text-[#0B2241]">157.50 Goud</strong>.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleCopyPaymentNumber()}
              className="h-9 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#0B2241] text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>{copiedNum ? 'Kopye!' : 'Kopye Nimewo'}</span>
            </button>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => {
                setPaymentMethod('MonCash');
                setPaymentFeedback(null);
                setReceiptVerifyError(null);
              }}
              className={`p-4 rounded-2xl border text-left transition-all ${
                paymentMethod === 'MonCash'
                  ? 'bg-[#0B2241] text-white border-[#0B2241]'
                  : 'bg-white text-[#0B2241] border-slate-200 hover:bg-slate-50'
              }`}
            >
              <p className="text-xs font-bold">MonCash Digicel (Transfè Dirèk *202#)</p>
              <p className="text-base font-extrabold tabular-nums mt-0.5">{MONCASH_NUMBER}</p>
            </button>

            <button
              type="button"
              onClick={() => {
                setPaymentMethod('Natcash');
                setPaymentFeedback(null);
                setReceiptVerifyError(null);
              }}
              className={`p-4 rounded-2xl border text-left transition-all ${
                paymentMethod === 'Natcash'
                  ? 'bg-[#0B2241] text-white border-[#0B2241]'
                  : 'bg-white text-[#0B2241] border-slate-200 hover:bg-slate-50'
              }`}
            >
              <p className="text-xs font-bold">Natcash Natcom (Transfè Dirèk Biwo)</p>
              <p className="text-base font-extrabold tabular-nums mt-0.5">{NATCASH_NUMBER}</p>
            </button>
          </div>

          <Payment202GuideBox selectedMethod={paymentMethod} amountLabel="157.50 Goud" />

          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-left space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1 text-left">
                <p className="text-xs sm:text-sm font-extrabold text-[#0B2241] flex items-center gap-1.5">
                  <Smartphone className="w-4 h-4 text-[#137A4B] shrink-0" />
                  <span>
                    Enstriksyon Pèman Dirèk {paymentMethod} — Biwo :{' '}
                    <span className="tabular-nums">
                      {paymentMethod === 'MonCash' ? MONCASH_NUMBER : NATCASH_NUMBER}
                    </span>
                  </span>
                </p>
                <p className="text-[11px] sm:text-xs text-slate-600 leading-relaxed">
                  Voye <strong>157.50 Goud</strong> frè enskripsyon an dirèkteman sou nimewo telefòn
                  biwo a (
                  <strong className="tabular-nums">
                    {paymentMethod === 'MonCash' ? MONCASH_NUMBER : NATCASH_NUMBER}
                  </strong>
                  {' '}oswa{' '}
                  <strong className="tabular-nums">
                    {paymentMethod === 'MonCash' ? NATCASH_NUMBER : MONCASH_NUMBER}
                  </strong>
                  ), antre <strong>Nimewo ID Tranzaksyon (chif ak lèt sèlman)</strong> epi mete{' '}
                  <strong>foto klè resi pèman an</strong> pou l verifye pa Sistèm Kontwòl Otomatik
                  Biwo Fòtres Mikro Kredi a.
                </p>
              </div>
              <button
                type="button"
                disabled={txChecking || receiptVerifying}
                onClick={() => void handleVerifyTransactionCode()}
                className="h-10 px-4 rounded-xl bg-[#0B2241] hover:bg-[#14335d] disabled:opacity-60 text-[#FACC15] text-xs font-extrabold flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
              >
                {txChecking || receiptVerifying ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Ap verifye Resi &amp; ID...</span>
                  </>
                ) : (
                  <span>Verifye Foto Resi &amp; Kòd ID</span>
                )}
              </button>
            </div>
          </div>

          {paymentFeedback && (
            <div
              className={`p-4 rounded-2xl border-l-4 text-left space-y-1.5 text-xs ${
                paymentFeedback.tone === 'success'
                  ? 'bg-emerald-50 border-y border-r border-emerald-200 border-l-[#137A4B] text-emerald-950'
                  : paymentFeedback.tone === 'error'
                    ? 'bg-red-50 border-y border-r border-red-200 border-l-red-600 text-red-900'
                    : 'bg-sky-50 border-y border-r border-sky-200 border-l-[#0B2241] text-[#0B2241]'
              }`}
            >
              <p className="font-extrabold text-sm">{paymentFeedback.title}</p>
              <p className="leading-relaxed">{paymentFeedback.message}</p>
              {paymentFeedback.methodLabel && (
                <p className="pt-1 text-xs text-slate-700 font-semibold">
                  <strong>Pèman :</strong> {paymentFeedback.methodLabel}
                </p>
              )}
            </div>
          )}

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
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="text-left">
                  <label className="block text-xs font-bold text-[#0B2241] mb-1.5">
                    Nimewo ID Tranzaksyon (Chif &amp; Lèt Sèlman) <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    minLength={6}
                    value={transactionCode}
                    onChange={(e) => {
                      setTransactionCode(sanitizeTransactionCodeInput(e.target.value));
                      setReceiptVerifyError(null);
                      setReceiptVerifiedSig('');
                      setPaymentFeedback(null);
                    }}
                    placeholder={paymentMethod === 'MonCash' ? 'eg: MC849201' : 'eg: NC741852'}
                    className={`w-full h-11 px-3.5 rounded-xl border text-sm font-mono-tabular focus:outline-none ${
                      hasTxOrReceiptError
                        ? 'border-red-500 bg-red-50/40 text-red-900 focus:border-red-600'
                        : isReceiptVerifiedMatch
                          ? 'border-emerald-500 bg-emerald-50/30 focus:border-[#137A4B]'
                          : 'border-slate-300 bg-white focus:border-[#0B2241]'
                    }`}
                  />
                  {!txChecking && txCheckResult?.checked && !txCheckResult.available && (
                    <p className="mt-1 text-[11px] font-extrabold text-red-600">
                      {txCheckResult.message}
                    </p>
                  )}
                  {!receiptVerifying && receiptVerifyError && (
                    <p className="mt-1 text-[11px] font-extrabold text-red-600">
                      {receiptVerifyError}
                    </p>
                  )}
                </div>

                <div className="text-left">
                  <label className="block text-xs font-bold text-[#0B2241] mb-1.5">
                    Foto Resi Peman 157.50 Goud la (Obligatwa) <span className="text-red-500">*</span>
                  </label>
                  <label
                    className={`min-h-11 py-2 px-3.5 rounded-xl border flex items-center gap-2 text-xs font-bold cursor-pointer ${
                      hasTxOrReceiptError
                        ? 'border-red-500 bg-red-50 text-red-700'
                        : isReceiptVerifiedMatch
                          ? 'border-emerald-500 bg-emerald-50/40 text-[#137A4B]'
                          : 'border-slate-300 bg-slate-50 hover:bg-slate-100 text-[#0B2241]'
                    }`}
                  >
                    <Upload className="w-4 h-4 shrink-0" />
                    <span className="leading-snug text-left">
                      {receiptPhotoPreview ? 'Resi chaje — Klike pou chanje' : 'Chwazi foto resi a *'}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => void handleReceiptUpload(e)}
                      className="hidden"
                    />
                  </label>
                  {receiptVerifying && (
                    <p className="mt-1 text-[11px] font-semibold text-[#0B2241] flex items-center gap-1">
                      <Loader2 className="w-3 h-3 animate-spin" />
                      <span>
                        Sistèm Kontwòl Otomatik Biwo Fòtres Mikro Kredi a ap li foto resi a ak verifye
                        kòd tranzaksyon an...
                      </span>
                    </p>
                  )}
                  {!receiptVerifying && receiptVerifyError && (
                    <p className="mt-1 text-[11px] font-extrabold text-red-600">
                      {receiptVerifyError}
                    </p>
                  )}
                  {isReceiptVerifiedMatch && (
                    <p className="mt-1 text-[11px] font-extrabold text-[#137A4B]">
                      ✅ Foto resi {paymentMethod} la verifye pa Sistèm Kontwòl Otomatik Biwo Fòtres
                      Mikro Kredi a epi koresponn ak kòd tranzaksyon an !
                    </p>
                  )}
                </div>
              </div>
            );
          })()}

          <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-950 leading-relaxed text-left">
            <strong>Règleman Kès Asirans Ti Machann:</strong> 5% enskripsyon an (7.50 Goud) ak{' '}
            <strong>2%</strong> anplis sou chak vèsman ranbousman prè nan biwo a ale nan Kès Asirans
            ak Solidarite a. Sa pa yon kanè epay — ou pa ka vin mande kòb sa a dèyè ankò.
          </div>
        </section>

        {/* 05. Siyati Elektronik (Kliyan + Garan) & Akò Obligatwa */}
        <section className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-5">
          <h2 className="text-base sm:text-lg font-extrabold text-[#0B2241]">
            05. Siyati Elektronik, Garan &amp; Akò Obligatwa
          </h2>

          <SignaturePad
            label="Siyati Kliyan (Siyen ak dwèt ou oswa sourit la)"
            helperText={`Siyati sa a valide angajman prè ${formatGoud(calc.amount)} Goud ou a devan Fòtres Mikro Kredi S.A.`}
            value={clientSignatureDataUrl}
            onChange={setClientSignatureDataUrl}
            required
          />

          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-4">
            <h3 className="text-xs sm:text-sm font-extrabold text-[#0B2241]">
              Enfòmasyon &amp; Siyati Garan / Aval Obligatwa
            </h3>
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#0B2241] mb-1">
                  Non Konplè Garan / Aval la <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={guarantorName}
                  onChange={(e) => setGuarantorName(e.target.value)}
                  placeholder="eg: Pierre Jean-Claude"
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#0B2241] mb-1">
                  Telefòn Garan an <span className="text-red-500">*</span>
                </label>
                <input
                  type="tel"
                  required
                  value={guarantorPhone}
                  onChange={(e) => setGuarantorPhone(e.target.value)}
                  placeholder="+509 XXXX-XXXX"
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm"
                />
              </div>
            </div>

            <SignaturePad
              label="Siyati Garan / Aval la"
              helperText="Garan an aksepte reponn pou dosye prè a si gen nenpòt reta ki depase règleman an."
              value={guarantorSignatureDataUrl}
              onChange={setGuarantorSignatureDataUrl}
              height={120}
              required
            />
          </div>

          <div className="space-y-3 pt-1 text-left">
            <p className="text-xs font-extrabold text-[#0B2241] uppercase tracking-wider">
              5 Kondisyon Obligatwa Anvan Pèman &amp; Soumèt Dosye a :
            </p>

            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={acceptedIdValidity}
                onChange={(e) => setAcceptedIdValidity(e.target.checked)}
                className="mt-1 w-4 h-4 rounded accent-[#0B2241]"
              />
              <span className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                <strong>1.</strong> Mwen gen yon pyès idantite valab (CIN / Pèmi / Paspò ki poko
                ekspire) ki koresponn ak figi m sou selfie a.
              </span>
            </label>

            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={acceptedBusinessActive}
                onChange={(e) => setAcceptedBusinessActive(e.target.checked)}
                className="mt-1 w-4 h-4 rounded accent-[#0B2241]"
              />
              <span className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                <strong>2.</strong> Mwen gen yon ti komès aktif oswa yon lokal ki egziste nan zòn
                Pòtoprens pou anketè teren an ka vizite l.
              </span>
            </label>

            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={acceptedTerms}
                onChange={(e) => setAcceptedTerms(e.target.checked)}
                className="mt-1 w-4 h-4 rounded accent-[#0B2241]"
              />
              <span className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                <strong>3.</strong> Mwen konfime tout enfòmasyon mwen bay yo veridik, epi mwen
                konprann to enterè a se <strong>30% fiks</strong> ak tès evalyasyon 20 kesyon
                pratik (nòt 18/20) anvan debousman{' '}
                <strong className="tabular-nums">{formatGoud(calc.amount)} Goud</strong> la.
              </span>
            </label>

            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={acceptedDiscipline}
                onChange={(e) => setAcceptedDiscipline(e.target.checked)}
                className="mt-1 w-4 h-4 rounded accent-[#0B2241]"
              />
              <span className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                <strong>4.</strong> Mwen angaje m pou m respekte kalandriye ranbousman chak mwa nan
                Biwo Delmas 24 oswa Biwo Solino epi resevwa rapèl disiplin Fòtres Mikro Kredi S.A.
              </span>
            </label>

            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={acceptedInsuranceRule}
                onChange={(e) => setAcceptedInsuranceRule(e.target.checked)}
                className="mt-1 w-4 h-4 rounded accent-[#0B2241]"
              />
              <span className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                <strong>5.</strong> Mwen aksepte règleman <strong>Kès Asirans Ti Machann</strong>{' '}
                nan (5% nan enskripsyon = 157.50 Goud total, plis 2% ={' '}
                <strong className="tabular-nums">{formatGoud(calc.insurance2Pct)} Goud</strong> sou
                ranbousman <strong className="tabular-nums">{formatGoud(calc.totalRepayment)} G</strong>{' '}
                la), ke frè a pa remèt dèyè, e okenn ajan pa pran lajan kach nan men m sou sit la.
              </span>
            </label>
          </div>
        </section>

        {error && (
          <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-xs sm:text-sm text-red-700 font-semibold flex items-start gap-2.5">
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={
            submitting ||
            isWaitingRoomActive ||
            idVerifying ||
            faceVerifying ||
            idCheckingDuplicate ||
            txChecking ||
            receiptVerifying ||
            Boolean(receiptVerifyError) ||
            Boolean(txCheckResult?.checked && !txCheckResult.available) ||
            isClientBlacklisted ||
            Boolean(idDuplicateResult?.isBlocked) ||
            (Boolean(idPhotoPreview) && (!idVerifyFeedback?.valid || idVerifyFeedback.status !== 'Bon'))
          }
          className="w-full h-14 rounded-2xl bg-[#137A4B] hover:bg-[#0f643d] disabled:bg-slate-400 disabled:cursor-not-allowed text-white font-extrabold text-sm sm:text-base flex items-center justify-center gap-2.5 shadow-lg transition-colors"
        >
          <FileCheck2 className="w-5 h-5" />
          <span>
            {isClientBlacklisted
              ? '🚫 Bloke sou Lis Nwa — Pran Randevou Anlè a'
              : isWaitingRoomActive
                ? `⏳ Sal Datant: Tanpri tann ${cooldownSeconds} segonn...`
                : submitting
                  ? 'Ap anrejistre dosye a...'
                  : `Soumèt Demand Prè ${formatGoud(calc.amount)} G & Ale nan Tès Evalyasyon an`}
          </span>
        </button>
      </form>

      {/* Règleman Tès Evalyasyon Kredi Dirèk (75 Kesyon nan Bank lan · 20 Kesyon Aleyatwa · 2 minit/Kesyon · 18/20 - 90%) */}
      <div className="bg-white rounded-3xl border-2 border-[#0b3c5d]/20 p-6 shadow-xs space-y-3">
        <h2 className="text-base sm:text-lg font-extrabold text-[#0b3c5d]">
          📋 PWOSESIS EVALYASYON PRÈ (20 KESYON ALEYATWA · 2 MINIT/KESYON · NÒT 18/20 - 90%):
        </h2>
        <ol className="space-y-2 text-xs sm:text-sm text-slate-700 leading-relaxed">
          <li>
            <strong>1.</strong> Prè fleksib la soti <strong>5,000 Goud rive 50,000,000 Goud</strong>{' '}
            ak 30% enterè (egzanp sou {formatGoud(calc.amount)} Goud ={' '}
            <strong className="tabular-nums">{formatGoud(calc.totalRepayment)} Goud</strong> total +
            2% Kès Asirans ={' '}
            <strong className="tabular-nums">{formatGoud(calc.insurance2Pct)} Goud</strong>). Touswit
            ou fin soumèt demann lan, sistèm nan voye w dirèkteman nan{' '}
            <strong>Tès Evalyasyon Kredi</strong> a kòm etap final obligatwa.
          </li>
          <li>
            <strong>2.</strong> Sistèm nan chwazi o aza <strong>20 kesyon pratik diferan</strong>{' '}
            (san gwo kalkil konplike) nan yon gwo bank <strong>75 kesyon</strong> sou lavi ti
            machann (separe kòb biznis ak kay, priyorite ranbousman, lè lavant ralanti, bezwen
            esansyèl vs depans initil, ak angajman moral), epi li melanje repons A, B, C, D yo.
            Limit tan an se <strong>2 minit (120 segonn) pa kesyon (40 minit total)</strong>; nòt
            minimòm pou pase se <strong>18 sou 20 (90%)</strong>.
          </li>
          <li>
            <strong>3.</strong> Si w fè mwens pase <strong>18/20 (90%)</strong> oswa ou eseye
            triche, demann lan anile otomatikman epi kont lan bloke pou <strong>15 jou</strong> ak
            dat egzak pou w retounen. Si w fè <strong>18/20 (90%) oswa plis</strong>, dosye w la
            pase nan etap <strong>« Sipèvizyon Anketè Teren »</strong> ak nòt ou a!
          </li>
        </ol>
      </div>
    </div>
  );
};
