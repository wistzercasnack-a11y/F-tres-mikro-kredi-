import { doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { addClientToBlacklistAtomic } from './blacklist';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import { updateLoanStatusAtomic } from './financialCounters';
import { syncRegisteredIdForLoanApp } from './idRegistry';
import { createOfficeDossierBackup } from './officeDossierBackup';
import { saveOrUpdateOfficeReceiptArchiveEntry } from './officeReceiptArchive';
import { sanitizeAddressInput, sanitizePhoneInput, sanitizeTextInput } from './security';
import {
  generateClientCode,
  getHaitiTimeInfo,
  getLoanTestDeadlineInfo,
  isAdminEmail,
  type LoanApplication,
} from '../types/fotres';

function isValidCapturedPhotoUrl(url?: string): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  return trimmed.startsWith('data:image/') || trimmed.startsWith('https://');
}

export async function cancelExpiredLoanApplication48h(app: LoanApplication): Promise<boolean> {
  if (app.status !== 'Ankou') return false;
  const deadline = getLoanTestDeadlineInfo(app);
  if (!deadline.isExpired) return false;

  const haiti = getHaitiTimeInfo();
  const note =
    `🚫 Demann prè sa a anile otomatikman (${haiti.dateLabel} · ${haiti.timeLabel}) paske delè 48 èdtan pou pase Tès Evalyasyon Kredi a fini san tès la pa t fèt.`;

  try {
    await updateDoc(doc(db, 'loanApplications', app.id), {
      status: 'Pa Kalifye',
      workflowStage: 'anile_48h_ekspire',
      adminNote: note.slice(0, 500),
      updatedAt: serverTimestamp(),
    });
    await syncRegisteredIdForLoanApp(app, 'Pa Kalifye');
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `loanApplications/${app.id}`);
    return false;
  }
}

export async function runAutoExpire48hLoanSweep(apps: LoanApplication[]): Promise<number> {
  let cancelledCount = 0;
  for (const app of apps) {
    if (app.status !== 'Ankou') continue;
    const deadline = getLoanTestDeadlineInfo(app);
    if (!deadline.isExpired) continue;
    const ok = await cancelExpiredLoanApplication48h(app);
    if (ok) cancelledCount += 1;
  }
  return cancelledCount;
}

export interface ValidateFieldInvestigationParams {
  app: LoanApplication;
  agentCode: string;
  agentZone: string;
  fieldDossierNumber: string;
  fieldClientConfirmedName: string;
  fieldHomeAddress: string;
  fieldResidenceDuration: string;
  fieldHousingStatus: 'Se Mèt Kay la (Pwopriyetè)' | 'Se Lwe li Lwe l (Lokasyon)';
  fieldHousePhotoUrl: string;
  fieldBusinessLocationType:
    | 'Li gen yon Lokal / Plas Fiks'
    | 'Li pa gen Lokal Fiks (Machann nan lari / Mache)';
  fieldBusinessAddress: string;
  fieldBusinessDuration: string;
  fieldInventoryValueGoud: number;
  fieldRepaymentCapacity: string;
  fieldBusinessPhotoUrl: string;
  fieldClientPresencePhotoUrl: string;
  fieldNeighbor1Name: string;
  fieldNeighbor1Opinion: string;
  fieldNeighbor2Name: string;
  fieldNeighbor2Opinion: string;
  fieldGuarantorName: string;
  fieldGuarantorPhone: string;
  fieldGuarantorAddress: string;
  fieldGuarantorRelation: string;
  fieldGpsCoords: string;
  fieldGpsTimestampLabel: string;
  fieldRecommendation: 'Rekòmande pou Prè' | 'Pa Rekòmande (Risk Wo)';
  note: string;
}

