import React, { useState } from 'react';
import { ChevronDown, HelpCircle } from 'lucide-react';

interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

const FAQ_ITEMS: FaqItem[] = [
  {
    id: 'faq_pre',
    question:
      '1. Kijan pou w fè yon demann Prè Biznis Fleksib (5,000 G – 50,000 G+) epi pase Tès Evalyasyon 18/20 (90%) la ?',
    answer:
      'Ale nan bouton « Demand Prè » a, chwazi montan prè w la ak dire ranbousman an (1 a 12 mwa ak to 30% fiks), ranpli enfòmasyon biznis ou ak pyès idantite valid ou (CIN, Lisans Kondwi oswa Paspò + foto selfie), epi peye frè enskripsyon 157.50 Goud la (150 G + 5% Asirans Ti Machann). Touswit apre w soumèt dosye a, ou gen 48 èdtan pou w pase Tès Evalyasyon 20 kesyon aleyatwa a (2 minit pa kesyon — 40 minit total). Si w fè 18/20 (90%) oswa plis, dosye w la ale dirèkteman nan Sipèvizyon Anketè Teren ak Administrasyon pou fikse dat ak lè w ap vin pran kòb la nan biwo a; si w fè mwens pase 18/20 (90%), demann lan anile epi kont lan bloke pou 15 jou.',
  },
  {
    id: 'faq_epay',
    question:
      '2. Kijan Ti Kanè Sabotay (30–180+ jou) ak Epay Bloke (1–12 mwa) fonksyone ?',
    answer:
      'Ti Kanè Sabotay pèmèt ou chwazi konbyen lajan w vle mete sou kote chak jou (egzanp 25 G, 50 G, 100 G oswa 150 G) ak dire lib ou (30 a 180+ jou), tout pandan l senkronize an tan reyèl ak biwo a ak resi dijital verifye. Epay Bloke a fèt dirèkteman nan biwo Delmas 24 oswa Solino pou yon dire 1 a 12 mwa : lajan w rete bloke an sekirite epi l rapòte w 10% enterè anyèl lè kontra a fini.',
  },
  {
    id: 'faq_kat_fidelite',
    question:
      '3. Kijan Kat Debi & QR (PIN 4 chif) ak Pwogram Fidelite (Prim 5,000 Goud) mache ?',
    answer:
      'Pou w aktive Kat Debi Fòtres ou ak Kòd QR pèsonèl ou, fòk ou fè yon premye depo minimòm 500.00 Goud nan biwo a epi chwazi PIN 4 chif ou. Apre sa ou ka retire kach nan biwo Delmas 24 / Solino oswa peye nan boutik patnè Fòtres yo. Avèk Pwogram Fidelite a, chak prè peye alè, chak Kanè oswa Epay Bloke fini, ak chak 7 demand enskripsyon akimile fè w ranmase pwen jiskaske w rive nan 30 pwen pou w touche Prim 5,000 Goud la.',
  },
  {
    id: 'faq_ide_asirans',
    question:
      '4. Kisa Pwogram « Ide Biznis » ak « Asirans Ti Machann » (Fon Solidarite) ye ?',
    answer:
      'Pwogram « Ide Biznis » la akonpaye moun ki gen yon bon pwojè komès oswa atizana nan tèt yo men ki bezwen kapital pou yo demarre : yon anketè teren vizite lokal la nan 15 jou pou etidye dosye a. « Asirans Ti Machann » lan se yon Fon Solidarite (ki finanse ak 5% sou enskripsyon 157.50 G la ak 2% sou chak vèsman) pou pwoteje manm yo lè gen gwo enprevi (lanmò nan fanmi, vòl nan biznis, maladi grav, oswa lekòl timoun) atravè yon poz sou prè a oswa yon èd dirèk nan biwo a.',
  },
  {
    id: 'faq_tournoi_akademi',
    question:
      '5. Kijan pou w patisipe nan « Tournoi du Savoir » (500 G, 400 plas) ak sèvi ak Akademi Lajan / Tablo Mache ?',
    answer:
      '« Tournoi du Savoir » la ouvè pou jèn 12 a 20 an (500 Goud enskripsyon, 400 plas limite) kote ganyan yo ka ranpòte Laptop, iPhone 16, Smart TV, oswa 5,000 Goud kado plis +1 Pwen Fidelite. Sou sit la tou, « Akademi Jesyon Lajan & Kredi » a disponib gratis pou tout kliyan aprann metòd 3 Bwat la, fè egzèsis Bezwen vs Anvi, ak kalkile kapasite ranbousman yo; pandan « Tablo Mache Jounalye » a montre to dola jounen an, machandiz ki pi byen vann, ak Konsèy Bòs la.',
  },
  {
    id: 'faq_reta_ore',
    question:
      '6. Ki règ ki genyen sou reta nan peman (penalite 50 Goud pa jou), Lis Nwa a, ak lè biwo a ouvri (Lendi a Samdi — Fèmen Dimanch) ?',
    answer:
      'Tout vèsman prè dwe fèt alè selon kalandriye kontra w la. Chak jou reta antrene yon penalite 50 Goud pa jou, epi si reta a pwolonje san antant, kont lan ale sou Lis Nwa (Blacklist) Fòtres la kote okenn nouvo demann prè p ap ka pase jiskaske kliyan an pran randevou nan biwo a pou regilarize dèt li. Biwo nou yo nan Delmas 24 ak Solino ouvè Lendi rive Samdi (8:00 AM – 4:00 PM) epi yo Fèmen Dimanch, pandan Asistan Dijital la disponib 24/24 sou sit wèb la.',
  },
];

