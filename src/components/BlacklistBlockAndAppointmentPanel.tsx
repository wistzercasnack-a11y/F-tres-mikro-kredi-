import React, { useState } from 'react';
import {
  AlertOctagon,
  Calendar,
  CheckCircle2,
  Clock,
  Loader2,
  MapPin,
  Phone,
  ShieldAlert,
  UserCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { bookBlacklistAppointmentAtomic } from '../lib/blacklist';
import {
  formatGoudDecimal,
  getHaitiTimeInfo,
  type BlacklistAppointment,
} from '../types/fotres';

interface BlacklistBlockAndAppointmentPanelProps {
  blacklistEntryId?: string;
  debtAmountGoud?: number;
  reasonSummary?: string;
  defaultFullName?: string;
  defaultPhone?: string;
  defaultDossierOrCin?: string;
  existingAppointments?: BlacklistAppointment[];
  onAppointmentBooked?: (apt: BlacklistAppointment) => void;
  onRequestSignIn?: () => void;
}

const OFFICE_TIME_SLOTS = [
  '08:30 AM',
  '09:30 AM',
  '10:30 AM',
  '11:30 AM',
  '01:30 PM',
  '02:30 PM',
  '03:30 PM',
] as const;

export const BlacklistBlockAndAppointmentPanel: React.FC<
  BlacklistBlockAndAppointmentPanelProps
> = ({
  blacklistEntryId = '',
  debtAmountGoud = 0,
  reasonSummary = '',
  defaultFullName = '',
  defaultPhone = '',
  defaultDossierOrCin = '',
  existingAppointments = [],
  onAppointmentBooked,
  onRequestSignIn,
}) => {
  const { user, profile } = useAuth();
  const haitiToday = getHaitiTimeInfo().dateKey;

  const [formOpen, setFormOpen] = useState(false);
  const [fullName, setFullName] = useState(defaultFullName || profile?.displayName || '');
  const [phone, setPhone] = useState(defaultPhone || profile?.phone || '');
  const [dossierOrCin, setDossierOrCin] = useState(
    defaultDossierOrCin || profile?.clientCode || ''
  );
  const [appointmentDate, setAppointmentDate] = useState(haitiToday);
  const [appointmentTime, setAppointmentTime] = useState<string>(OFFICE_TIME_SLOTS[1]);
  const [preferredBranch, setPreferredBranch] = useState<'Biwo Delmas 24' | 'Biwo Solino'>(
    'Biwo Delmas 24'
  );
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmedApt, setConfirmedApt] = useState<BlacklistAppointment | null>(null);

  const handleBookAppointment = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!user || !user.emailVerified) {
      if (onRequestSignIn) onRequestSignIn();
      setError('Tanpri konekte ak kont verifye w anvan ou konfime randevou a.');
      return;
    }

    setSubmitting(true);
    try {
      const apt = await bookBlacklistAppointmentAtomic({
        userId: user.uid,
        blacklistEntryId,
        fullName,
        phone,
        dossierOrCin,
        appointmentDate,
        appointmentTime,
        preferredBranch,
        note,
      });
      setConfirmedApt(apt);
      setFormOpen(false);
      if (onAppointmentBooked) onAppointmentBooked(apt);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Erè pandan anrejistreman randevou a. Tanpri eseye ankò.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const activeAppointments = confirmedApt
    ? [confirmedApt, ...existingAppointments.filter((a) => a.id !== confirmedApt.id)]
    : existingAppointments;

  return (
    <div
      className="rounded-3xl border-2 border-red-400 bg-red-50/95 p-5 sm:p-6 shadow-sm space-y-4"
      role="alert"
    >
      <div className="flex items-start gap-3">
        <div className="w-11 h-11 rounded-2xl bg-red-600 text-white flex items-center justify-center shrink-0">
          <AlertOctagon className="w-6 h-6" />
        </div>
        <div className="space-y-1.5 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full bg-red-600 text-white text-[11px] font-extrabold uppercase tracking-wider">
              🔴 KONT BLOKE SOU LIS NWA (BLACKLIST)
            </span>
            {debtAmountGoud > 0 && (
              <span className="px-2.5 py-0.5 rounded-full bg-white border border-red-300 text-red-800 text-[11px] font-extrabold tabular-nums">
                Dèt pou regilarize: {formatGoudDecimal(debtAmountGoud)} Goud
              </span>
            )}
          </div>

          <h3 className="text-base sm:text-lg font-extrabold text-red-950">
            Kont Ou Bloke sou Lis Nwa Fòtres Mikro Kredi a
          </h3>

          <p className="text-xs sm:text-sm text-red-900 leading-relaxed font-medium">
            Kont ou bloke sou <strong>Lis Nwa a</strong> akoz yon prè ki poko peye oswa reta grav,
            kidonk <strong>ou pa elijib pou soumèt okenn nouvo demann prè pou moman an</strong>.
          </p>

          {reasonSummary && (
            <p className="text-xs text-red-800 bg-white/80 border border-red-200 rounded-xl px-3 py-2">
              <strong>Rezon anrejistre :</strong> {reasonSummary}
            </p>
          )}
        </div>
      </div>

      {/* Confirmed Appointment Display */}
      {activeAppointments.length > 0 && (
        <div className="space-y-2">
          {activeAppointments.slice(0, 2).map((apt) => (
            <div
              key={apt.id}
              className="rounded-2xl border border-emerald-300 bg-emerald-50 p-4 text-xs text-emerald-950 space-y-1"
            >
              <p className="font-extrabold text-sm text-[#137A4B] flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>✅ Randevou Regilarizasyon w lan Konfime ({apt.status})</span>
              </p>
              <p>
                <strong>{apt.fullName}</strong> · Dosye/CIN: <strong>{apt.dossierOrCin}</strong> ·
                Tel: {apt.phone}
              </p>
              <p className="font-bold text-[#0B2241]">
                📅 Dat: {apt.appointmentDate} · ⏰ Lè: {apt.appointmentTime} · 📍 {apt.preferredBranch}
              </p>
              <p className="text-[11px] text-emerald-800">
                Yon ajan Fòtres ap resevwa w nan biwo a nan lè w chwazi a pou montre w kijan pou w
                regilarize sitiyasyon w epi rekòmanse fè demand prè touswit ou fin peye dèt la.
              </p>
            </div>
          ))}
        </div>
      )}

      {/* CTA Button to open Appointment Form */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <p className="text-xs text-red-900 font-semibold flex items-center gap-1.5">
          <UserCheck className="w-4 h-4 text-[#0B2241] shrink-0" />
          <span>Ou vle soti nan Lis Nwa a? Vin regilarize dèt ou nan biwo a!</span>
        </p>
        <button
          type="button"
          onClick={() => setFormOpen((prev) => !prev)}
          className="h-10 px-4 rounded-xl bg-[#0B2241] hover:bg-[#14335d] text-[#FACC15] text-xs font-extrabold flex items-center gap-2 shadow-xs transition-colors"
        >
          <Calendar className="w-4 h-4 shrink-0" />
          <span>
            {formOpen
              ? 'Fèmen Fòmilè Randevou a'
              : '📅 Pran Randevou nan Biwo a pou Regilarize Sitiyasyon w'}
          </span>
        </button>
      </div>

      {/* Appointment Booking Form */}
      {formOpen && (
        <form
          onSubmit={(e) => void handleBookAppointment(e)}
          className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 space-y-4"
        >
          <div className="flex items-center gap-2 border-b border-slate-100 pb-2.5">
            <ShieldAlert className="w-4 h-4 text-[#0B2241]" />
            <h4 className="text-sm font-extrabold text-[#0B2241]">
              Fòmilè Randevou Regilarizasyon nan Biwo Fòtres Mikro Kredi
            </h4>
          </div>

          <div className="grid sm:grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block font-bold text-[#0B2241] mb-1">
                Non Konplè <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Ex: Jean-Baptiste Marie"
                className="w-full h-10 px-3 rounded-xl border border-slate-200 focus:border-[#0B2241] focus:outline-none"
              />
            </div>

            <div>
              <label className="block font-bold text-[#0B2241] mb-1">
                Nimewo Telefòn <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <Phone className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+509 4XXX-XXXX"
                  className="w-full h-10 pl-8 pr-3 rounded-xl border border-slate-200 focus:border-[#0B2241] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block font-bold text-[#0B2241] mb-1">
                Nimewo Dosye oswa CIN/NIF <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                value={dossierOrCin}
                onChange={(e) => setDossierOrCin(e.target.value)}
                placeholder="CIN oswa kòd FMK-... / loan_..."
                className="w-full h-10 px-3 rounded-xl border border-slate-200 focus:border-[#0B2241] focus:outline-none"
              />
            </div>

            <div>
              <label className="block font-bold text-[#0B2241] mb-1">
                Biwo w ap pase a <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <MapPin className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <select
                  value={preferredBranch}
                  onChange={(e) =>
                    setPreferredBranch(e.target.value as 'Biwo Delmas 24' | 'Biwo Solino')
                  }
                  className="w-full h-10 pl-8 pr-3 rounded-xl border border-slate-200 bg-white focus:border-[#0B2241] focus:outline-none"
                >
                  <option value="Biwo Delmas 24">Biwo Delmas 24</option>
                  <option value="Biwo Solino">Biwo Solino</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block font-bold text-[#0B2241] mb-1">
                Dat Randevou <span className="text-red-500">*</span>
              </label>
              <input
                type="date"
                required
                min={haitiToday}
                value={appointmentDate}
                onChange={(e) => setAppointmentDate(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 focus:border-[#0B2241] focus:outline-none"
              />
            </div>

            <div>
              <label className="block font-bold text-[#0B2241] mb-1">
                Lè Randevou <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <Clock className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <select
                  value={appointmentTime}
                  onChange={(e) => setAppointmentTime(e.target.value)}
                  className="w-full h-10 pl-8 pr-3 rounded-xl border border-slate-200 bg-white focus:border-[#0B2241] focus:outline-none"
                >
                  {OFFICE_TIME_SLOTS.map((slot) => (
                    <option key={slot} value={slot}>
                      {slot}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div className="text-xs">
            <label className="block font-bold text-[#0B2241] mb-1">
              Nòt oswa plan peman ou vle pwopoze ajan an (Opsyonèl)
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Ex: Mwen pare pou m peye mwatye dèt la vandredi epi fini rès la..."
              className="w-full h-10 px-3 rounded-xl border border-slate-200 focus:border-[#0B2241] focus:outline-none"
            />
          </div>

          {error && (
            <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-xs font-bold text-red-700">
              {error}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="h-10 px-4 rounded-xl border border-slate-200 text-slate-700 text-xs font-bold"
            >
              Anile
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="h-10 px-5 rounded-xl bg-[#137A4B] hover:bg-[#0f643d] text-white text-xs font-extrabold inline-flex items-center gap-2 disabled:opacity-60"
            >
              {submitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <CheckCircle2 className="w-4 h-4" />
              )}
              <span>{submitting ? 'Ap konfime...' : 'Konfime Randevou Mwen nan Biwo a'}</span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
};