export async function validateFieldSupervisionStep(
  params: ValidateFieldInvestigationParams
): Promise<void> {
  const { app } = params;
  const cleanCode = sanitizeTextInput(params.agentCode, 40) || 'AJAN-TEREN';
  const cleanZone = sanitizeTextInput(params.agentZone, 80) || app.zone || 'Biwo Fòtres';
  const cleanDossierNo = sanitizeTextInput(params.fieldDossierNumber, 60) || app.clientCode || app.id;
  const cleanConfirmedName = sanitizeTextInput(params.fieldClientConfirmedName, 100) || app.fullName;
  const cleanHomeAddr = sanitizeAddressInput(params.fieldHomeAddress);
  const cleanDuration = sanitizeTextInput(params.fieldResidenceDuration, 80);
  const cleanBizAddr = sanitizeAddressInput(params.fieldBusinessAddress);
  const cleanBizDuration = sanitizeTextInput(params.fieldBusinessDuration, 80);
  const cleanInventory = Math.max(0, Math.round(Number(params.fieldInventoryValueGoud) || 0));
  const cleanCapacity = sanitizeTextInput(params.fieldRepaymentCapacity, 160);
  const cleanN1Name = sanitizeTextInput(params.fieldNeighbor1Name, 100);
  const cleanN1Opinion = sanitizeTextInput(params.fieldNeighbor1Opinion, 300);
  const cleanN2Name = sanitizeTextInput(params.fieldNeighbor2Name, 100);
  const cleanN2Opinion = sanitizeTextInput(params.fieldNeighbor2Opinion, 300);
  const cleanGuarName = sanitizeTextInput(params.fieldGuarantorName, 100);
  const cleanGuarPhone = sanitizePhoneInput(params.fieldGuarantorPhone);
  const cleanGuarAddr = sanitizeAddressInput(params.fieldGuarantorAddress);
  const cleanGuarRel = sanitizeTextInput(params.fieldGuarantorRelation, 80);
  const cleanGps = sanitizeTextInput(params.fieldGpsCoords, 100) || `Zòn ${cleanZone}`;
  const cleanNote = sanitizeTextInput(params.note, 400);

  if (cleanHomeAddr.length < 4) {
    throw new Error('Tanpri antre adrès egzak kay kliyan an (katye, ri, pwen repè).');
  }
  if (cleanDuration.length < 2) {
    throw new Error('Tanpri endike depi kilè kliyan an ap rete nan kay sa a.');
  }
  if (!isValidCapturedPhotoUrl(params.fieldHousePhotoUrl)) {
    throw new Error('Foto 1 Obligatwa : Pran foto fasad kay kliyan an (koulè kay la, baryè a, antre a).');
  }
  if (cleanBizAddr.length < 3) {
    throw new Error('Tanpri antre adrès oswa zòn kote kliyan an ap vann nan.');
  }
  if (cleanBizDuration.length < 2) {
    throw new Error('Tanpri endike konbyen tan kliyan an genyen nan biznis sa a.');
  }
  if (cleanInventory <= 0) {
    throw new Error('Tanpri antre estimasyon valè machandiz ki prezan yo (an Goud).');
  }
  if (cleanCapacity.length < 3) {
    throw new Error('Tanpri evalye kapasite ranbousman kliyan an.');
  }
  if (!isValidCapturedPhotoUrl(params.fieldBusinessPhotoUrl)) {
    throw new Error('Foto 2 Obligatwa : Pran foto biznis / machandiz kliyan an an dirèk.');
  }
  if (!isValidCapturedPhotoUrl(params.fieldClientPresencePhotoUrl)) {
    throw new Error('Foto 3 Obligatwa : Pran foto kliyan an devan kay li oswa biznis li (prèv prezans).');
  }
  if (cleanN1Name.length < 2 || cleanN1Opinion.length < 3 || cleanN2Name.length < 2 || cleanN2Opinion.length < 3) {
    throw new Error('Ankèt Vwazinaj Obligatwa : Antre non 2 vwazen oswa machann ak avi yo sou serye kliyan an.');
  }
  if (cleanGuarName.length < 2 || cleanGuarPhone.length < 7 || cleanGuarAddr.length < 3 || cleanGuarRel.length < 2) {
    throw new Error('Verifikasyon Garanti Obligatwa : Antre non, telefòn, adrès ak lyen moun ki siyen kòm garanti a.');
  }

  const haiti = getHaitiTimeInfo();
  const atLabel = `${haiti.dateLabel} · ${haiti.timeLabel}`.slice(0, 60);
  const gpsTimestamp = sanitizeTextInput(params.fieldGpsTimestampLabel, 80) || atLabel;
  // Confidentiality rule: never store or expose agent personal name — store only agentCode + zone
  const confidentialTag = `${cleanCode} (${cleanZone})`;
  const finalNote =
    cleanNote ||
    `${params.fieldRecommendation} — Estòk ~${cleanInventory} G · Kapasite: ${cleanCapacity} · Garanti: ${cleanGuarName} (${cleanGuarRel}).`;

  try {
    await updateDoc(doc(db, 'loanApplications', app.id), {
      workflowStage: 'verifikasyon_administrasyon',
      fieldSupervisionStatus: 'Valide',
      fieldSupervisorName: confidentialTag.slice(0, 100),
      fieldAgentCode: cleanCode,
      fieldAgentZone: cleanZone,
      fieldSupervisionNote: finalNote.slice(0, 400),
      fieldSupervisionAtLabel: atLabel,
      fieldDossierNumber: cleanDossierNo,
      fieldClientConfirmedName: cleanConfirmedName,
      fieldHomeAddress: cleanHomeAddr,
      fieldResidenceDuration: cleanDuration,
      fieldHousingStatus: params.fieldHousingStatus,
      fieldHousePhotoUrl: params.fieldHousePhotoUrl.slice(0, 350000),
      fieldBusinessLocationType: params.fieldBusinessLocationType,
      fieldBusinessAddress: cleanBizAddr,
      fieldBusinessDuration: cleanBizDuration,
      fieldInventoryValueGoud: cleanInventory,
      fieldRepaymentCapacity: cleanCapacity,
      fieldBusinessPhotoUrl: params.fieldBusinessPhotoUrl.slice(0, 350000),
      fieldClientPresencePhotoUrl: params.fieldClientPresencePhotoUrl.slice(0, 350000),
      fieldNeighbor1Name: cleanN1Name,
      fieldNeighbor1Opinion: cleanN1Opinion,
      fieldNeighbor2Name: cleanN2Name,
      fieldNeighbor2Opinion: cleanN2Opinion,
      fieldGuarantorName: cleanGuarName,
      fieldGuarantorPhone: cleanGuarPhone,
      fieldGuarantorAddress: cleanGuarAddr,
      fieldGuarantorRelation: cleanGuarRel,
      fieldGpsCoords: cleanGps,
      fieldGpsTimestampLabel: gpsTimestamp,
      fieldRecommendation: params.fieldRecommendation,
      adminNote: `🗺️ Ankèt Teren (${confidentialTag} · ${atLabel} · GPS: ${cleanGps} · ${params.fieldRecommendation}): ${finalNote}`.slice(
        0,
        500
      ),
      updatedAt: serverTimestamp(),
    });

    await saveOrUpdateOfficeReceiptArchiveEntry({
      archiveId: `anket_${app.id}`.slice(0, 120),
      userId: app.userId,
      clientCode: app.clientCode || generateClientCode(app.userId),
      fullName: cleanConfirmedName,
      phone: app.phone,
      loanCode: app.loanReferenceCode || cleanDossierNo || app.id.slice(-8),
      paymentMethod: app.paymentMethod || 'MonCash',
      transactionCode: `ANKET-${cleanCode}`,
      amountGoud: app.amount,
      receiptPhotoPreview: params.fieldHousePhotoUrl.slice(0, 350000),
      housePhotoPreview: params.fieldHousePhotoUrl.slice(0, 350000),
      businessPhotoPreview: params.fieldBusinessPhotoUrl.slice(0, 350000),
      fieldAgentCode: cleanCode,
      fieldAgentZone: cleanZone,
      fieldHomeAddress: cleanHomeAddr,
      fieldBusinessAddress: cleanBizAddr,
      fieldRecommendation: params.fieldRecommendation,
      sourceModule: 'Ankèt Teren',
      sourceRecordId: app.id,
      paymentDateLabel: haiti.dateLabel,
      paymentTimeLabel: haiti.timeLabel,
    });

    // Also archive a cloud backup copy inside Achiv & Sòvgad Dosye Ankèt Teren
    try {
      await createOfficeDossierBackup({
        dossierCategory: 'anket_teren',
        dossierNumber: cleanDossierNo,
        fullName: cleanConfirmedName,
        cinOrNif: app.idNumber || 'Pa bay',
        phone: app.phone,
        address: cleanHomeAddr,
        serviceOrLoanType: app.type === 'business_idea' ? 'Ankèt Teren Ide Biznis' : 'Ankèt Teren Prè Biznis',
        amountGoud: app.amount,
        gpsLocation: cleanGps,
        fieldEvaluationSummary: `${params.fieldRecommendation} | Biznis: ${cleanBizDuration} (Estòk ${cleanInventory} G) | Vwazen: ${cleanN1Name}, ${cleanN2Name} | Garanti: ${cleanGuarName} (${cleanGuarPhone})`,
        documentPhotoUrl: params.fieldHousePhotoUrl.slice(0, 260000),
        extraPhoto2Url: params.fieldBusinessPhotoUrl.slice(0, 260000),
        extraPhoto3Url: params.fieldClientPresencePhotoUrl.slice(0, 260000),
        notes: finalNote,
        recordedByCode: cleanCode,
        recordedByRole: 'Anketè Teren',
        recordedByZone: cleanZone,
      });
    } catch {
      // Non-fatal mirror backup
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `loanApplications/${app.id}`);
    throw err;
  }
}