export const FaqSection: React.FC = () => {
  const [openId, setOpenId] = useState<string | null>(FAQ_ITEMS[0].id);

  return (
    <section
      id="kesyon-souvan-faq"
      aria-label="Kesyon yo Poze Souvan (FAQ)"
      className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-5"
    >
      <div className="flex items-start gap-3 border-b border-slate-100 pb-4">
        <div className="w-11 h-11 rounded-2xl bg-[#0B2241] text-[#FACC15] flex items-center justify-center shrink-0">
          <HelpCircle className="w-5 h-5" />
        </div>
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-[#137A4B]">
            Repons Klè &amp; Transparan · Enfòmasyon Ofisyèl
          </p>
          <h2 className="text-xl sm:text-2xl font-extrabold text-[#0B2241] leading-tight">
            Kesyon yo Poze Souvan (FAQ)
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
            Peze nenpòt kesyon anba a pou w ouvri repons lan touswit.
          </p>
        </div>
      </div>

      <div className="divide-y divide-slate-200 border border-slate-200 rounded-2xl overflow-hidden">
        {FAQ_ITEMS.map((item) => {
          const isOpen = openId === item.id;
          return (
            <div key={item.id} className="bg-white">
              <button
                type="button"
                aria-expanded={isOpen}
                aria-controls={`panel-${item.id}`}
                onClick={() => setOpenId((prev) => (prev === item.id ? null : item.id))}
                className="w-full px-4 sm:px-5 py-4 text-left flex items-center justify-between gap-3 hover:bg-slate-50 transition-colors cursor-pointer"
              >
                <span className="text-xs sm:text-sm font-extrabold text-[#0B2241] leading-snug">
                  {item.question}
                </span>
                <ChevronDown
                  className={`w-4 h-4 text-[#137A4B] shrink-0 transition-transform duration-200 ${
                    isOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {isOpen && (
                <div
                  id={`panel-${item.id}`}
                  className="px-4 sm:px-5 pb-4 pt-1 text-xs sm:text-sm text-slate-700 leading-relaxed bg-slate-50/60 border-t border-slate-100"
                >
                  {item.answer}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
};
