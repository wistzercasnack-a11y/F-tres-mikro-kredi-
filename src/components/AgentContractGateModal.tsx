import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FileSignature,
  Loader2,
  Lock,
  ShieldCheck,
  X,
} from 'lucide-react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { useAuth } from '../context/AuthContext';
import {
  ADMIN_GUICHET_PREVIEW_CODE,
  AGENT_MONTHLY_SALARY_DOLLARS,
  AGENT_MONTHLY_SALARY_GOUD,
  formatGoud,
  getHaitiTimeInfo,
  isAdminEmail,
  type AgentContract,
  type AuthorizedAgent,
  type BlockedAgentRecord,
} from '../types/fotres';
import { clearAgentLocalStorage } from '../lib/agentManagement';
import {
  findActiveAuthorizedAgentByEmail,
  findBlockedAgentMatch,
  normalizeAgentCode,
} from '../lib/authorizedAgents';
import { FaceIdVerificationBlock, type FaceIdVerificationResult } from './FaceIdVerificationBlock';
import { SignaturePad } from './SignaturePad';
import {
  checkAuthLockout,
  clearAuthFailures,
  recordAuthFailure,
  sanitizePhoneInput,
  sanitizeTextInput,
} from '../lib/security';

interface AgentContractGateModalProps {
  open: boolean;
  onClose: () => void;
  onContractSigned: (contract: AgentContract) => void;
  authorizedAgents?: AuthorizedAgent[];
  blockedAgents?: BlockedAgentRecord[];
  blockedNotice?: string | null;
}

