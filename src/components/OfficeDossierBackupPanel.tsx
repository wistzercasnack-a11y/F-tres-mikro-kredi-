import React, { useMemo, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Download,
  ExternalLink,
  Eye,
  FileArchive,
  Loader2,
  MapPin,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { formatPhotoSizeKb, uploadCompressedDocumentImage } from '../lib/mediaStorage';
import { runWithTrafficWaitingRoom, useWaitingRoomCooldown } from '../lib/trafficGuard';
import {
  createOfficeDossierBackup,
  deleteOfficeDossierBackup,
  exportOfficeDossiersToCsv,
} from '../lib/officeDossierBackup';
import {
  formatGoudDecimal,
  type OfficeDossierBackup,
  type OfficeDossierCategory,
} from '../types/fotres';

interface OfficeDossierBackupPanelProps {
  mode: 'kesye_biwo' | 'anket_teren' | 'admin';
  dossiers: OfficeDossierBackup[];
  staffCode: string;
  staffZone: string;
  staffRole: 'Kesye Biwo' | 'Anketè Teren' | 'Toulede' | 'Admin';
  onToast?: (msg: string) => void;
}

export const OfficeDossierBackupPanel: React.FC<OfficeDossierBackupPanelProps> = ({
  mode,
  dossiers,
  staffCode,
  staffZone,
  staffRole,
  onToast,
}) => {
  const { user, isAdmin } = useAuth();
  const isFieldMode = mode === 'anket_teren';
  const isAdminMode = mode === 'admin';

  const [categoryFilter, setCategoryFilter] = useState<'ALL' | OfficeDossierCategory>('ALL');
  const [search, setSearch] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [uploadingPhotoKey, setUploadingPhotoKey] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [previewDossier, setPreviewDossier] = useState<OfficeDossierBackup | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const { cooldownSeconds, isWaitingRoomActive, handleSubmissionError } = useWaitingRoomCooldown(5);

  // Form fields
  const [dossierNumber, setDossierNumber] = useState('');
  const [fullName, setFullName] = useState('');
  const [cinOrNif, setCinOrNif] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [serviceOrLoanType, setServiceOrLoanType] = useState(
    isFieldMode ? 'Ankèt Teren Prè Biznis' : 'Prè Biznis (Dosye Biwo)'
  );
  const [amountGoud, setAmountGoud] = useState('');
  const [gpsLocation, setGpsLocation] = useState('');
  const [gpsBusy, setGpsBusy] = useState(false);
  const [gpsManualNotice, setGpsManualNotice] = useState<string | null>(null);
  const gpsInputRef = useRef<HTMLInputElement>(null);
  const [fieldEvalSummary, setFieldEvalSummary] = useState('');
  const [notes, setNotes] = useState('');
  const [docPhotoUrl, setDocPhotoUrl] = useState('');
  const [photo2Url, setPhoto2Url] = useState('');
  const [photo3Url, setPhoto3Url] = useState('');

  const scopedDossiers = useMemo(() => {
    const base = dossiers.filter((d) => {
      if (isFieldMode) return d.dossierCategory === 'anket_teren';
      if (mode === 'kesye_biwo') return d.dossierCategory === 'kesye_biwo';
      if (categoryFilter !== 'ALL' && d.dossierCategory !== categoryFilter) return false;
      return true;
    });

    const q = search.trim().toLowerCase();
    if (!q) return base;
    return base.filter((d) =>
      [
        d.dossierNumber,
        d.fullName,
        d.cinOrNif,
        d.phone,
        d.address,
        d.serviceOrLoanType,
        d.recordedByCode,
        d.recordedByZone,
        d.notes,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q)
    );
  }, [dossiers, isFieldMode, mode, categoryFilter, search]);

  const activateManualGpsFallback = () => {
    setGpsBusy(false);
    setFeedback(null);
    setGpsManualNotice('GPS manyèl aktive : tape zòn ak pwen repè a');
    setTimeout(() => {
      gpsInputRef.current?.focus();
    }, 50);
  };

  const handleCaptureGps = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      activateManualGpsFallback();
      return;
    }
    setGpsBusy(true);
    setGpsManualNotice(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude.toFixed(5);
        const lng = pos.coords.longitude.toFixed(5);
        const acc = Math.round(pos.coords.accuracy || 0);
        setGpsLocation(`${lat}, ${lng} (±${acc}m)`);
        setGpsManualNotice(null);
        setGpsBusy(false);
      },
      () => {
        activateManualGpsFallback();
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 }
    );
  };

  const handleUploadPhoto = async (
    slot: 'doc' | 'photo2' | 'photo3',
    file: File | undefined
  ) => {
    if (!file) return;
    setUploadingPhotoKey(slot);
    setFeedback(null);
    try {
      const up = await uploadCompressedDocumentImage(file, {
        userId: user?.uid || 'office_dossier',
        folder: 'ids',
      });
      const img = up.url || up.dataUrl;
      if (slot === 'doc') setDocPhotoUrl(img);
      else if (slot === 'photo2') setPhoto2Url(img);
      else setPhoto3Url(img);
      onToast?.(`📸 Foto dokiman an konprese otomatikman a ${formatPhotoSizeKb(up.byteSize)} epi chaje.`);
    } catch (err) {
      setFeedback({
        type: 'err',
        text: handleSubmissionError(err, 'Erè pandan konpresyon foto a.'),
      });
    } finally {
      setUploadingPhotoKey(null);
    }
  };

  const handleSubmitDossier = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setFeedback(null);

    if (fullName.trim().length < 2) {
      setFeedback({ type: 'err', text: 'Tanpri antre non konplè kliyan an.' });
      return;
    }

    const targetCategory: OfficeDossierCategory = isFieldMode ? 'anket_teren' : 'kesye_biwo';
    setSubmitting(true);
    try {
      const saved = await runWithTrafficWaitingRoom(() =>
        createOfficeDossierBackup({
          dossierCategory: targetCategory,
          dossierNumber: dossierNumber.trim(),
          fullName: fullName.trim(),
          cinOrNif: cinOrNif.trim(),
          phone: phone.trim(),
          address: address.trim(),
          serviceOrLoanType: serviceOrLoanType.trim(),
          amountGoud: Number(amountGoud) || 0,
          gpsLocation: gpsLocation.trim() || undefined,
          fieldEvaluationSummary: fieldEvalSummary.trim() || undefined,
          documentPhotoUrl: docPhotoUrl,
          extraPhoto2Url: photo2Url || undefined,
          extraPhoto3Url: photo3Url || undefined,
          notes: notes.trim(),
          recordedByCode: staffCode,
          recordedByRole: staffRole,
          recordedByZone: staffZone,
        })
      );

      setDossierNumber('');
      setFullName('');
      setCinOrNif('');
      setPhone('');
      setAddress('');
      setAmountGoud('');
      setGpsLocation('');
      setFieldEvalSummary('');
      setNotes('');
      setDocPhotoUrl('');
      setPhoto2Url('');
      setPhoto3Url('');

      const msg = `✅ Dosye ${saved.dossierNumber} (${saved.fullName}) anrejistre nan Sistèm Biwo a!`;
      setFeedback({ type: 'ok', text: msg });
      onToast?.(msg);
    } catch (err) {
      setFeedback({
        type: 'err',
        text: handleSubmissionError(err, 'Erè pandan sovgad dosye a.'),
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteDossier = async (id: string) => {
    if (!isAdmin) return;
    setDeletingId(id);
    try {
      await deleteOfficeDossierBackup(id);
      setConfirmDeleteId(null);
      if (previewDossier?.id === id) setPreviewDossier(null);
      onToast?.('🗑️ Dosye achive a efase nèt nan Sistèm Biwo a.');
    } catch (err) {
      onToast?.(err instanceof Error ? err.message : 'Erè pandan efasman dosye a.');
    } finally {
      setDeletingId(null);
    }
  };

  const handleDownloadCsv = () => {
    if (scopedDossiers.length === 0) {
      onToast?.('Pa gen okenn dosye pou telechaje kounye a.');
      return;
    }
    exportOfficeDossiersToCsv(
      scopedDossiers,
      isFieldMode ? 'Fotres_Achiv_Anket_Teren' : 'Fotres_Achiv_Dosye_Biwo'
    );
    onToast?.(`📥 Kopi sekou Excel/CSV (${scopedDossiers.length} dosye) telechaje!`);
  };

  return (
    <section className="bg-white rounded-3xl border-2 border-[#0B2241]/15 p-5 sm:p-6 shadow-xs space-y-5 text-left no-print">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-100 pb-4 text-left">
        <div className="flex items-start gap-3 text-left">
          <div className="w-11 h-11 rounded-2xl bg-[#0B2241] text-[#FACC15] flex items-center justify-center shrink-0">
            <FileArchive className="w-5 h-5" />
          </div>
          <div className="space-y-1 text-left">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#137A4B] text-left">
              {isFieldMode
                ? 'Sovgad Sekirize Teren · Dosye Ankèt Sèlman'
                : isAdminMode
                  ? 'Direksyon Administrasyon · Tout Dosye Biwo & Teren'
                  : 'Sovgad Nwaj Biwo · Pwoteksyon Kontra Papye'}
            </p>
            <h2 className="text-base sm:text-xl font-extrabold text-[#0B2241] text-left">
              {isFieldMode
                ? `🗄️ Achiv & Sòvgad Dosye Ankèt Teren (${scopedDossiers.length})`
                : `🗄️ Achiv & Sòvgad Dosye Biwo (${scopedDossiers.length})`}
            </h2>
            <p className="text-xs text-slate-600 text-left">
              {isFieldMode
                ? 'Sove rapò ankèt teren pa w yo (foto kay, biznis, kliyan ak evalyasyon GPS) nan nwaj la pou okenn done pa janm pèdi.'
                : 'Anrejistre tout dosye papye kliyan yo nan Sistèm Biwo a (Non, CIN/NIF, Telefòn, Adrès, Montan ak Foto Kontra/ID) epi telechaje kopi sekou Excel/CSV nenpòt lè.'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleDownloadCsv}
          className="h-10 px-4 rounded-xl bg-[#137A4B] hover:bg-[#0f643d] text-white text-xs font-extrabold inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-4 h-4" />
          <span>📥 Telechaje Kopi Sekou (Excel/CSV)</span>
        </button>
      </div>

      {/* Add Physical Dossier Form (Kesye Biwo & Anketè Teren & Admin) */}
      <form
        onSubmit={(e) => void handleSubmitDossier(e)}
        className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5 space-y-4 text-left"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-extrabold text-[#0B2241] flex items-center gap-2 text-left">
            <ShieldCheck className="w-4 h-4 text-[#137A4B]" />
            <span>
              {isFieldMode
                ? 'Sove yon Nouvo Dosye Ankèt Teren nan Nwaj la'
                : 'Sove yon Dosye Papye Biwo nan Nwaj la'}
            </span>
          </h3>
          <span className="px-2.5 py-1 rounded-lg bg-[#0B2241] text-[#FACC15] text-[11px] font-mono font-extrabold">
            {staffCode} · {staffZone}
          </span>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 text-left">
          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1">
              Non Konplè Kliyan an *
            </label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Egz: Marie Rose Jean"
              className="w-full h-10 px-3 rounded-xl border border-slate-300 bg-white text-xs text-[#0B2241]"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1">
              CIN oswa NIF
            </label>
            <input
              type="text"
              value={cinOrNif}
              onChange={(e) => setCinOrNif(e.target.value)}
              placeholder="Egz: 003-456-789-0"
              className="w-full h-10 px-3 rounded-xl border border-slate-300 bg-white text-xs font-mono text-[#0B2241]"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1">
              Telefòn Kliyan an
            </label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+509 XXXX-XXXX"
              className="w-full h-10 px-3 rounded-xl border border-slate-300 bg-white text-xs text-[#0B2241]"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1">
              Nimewo Dosye Papye / FMK *
            </label>
            <input
              type="text"
              required
              value={dossierNumber}
              onChange={(e) => setDossierNumber(e.target.value)}
              placeholder="Egz: DOS-2026-045"
              className="w-full h-10 px-3 rounded-xl border border-slate-300 bg-white text-xs font-mono text-[#0B2241]"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1">
              Adrès Egzak Kliyan an
            </label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Delmas 24, Solino, katye..."
              className="w-full h-10 px-3 rounded-xl border border-slate-300 bg-white text-xs text-[#0B2241]"
            />
          </div>

          {!isFieldMode ? (
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Kalite Sèvis / Prè
                </label>
                <select
                  value={serviceOrLoanType}
                  onChange={(e) => setServiceOrLoanType(e.target.value)}
                  className="w-full h-10 px-2.5 rounded-xl border border-slate-300 bg-white text-xs font-bold text-[#0B2241]"
                >
                  <option value="Prè Biznis (Dosye Biwo)">Prè Biznis</option>
                  <option value="Prè Ide Biznis">Ide Biznis</option>
                  <option value="Kanè Sabotay">Kanè Sabotay</option>
                  <option value="Sòl Fòtres">Sòl Fòtres</option>
                  <option value="Epay Bloke">Epay Bloke</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Montan (Goud)
                </label>
                <input
                  type="number"
                  min={0}
                  value={amountGoud}
                  onChange={(e) => setAmountGoud(e.target.value)}
                  placeholder="Egz: 25000"
                  className="w-full h-10 px-3 rounded-xl border border-slate-300 bg-white text-xs font-bold text-[#0B2241]"
                />
              </div>
            </div>
          ) : (
            <div className="space-y-1.5 text-left">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="block text-[11px] font-bold text-slate-700">
                  Kowòdone GPS Teren
                </label>
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                    gpsLocation.trim() || address.trim() || staffZone || 'Delmas, Port-au-Prince, Haiti'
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
                  ref={gpsInputRef}
                  type="text"
                  value={gpsLocation}
                  onChange={(e) => setGpsLocation(e.target.value)}
                  placeholder="Lat, Lng oswa tape zòn ak pwen repè a"
                  className="flex-1 h-10 px-3 rounded-xl border border-slate-300 bg-white text-xs font-mono text-[#0B2241]"
                />
                <button
                  type="button"
                  onClick={handleCaptureGps}
                  disabled={gpsBusy}
                  className="h-10 px-3 rounded-xl bg-sky-700 hover:bg-sky-800 text-white text-xs font-bold inline-flex items-center gap-1 shrink-0"
                >
                  {gpsBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <MapPin className="w-3.5 h-3.5" />}
                  <span>GPS</span>
                </button>
              </div>
              {gpsManualNotice && (
                <p className="text-[11px] font-bold text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5 text-left">
                  📍 {gpsManualNotice}
                </p>
              )}
            </div>
          )}
        </div>

        {isFieldMode && (
          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1">
              Rezime Evalyasyon Teren (Biznis, Vwazinaj, Garanti)
            </label>
            <input
              type="text"
              value={fieldEvalSummary}
              onChange={(e) => setFieldEvalSummary(e.target.value)}
              placeholder="Egz: Kliyan vann nan mache Solino depi 4 an, estòk 35,000 G, 2 vwazen bay bon temwayaj..."
              className="w-full h-10 px-3 rounded-xl border border-slate-300 bg-white text-xs text-[#0B2241]"
            />
          </div>
        )}

        <div>
          <label className="block text-[11px] font-bold text-slate-700 mb-1">
            Nòt Siplemantè
          </label>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Nenpòt presizyon enpòtan sou dosye a..."
            className="w-full h-10 px-3 rounded-xl border border-slate-300 bg-white text-xs text-[#0B2241]"
          />
        </div>

        {/* Compressed Photo Upload(s) */}
        <div className="grid sm:grid-cols-3 gap-3 text-left">
          <div className="rounded-xl bg-white border border-slate-200 p-3 space-y-2">
            <p className="text-[11px] font-bold text-[#0B2241]">
              {isFieldMode ? 'Foto 1 : Fasad Kay Kliyan' : 'Foto Kontra / Pyès Idantite'}
            </p>
            <div className="flex flex-wrap gap-2">
              <label className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl bg-[#0B2241] text-[#FACC15] text-xs font-extrabold cursor-pointer">
                {uploadingPhotoKey === 'doc' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Camera className="w-3.5 h-3.5" />
                )}
                <span>Pran Foto</span>
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    void handleUploadPhoto('doc', f);
                  }}
                  className="hidden"
                />
              </label>
              <label className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border border-slate-300 bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>Chaje Fichye</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    void handleUploadPhoto('doc', f);
                  }}
                  className="hidden"
                />
              </label>
            </div>
            {docPhotoUrl && (
              <img
                src={docPhotoUrl}
                alt="Foto Dosye"
                className="h-20 w-32 rounded-lg border border-emerald-300 object-cover"
              />
            )}
          </div>

          {isFieldMode && (
            <>
              <div className="rounded-xl bg-white border border-slate-200 p-3 space-y-2">
                <p className="text-[11px] font-bold text-[#0B2241]">Foto 2 : Biznis / Machandiz</p>
                <label className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl bg-[#137A4B] text-white text-xs font-extrabold cursor-pointer">
                  {uploadingPhotoKey === 'photo2' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Camera className="w-3.5 h-3.5" />
                  )}
                  <span>Pran Foto Biznis</span>
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      e.target.value = '';
                      void handleUploadPhoto('photo2', f);
                    }}
                    className="hidden"
                  />
                </label>
                {photo2Url && (
                  <img
                    src={photo2Url}
                    alt="Foto Biznis"
                    className="h-20 w-32 rounded-lg border border-emerald-300 object-cover"
                  />
                )}
              </div>

              <div className="rounded-xl bg-white border border-slate-200 p-3 space-y-2">
                <p className="text-[11px] font-bold text-[#0B2241]">Foto 3 : Kliyan Devan Kay/Biznis</p>
                <label className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl bg-sky-700 text-white text-xs font-extrabold cursor-pointer">
                  {uploadingPhotoKey === 'photo3' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Camera className="w-3.5 h-3.5" />
                  )}
                  <span>Pran Foto Kliyan</span>
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      e.target.value = '';
                      void handleUploadPhoto('photo3', f);
                    }}
                    className="hidden"
                  />
                </label>
                {photo3Url && (
                  <img
                    src={photo3Url}
                    alt="Foto Kliyan"
                    className="h-20 w-32 rounded-lg border border-emerald-300 object-cover"
                  />
                )}
              </div>
            </>
          )}
        </div>

        {feedback && (
          <div
            className={`rounded-xl p-3 text-xs font-bold ${
              feedback.type === 'ok'
                ? 'bg-emerald-50 border border-emerald-200 text-[#137A4B]'
                : 'bg-red-50 border border-red-200 text-red-700'
            }`}
          >
            {feedback.text}
          </div>
        )}

        <button
          type="submit"
          disabled={submitting || isWaitingRoomActive || Boolean(uploadingPhotoKey)}
          className="h-11 px-5 rounded-xl bg-[#0B2241] hover:bg-[#13325b] disabled:opacity-60 text-[#FACC15] text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 cursor-pointer"
        >
          {submitting ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <CheckCircle2 className="w-4 h-4" />
          )}
          <span>
            {isWaitingRoomActive
              ? `⏳ Sal Datant: Tanpri tann ${cooldownSeconds} segonn...`
              : submitting
                ? 'Ap Anrejistre...'
                : '💾 Anrejistre Dosye a nan Sistèm Biwo a'}
          </span>
        </button>
      </form>

      {/* Filters & Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-left">
        <div className="flex flex-wrap gap-1.5">
          {isAdminMode &&
            (
              [
                { id: 'ALL', label: `Tout Dosye (${dossiers.length})` },
                {
                  id: 'kesye_biwo',
                  label: `💼 Kesye Biwo (${dossiers.filter((d) => d.dossierCategory === 'kesye_biwo').length})`,
                },
                {
                  id: 'anket_teren',
                  label: `📍 Anketè Teren (${dossiers.filter((d) => d.dossierCategory === 'anket_teren').length})`,
                },
              ] as const
            ).map((btn) => (
              <button
                key={btn.id}
                type="button"
                onClick={() => setCategoryFilter(btn.id)}
                className={`h-9 px-3 rounded-xl text-xs font-extrabold border ${
                  categoryFilter === btn.id
                    ? 'bg-[#0B2241] text-[#FACC15] border-[#0B2241]'
                    : 'bg-slate-50 text-slate-700 border-slate-200'
                }`}
              >
                {btn.label}
              </button>
            ))}
        </div>

        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Chèche pa non, N° dosye, CIN, telefòn..."
            className="w-full h-9 pl-9 pr-3 rounded-xl border border-slate-200 text-xs focus:border-[#0B2241] focus:outline-none"
          />
        </div>
      </div>

      {/* Saved Dossiers List */}
      {scopedDossiers.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-6 text-xs text-slate-600 text-left">
          Poko gen okenn dosye ki sovgade nan seksyon sa a pou moman an. Ranpli fòmilè ki anlè a pou w kreye premye sovgad la.
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 text-left">
          {scopedDossiers.map((dos) => (
            <div
              key={dos.id}
              className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-2.5 text-xs text-left flex flex-col justify-between"
            >
              <div className="space-y-1.5 text-left">
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <span className="px-2 py-0.5 rounded-md bg-[#0B2241] text-[#FACC15] font-mono text-[11px] font-extrabold">
                    {dos.dossierNumber}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold ${
                      dos.dossierCategory === 'anket_teren'
                        ? 'bg-sky-100 text-sky-800'
                        : 'bg-emerald-100 text-[#137A4B]'
                    }`}
                  >
                    {dos.dossierCategory === 'anket_teren' ? '📍 Anketè Teren' : '💼 Kesye Biwo'}
                  </span>
                </div>

                <p className="text-sm font-extrabold text-[#0B2241] text-left">{dos.fullName}</p>
                <p className="text-[11px] text-slate-600 tabular-nums text-left">
                  CIN/NIF: <strong>{dos.cinOrNif}</strong> · Tel: <strong>{dos.phone}</strong>
                </p>
                <p className="text-[11px] text-slate-600 text-left">
                  Adrès: <strong>{dos.address}</strong>
                </p>
                {dos.dossierCategory === 'kesye_biwo' && (
                  <p className="text-[11px] text-[#137A4B] font-extrabold tabular-nums text-left">
                    {dos.serviceOrLoanType} · {formatGoudDecimal(dos.amountGoud)} Goud
                  </p>
                )}
                {dos.gpsLocation && (
                  <p className="text-[11px] text-sky-800 font-mono text-left">
                    📍 GPS: {dos.gpsLocation}
                  </p>
                )}
                {dos.fieldEvaluationSummary && (
                  <p className="text-[11px] text-slate-700 bg-white rounded-lg p-2 border border-slate-200 text-left">
                    {dos.fieldEvaluationSummary}
                  </p>
                )}
                {dos.notes && (
                  <p className="text-[11px] text-slate-600 italic text-left">Nòt: {dos.notes}</p>
                )}
                <p className="text-[10px] text-slate-500 text-left">
                  Sovgade pa <strong>{dos.recordedByCode}</strong> ({dos.recordedByZone}) ·{' '}
                  {dos.dateLabel} a {dos.timeLabel}
                </p>
              </div>

              <div className="pt-2 border-t border-slate-200 flex flex-wrap items-center gap-2">
                {(dos.documentPhotoUrl || dos.extraPhoto2Url || dos.extraPhoto3Url) && (
                  <button
                    type="button"
                    onClick={() => setPreviewDossier(dos)}
                    className="h-8 px-3 rounded-lg bg-[#0B2241] text-[#FACC15] text-[11px] font-extrabold inline-flex items-center gap-1"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Gade Foto yo</span>
                  </button>
                )}

                {isAdmin &&
                  (confirmDeleteId === dos.id ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={deletingId === dos.id}
                        onClick={() => void handleDeleteDossier(dos.id)}
                        className="h-8 px-2.5 rounded-lg bg-red-600 text-white text-[11px] font-extrabold"
                      >
                        {deletingId === dos.id ? 'Ap efase...' : 'Konfime'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="h-8 px-2.5 rounded-lg border border-slate-300 bg-white text-[11px] font-bold text-slate-600"
                      >
                        Anile
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(dos.id)}
                      className="h-8 px-2.5 rounded-lg border border-red-200 bg-red-50 text-red-700 hover:bg-red-600 hover:text-white text-[11px] font-extrabold inline-flex items-center gap-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Efase</span>
                    </button>
                  ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Photo Preview Modal */}
      {previewDossier && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/75 flex items-center justify-center p-4"
          onClick={() => setPreviewDossier(null)}
        >
          <div
            className="bg-white rounded-3xl max-w-2xl w-full p-5 space-y-4 text-left max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div className="text-left">
                <p className="text-xs font-mono text-slate-500">{previewDossier.dossierNumber}</p>
                <h3 className="text-base font-extrabold text-[#0B2241]">
                  {previewDossier.fullName} — Foto Dokiman yo
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPreviewDossier(null)}
                className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              {previewDossier.documentPhotoUrl && (
                <div className="space-y-1">
                  <p className="text-xs font-bold text-slate-700">Foto Kontra / Pyès / Kay</p>
                  <img
                    src={previewDossier.documentPhotoUrl}
                    alt="Foto Dosye"
                    className="w-full rounded-xl border border-slate-200 object-contain max-h-72 bg-slate-50"
                  />
                </div>
              )}
              {previewDossier.extraPhoto2Url && (
                <div className="space-y-1">
                  <p className="text-xs font-bold text-slate-700">Foto 2 (Biznis / Siplemantè)</p>
                  <img
                    src={previewDossier.extraPhoto2Url}
                    alt="Foto 2"
                    className="w-full rounded-xl border border-slate-200 object-contain max-h-72 bg-slate-50"
                  />
                </div>
              )}
              {previewDossier.extraPhoto3Url && (
                <div className="space-y-1">
                  <p className="text-xs font-bold text-slate-700">Foto 3 (Kliyan an dirèk)</p>
                  <img
                    src={previewDossier.extraPhoto3Url}
                    alt="Foto 3"
                    className="w-full rounded-xl border border-slate-200 object-contain max-h-72 bg-slate-50"
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
