import {
  deleteDoc,
  doc,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import { sanitizeAddressInput, sanitizePhoneInput, sanitizeTextInput } from './security';
import {
  generateSafeId,
  getHaitiTimeInfo,
  normalizePhoneDigits,
  type OfficeDossierBackup,
  type OfficeDossierCategory,
} from '../types/fotres';

export interface CreateOfficeDossierBackupParams {
  dossierCategory: OfficeDossierCategory;
  dossierNumber: string;
  fullName: string;
  cinOrNif: string;
  phone: string;
  address: string;
  serviceOrLoanType: string;
  amountGoud: number;
  gpsLocation?: string;
  fieldEvaluationSummary?: string;
  documentPhotoUrl?: string;
  extraPhoto2Url?: string;
  extraPhoto3Url?: string;
  notes?: string;
  recordedByCode: string;
  recordedByRole: 'Kesye Biwo' | 'Anketè Teren' | 'Toulede' | 'Admin';
  recordedByZone: string;
}

export async function createOfficeDossierBackup(
  params: CreateOfficeDossierBackupParams
): Promise<OfficeDossierBackup> {
  if (!auth.currentUser || !auth.currentUser.emailVerified) {
    throw new Error('Ou dwe konekte ak kont verifye w pou w sovgade yon dosye biwo.');
  }

  const cleanFullName = sanitizeTextInput(params.fullName, 100);
  if (cleanFullName.length < 2) {
    throw new Error('Tanpri antre non konplè kliyan an.');
  }

  const cleanDossierNo =
    sanitizeTextInput(params.dossierNumber, 60) || generateSafeId('DOS').toUpperCase().slice(0, 14);
  const cleanCin = sanitizeTextInput(params.cinOrNif, 60) || 'Pa bay';
  const cleanPhone = sanitizePhoneInput(params.phone) || 'Pa bay';
  const cleanPhoneNorm = normalizePhoneDigits(cleanPhone).slice(0, 20);
  const cleanAddress = sanitizeAddressInput(params.address) || 'Biwo Fòtres';
  const cleanService = sanitizeTextInput(params.serviceOrLoanType, 120) || 'Prè / Epay Biwo';
  const cleanAmount = Math.max(
    0,
    Math.min(500000000, Math.round((Number(params.amountGoud) || 0) * 100) / 100)
  );
  const cleanNotes = sanitizeTextInput(params.notes || '', 600);
  const cleanCode = sanitizeTextInput(params.recordedByCode, 40) || 'BIWO-FOTRES';
  const cleanZone = sanitizeTextInput(params.recordedByZone, 80) || 'Biwo Fòtres';

  const haiti = getHaitiTimeInfo();
  const id = generateSafeId('dos');

  const payload: Record<string, unknown> = {
    id,
    dossierCategory: params.dossierCategory,
    dossierNumber: cleanDossierNo,
    fullName: cleanFullName,
    cinOrNif: cleanCin,
    phone: cleanPhone,
    phoneNormalized: cleanPhoneNorm,
    address: cleanAddress,
    serviceOrLoanType: cleanService,
    amountGoud: cleanAmount,
    documentPhotoUrl: (params.documentPhotoUrl || '').trim().slice(0, 260000),
    notes: cleanNotes,
    recordedByUid: auth.currentUser.uid,
    recordedByCode: cleanCode,
    recordedByRole: params.recordedByRole,
    recordedByZone: cleanZone,
    dateLabel: haiti.dateLabel.slice(0, 40),
    timeLabel: haiti.timeLabel.slice(0, 40),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (params.gpsLocation) {
    payload.gpsLocation = sanitizeTextInput(params.gpsLocation, 100);
  }
  if (params.fieldEvaluationSummary) {
    payload.fieldEvaluationSummary = sanitizeTextInput(params.fieldEvaluationSummary, 500);
  }
  if (params.extraPhoto2Url) {
    payload.extraPhoto2Url = params.extraPhoto2Url.trim().slice(0, 260000);
  }
  if (params.extraPhoto3Url) {
    payload.extraPhoto3Url = params.extraPhoto3Url.trim().slice(0, 260000);
  }

  try {
    await setDoc(doc(db, 'officeDossierBackups', id), payload);
    return {
      ...(payload as unknown as OfficeDossierBackup),
      id,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `officeDossierBackups/${id}`);
    throw err;
  }
}

export async function deleteOfficeDossierBackup(dossierId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'officeDossierBackups', dossierId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `officeDossierBackups/${dossierId}`);
    throw err;
  }
}

function escapeCsvCell(raw: unknown): string {
  const str = String(raw ?? '').replace(/\r?\n/g, ' ');
  // Guard against spreadsheet formula injection
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function exportOfficeDossiersToCsv(
  dossiers: OfficeDossierBackup[],
  filenamePrefix = 'Fotres_Achiv_Dosye_Biwo'
): void {
  const headers = [
    'Nimewo Dosye',
    'Kategori',
    'Non Konplè Kliyan',
    'CIN / NIF',
    'Telefòn',
    'Adrès',
    'Kalite Sèvis / Prè',
    'Montan (Goud)',
    'GPS',
    'Rezime Evalyasyon',
    'Nòt',
    'Anrejistre Pa (Kòd)',
    'Biwo / Zòn',
    'Dat',
    'Lè',
  ];

  const rows = dossiers.map((d) => [
    d.dossierNumber,
    d.dossierCategory === 'anket_teren' ? 'Anketè Teren' : 'Kesye Biwo',
    d.fullName,
    d.cinOrNif,
    d.phone,
    d.address,
    d.serviceOrLoanType,
    String(Number(d.amountGoud || 0)),
    d.gpsLocation || '',
    d.fieldEvaluationSummary || '',
    d.notes || '',
    d.recordedByCode,
    d.recordedByZone,
    d.dateLabel,
    d.timeLabel,
  ]);

  const csvContent =
    '\uFEFF' +
    [headers, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\r\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const haiti = getHaitiTimeInfo();
  const a = document.createElement('a');
  a.href = url;
  a.download = `${filenamePrefix}_${haiti.dateKey}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