export const AgentContractGateModal: React.FC<AgentContractGateModalProps> = ({
  open,
  onClose,
  onContractSigned,
  authorizedAgents = [],
  blockedAgents = [],
  blockedNotice = null,
}) => {
  const { user, profile, setAuthModalOpen } = useAuth();
  const isUserAdmin = isAdminEmail(user?.email);
  const matchedAuthorizedAgent = findActiveAuthorizedAgentByEmail(user?.email, authorizedAgents);
  const [accessCode, setAccessCode] = useState('');
  const matchedBlockedAgent = !isUserAdmin
    ? findBlockedAgentMatch({
        email: user?.email,
        agentCode: accessCode,
        blockedAgents,
      })
    : null;
  const isAgentBlocked = Boolean(!isUserAdmin && (matchedBlockedAgent || blockedNotice));
  const accessAuthorized = Boolean(
    user?.emailVerified && !isAgentBlocked && (isUserAdmin || matchedAuthorizedAgent)
  );
  const [fullName, setFullName] = useState(profile?.displayName || '');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [cinNumber, setCinNumber] = useState('');
  const [branch, setBranch] = useState<'Biwo Solino' | 'Biwo Delmas 24'>('Biwo Solino');
  const [faceCheck, setFaceCheck] = useState<FaceIdVerificationResult>({
    idPhotoPreview: '',
    selfiePhotoPreview: '',
    faceVerified: false,
    faceMatchSummary: '',
  });
  const [signatureDataUrl, setSignatureDataUrl] = useState('');
  const [acceptedRules, setAcceptedRules] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!user || !user.emailVerified) {
      setError('Tanpri konekte ak kont Google ou a anvan ou siyen kontra ajan biwo a.');
      setAuthModalOpen(true);
      return;
    }

    if (isAgentBlocked) {
      setError(
        '🚫 Aksè Refize : Kont ajan sa a siprime pa Direction Administration. Ou pa gen otorizasyon ankò.'
      );
      return;
    }

    if (!isUserAdmin && !matchedAuthorizedAgent) {
      setError('🚫 Aksè Refize : Kont Gmail sa a pa otorize nan sistèm Fòtres Mikro Kredi.');
      return;
    }

    const lockStatus = checkAuthLockout('agent_code_gate');
    if (lockStatus.locked) {
      setError(
        `🔒 Sekirite : Twòp move kòd aksè ajan. Aksè a bloke pou ${lockStatus.remainingMinutes} minit.`
      );
      return;
    }

    const enteredNormalized = normalizeAgentCode(accessCode);
    const validForAgent =
      matchedAuthorizedAgent && enteredNormalized === normalizeAgentCode(matchedAuthorizedAgent.agentCode);
    const validForAdmin =
      isUserAdmin &&
      (enteredNormalized === normalizeAgentCode(ADMIN_GUICHET_PREVIEW_CODE) || Boolean(validForAgent));

    if (!validForAgent && !validForAdmin) {
      const failRes = recordAuthFailure('agent_code_gate', 3, 15 * 60 * 1000);
      setError(
        failRes.locked
          ? `🔒 Sekirite : 3 move kòd aksè echwe. Aksè Gichè Ajan bloke pou ${failRes.remainingMinutes} minit.`
          : `Kòd Ajan an pa koresponn ak Kòd ki asiyen pou kont Gmail ou a (${failRes.attemptsLeft} esè ki rete).`
      );
      return;
    }
    clearAuthFailures('agent_code_gate');

    const cleanFullName = sanitizeTextInput(
      matchedAuthorizedAgent?.fullName || fullName,
      100
    );
    const cleanPhone = sanitizePhoneInput(phone || matchedAuthorizedAgent?.phone || '');
    const cleanCin = sanitizeTextInput(cinNumber, 60);

    if (cleanFullName.length < 2 || cleanPhone.length < 4 || cleanCin.length < 3) {
      setError('Tanpri ranpli Non konplè w, Telefòn ou, ak Nimewo CIN ou.');
      return;
    }

    if (!faceCheck.idPhotoPreview || !faceCheck.selfiePhotoPreview) {
      setError('Fòk ou mete ni foto Kat Idantite w ni yon Selfie figi w an dirèk.');
      return;
    }

    if (faceCheck.typeMismatch || faceCheck.idVerificationStatus !== 'Bon') {
      setError(
        faceCheck.typeMismatch
          ? `🚨 ERÈ PYÈS IDANTITE : Kontra ajan an mande yon Kat CIN, men ou mete yon « ${faceCheck.detectedIdType || 'lòt dokiman'} ». Tanpri mete foto Kat CIN ou!`
          : 'Foto Kat CIN ou a poko pase tout verifikasyon yo (klète, tip CIN, otantisite). Tanpri pran yon pi bon foto!'
      );
      return;
    }

    if (!faceCheck.faceVerified) {
      setError(
        'Sistèm Kontwòl Otomatik Biwo Fòtres Mikro Kredi a poko konfime kat idantite a ak selfie a se menm moun nan. Pran yon selfie ki pi klè!'
      );
      return;
    }

    if (!signatureDataUrl) {
      setError('Tanpri siyen ak dwèt ou nan kaz siyati elektronik la.');
      return;
    }

    if (!acceptedRules) {
      setError('Ou dwe koche kaz akò a pou aksepte tout 4 règ disiplin Fòtres yo.');
      return;
    }

    setSubmitting(true);
    try {
      const haiti = getHaitiTimeInfo();
      const signedAtLabel = `${haiti.dateLabel} · ${haiti.timeLabel}`;
      const resolvedZone = matchedAuthorizedAgent?.zone || branch;
      const resolvedBranch: 'Biwo Solino' | 'Biwo Delmas 24' = resolvedZone
        .toLowerCase()
        .includes('solino')
        ? 'Biwo Solino'
        : 'Biwo Delmas 24';
      const resolvedCode = matchedAuthorizedAgent?.agentCode || ADMIN_GUICHET_PREVIEW_CODE;
      clearAgentLocalStorage();
      const payload: AgentContract = {
        id: user.uid,
        agentUid: user.uid,
        agentEmail: (user.email || '').slice(0, 120),
        agentCode: resolvedCode,
        authorizedAgentDocId: matchedAuthorizedAgent?.id,
        zone: resolvedZone,
        role: matchedAuthorizedAgent?.role || 'Toulede',
        fullName: cleanFullName,
        phone: cleanPhone,
        cinNumber: cleanCin,
        branch: resolvedBranch,
        idPhotoPreview: faceCheck.idPhotoPreview,
        selfiePhotoPreview: faceCheck.selfiePhotoPreview,
        faceVerified: true,
        faceMatchSummary:
          faceCheck.faceMatchSummary ||
          '✅ IDANTITE KONFIME PA SISTÈM KONTWÒL OTOMATIK BIWO FÒTRES MIKRO KREDI A',
        signatureDataUrl,
        acceptedRules: true,
        monthlySalaryGoud: AGENT_MONTHLY_SALARY_GOUD,
        signedAtLabel,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      await setDoc(doc(db, 'agentContracts', user.uid), payload);
      try {
        localStorage.setItem(`fotres_agent_contract_${user.uid}`, JSON.stringify({
          ...payload,
          createdAt: Date.now(),
          updatedAt: Date.now(),
        }));
      } catch {
        // Ignore storage quota issues
      }

      onContractSigned(payload);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `agentContracts/${user.uid}`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-2 sm:p-4 backdrop-blur-sm overflow-y-auto">
      <div className="my-4 w-full max-w-2xl overflow-hidden rounded-3xl bg-white shadow-2xl border border-slate-200">
        {/* Header */}
        <div className="bg-[#0b3c5d] px-5 py-4 text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#f39c12] text-[#0b3c5d]">
              <FileSignature className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-extrabold">
                📜 KONTRA ANGAJMAN & DISIPLIN AJAN BIWO
              </h2>
              <p className="text-[11px] sm:text-xs text-amber-300 font-semibold">
                FÒTRES MIKRO KREDI (Zòn Solino & Delmas 24) · Aksè Sekirize
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fèmen"
            className="rounded-full p-1.5 text-white/80 hover:bg-white/15 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="p-4 sm:p-6 space-y-4 max-h-[82vh] overflow-y-auto text-left">
          {!user && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-300 bg-amber-50 p-3 text-xs font-bold text-amber-950 text-left">
              <span>Ou dwe konekte ak kont Google otorize w la anvan pou w kapab antre nan Gichè Ajan an.</span>
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="rounded-xl bg-[#0b3c5d] px-3 py-1.5 text-white font-bold"
              >
                Konekte Kounye a
              </button>
            </div>
          )}

          {isAgentBlocked && (
            <div className="rounded-2xl border-2 border-red-400 bg-red-50 p-4 text-xs font-extrabold text-[#dc2626] text-left space-y-1">
              <p>
                🚫 Aksè Refize : Kont ajan sa a siprime pa Direction Administration. Ou pa gen
                otorizasyon ankò.
              </p>
              <p className="font-semibold text-red-700">
                Kontakte Direksyon Administrasyon Fòtres Mikro Kredi si w bezwen yon nouvo
                otorizasyon.
              </p>
            </div>
          )}

          {user && !isAgentBlocked && !accessAuthorized && (
            <div className="rounded-2xl border-2 border-red-300 bg-red-50 p-4 text-xs font-extrabold text-[#dc2626] text-left space-y-1">
              <p>🚫 Aksè Refize : Kont Gmail sa a pa otorize nan sistèm Fòtres Mikro Kredi.</p>
              <p className="font-semibold text-red-700">
                Se sèl ajan ki gen kont Gmail ak Kòd Ajan Direksyon Administrasyon an anrejistre ki
                kapab louvri Gichè Ajan &amp; Anketè Teren an.
              </p>
            </div>
          )}

          {matchedAuthorizedAgent && !isAgentBlocked && (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs font-bold text-emerald-950 text-left">
              ✅ Kont Gmail verifye pou Kòd Ajan :{' '}
              <strong className="font-mono">{matchedAuthorizedAgent.agentCode}</strong> · Zòn :{' '}
              <strong>{matchedAuthorizedAgent.zone}</strong> · Wòl :{' '}
              <strong>
                {matchedAuthorizedAgent.role === 'Kesye Biwo'
                  ? 'Ajan Kesye Biwo'
                  : matchedAuthorizedAgent.role === 'Anketè Teren'
                  ? 'Ajan Anketè Teren'
                  : 'Biwo & Teren'}
              </strong>
            </div>
          )}

          {!accessAuthorized && (
            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl bg-[#0B2241] px-4 py-2.5 text-xs font-extrabold text-white hover:bg-[#13325b]"
              >
                Fèmen
              </button>
            </div>
          )}

          {accessAuthorized && (
            <>
              {/* 4 Binding Rules */}
              <div className="rounded-2xl border border-red-200 bg-red-50/60 p-4 space-y-2 text-xs text-slate-800 text-left">
            <div className="font-extrabold text-[#dc2626] flex items-center gap-1.5">
              <Lock className="w-4 h-4" />
              <span>4 RÈG OBIGATWA ANVAN OU LOUVRI GICHÈ BIWO A :</span>
            </div>
            <ul className="space-y-1.5 leading-relaxed text-left">
              <li>
                <strong>• Règ #1 (Remèt Kòb Chak Jou a 4:00 PM) :</strong> Tout kòb kach ki antre nan gichè a (enskripsyon 157.50 G, depo Kanè Sabotay, vèsman prè) dwe remèt bay Administratè Siprèm nan chak jou a 4è nan aprèmidi san manke yon goud.
              </li>
              <li>
                <strong>• Règ #2 (Resi Dijital + Verifikasyon Pyès Klè) :</strong> Okenn ajan pa gen dwa pran kòb nan lari. Chak operasyon nan biwo a dwe bay yon resi dijital WhatsApp (#RES-XXXX) epi tout dosye prè dwe gen foto kat idantite ak selfie klè.
              </li>
              <li>
                <strong>• Règ #3 (Salè Fiks ak Responsablite Legal) :</strong> Salè fiks ofisyèl ajan an se{' '}
                <strong className="text-[#0b3c5d]">
                  {formatGoud(AGENT_MONTHLY_SALARY_GOUD)} Goud ({formatGoud(AGENT_MONTHLY_SALARY_DOLLARS)} Dola Ayisyen) pa mwa
                </strong>
                . Si gen mank nan kès la oswa fwod, yo dedwi l dirèkteman nan salè a epi dosye a ale devan lajistis.
              </li>
              <li>
                <strong>• Règ #4 (Sekrè Kòd Gichè a) :</strong> Kòd aksè biwo a pèsonèl; ou pa gen dwa pataje l ak okenn etranje.
              </li>
            </ul>
          </div>

          {/* Access Code & Identity Fields */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-left">
            <div>
              <label className="block text-xs font-bold text-[#0b3c5d] mb-1">
                Kòd Ajan Ou (egz: KESYE-01 oswa ANKETE-01) *
              </label>
              <input
                type="password"
                value={accessCode}
                onChange={(e) => setAccessCode(e.target.value)}
                placeholder={matchedAuthorizedAgent ? `Antre kòd ${matchedAuthorizedAgent.agentCode}` : 'Antre kòd ajan ou...'}
                required
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-[#0b3c5d] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#0b3c5d] mb-1">
                Biwo Sikisal Ou Ye a *
              </label>
              <select
                value={branch}
                onChange={(e) => setBranch(e.target.value as 'Biwo Solino' | 'Biwo Delmas 24')}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold focus:border-[#0b3c5d] focus:outline-none"
              >
                <option value="Biwo Solino">Biwo Solino (Kafou Solino)</option>
                <option value="Biwo Delmas 24">Biwo Delmas 24 (Ri Sen Lwi #14)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#0b3c5d] mb-1">
                Non Konplè Ajan an *
              </label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Egzanp : Jean Baptiste"
                required
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-[#0b3c5d] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#0b3c5d] mb-1">
                Nimewo Telefòn / WhatsApp *
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+509 XXXX-XXXX"
                required
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-[#0b3c5d] focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-[#0b3c5d] mb-1">
                Nimewo CIN Ofisyèl Ajan an *
              </label>
              <input
                type="text"
                value={cinNumber}
                onChange={(e) => setCinNumber(e.target.value)}
                placeholder="001-XXX-XXX-X"
                required
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-[#0b3c5d] focus:outline-none"
              />
            </div>
          </div>

          {/* Dual Photo + Automatic Face Match */}
          <FaceIdVerificationBlock
            userId={user?.uid || 'agent'}
            idType="CIN"
            idNumber={cinNumber}
            phone={phone}
            value={faceCheck}
            onChange={setFaceCheck}
            title="📸 VERIFIKASYON IDANTITE AJAN AN (KAT CIN + SELFIE AN DIRÈK)"
            compact
            archiveContext={{
              enabled: Boolean(user?.emailVerified),
              sourceModule: 'Kontra Ajan',
              fullName,
              phone,
              idNumber: cinNumber,
              submittedByEmail: user?.email || '',
            }}
          />

          {/* Electronic Signature Pad */}
          <SignaturePad
            label="✍️ Siyati Elektronik Ajan an (Kontra Solino / Delmas 24)"
            helperText="Siyen ak dwèt ou pou w sètifye ou li tout 4 règ yo epi ou angaje w respekte yo."
            value={signatureDataUrl}
            onChange={setSignatureDataUrl}
            required
          />

          {/* Rule Agreement */}
          <label className="flex items-start gap-2.5 rounded-2xl border border-slate-200 bg-slate-50 p-3 text-xs font-semibold text-slate-800 cursor-pointer text-left">
            <input
              type="checkbox"
              checked={acceptedRules}
              onChange={(e) => setAcceptedRules(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded accent-[#10b981]"
            />
            <span>
              Mwen li, mwen konprann, epi mwen aksepte tout 4 Règ Disiplin Fòtres Mikro Kredi yo ak salè fiks 7,500 Goud (1,500 Dola Ayisyen) pa mwa.
            </span>
          </label>

          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-bold text-[#dc2626] text-left">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-300 px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-100"
            >
              Anile
            </button>
            <button
              type="submit"
              disabled={submitting || !accessAuthorized}
              className="inline-flex items-center gap-2 rounded-xl bg-[#10b981] px-5 py-2.5 text-xs sm:text-sm font-extrabold text-white shadow-md hover:bg-emerald-600 disabled:opacity-60"
            >
              {submitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <ShieldCheck className="w-4 h-4" />
              )}
              <span>
                {submitting ? 'Ap Anrejistre Kontra a...' : 'Siyen Kontra a & Louvri Gichè Biwo'}
              </span>
              {!submitting && <CheckCircle2 className="w-4 h-4" />}
            </button>
          </div>
            </>
          )}
        </form>
      </div>
    </div>
  );
};