export async function rejectFieldInvestigationAndBlacklist(params: {
  app: LoanApplication;
  agentCode: string;
  agentZone: string;
  reason: string;
  isAdminAction?: boolean;
}): Promise<{ addedToBlacklist: boolean }> {
  const { app } = params;
  const cleanCode = sanitizeTextInput(params.agentCode, 40) || 'ANKETE-TEREN';
  const cleanZone = sanitizeTextInput(params.agentZone, 80) || app.zone || 'Biwo Fòtres';
  const cleanReason =
    sanitizeTextInput(params.reason, 400) ||
    'Dosye rejte apre verifikasyon teren (fo enfòmasyon oswa risk wo).';
  const haiti = getHaitiTimeInfo();
  const atLabel = `${haiti.dateLabel} · ${haiti.timeLabel}`.slice(0, 60);
  const tag = params.isAdminAction ? 'Direksyon Administrasyon' : `${cleanCode} (${cleanZone})`;

  await updateLoanStatusAtomic({
    app,
    nextStatus: 'Pa Kalifye',
    adminNote: `🚫 Rejte & Lis Nwa (${tag} · ${atLabel}): ${cleanReason}`.slice(0, 500),
    evaluator: tag,
    nextFailedAtMs: 0,
    workflowStage: 'rejet_final',
    fieldSupervisionStatus: 'Valide',
    fieldSupervisorName: tag,
    fieldSupervisionNote: cleanReason.slice(0, 400),
    fieldSupervisionAtLabel: atLabel,
  });

  await syncRegisteredIdForLoanApp(app, 'Pa Kalifye');

  let addedToBlacklist = false;
  try {
    await addClientToBlacklistAtomic({
      userId: app.userId,
      clientCode: app.clientCode || generateClientCode(app.userId),
      fullName: app.fullName,
      idNumber: app.idNumber || '',
      phone: app.phone || '',
      debtAmountGoud: 0,
      reason: `Ankèt Teren Rejte (${cleanCode}): ${cleanReason}`.slice(0, 500),
      source: 'manyel_ajan',
      addedByName: tag,
      addedByCode: cleanCode,
    });
    addedToBlacklist = true;
  } catch {
    // Loan rejection already succeeded even if client lacked valid phone/ID digits for blacklist index
  }

  return { addedToBlacklist };
}

