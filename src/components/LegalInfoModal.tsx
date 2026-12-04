import React from 'react';
import { FileText, Lock, MapPin, Phone, X } from 'lucide-react';
import { MONCASH_NUMBER, NATCASH_NUMBER, SUPPORT_GMAIL } from '../types/fotres';

export type LegalDocType = 'terms' | 'privacy';

interface LegalInfoModalProps {
  docType: LegalDocType | null;
  onClose: () => void;
}

export const LegalInfoModal: React.FC<LegalInfoModalProps> = ({ docType, onClose }) => {
  if (!docType) return null;

  const isTerms = docType === 'terms';

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="legal-modal-title"
        className="w-full max-w-2xl bg-white rounded-3xl border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[85vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 bg-[#137A4B] text-white flex items-center justify-between gap-3 text-left border-b-2 border-[#D4AF37]">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-white/15 text-[#FACC15] flex items-center justify-center shrink-0">
              {isTerms ? <FileText className="w-5 h-5" /> : <Lock className="w-5 h-5" />}
            </div>
            <div className="min-w-0 text-left">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#FACC15]">
                Fòtres Mikro Kredi S.A. · Dokiman Ofisyèl
              </p>
              <h2 id="legal-modal-title" className="text-base sm:text-lg font-extrabold leading-snug break-words">
                {isTerms
                  ? 'Kondisyon Jeneral Itilizasyon'
                  : 'Politik Konfidansyalite ak Pwoteksyon Done Kliyan'}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fèmen fenèt la"
            className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 sm:p-6 overflow-y-auto space-y-4 text-sm text-slate-800 leading-relaxed text-left">
          {isTerms ? (
            <>
              <section className="space-y-1.5 text-left">
                <h3 className="font-extrabold text-[#0B2241]">
                  1. Aksè nan Sèvis Fòtres Mikro Kredi S.A.
                </h3>
                <p>
                  Sit wèb ak aplikasyon Fòtres Mikro Kredi S.A. la fèt pou ede ti machann,
                  antreprenè ak fanmi Ayisyen jwenn aksè ak Demand Prè Biznis, Sòl Fòtres (Gratis
                  Pou Antre), Ti Kanè Sabotay, Epay Bloke 6 Mwa (1–12 mwa), Kat Debi &amp; QR,
                  Asirans Ti Machann, Tournoi du Savoir, Akademi Lajan ak Tablo Mache Jounalye.
                </p>
              </section>

              <section className="space-y-1.5 text-left">
                <h3 className="font-extrabold text-[#0B2241]">
                  2. Pèman Dirèk *202# &amp; Sekirite Anti-Fwòd
                </h3>
                <p>
                  Tout pèman sou sit la fèt sèlman dirèkteman ak *202# sou nimewo ofisyèl biwo a :{' '}
                  <strong>MonCash 44484688</strong> oswa <strong>Natcash 40342846</strong>. Okenn
                  ajan pa pran lajan kach nan men w pou pèman sou sit la. Chak kapti ekran resi ak ID
                  tranzaksyon verifye pa Sistèm Kontwòl Otomatik Biwo Fòtres Mikro Kredi a epi sove
                  nan Baz Achiv Biwo a. Moun ki voye fo kòd tranzaksyon oswa fo foto resi ap bloke
                  imedyatman.
                </p>
              </section>

              <section className="space-y-1.5 text-left">
                <h3 className="font-extrabold text-[#0B2241]">
                  3. Kondisyon Prè, Tès 20 Kesyon &amp; Kalkilatris 30%
                </h3>
                <p>
                  Tout demann prè gen yon frè enskripsyon 157.50 Goud (150 G + 5% Asirans Ti
                  Machann) epi yo mande yon pyès idantite valid (CIN, Lisans Kondwi oswa Paspò).
                  Kliyan an dwe koche 5 kondisyon obligatwa yo anvan l peye, epi pase Tès Evalyasyon
                  20 kesyon an (2 minit pa kesyon · 40 minit total) ak nòt minimòm{' '}
                  <strong>18/20 (90%)</strong> nan 48 èdtan. Sèl Direksyon Administrasyon an otorize
                  pou bay apwobasyon final prè a. To enterè a se 30% fiks (1 a 12 mwa), an Goud
                  oswa Dola Ayisyen (1 dola = 5 Goud).
                </p>
              </section>

              <section className="space-y-1.5 text-left">
                <h3 className="font-extrabold text-[#0B2241]">
                  4. Règ Sòl Fòtres (Gratis Pou Antre) &amp; Sistèm Jackpot Fòtres (3 Nivo)
                </h3>
                <p>
                  Sòl Fòtres gen 5 plan (100G → 11,400G, 150G → 17,100G, 250G → 28,500G, 500G →
                  57,000G, 1,000G → 114,000G) ak 15 plas pa gwoup, tiraj chak 8 jou ak 5% frè biwo.
                  Moun ki fè 2 jou reta oswa plis san peye ap siprime nan Sòl la epi mete sou Lis
                  Nwa. Nan Sistèm Jackpot Fòtres la, chak operasyon pèman kliyan yo valide ap fè
                  Kagnot Aktyèl Jackpot la monte pou 3 Nivo Pri :{' '}
                  <strong>JACKPOT MAX (10,000 Goud)</strong>,{' '}
                  <strong>JACKPOT SILVER (5,000 Goud)</strong> ak{' '}
                  <strong>JACKPOT BRONZE (2,000 Goud)</strong>.
                </p>
              </section>

              <section className="space-y-1.5 text-left">
                <h3 className="font-extrabold text-[#0B2241]">
                  5. Disiplin Peman, Orè Biwo &amp; Lis Nwa
                </h3>
                <p>
                  Nenpòt jou reta sou prè antrene yon penalite 50 Goud pa jou. Biwo Delmas 24 ak
                  Solino louvri Lendi rive Samdi (8:00 AM – 4:00 PM) epi yo Fèmen Dimanch.
                </p>
              </section>
            </>
          ) : (
            <>
              <section className="space-y-1.5 text-left">
                <h3 className="font-extrabold text-[#0B2241]">
                  1. Koleksyon Enfòmasyon Kliyan
                </h3>
                <p>
                  Fòtres Mikro Kredi S.A. kolekte sèlman enfòmasyon ki nesesè pou trete dosye prè,
                  Sòl Fòtres, kanè epay, kat debi, asirans solidarite oswa konkou ou yo : non
                  konplè, telefòn, adrès biznis, avalizè, ak foto pyès idantite / selfie verifikasyon.
                </p>
              </section>

              <section className="space-y-1.5 text-left">
                <h3 className="font-extrabold text-[#0B2241]">
                  2. Pwoteksyon ak Sekirite Done Ou Yo
                </h3>
                <p>
                  Tout done pèsonèl ak finansye ou yo pwoteje ak chifreman PBKDF2 SHA-256, règ aksè
                  strik ak dekoneksyon otomatik apre 15 minit inaktivite pou pwoteje vi prive w.
                </p>
              </section>

              <section className="space-y-1.5 text-left">
                <h3 className="font-extrabold text-[#0B2241]">
                  3. Itilizasyon Responsab ak Dwa Kliyan
                </h3>
                <p>
                  Nou pa janm vann ni pataje done pèsonèl ou ak okenn lòt antrepriz deyò san otorizasyon
                  ou, eksepte pou verifikasyon anti-fwòd ak sekirite operasyonal biwo nou yo.
                </p>
              </section>
            </>
          )}

          <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-1.5 text-xs text-left">
            <p className="font-extrabold text-[#0B2241] flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-[#137A4B] shrink-0" />
              <span>Adrès Ofisyèl : Delmas 24, Delmas 30 &amp; Solino, Pòtoprens, Ayiti</span>
            </p>
            <p className="font-bold text-slate-700 flex items-center gap-1.5 tabular-nums">
              <Phone className="w-3.5 h-3.5 text-[#137A4B] shrink-0" />
              <span>
                Telefòn : (509) 4448-4688 / (509) 4034-2846 · {SUPPORT_GMAIL}
              </span>
            </p>
            <p className="text-slate-600">
              MonCash Biwo : {MONCASH_NUMBER} · Natcash Biwo : {NATCASH_NUMBER}
            </p>
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-slate-100 bg-slate-50 flex justify-start">
          <button
            type="button"
            onClick={onClose}
            className="h-10 px-5 rounded-xl bg-[#137A4B] hover:bg-[#0f643d] text-white text-xs font-extrabold cursor-pointer"
          >
            Konprann &amp; Fèmen
          </button>
        </div>
      </div>
    </div>
  );
};