export async function approveLoanDisbursementWithSchedule(params: {
  app: LoanApplication;
  disbursementDate: string;
  disbursementTime: string;
  disbursementBranch: 'Biwo Delmas 24' | 'Biwo Solino';
  adminNote: string;
  approvedBy: string;
}): Promise<{ newlyApproved: boolean }> {
  if (!auth.currentUser?.emailVerified || !isAdminEmail(auth.currentUser.email)) {
    throw new Error('Se sèl Direksyon Administrasyon an ki gen dwa valide finalman epi fikse dat remiz kòb la.');
  }

  const {
    app,
    disbursementDate,
    disbursementTime,
    disbursementBranch,
    adminNote,
  } = params;

  const cleanDate = disbursementDate.trim().slice(0, 20);
  const cleanTime = disbursementTime.trim().slice(0, 20);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(cleanDate) || !cleanTime) {
    throw new Error('Tanpri chwazi dat ak lè egzak kliyan an dwe vin pran kòb la nan biwo a.');
  }

  const haiti = getHaitiTimeInfo();
  const approvalLabel = `${haiti.dateLabel} · ${haiti.timeLabel}`.slice(0, 60);
  const cleanApprover = 'Direksyon Administrasyon';
  const finalNote = (
    adminNote.trim() ||
    `✅ Verifikasyon Administrasyon Valide! Ou ka vin pran kòb prè w la nan ${disbursementBranch} jou ki ${cleanDate} a ${cleanTime}.`
  ).slice(0, 500);

  const res = await updateLoanStatusAtomic({
    app,
    nextStatus: 'Apwouve',
    adminNote: finalNote,
    evaluator: cleanApprover,
    nextFailedAtMs: 0,
    workflowStage: 'pre_apwouve_pou_retire',
    fieldSupervisionStatus: app.fieldSupervisionStatus || 'Valide',
    fieldSupervisorName: app.fieldSupervisorName || 'ANKETÈ-TEREN',
    fieldSupervisionNote:
      app.fieldSupervisionNote || 'Verifikasyon teren konfime anvan debousman.',
    fieldSupervisionAtLabel: app.fieldSupervisionAtLabel || approvalLabel,
    disbursementDate: cleanDate,
    disbursementTime: cleanTime,
    disbursementBranch,
    adminApprovedBy: cleanApprover,
    adminApprovalAtLabel: approvalLabel,
  });

  await syncRegisteredIdForLoanApp(app, 'Apwouve');
  return res;
}
