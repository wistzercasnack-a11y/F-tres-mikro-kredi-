export type AppTab =
  | 'akey'
  | 'sevis'
  | 'gwoup'
  | 'kalkil'
  | 'demand'
  | 'bous'
  | 'kesye'
  | 'admin'
  | 'guichet';

export type ServiceKey =
  | 'pre_biznis'
  | 'sol_fotres'
  | 'ide_biznis'
  | 'kanne_sabotay'
  | 'kat_debi'
  | 'epay_bloke'
  | 'fidelite'
  | 'tournoi'
  | 'asirans'
  | 'akademi'
  | 'tablo_mache'
  | 'biwo_sipo';

export const ADMIN_EMAIL = 'casnackwistzer7@gmail.com';
export const ADMIN_EMAILS = ['casnackwistzer7@gmail.com'] as const;
export const SUPPORT_GMAIL = 'fotresmikrokredi@gmail.com';

export function isAdminEmail(email?: string | null): boolean {
  const clean = (email || '').trim().toLowerCase();
  if (!clean) return false;
  return ADMIN_EMAILS.some((e) => e.toLowerCase() === clean);
}

export const OFFICIAL_LOGO = '/assets/aistudio/file_000000007b9081f59ef5ea257fc3e6e0_09f682ef.webp';
export const INSURANCE_LOGO = '/assets/aistudio/file_00000000badc81f6ab92ac0ca9d89416_07c5fa05.webp';
export const TOURNAMENT_LOGO = '/assets/aistudio/file_00000000851c81f68f89ad8b55632d78_c1844a61.webp';
export const BUSINESS_IDEA_LOGO = '/assets/aistudio/file_00000000fd6081f491ce14f8d86fbbb9_4b863b43.webp';
export const MONCASH_NUMBER = '+509 4448-4688';
export const NATCASH_NUMBER = '+509 4034-2846';
export const REGISTRATION_BASE_FEE = 150;
export const REGISTRATION_INSURANCE_FEE = 7.5;
export const REGISTRATION_TOTAL_FEE = 157.5;
export const REPAYMENT_INSURANCE_RATE = 0.02;

export const FIXED_LOAN_AMOUNT = 25000;
export const FIXED_LOAN_DOLLARS = 5000;
export const FIXED_LOAN_INTEREST = 7500;
export const FIXED_LOAN_TOTAL = 32500;
export const FIXED_LOAN_INSURANCE_2PCT = 650;
export const LOAN_INTEREST_RATE = 0.3;

export const LOAN_MIN_AMOUNT = 5000;
export const LOAN_MAX_AMOUNT = 50000000;
export const LOAN_QUICK_PRESETS = [
  10000,
  25000,
  50000,
  100000,
  500000,
  1000000,
] as const;

export const ADMIN_GUICHET_PREVIEW_CODE = 'DIREKSYON-01';
export const AGENT_MONTHLY_SALARY_GOUD = 7500;
export const AGENT_MONTHLY_SALARY_DOLLARS = 1500;

export const ZONES = [
  'Delmas 24',
  'Solino',
  'Delmas 30',
  'Delmas 32',
  'Delmas 33',
  'Caradeux',
  'Silo',
  'Gérald Bataille',
  'Pétion-Ville',
  'Puits Blain',
  'Lòt Zòn nan Pòtoprens',
] as const;

export type ZoneOption = (typeof ZONES)[number];

export interface ShowcaseSlide {
  id: string;
  location: string;
  title: string;
  description: string;
  category: string;
  typicalLoan: string;
  image: string;
  aspectRatio?: '3:4' | '4:3';
}

export const FINANCIAL_EDUCATION_VIDEO_URL = '/api/video-edikasyon.mp4';
export const VERTICAL_PRESENTATION_VIDEO_URL = '/api/video-vertical.mp4';

export const SHOWCASE_BUSINESSES: ShowcaseSlide[] = [
  {
    id: 'solino_office',
    location: 'Biwo Solino (Kafou Prensipal)',
    title: 'Sikisal Ofisyèl Fòtres Mikro Kredi nan Solino',
    description:
      'Biwo nou an nan Solino ouvè Lendi rive Samdi pou resevwa tout kliyan, akèy pèsonalize, enskripsyon ak sèvis rapid san traka.',
    category: 'Biwo Ofisyèl · Solino',
    typicalLoan: 'Prè: 5,000 – 50,000,000 G · Sèvis Dirèk',
    image: '/src/assets/images/fotres_solino_office_1795404477585.webp',
    aspectRatio: '4:3',
  },
  {
    id: 'solino_guichet',
    location: 'Gichè Ajan · Solino',
    title: 'Akèy & Deblòkman Prè an Pèsòn nan Gichè Solino',
    description:
      'Ajan nou yo nan Solino akonpaye w etap pa etap ak resi dijital verifye, egzamen rapid ak transparans 100%.',
    category: 'Gichè & Konsèy · Solino',
    typicalLoan: 'Enskripsyon: 157.50 G · Tès 10 Kesyon',
    image: '/src/assets/images/fotres_solino_guichet_1795404477806.webp',
    aspectRatio: '4:3',
  },
  {
    id: 'slide_jou_ak_le_ajans',
    location: 'Delmas 24 & Solino',
    title: 'Jou Ak Lè Ajans Yo Louvri (Lendi – Vandredi)',
    description:
      'Biwo nou yo resevwa w Lendi rive Vandredi soti 8:30 AM rive 4:00 PM pou tout demand prè, epay ak sèvis kat debi.',
    category: 'Orè Biwo Ofisyèl',
    typicalLoan: '8:30 AM – 4:00 PM · +509 4448-4688',
    image: '/src/assets/images/fotres_jou_ak_le_ajans_1795730211451.webp',
    aspectRatio: '3:4',
  },
  {
    id: 'slide_eneji_soley_lanp',
    location: 'Delmas & Solino',
    title: 'Kredi Enèji Solèy — Yon Kredi Rapid Pou Klere Lavi w',
    description:
      'Finansman rapid pou enstale pano solè, batri ak sistèm enèji pwòp lakay ou oswa nan biznis ou.',
    category: 'Enèji Solè',
    typicalLoan: 'Tel: +509 4448-4688 · To 30% Fiks',
    image: '/src/assets/images/fotres_eneji_soley_lanp_1795730212609.webp',
    aspectRatio: '3:4',
  },
  {
    id: 'slide_lis_kredi_yo',
    location: 'Tout Zòn Yo',
    title: 'Lis Kredi FÒTRES yo — Solisyon Rapid Pou Biznis Ou',
    description:
      'Kredi Tradisyonèl, Gwo Prè, Kredi Gwosis, Kredi RantreLekòl, Kredi Enèji Solè, Kredi Agrikòl, Boukinis, Opòtinite ak Kredi Mag.',
    category: 'Gam Kredi Konplè',
    typicalLoan: 'Komès · Pwodiksyon · Sèvis',
    image: '/src/assets/images/fotres_lis_kredi_yo_1795730216016.webp',
    aspectRatio: '3:4',
  },
  {
    id: 'slide_saut_deau',
    location: 'Ayiti · Saut d’Eau',
    title: 'Saut d’Eau — Solisyon Pou Yon Demen Pi Bèl',
    description:
      'Fòtres Mikro Kredi kanpe bò kote kominote yo toupatou nan peyi a avèk sèvis pwòch e transparan.',
    category: 'Patrimwàn & Kominote',
    typicalLoan: 'Tel: +509 4448-4688',
    image: '/src/assets/images/fotres_saut_deau_1795730215164.webp',
    aspectRatio: '3:4',
  },
  {
    id: 'slide_jounen_koperativ',
    location: '4 Jiyè 2026',
    title: 'Jounen Entènasyonal Koperativ Yo — 4 Jiyè 2026',
    description:
      'Tèm : « Les coopératives pour un monde en paix ». Ansanm nou pi fò pou konstwi pwogrè ekonomik.',
    category: 'Solidarite & Koperasyon',
    typicalLoan: 'Solisyon Pou Yon Demen Pi Bèl',
    image: '/src/assets/images/fotres_jounen_koperativ_1795730215762.webp',
    aspectRatio: '3:4',
  },
  {
    id: 'slide_edikasyon_ayiti',
    location: 'Edikasyon & Lavni',
    title: 'Investir Dans L’Éducation — Angajman Fòtres Pou Ayiti',
    description:
      'Envesti nan edikasyon timoun yo se youn nan pi gwo angajman Fòtres Mikro Kredi pou yon demen miyò.',
    category: 'Edikasyon & Fanmi',
    typicalLoan: 'Kredi Rantre Lekòl · Tel: +509 4034-2846',
    image: '/src/assets/images/fotres_edikasyon_ayiti_1795760974103.webp',
    aspectRatio: '3:4',
  },
  {
    id: 'slide_ewo_vetye',
    location: '18 Novanm 1803',
    title: 'Nos Héros de Vertières — 18 Novembre 1803',
    description:
      'Onè ak memwa pou Ewo Vètyè yo ki te batay pou libète ak diyite pèp Ayisyen an.',
    category: 'Istwa & Fyète Nasyonal',
    typicalLoan: 'Fòtres Mikro Kredi S.A.',
    image: '/src/assets/images/fotres_ewo_vetye_1795760973827.webp',
    aspectRatio: '3:4',
  },
  {
    id: 'slide_zafe_pam',
    location: 'Kliyan Fòtres',
    title: 'FÒTRES se Zafè Pam — Kisa w ap Tann Pou Vin Kliyan l ?',
    description:
      'Vin jwenn fanmi Fòtres Mikro Kredi jodi a pou jwenn prè rapid, Ti Kanè Sabotay ak Kat Debi pa w.',
    category: 'Enskripsyon Kliyan',
    typicalLoan: 'Enskripsyon: 157.50 G · Tel: +509 4034-2846',
    image: '/src/assets/images/fotres_zafe_pam_1795760974749.webp',
    aspectRatio: '3:4',
  },
  {
    id: 'slide_kredi_biznis_biwo',
    location: 'Delmas 24 & Solino',
    title: 'W ap Chèche Kredi Pou Kore Ti Biznis Ou Genyen an ?',
    description:
      'Fòtres Mikro Kredi se kredi pa w la — Solisyon rapid pou devlopman biznis ou ak to 30% fiks.',
    category: 'Prè Biznis Rapid',
    typicalLoan: '5,000 – 50,000,000 G · Tel: +509 4034-2846',
    image: '/src/assets/images/fotres_kredi_biznis_biwo_1795760976814.webp',
    aspectRatio: '3:4',
  },
  {
    id: 'slide_sikisal_louvri',
    location: 'Delmas 24 · Delmas 30 · Solino',
    title: 'Ki Sikisal Ki Louvri ? — Biwo Ofisyèl Fòtres Yo',
    description:
      'Biwo nou yo nan Delmas 24, Delmas 30 ak Solino ouvè Lendi rive Samdi 8:30 AM – 4:00 PM. Rele nou nan +509 4034-2846.',
    category: 'Sikisal & Lokalizasyon',
    typicalLoan: 'Numéro Dirèk: +509 4034-2846',
    image: '/src/assets/images/fotres_sikisal_louvri_1795760977341.webp',
    aspectRatio: '3:4',
  },
];

export const OFFICIAL_POSTERS: ShowcaseSlide[] = [
  {
    id: 'poster_flyer_ofisyel_2026',
    location: 'Delmas 24 & Solino',
    title: 'FÒTRÈS MIKWO KREDI — Flyer Ofisyèl Sèvis Yo',
    description:
      'Patnè Finansye Ti Machann ak Antreprenè yo · Prè Rapid, Epay Bloke (Kanè Sabotay), Asirans Ti Machann, Kat Debi ak Asistans Dijital 24/24.',
    category: 'Flyer Pwomosyonèl Ofisyèl',
    typicalLoan: 'Tel: (509) 4448-4688 / (509) 4034-2846',
    image: '/src/assets/images/fotres_flyer_pwomosyonel_1795853772022.webp',
    aspectRatio: '3:4',
  },
  {
    id: 'poster_sevis_finansye',
    location: 'Delmas 24 & Solino',
    title: 'Tout Sèvis Finansye Fòtres Yo Nan Menm Adrès la',
    description:
      'Kont Epay, Depo a Tèm, Kredi Komès & Pwodiksyon, Ekipman Solè ak sèvis finansye konplè anba yon sèl do.',
    category: 'Afich Sèvis Ofisyèl',
    typicalLoan: 'Tel: +509 4448-4688 / +509 4034-2846',
    image: '/src/assets/images/fotres_sevis_finansye_1795675906528.webp',
    aspectRatio: '3:4',
  },
  {
    id: 'poster_lis_sevis',
    location: 'Delmas 24 & Solino',
    title: 'Lis Sèvis Finansye Fòtres Mikro Kredi Yo',
    description:
      'Kont epay, epay bloke, kredi pou aktivite komès, ekipman solè ak sèvis akonpayman pou ti machann.',
    category: 'Sèvis Finansye',
    typicalLoan: 'Enfòmasyon: +509 4448-4688',
    image: '/src/assets/images/fotres_lis_sevis_1795675913429.webp',
    aspectRatio: '3:4',
  },
  {
    id: 'poster_kredi_lekol',
    location: 'Tout Zòn Yo',
    title: 'Kredi Rantre Lekòl Ak Inivèsite',
    description:
      'Pou kouvri depans w ap fè pou voye pitit ou lekòl oubyen nan inivèsite ak kè poze.',
    category: 'Edikasyon & Fanmi',
    typicalLoan: 'To 30% Fiks · Plan 1–12 Mwa',
    image: '/src/assets/images/fotres_kredi_lekol_clean_1795675986840.webp',
    aspectRatio: '3:4',
  },
  {
    id: 'poster_rantre_lekol',
    location: 'Delmas 24 & Solino',
    title: 'Rantre Lekòl Avèk Kè Poze!',
    description:
      'Finanse ekolaj pitit ou yo avèk Kredi Rantre Lekòl Fòtres Mikro Kredi rapid e san traka.',
    category: 'Kredi Rantre Lekòl',
    typicalLoan: 'Tel: +509 4448-4688 / +509 4034-2846',
    image: '/src/assets/images/fotres_rantre_lekol_1795675909223.webp',
    aspectRatio: '3:4',
  },
  {
    id: 'poster_eneji_soley',
    location: 'Delmas & Solino',
    title: 'Kredi Enèji Solèy — Yon Kredi Rapid Pou Klere Lavi w',
    description:
      'Finansman pou achte pano solè, batri ak envètè pou kay ou oswa biznis ou toujou gen kouran.',
    category: 'Enèji Solè & Ekipman',
    typicalLoan: 'Kredi Ekipman Solè · To 30% Fiks',
    image: '/src/assets/images/fotres_eneji_soley_1795675910765.webp',
    aspectRatio: '4:3',
  },
  {
    id: 'poster_jounen_epay',
    location: 'Kominote Fòtres',
    title: 'Jounen Mondyal Epay — 31 Oktòb',
    description:
      'Sere ti kòb ou chak jou nan Ti Kanè Sabotay oswa Epay Bloke 10% pou prepare lavni w.',
    category: 'Epay & Rezèv',
    typicalLoan: 'Ti Kanè Sabotay · Epay Bloke 10%',
    image: '/src/assets/images/fotres_jounen_epay_1795675912459.webp',
    aspectRatio: '3:4',
  },
  {
    id: 'poster_antrepreneriya_fanm',
    location: 'Mache & Katye Yo',
    title: 'Jounen Mondyal Antreprenarya Fanm — 19 Novanm',
    description:
      'Fòtres Mikro Kredi kanpe bò kote tout fanm vanyan ak madan sara k ap fè komès an Ayiti.',
    category: 'Fanm Antreprenè',
    typicalLoan: 'Prè Biznis · Asirans Ti Machann',
    image: '/src/assets/images/fotres_antrepreneriya_fanm_1795675914345.webp',
    aspectRatio: '3:4',
  },
  {
    id: 'poster_kilti_kreyol',
    location: 'Ayiti Cheri',
    title: 'Jounen Entènasyonal Lang Ak Kilti Kreyòl — 28 Oktòb',
    description:
      'Sèvis 100% an Kreyòl Ayisyen pou chak komèsan ak chak fanmi santi yo lakay yo nan Fòtres.',
    category: 'Kilti & Idantite',
    typicalLoan: 'Sèvis 100% Kreyòl Ayisyen',
    image: '/src/assets/images/fotres_kilti_kreyol_1795675911831.webp',
    aspectRatio: '3:4',
  },
  {
    id: 'poster_batay_vetye',
    location: 'Ayiti · 18 Novanm',
    title: 'Batay Vètyè — 18 Novanm 1803 · 223 An',
    description:
      'Onè ak respè pou zansèt nou yo. Ansanm n ap kontinye bati otonomi ekonomik pèp Ayisyen an.',
    category: 'Istwa & Fyète Nasyonal',
    typicalLoan: 'Fòtres Mikro Kredi S.A.',
    image: '/src/assets/images/fotres_batay_vetye_1795675916248.webp',
    aspectRatio: '3:4',
  },
  {
    id: 'poster_eliminasyon_povrete',
    location: '17 Oktòb',
    title: 'Jounen Entènasyonal Pou Eliminasyon Povrete — 17 Oktòb',
    description:
      'Aksè ak mikwokredi jis e transparan se yon zouti konkrè pou ede fanmi yo soti nan mizè.',
    category: 'Enpak Sosyal',
    typicalLoan: 'Solisyon Pou Yon Demen Pi Bèl',
    image: '/src/assets/images/fotres_eliminasyon_povrete_1795675910340.webp',
    aspectRatio: '3:4',
  },
  {
    id: 'poster_pwoteksyon_fanm',
    location: '25 Novanm',
    title: 'Jounen Entènasyonal Kont Vyolans Sou Fanm — 25 Novanm',
    description:
      'Fòtres Mikro Kredi sipòte diyite, sekirite ak endepandans ekonomik tout fanm nan peyi a.',
    category: 'Solidarite & Diyite',
    typicalLoan: 'Solisyon Pou Yon Demen Pi Bèl',
    image: '/src/assets/images/fotres_pwoteksyon_fanm_1795675915375.webp',
    aspectRatio: '3:4',
  },
  {
    id: 'poster_pwoveb_lajan',
    location: 'Pwovèb Wikenn Nan',
    title: 'Pwovèb Wikenn Nan — « Lajan fè chen danse »',
    description:
      'Bon jesyon kapital ak disiplin fè komès ou vanse pi lwen. Fòtres Mikro Kredi, pi bon patnè w nan zafè kredi.',
    category: 'Kilti & Sagesse',
    typicalLoan: 'Pi Bon Patnè w Nan Zafè Kredi',
    image: '/src/assets/images/fotres_pwoveb_lajan_1795676848560.webp',
    aspectRatio: '4:3',
  },
  {
    id: 'poster_esplikasyon_pwoveb',
    location: 'Konsèy & Rekonesans',
    title: 'Esplikasyon Pwovèb — « Pa janm koupe dwèt moun k ap ba ou manje »',
    description:
      'Sa vle di : Nou dwè gen rekonesans pou moun k ap ede n. Kenbe konfyans ak respè nan komès ou.',
    category: 'Konsèy Komèsan',
    typicalLoan: 'Fòtres Mikro Kredi S.A.',
    image: '/src/assets/images/fotres_esplikasyon_pwoveb_1795676841385.webp',
    aspectRatio: '3:4',
  },
  {
    id: 'poster_eneji_sole_detay',
    location: 'Delmas 24 & Solino',
    title: 'Crédit Energie Solaire — Karakteristik & Dokiman',
    description:
      'Finansman ekipman solè jiska 100% montan an avèk kondisyon klè, pwofòma ak pyès idantite valid.',
    category: 'Enèji Solè',
    typicalLoan: 'Tel: +509 4448-4688 / +509 4034-2846',
    image: '/src/assets/images/fotres_kredi_eneji_sole_detay_1795676847550.webp',
    aspectRatio: '3:4',
  },
  {
    id: 'poster_jounen_fanmi',
    location: 'Fanmi Fòtres',
    title: 'Jounen Entènasyonal Fanmi an',
    description:
      'Fòtres Mikro Kredi travay pou estabilite ak avni chak fanmi Ayisyèn.',
    category: 'Fanmi & Solidarite',
    typicalLoan: 'Finanse Avni w · Nou Ede w Bati Avni w',
    image: '/src/assets/images/fotres_jounen_fanmi_1795676844099.webp',
    aspectRatio: '3:4',
  },
  {
    id: 'poster_bon_mwa_avril',
    location: 'Agrikilti & Komès',
    title: 'Bon Mwa Avril — Solisyon Pou Yon Demen Pi Bèl',
    description:
      'Nou swete tout kiltivatè ak machann pwovizyon yon bèl mwa Avril plen rekòt ak pwosperite.',
    category: 'Agrikilti & Sezon',
    typicalLoan: 'Solisyon Pou Yon Demen Pi Bèl',
    image: '/src/assets/images/fotres_bon_mwa_avril_1795676845036.webp',
    aspectRatio: '3:4',
  },
  {
    id: 'poster_sipo_kliyan',
    location: 'Sèvis Kliyan 24/7',
    title: 'Sèvis Kliyan & Sipò Fòtres Mikro Kredi',
    description:
      'Fòtres Mikro Kredi toujou bò kote tout moun! Ou ka rele nou nan +509 4448-4688 pou plis enfòmasyon ak doleyans.',
    category: 'Sipò & Enfòmasyon',
    typicalLoan: 'Rele Nou: +509 4448-4688',
    image: '/src/assets/images/fotres_sipo_kliyan_telefon_1795676847561.webp',
    aspectRatio: '3:4',
  },
  {
    id: 'poster_jou_ak_le_ajans',
    location: 'Delmas 24 & Solino',
    title: 'Jou Ak Lè Ajans Yo Louvri (Lendi – Vandredi)',
    description:
      'Ajans Fòtres Mikro Kredi yo ouvè Lendi rive Vandredi soti 8:30 AM rive 4:00 PM pou tout sèvis ou yo.',
    category: 'Orè Biwo Ofisyèl',
    typicalLoan: '8:30 AM – 4:00 PM · +509 4448-4688',
    image: '/src/assets/images/fotres_jou_ak_le_ajans_1795730211451.webp',
    aspectRatio: '3:4',
  },
  {
    id: 'poster_eneji_soley_lanp',
    location: 'Delmas & Solino',
    title: 'Kredi Enèji Solèy — Yon Kredi Rapid Pou Klere Lavi w',
    description:
      'Jwenn finansman rapid pou pano solè ak ekipman enèji pwòp nan tout zòn yo.',
    category: 'Enèji Solè',
    typicalLoan: 'Tel: +509 4448-4688',
    image: '/src/assets/images/fotres_eneji_soley_lanp_1795730212609.webp',
    aspectRatio: '3:4',
  },
  {
    id: 'poster_lis_kredi_yo',
    location: 'Tout Zòn Yo',
    title: 'Lis Kredi FÒTRES yo — Solisyon Rapid Pou Devlopman Biznis Ou',
    description:
      'Kredi Tradisyonèl, Gwo Prè, Kredi Gwosis, RantreLekòl, Enèji Solè, Agrikòl, Boukinis, Opòtinite ak Kredi Mag.',
    category: 'Gam Kredi Konplè',
    typicalLoan: 'Komès · Pwodiksyon · Sèvis',
    image: '/src/assets/images/fotres_lis_kredi_yo_1795730216016.webp',
    aspectRatio: '3:4',
  },
  {
    id: 'poster_saut_deau',
    location: 'Ayiti · Saut d’Eau',
    title: 'Saut d’Eau — Solisyon Pou Yon Demen Pi Bèl',
    description:
      'Fòtres Mikro Kredi toujou prezan bò kote kominote Ayisyèn yo pou akonpaye pwojè ak fanmi yo.',
    category: 'Patrimwàn & Kominote',
    typicalLoan: 'Tel: +509 4448-4688',
    image: '/src/assets/images/fotres_saut_deau_1795730215164.webp',
    aspectRatio: '3:4',
  },
  {
    id: 'poster_jounen_koperativ',
    location: '4 Jiyè 2026',
    title: 'Journée Internationale des Coopératives — 4 Juillet 2026',
    description:
      'Tèm : « Les coopératives pour un monde en paix ». Fòtres Mikro Kredi ankouraje solidarite ak koperasyon.',
    category: 'Solidarite & Koperasyon',
    typicalLoan: 'Solisyon Pou Yon Demen Pi Bèl',
    image: '/src/assets/images/fotres_jounen_koperativ_1795730215762.webp',
    aspectRatio: '3:4',
  },
  {
    id: 'poster_edikasyon_ayiti',
    location: 'Edikasyon & Lavni',
    title: 'Investir Dans L’Éducation — Angajman Fòtres Pou Ayiti',
    description:
      'Envesti nan edikasyon timoun yo se youn nan angajman prensipal Fòtres Mikro Kredi pou avni peyi a.',
    category: 'Edikasyon & Fanmi',
    typicalLoan: 'Kredi Rantre Lekòl · +509 4034-2846',
    image: '/src/assets/images/fotres_edikasyon_ayiti_1795760974103.webp',
    aspectRatio: '3:4',
  },
  {
    id: 'poster_ewo_vetye',
    location: '18 Novanm 1803',
    title: 'Nos Héros de Vertières — 18 Novembre 1803',
    description:
      'Omaj ak rekonesans pou Ewo Vètyè yo ki te louvri chemen libète ak diyite pou Ayiti.',
    category: 'Istwa & Fyète Nasyonal',
    typicalLoan: 'Fòtres Mikro Kredi S.A.',
    image: '/src/assets/images/fotres_ewo_vetye_1795760973827.webp',
    aspectRatio: '3:4',
  },
  {
    id: 'poster_zafe_pam',
    location: 'Kliyan Fòtres',
    title: 'FÒTRES se Zafè Pam — Kisa w ap Tann Pou Vin Kliyan l ?',
    description:
      'Vin kliyan Fòtres Mikro Kredi jodi a pou w pwofite prè rapid, Ti Kanè Sabotay, Kat Debi ak Epay Bloke.',
    category: 'Enskripsyon Kliyan',
    typicalLoan: 'Enskripsyon: 157.50 G · +509 4034-2846',
    image: '/src/assets/images/fotres_zafe_pam_1795760974749.webp',
    aspectRatio: '3:4',
  },
  {
    id: 'poster_kredi_biznis_biwo',
    location: 'Delmas 24 & Solino',
    title: 'W ap Chèche Kredi Pou Kore Ti Biznis Ou Genyen an ?',
    description:
      'Fòtres Mikro Kredi se kredi pa w la — Finansman rapid pou devlopman biznis ou ak to 30% fiks.',
    category: 'Prè Biznis Rapid',
    typicalLoan: 'Tel: +509 4034-2846 · To 30% Fiks',
    image: '/src/assets/images/fotres_kredi_biznis_biwo_1795760976814.webp',
    aspectRatio: '3:4',
  },
  {
    id: 'poster_sikisal_louvri',
    location: 'Delmas 24 · Delmas 30 · Solino',
    title: 'Ki Sikisal Ki Louvri ? — Biwo Ofisyèl Fòtres Yo',
    description:
      'Pase wè nou nan Delmas 24, Delmas 30 oswa Solino, oswa rele dirèkteman nan +509 4034-2846.',
    category: 'Sikisal & Lokalizasyon',
    typicalLoan: 'Numéro Dirèk: +509 4034-2846',
    image: '/src/assets/images/fotres_sikisal_louvri_1795760977341.webp',
    aspectRatio: '3:4',
  },
];

export const TOURNAMENT_IMAGE = '/src/assets/images/haiti_quiz_tournament_1794809953436.webp';

export type ClientStandingStatus = '🟢 Fidèl' | '🟢 A Jou' | '🟡 Reta' | '🔴 Reta' | '🔴 Lis Nwa';

export interface UserProfile {
  uid: string;
  clientCode?: string;
  displayName: string;
  email: string;
  phone: string;
  phoneNormalized?: string;
  zone: string;
  clientStatus?: ClientStandingStatus;
  walletBalance: number;
  totalLoanDisbursed: number;
  totalPaymentsMade: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CaissesCounters {
  caissePreTotalGoud: number;
  caisseAsiransTotalGoud: number;
  caisseEpayTournoiTotalGoud: number;
  totalClientsCount: number;
  loanRegistrationsCount: number;
  approvedLoansCount: number;
  totalDisbursedGoud: number;
  totalRepaymentsGoud: number;
  blockedSavingsCount: number;
  blockedSavingsAmountGoud: number;
  insuranceClaimsCount: number;
  updatedAt?: unknown;
}

export const EMPTY_CAISSES_COUNTERS: CaissesCounters = {
  caissePreTotalGoud: 0,
  caisseAsiransTotalGoud: 0,
  caisseEpayTournoiTotalGoud: 0,
  totalClientsCount: 0,
  loanRegistrationsCount: 0,
  approvedLoansCount: 0,
  totalDisbursedGoud: 0,
  totalRepaymentsGoud: 0,
  blockedSavingsCount: 0,
  blockedSavingsAmountGoud: 0,
  insuranceClaimsCount: 0,
};

export function generateClientCode(uid: string): string {
  const clean = (uid || '').replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  if (!clean) return 'FMK-000000';
  let hash = 2166136261;
  for (let i = 0; i < clean.length; i++) {
    hash ^= clean.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const suffix = (hash >>> 0).toString(36).toUpperCase().padStart(6, '0').slice(0, 6);
  const head = clean.slice(0, 2).padEnd(2, 'F');
  return `FMK-${head}${suffix}`;
}

export function normalizePhoneDigits(phone: string): string {
  const digits = (phone || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 8) return `509${digits}`;
  return digits.slice(0, 20);
}

export type TournamentStatus = 'Ankou' | 'Apwouve' | 'Pa Kalifye';

export type LoanStatus =
  | 'Ankou'
  | 'Apwouve'
  | 'Pa Kalifye'
  | '🎉 Kalifye pou Prè'
  | '⏳ Pa Pase Tès la (Bloke 15 Jou)';

export const TEST_FAIL_COOLDOWN_DAYS = 15;
export const TEST_FAIL_COOLDOWN_MS = TEST_FAIL_COOLDOWN_DAYS * 24 * 60 * 60 * 1000;
export const TEST_UNLOCK_DAYS = 0;
export const TEST_UNLOCK_MS = 0;
export const LOAN_TEST_DEADLINE_HOURS = 48;
export const LOAN_TEST_DEADLINE_MS = LOAN_TEST_DEADLINE_HOURS * 60 * 60 * 1000;

export type LoanWorkflowStage =
  | 'tann_tes_evalyasyon'
  | 'echwe_tes_bloke'
  | 'anile_48h_ekspire'
  | 'sipevizyon_ankete_teren'
  | 'verifikasyon_administrasyon'
  | 'pre_apwouve_pou_retire'
  | 'rejet_final';

export type IdVerificationStatus =
  | 'Bon'
  | 'Espire'
  | 'Pa Klè'
  | 'Pa Valid'
  | 'Pa Koresponn'
  | 'Tann Verifikasyon';

export interface LoanApplication {
  id: string;
  userId: string;
  clientCode?: string;
  userEmail: string;
  type: 'business_loan' | 'business_idea';
  fullName: string;
  phone: string;
  phoneNormalized?: string;
  zone: string;
  businessType: string;
  address: string;
  monthlyRevenue: number;
  projectDetails: string;
  presentationMethod: string;
  idType: 'CIN' | 'Lisans Kondwi' | 'Paspò';
  idNumber: string;
  idExpiryDate?: string;
  idVerificationStatus?: IdVerificationStatus;
  idVerificationNote?: string;
  idPhotoPreview: string;
  selfiePhotoPreview?: string;
  faceVerified?: boolean;
  faceMatchSummary?: string;
  clientSignatureDataUrl?: string;
  guarantorName?: string;
  guarantorPhone?: string;
  guarantorSignatureDataUrl?: string;
  createdByAgentName?: string;
  createdByAgentCode?: string;
  officeReceiptNumber?: string;
  amount: number;
  months: number;
  monthlyPayment: number;
  totalRepayment: number;
  paymentMethod: 'MonCash' | 'Natcash';
  transactionCode: string;
  receiptPhotoPreview: string;
  loanReferenceCode?: string;
  evaluationAppointmentDate?: string;
  acceptedTerms: boolean;
  acceptedDiscipline: boolean;
  status: LoanStatus;
  workflowStage?: LoanWorkflowStage;
  testDeadlineMs?: number;
  testFailedAtMs?: number;
  testEvaluatedBy?: string;
  testUnlockedAtMs?: number;
  testScore?: number;
  testTotalQuestions?: number;
  testCheated?: boolean;
  testTakenAtMs?: number;
  fieldSupervisionStatus?: 'Ankou' | 'Valide';
  fieldSupervisorName?: string;
  fieldSupervisionNote?: string;
  fieldSupervisionAtLabel?: string;
  fieldHomeAddress?: string;
  fieldResidenceDuration?: string;
  fieldHousingStatus?: 'Se Mèt Kay la (Pwopriyetè)' | 'Se Lwe li Lwe l (Lokasyon)';
  fieldHousePhotoUrl?: string;
  fieldBusinessLocationType?:
    | 'Li gen yon Lokal / Plas Fiks'
    | 'Li pa gen Lokal Fiks (Machann nan lari / Mache)';
  fieldBusinessAddress?: string;
  fieldBusinessPhotoUrl?: string;
  fieldClientPresencePhotoUrl?: string;
  fieldGpsCoords?: string;
  fieldGpsTimestampLabel?: string;
  fieldDossierNumber?: string;
  fieldClientConfirmedName?: string;
  fieldBusinessDuration?: string;
  fieldInventoryValueGoud?: number;
  fieldRepaymentCapacity?: string;
  fieldNeighbor1Name?: string;
  fieldNeighbor1Opinion?: string;
  fieldNeighbor2Name?: string;
  fieldNeighbor2Opinion?: string;
  fieldGuarantorName?: string;
  fieldGuarantorPhone?: string;
  fieldGuarantorAddress?: string;
  fieldGuarantorRelation?: string;
  fieldRecommendation?: 'Rekòmande pou Prè' | 'Pa Rekòmande (Risk Wo)';
  fieldAgentCode?: string;
  fieldAgentZone?: string;
  disbursementDate?: string;
  disbursementTime?: string;
  disbursementBranch?: 'Biwo Delmas 24' | 'Biwo Solino' | '';
  adminApprovedBy?: string;
  adminApprovalAtLabel?: string;
  adminNote: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface RegisteredIdRecord {
  idKey: string;
  idType: 'CIN' | 'Lisans Kondwi' | 'Paspò';
  maskedNumber: string;
  ownerUserId: string;
  lastApplicationId: string;
  status: LoanStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface RegisteredPhoneRecord {
  phoneKey: string;
  maskedPhone: string;
  ownerUserId: string;
  lastApplicationId: string;
  status: LoanStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface RegisteredTransactionCodeRecord {
  txKey: string;
  paymentMethod: 'MonCash' | 'Natcash';
  maskedCode: string;
  ownerUserId: string;
  lastApplicationId: string;
  createdAt?: unknown;
}

export type IdArchiveSourceModule =
  | 'Demann Prè'
  | 'Ide Biznis'
  | 'Gichè Biwo'
  | 'Kanè Pèsonalize'
  | 'Patnè Biznis'
  | 'Kontra Ajan'
  | 'Sòl Fòtres';

export interface ClientIdArchiveEntry {
  id: string;
  userId: string;
  clientCode?: string;
  userEmail?: string;
  fullName: string;
  phone: string;
  phoneNormalized?: string;
  idType: 'CIN' | 'Lisans Kondwi' | 'Paspò';
  idNumber: string;
  idExpiryDate?: string;
  idVerificationStatus?: IdVerificationStatus;
  idVerificationNote?: string;
  idPhotoPreview: string;
  selfiePhotoPreview?: string;
  faceVerified?: boolean;
  faceMatchSummary?: string;
  sourceModule: IdArchiveSourceModule;
  sourceRecordId?: string;
  submittedByEmail?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type OfficeReceiptArchiveSourceModule =
  | 'Demann Prè'
  | 'Ide Biznis'
  | 'Tournoi du Savoir'
  | 'Fidelite'
  | 'Ankèt Teren';

export interface OfficeReceiptArchiveEntry {
  id: string;
  userId: string;
  clientCode?: string;
  fullName: string;
  phone: string;
  phoneNormalized?: string;
  loanCode: string;
  paymentMethod: 'MonCash' | 'Natcash';
  transactionCode: string;
  amountGoud: number;
  receiptPhotoPreview: string;
  housePhotoPreview?: string;
  businessPhotoPreview?: string;
  fieldAgentCode?: string;
  fieldAgentZone?: string;
  fieldHomeAddress?: string;
  fieldBusinessAddress?: string;
  fieldRecommendation?: string;
  sourceModule: OfficeReceiptArchiveSourceModule;
  sourceRecordId?: string;
  paymentDateLabel: string;
  paymentTimeLabel: string;
  submittedByEmail?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export const DUPLICATE_CLIENT_ALERT =
  '🚨 KLIYAN SA A DEJA ENSKRI NAN SISTÈM NAN ! Yon sèl kont otorize pa kat idantite.';
export const DUPLICATE_TRANSACTION_ALERT =
  '🚫 Nimewo ID Tranzaksyon sa a deja itilize nan sistèm nan. Ou pa kapab sèvi ak menm ID tranzaksyon an de (2) fwa.';
export const EXPIRED_ID_ALERT =
  '🚨 KAT SA A EKSPIRE ! Kliyan an pa ka enskri.';
export const ALL_THREE_VERIFIED_MSG =
  '✅ KAT VALID, POKO EKSPIRE & NOUVO KLIYAN KONFIME';

export type RegistryIdDocType = 'CIN' | 'Lisans Kondwi' | 'Paspò';

export function formatIdTypeMismatchAlert(
  expected: RegistryIdDocType,
  detected: string
): string {
  const found = detected && detected !== 'Enkoni' ? detected : 'yon lòt dokiman';
  return `🚨 ERÈ TIP PYÈS IDANTITE : Ou chwazi « ${expected} », men foto ou mete a se yon « ${found} » ! Sistèm nan pa ka aksepte l. Tanpri mete foto « ${expected} » ou a oswa chanje tip pyès la pou « ${found} ».`;
}

export function normalizeRegistryIdNumber(raw: string): string {
  return (raw || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 60);
}

export function buildRegisteredIdKey(idType: RegistryIdDocType, idNumber: string): string {
  const norm = normalizeRegistryIdNumber(idNumber);
  if (norm.length < 4) return '';
  const prefix = idType === 'Lisans Kondwi' ? 'LISANS' : idType === 'Paspò' ? 'PASPO' : 'CIN';
  return `${prefix}_${norm}`.slice(0, 120);
}

export function maskIdNumber(idNumber: string): string {
  const clean = (idNumber || '').trim();
  if (!clean) return '****';
  if (clean.length <= 4) return `****${clean}`;
  return `****${clean.slice(-4)}`.slice(0, 30);
}

export function buildRegisteredPhoneKey(phone: string): string {
  const norm = normalizePhoneDigits(phone);
  if (norm.length < 7 || norm.length > 20) return '';
  return norm;
}

export function maskPhoneNumber(phone: string): string {
  const digits = (phone || '').replace(/\D/g, '');
  if (!digits) return '****';
  if (digits.length <= 4) return `****${digits}`;
  return `****${digits.slice(-4)}`.slice(0, 30);
}

export function normalizeTransactionCode(raw: string): string {
  return (raw || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 60);
}

export function buildRegisteredTransactionKey(rawCode: string): string {
  const norm = normalizeTransactionCode(rawCode);
  if (norm.length < 6) return '';
  return `TX_${norm}`.slice(0, 120);
}

export function maskTransactionCode(rawCode: string): string {
  const clean = (rawCode || '').trim();
  if (!clean) return '****';
  if (clean.length <= 4) return `****${clean}`;
  return `****${clean.slice(-4)}`.slice(0, 30);
}

export interface TournamentRegistration {
  id: string;
  userId: string;
  ticketCode: string;
  lastName: string;
  firstName: string;
  age: number;
  birthDate: string;
  grade: string;
  address: string;
  phone: string;
  paymentMethod: 'MonCash' | 'Natcash';
  transactionCode: string;
  receiptPhotoPreview: string;
  feeAmount: number;
  status: TournamentStatus;
  verifyingAgentName?: string;
  dataValidated?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type GroupPostCategory =
  | 'Anons Jeneral'
  | 'Pwogram Prè'
  | 'Ide Biznis'
  | 'Tournoi du Savoir'
  | 'Aviz Enpòtan'
  | 'Piblisite Sponsorize';

export interface GroupPost {
  id: string;
  category: GroupPostCategory;
  title: string;
  message: string;
  duration: string;
  imagePreview: string;
  isPinned: boolean;
  isSponsored: boolean;
  authorEmail: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface DisciplineMessage {
  id: string;
  targetUserId: string;
  targetUserName: string;
  targetUserEmail: string;
  agentName: string;
  message: string;
  acknowledged: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SupportMessage {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  phone: string;
  topic: string;
  message: string;
  adminReply: string;
  replyAgentName: string;
  status: 'Nouvo' | 'Reponn';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type PeriodSlot = '00:00 - 08:00' | '08:00 - 16:00' | '16:00 - 00:00';

export const PERIOD_SLOTS: PeriodSlot[] = ['00:00 - 08:00', '08:00 - 16:00', '16:00 - 00:00'];

export interface LoanPayment {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  category:
    | 'Enskripsyon 150 G'
    | 'Enskripsyon 157.50 G'
    | 'Peman Prè'
    | 'Asirans 2%'
    | 'Tournoi 500 G';
  amount: number;
  method: 'Biwo Delmas 24' | 'Biwo Solino' | 'MonCash' | 'Natcash';
  note: string;
  dateKey: string;
  periodSlot: PeriodSlot;
  recordedBy: string;
  createdAt?: unknown;
}

export type InsuranceHardshipType =
  | 'Lanmò nan fanmi'
  | 'Peye lekòl timoun'
  | 'Vòl nan biznis ou'
  | 'Malè / Maladi grav'
  | 'Ti pwoblèm (Poz sou prè)'
  | 'Lòt enprevi';

export const INSURANCE_HARDSHIP_TYPES: InsuranceHardshipType[] = [
  'Lanmò nan fanmi',
  'Peye lekòl timoun',
  'Vòl nan biznis ou',
  'Malè / Maladi grav',
  'Ti pwoblèm (Poz sou prè)',
  'Lòt enprevi',
];

export type InsuranceDateVerificationStatus =
  | 'Verifye Ane Kouran'
  | 'Avètisman Dat/Ane'
  | 'Tann Verifikasyon Ajan';

export type FieldInvestigationStatus =
  | 'Tann Anketè Teren'
  | 'Konfime sou Teren (Veridik)'
  | 'Pa Konfime';

export type InsuranceClaimStatus =
  | 'Ankou'
  | 'Poz Prè'
  | 'Apwouve Debousman'
  | 'Pa Kalifye';

export interface InsuranceClaim {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  phone: string;
  zone: string;
  hardshipType: InsuranceHardshipType;
  description: string;
  incidentDate: string;
  documentYear: number;
  dateVerificationStatus: InsuranceDateVerificationStatus;
  dateVerificationNote: string;
  proofPhotoPreview: string;
  acceptedSolidarityRule: boolean;
  treatingAgentName: string;
  investigatorName: string;
  fieldInvestigationStatus: FieldInvestigationStatus;
  insuranceCode: string;
  status: InsuranceClaimStatus;
  pauseDays: number;
  approvedAmount: number;
  pickupBranch: '' | 'Biwo Delmas 24' | 'Biwo Solino';
  adminNote: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type OfficeExpenseCategory =
  | 'Lwaye Biwo'
  | 'Kouran / EDH / Jeneratè'
  | 'Salè Ajan'
  | 'Founiti & Enpresyon'
  | 'Transpò & Teren'
  | 'Entènèt & Telefòn'
  | 'Lòt Depans Reyèl';

export const OFFICE_EXPENSE_CATEGORIES: OfficeExpenseCategory[] = [
  'Lwaye Biwo',
  'Kouran / EDH / Jeneratè',
  'Salè Ajan',
  'Founiti & Enpresyon',
  'Transpò & Teren',
  'Entènèt & Telefòn',
  'Lòt Depans Reyèl',
];

export interface OfficeExpense {
  id: string;
  category: OfficeExpenseCategory;
  description: string;
  amountGoud: number;
  branch: 'Biwo Delmas 24' | 'Biwo Solino' | 'Administrasyon';
  dateKey: string;
  periodSlot: PeriodSlot;
  recordedBy: string;
  createdAt?: unknown;
}

export interface AuditReceipt {
  id: string;
  dateKey: string;
  dateLabel: string;
  periodSlot: PeriodSlot;
  generatedAtLabel: string;
  controlType: string;
  periodRegistrations: number;
  dayRegistrations: number;
  pendingCount: number;
  approvedCount: number;
  rejectedCount: number;
  periodRegAmount: number;
  periodLoanRegAmount?: number;
  periodTourneyAmount?: number;
  periodInsuranceAmount?: number;
  periodLoanPaymentAmount: number;
  periodTotalAmount: number;
  dayLoanRegAmount?: number;
  dayTourneyAmount?: number;
  dayInsuranceAmount?: number;
  dayLoanPaymentAmount?: number;
  dayTotalAmount: number;
  carriedOverBalance?: number;
  totalInflows?: number;
  totalOutflows?: number;
  expectedOfficeBalance?: number;
  depositCashBalance?: number;
  operationsProfitBalance?: number;
  periodExpensesAmount?: number;
  periodWithdrawalsAmount?: number;
  periodDisbursementsAmount?: number;
  periodKanneDepositsAmount?: number;
  periodFeesAmount?: number;
  createdAt?: unknown;
}

export const LOYALTY_TARGET_POINTS = 30;
export const LOYALTY_PRIZE_GOUD = 5000;
export const LOYALTY_DEMANDS_THRESHOLD = 7;

export type LoyaltyOperationType =
  | 'paid_loan'
  | 'demand_no_loan'
  | 'tournament_finished'
  | 'blocked_savings_finished'
  | 'manual_deduction';

export type LoyaltyOperationStatus =
  | '⏳ Ap tann Verifikasyon Kòb'
  | '✅ Kòb Konfime'
  | '❌ Rejte — Pa gen Pwen'
  | '↩️ Pwen Retire (Erè Ajan)';

export interface LoyaltyProfile {
  userId: string;
  displayName: string;
  points: number;
  demandsAccumulated: number;
  prizeQualified: boolean;
  updatedAt?: unknown;
}

export interface LoyaltyOperation {
  id: string;
  userId: string;
  userName: string;
  phone: string;
  operationType: LoyaltyOperationType;
  sourceRefId: string;
  paymentMethod: 'MonCash' | 'Natcash' | 'Biwo Delmas 24' | 'Biwo Solino';
  transactionCode: string;
  receiptPhotoPreview: string;
  amount: number;
  status: LoyaltyOperationStatus;
  agentNote: string;
  verifiedByAgent: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export function getLoyaltyOperationLabel(type: LoyaltyOperationType): string {
  switch (type) {
    case 'paid_loan':
      return 'Prè peye';
    case 'demand_no_loan':
      return 'Demann enskripsyon 157.50 Goud';
    case 'tournament_finished':
      return 'Tournoi du Savoir';
    case 'blocked_savings_finished':
      return 'Epay Bloke Fini';
    case 'manual_deduction':
      return 'Koreksyon / Retire Pwen (Erè Ajan)';
    default:
      return 'Operasyon Fidelite';
  }
}

export const BLOCKED_SAVINGS_ANNUAL_RATE = 0.1;

export type BlockedSavingsStatus =
  | 'Rezève pou Biwo'
  | 'Kontra Siyen (Aktif)'
  | 'Fini — Peye nan Biwo'
  | 'Anile';

export interface BlockedSavingsReservation {
  id: string;
  userId: string;
  clientCode?: string;
  fullName: string;
  phone: string;
  phoneNormalized?: string;
  preferredBranch: 'Biwo Delmas 24' | 'Biwo Solino';
  amount: number;
  months: number;
  monthlyInterest: number;
  totalInterest: number;
  totalReturn: number;
  status: BlockedSavingsStatus;
  signatureDataUrl?: string;
  createdByAgentName?: string;
  officeReceiptNumber?: string;
  agentNote: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type AuthorizedAgentRole = 'Kesye Biwo' | 'Anketè Teren' | 'Toulede';

export interface AuthorizedAgent {
  id: string;
  fullName: string;
  email: string;
  emailNormalized: string;
  agentCode: string;
  zone: string;
  role: AuthorizedAgentRole;
  phone?: string;
  phoneNormalized?: string;
  active: boolean;
  addedByEmail?: string;
  createdAtLabel: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface BlockedAgentRecord {
  id: string;
  email: string;
  emailNormalized: string;
  agentCode: string;
  fullName: string;
  zone: string;
  role: AuthorizedAgentRole;
  phone?: string;
  agentUid?: string;
  blockedByEmail: string;
  blockedAtLabel: string;
  reason: string;
  active: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AgentPresenceRecord {
  uid: string;
  emailNormalized: string;
  agentCode: string;
  authorizedAgentDocId?: string;
  zone: string;
  role: AuthorizedAgentRole;
  online: boolean;
  connectedAtMs?: number;
  connectedAtLabel?: string;
  lastSeenMs: number;
  lastSeenLabel: string;
  updatedAt?: unknown;
}

export interface AgentContract {
  id: string;
  agentUid: string;
  agentEmail: string;
  agentCode: string;
  authorizedAgentDocId?: string;
  zone?: string;
  role?: AuthorizedAgentRole;
  fullName: string;
  phone: string;
  cinNumber: string;
  branch: 'Biwo Solino' | 'Biwo Delmas 24';
  idPhotoPreview: string;
  selfiePhotoPreview: string;
  faceVerified: boolean;
  faceMatchSummary: string;
  signatureDataUrl: string;
  acceptedRules: boolean;
  monthlySalaryGoud: number;
  signedAtLabel: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export const TOTAL_KANNE_CASES = 120;
export const KANNE_FEE_INTERVAL_CASES = 20;
export const KANNE_FEE_PER_MILESTONE_GOUD = 50;
export const KANNE_QUICK_DAILY_AMOUNTS = [25, 50, 100, 150] as const;
export const KANNE_QUICK_DURATIONS_DAYS = [30, 60, 90, 120, 180] as const;

export interface CustomSavingsPlanPreview {
  dailyAmount: number;
  days: number;
  totalAmount: number;
  startDateKey: string;
  startDateLabel: string;
  releaseDateKey: string;
  releaseDateLabel: string;
  releaseAtMs: number;
}

export function calculateCustomSavingsPlan(
  dailyAmountInput: number,
  daysInput: number,
  startMs = Date.now()
): CustomSavingsPlanPreview {
  const rawDaily = Number(dailyAmountInput);
  const dailyAmount =
    Number.isFinite(rawDaily) && rawDaily > 0 ? Math.min(1000000, Math.round(rawDaily * 100) / 100) : 0;
  const rawDays = Number(daysInput);
  const days = Number.isFinite(rawDays) && rawDays >= 1 ? Math.min(3650, Math.round(rawDays)) : 1;
  const totalAmount = Math.round(dailyAmount * days * 100) / 100;
  const startInfo = getHaitiTimeInfo(new Date(startMs));
  const releaseAtMs = startMs + days * 24 * 60 * 60 * 1000;
  const releaseInfo = getHaitiTimeInfo(new Date(releaseAtMs));
  return {
    dailyAmount,
    days,
    totalAmount,
    startDateKey: startInfo.dateKey,
    startDateLabel: startInfo.dateLabel,
    releaseDateKey: releaseInfo.dateKey,
    releaseDateLabel: releaseInfo.dateLabel,
    releaseAtMs,
  };
}

export interface KanneSabotay {
  id: string;
  userId: string;
  clientCode?: string;
  userName: string;
  phone: string;
  phoneNormalized?: string;
  title: string;
  handAmount: number;
  totalCases: number;
  filledCases: number;
  currentBalance: number;
  targetTotal: number;
  managementFeesDeducted?: number;
  feeMilestonesPaid?: number;
  caseDatesJson?: string;
  lastDepositAtLabel?: string;
  lastReceiptNumber?: string;
  lastAgentName?: string;
  clientCinNumber?: string;
  idPhotoPreview?: string;
  clientSignatureDataUrl?: string;
  maturityDateLabel?: string;
  maturityAtMs?: number;
  openedByAgentName?: string;
  openedByAgentCode?: string;
  lastPartnerCode?: string;
  status: 'Aktif' | 'Konplete' | 'Retire';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export function parseKanneCaseDates(caseDatesJson?: string): Record<string, string> {
  if (!caseDatesJson || typeof caseDatesJson !== 'string') return {};
  try {
    const parsed = JSON.parse(caseDatesJson) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return {};
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof v === 'string' && v.trim()) {
        out[k] = v.trim();
      }
    }
    return out;
  } catch {
    return {};
  }
}

export interface DigitalReceipt {
  id: string;
  receiptNumber: string;
  userId: string;
  clientCode?: string;
  clientName: string;
  clientPhone: string;
  operationType:
    | 'Enskripsyon Prè 157.50G'
    | 'Depo Kanè Sabotay'
    | 'Retrè Epay'
    | 'Epay Bloke'
    | 'Vèsman Prè'
    | 'Vèsman Prè 25,000G'
    | 'Retrè Kat Debi'
    | 'Peman Boutik (Kat Debi)'
    | 'Bonus JÈN YO ANVAN 1,000G'
    | 'Pèman Sòl Gwoup'
    | 'Remèt Kòb Gwoup'
    | 'Ralonj Kapital (Top-Up)';
  amount: number;
  newBalance: number;
  loyaltyPoints: number;
  agentName: string;
  agentCode?: string;
  branch: string;
  dateLabel: string;
  timeLabel: string;
  notes?: string;
  createdAt?: unknown;
}

export const JEN_YO_ANVAN_MAX_SEATS = 20;
export const JEN_YO_ANVAN_MIN_DEPOSIT_GOUD = 2000;
export const JEN_YO_ANVAN_BONUS_GOUD = 1000;

export type JenYoAnvanBonusStatus = 'Ap rasanble' | 'Bonus Remèt';
export type JenYoAnvanBonusMethod = '' | 'Kach nan Biwo' | 'Kat Debi Fòtres';
export type JenYoAnvanEnrollmentSource = 'Sit Entènèt' | 'Gichè Biwo' | 'Gichè Biwo (ajan2026)';

export interface JenYoAnvanEntry {
  id: string;
  userId: string;
  clientCode: string;
  fullName: string;
  age: number;
  whatsappPhone: string;
  phoneNormalized: string;
  zone: string;
  kanneId: string;
  kanneTitle: string;
  kanneBalanceSnapshot: number;
  enrollmentSource: JenYoAnvanEnrollmentSource;
  enrolledByAgentName?: string;
  enrolledByAgentCode?: string;
  bonusStatus: JenYoAnvanBonusStatus;
  bonusMethod?: JenYoAnvanBonusMethod;
  bonusReceiptNumber?: string;
  bonusPaidAtLabel?: string;
  bonusPaidByAgentName?: string;
  bonusPaidByAgentCode?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export const DEBIT_CARD_MIN_INITIAL_DEPOSIT_GOUD = 500;
export const DEBIT_CARD_MIN_DEPOSIT_RULE_CREOLE =
  'Pou w ouvri epi aktive Kat Debi Fòtres ou, fòk ou fè yon premye depo minimòm 500.00 Goud (100 Dola Ayisyen) sou kont ou.';

export type DebitCardTransactionMode = 'Retrè Kach nan Biwo' | 'Peman Boutik Patnè';
export type DebitCardStatus = 'Ap Tann Depo 500G' | 'Aktif' | 'Bloke';

export interface DebitCardRecord {
  id: string;
  userId: string;
  clientCode: string;
  holderName: string;
  phone: string;
  cardNumber: string;
  cardNumberNormalized: string;
  last4: string;
  qrPayload: string;
  pinHash: string;
  hasPin: boolean;
  status: DebitCardStatus;
  activationDepositValidated?: boolean;
  initialDepositAmount?: number;
  activatedByAgentName?: string;
  activatedAtLabel?: string;
  lastTxnNumber?: string;
  lastTxnAtLabel?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export function isDebitCardActivated(
  card: Pick<DebitCardRecord, 'status' | 'activationDepositValidated' | 'initialDepositAmount'> | null | undefined,
  totalKanneBalance = 0
): boolean {
  if (!card) return false;
  if (card.status !== 'Aktif') return false;
  if (card.activationDepositValidated === true) return true;
  if (Number(card.initialDepositAmount || 0) >= DEBIT_CARD_MIN_INITIAL_DEPOSIT_GOUD) return true;
  return Number(totalKanneBalance || 0) >= DEBIT_CARD_MIN_INITIAL_DEPOSIT_GOUD;
}

export interface DebitCardTransaction {
  id: string;
  txnNumber: string;
  cardId: string;
  cardLast4: string;
  userId: string;
  clientCode: string;
  clientName: string;
  clientPhone: string;
  kanneId: string;
  kanneTitle: string;
  mode: DebitCardTransactionMode;
  merchantName: string;
  partnerCode?: string;
  amount: number;
  previousBalance: number;
  newBalance: number;
  agentName: string;
  agentCode: string;
  branch: string;
  dateLabel: string;
  timeLabel: string;
  createdAt?: unknown;
}

export function generateDebitCardNumber(uid: string): {
  cardNumber: string;
  cardNumberNormalized: string;
  last4: string;
} {
  const clean = (uid || '').trim();
  let hash = 2166136261;
  for (let i = 0; i < clean.length; i++) {
    hash ^= clean.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const num4 = String(1000 + ((hash >>> 0) % 9000)).padStart(4, '0');
  const cardNumber = `5240 8812 0049 ${num4}`;
  const cardNumberNormalized = `524088120049${num4}`;
  return { cardNumber, cardNumberNormalized, last4: num4 };
}

export function formatCardNumberMasked(cardNumber: string): string {
  const digits = (cardNumber || '').replace(/\D/g, '');
  if (digits.length < 4) return '5240 8812 •••• ••••';
  return `5240 8812 •••• ${digits.slice(-4)}`;
}

export function buildDebitCardQrPayload(
  uid: string,
  last4: string,
  clientCode: string,
  cardNumberNormalized?: string
): string {
  return cardNumberNormalized
    ? `FOTRES-CARD:${uid}:${last4}:${clientCode}:${cardNumberNormalized}`
    : `FOTRES-CARD:${uid}:${last4}:${clientCode}`;
}

export function parseDebitCardQrPayload(raw: string): {
  uid?: string;
  last4?: string;
  cardNumberNormalized?: string;
} {
  const trimmed = (raw || '').trim();
  if (!trimmed) return {};
  if (trimmed.startsWith('FOTRES-CARD:')) {
    const parts = trimmed.split(':');
    const uid = parts[1] || undefined;
    const last4 = parts[2] || undefined;
    const cardNumberNormalized =
      parts[4] || (uid ? generateDebitCardNumber(uid).cardNumberNormalized : undefined);
    return {
      uid,
      last4,
      cardNumberNormalized,
    };
  }
  const digitsOnly = trimmed.replace(/\D/g, '');
  if (digitsOnly.length === 16) {
    return { cardNumberNormalized: digitsOnly, last4: digitsOnly.slice(-4) };
  }
  if (digitsOnly.length === 4) {
    return { last4: digitsOnly };
  }
  return {};
}

export const PARTNER_BUSINESS_TYPES = [
  'Boutik Manje',
  'Makèt',
  'Famasi',
  'Restoran',
  'Lòt',
] as const;

export type PartnerBusinessType = (typeof PARTNER_BUSINESS_TYPES)[number];
export type PartnerStatus = 'Aktif' | 'Sispann';

export interface PartnerBusiness {
  partnerCode: string;
  businessName: string;
  businessType: PartnerBusinessType;
  ownerFullName: string;
  whatsappPhone: string;
  phoneNormalized: string;
  addressZone: string;
  ownerIdPhotoPreview: string;
  ownerSignatureDataUrl: string;
  balanceGoud: number;
  totalSalesCount: number;
  totalSalesVolumeGoud: number;
  totalPaidOutGoud: number;
  lastPaidOutAmount?: number;
  lastPaidOutAtLabel?: string;
  status: PartnerStatus;
  openedByAgentName: string;
  openedByAgentCode: string;
  openedByAgentBranch: string;
  openedAtLabel: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PartnerDirectoryEntry {
  partnerCode: string;
  businessName: string;
  businessType: PartnerBusinessType;
  ownerDisplayName: string;
  addressZone: string;
  status: PartnerStatus;
  balanceGoud: number;
  totalSalesCount: number;
  totalSalesVolumeGoud: number;
  totalPaidOutGoud: number;
  lastPaidOutAmount?: number;
  lastPaidOutAtLabel?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface DebitCardTerminalIndex {
  cardNumberNormalized: string;
  cardId: string;
  userId: string;
  last4: string;
  clientCode: string;
  holderName: string;
  status: DebitCardStatus;
  activationDepositValidated: boolean;
  initialDepositAmount: number;
  hasPin: boolean;
  pinHash: string;
  activeKanneId: string;
  activeKanneTitle: string;
  availableBalanceGoud: number;
  updatedAt?: unknown;
}

export type BlacklistSource = 'otomatik_reta' | 'manyel_ajan';
export type BlacklistStatus = 'Aktif' | 'Regilarize';
export type BlacklistAppointmentStatus = 'Konfime' | 'Fini' | 'Anile';

export interface BlacklistEntry {
  id: string;
  userId: string;
  clientCode: string;
  fullName: string;
  idNumber: string;
  idNumberNormalized: string;
  phone: string;
  phoneNormalized: string;
  debtAmountGoud: number;
  reason: string;
  source: BlacklistSource;
  status: BlacklistStatus;
  addedByName: string;
  addedByCode: string;
  resolvedAtLabel?: string;
  resolvedByName?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface BlacklistLookupEntry {
  lookupKey: string;
  entryId: string;
  kind: 'id' | 'phone';
  active: boolean;
  debtAmountGoud: number;
  reasonSummary: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface BlacklistAppointment {
  id: string;
  userId: string;
  blacklistEntryId: string;
  fullName: string;
  phone: string;
  phoneNormalized: string;
  dossierOrCin: string;
  appointmentDate: string;
  appointmentTime: string;
  preferredBranch: 'Biwo Delmas 24' | 'Biwo Solino';
  note: string;
  status: BlacklistAppointmentStatus;
  handledByAgentName?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export function buildBlacklistIdKey(rawIdNumber: string): string {
  const norm = rawIdNumber.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (norm.length < 4) return '';
  return `ID_${norm}`.slice(0, 80);
}

export function buildBlacklistPhoneKey(rawPhone: string): string {
  const digits = normalizePhoneDigits(rawPhone);
  if (digits.length < 7) return '';
  return `PHONE_${digits}`.slice(0, 40);
}

export function generatePartnerCodeFromSeq(seq: number, year?: number): string {
  const yr = year || Number(getHaitiTimeInfo().dateKey.slice(0, 4)) || 2026;
  const safeSeq = Math.max(1, Math.round(Number(seq) || 1));
  return `PAT-${yr}-${String(safeSeq).padStart(3, '0')}`;
}

export function buildPartnerWelcomeWhatsAppUrl(
  partner: Pick<
    PartnerBusiness,
    'partnerCode' | 'businessName' | 'businessType' | 'ownerFullName' | 'whatsappPhone' | 'addressZone' | 'openedAtLabel'
  >
): string {
  const digits = normalizePhoneDigits(partner.whatsappPhone);
  const message = [
    `🏪 BYENVINI NAN REZO PATNÈ BIZNIS FÒTRES MIKRO KREDI !`,
    `━━━━━━━━━━━━━━━━━━━━━━`,
    `Bonjou ${partner.ownerFullName},`,
    `Kont Patnè Biznis ou a aktive ofisyèlman ak balans inisyal 0.00 Goud.`,
    `• Non Biznis : ${partner.businessName} (${partner.businessType})`,
    `• Zòn / Adrès : ${partner.addressZone}`,
    `• KÒD KESYE PATNÈ OU : ${partner.partnerCode}`,
    `• Dat Ouvèti : ${partner.openedAtLabel}`,
    `━━━━━━━━━━━━━━━━━━━━━━`,
    `Pou ankese peman Kat Debi Fòtres nan boutik ou a:`,
    `1. Louvri onglè "🛒 KESYE BOUTIK PATNÈ" sou sit Fòtres la.`,
    `2. Antre Kòd Kesye ou a (${partner.partnerCode}) ak montan acha kliyan an.`,
    `3. Eskane Kòd QR Kat Debi kliyan an epi kite kliyan an tape Kòd PIN 4 chif sekrè l la.`,
    `Kòb la ap ajoute otomatikman sou balans patnè w pou w vin touche l kach nan biwo Fòtres!`,
  ].join('\n');
  const encoded = encodeURIComponent(message);
  return digits ? `https://wa.me/${digits}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
}

export async function hashDebitCardPin(uid: string, pin4: string): Promise<string> {
  const input = `${uid.trim()}:${pin4.trim()}:FOTRES_PIN_V1`;
  const encoder = new TextEncoder();
  const data = encoder.encode(input);
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const digest = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Fallback deterministic 64-hex hash if subtle crypto is unavailable
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < data.length; i++) {
    h1 ^= data[i];
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= data[i] + i;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`.repeat(
    4
  );
}

export function generateTxnNumber(): string {
  const num = Math.floor(1000 + Math.random() * 9000);
  const suffix = Math.random().toString(36).slice(2, 4).toUpperCase();
  return `#TXN-${num}${suffix}`;
}

export function formatDebitCardWhatsAppAlertText(txn: DebitCardTransaction): string {
  const opLabel =
    txn.mode === 'Peman Boutik Patnè'
      ? `Peman Boutik Patnè (${txn.merchantName || 'Patnè Fòtres'})`
      : `Retrè Kach nan ${txn.branch}`;
  return [
    `💳 ALÈT KAT DEBI FÒTRES (${txn.txnNumber})`,
    `━━━━━━━━━━━━━━━━━━━━━━`,
    `• Kliyan : ${txn.clientName} (${txn.clientCode})`,
    `• Kat Debi : •••• •••• •••• ${txn.cardLast4}`,
    `• Operasyon : ${opLabel}`,
    `• Kanè Epay : ${txn.kanneTitle}`,
    `• Montan Retire / Peye : ${formatGoudDecimal(txn.amount)} Goud`,
    `• Ansyen Balans : ${formatGoudDecimal(txn.previousBalance)} Goud`,
    `• Nouvo Balans ki Rete : ${formatGoudDecimal(txn.newBalance)} Goud`,
    `• Biwo / Ajan : ${txn.branch} (${txn.agentName})`,
    `• Dat & Lè : ${txn.dateLabel} · ${txn.timeLabel}`,
    `━━━━━━━━━━━━━━━━━━━━━━`,
    `✅ Mèsi paske w fè Fòtres Mikro Kredi konfyans! Pa janm pataje Kòd PIN 4 chif ou a ak pèsonn.`,
  ].join('\n');
}

export function buildDebitCardWhatsAppAlertUrl(
  phone: string,
  txn: DebitCardTransaction
): string {
  const digits = normalizePhoneDigits(phone);
  const text = encodeURIComponent(formatDebitCardWhatsAppAlertText(txn));
  return digits ? `https://wa.me/${digits}?text=${text}` : `https://wa.me/?text=${text}`;
}

export function generateReceiptNumber(): string {
  const num = Math.floor(1000 + Math.random() * 9000);
  const suffix = Math.random().toString(36).slice(2, 4).toUpperCase();
  return `#RES-${num}${suffix}`;
}

export function formatDigitalReceiptText(receipt: DigitalReceipt): string {
  return [
    `🧾 RESI DIJITAL OFISYÈL FÒTRES (${receipt.receiptNumber})`,
    `━━━━━━━━━━━━━━━━━━━━━━`,
    `• Kliyan : ${receipt.clientName}`,
    `• Kòd Kliyan : ${receipt.clientCode || 'FMK-KLIYAN'}`,
    `• Operasyon : ${receipt.operationType}`,
    `• Montan : ${formatGoudDecimal(receipt.amount)} Goud`,
    `• Nouvo Balans : ${formatGoudDecimal(receipt.newBalance)} Goud`,
    `• Pwen Fidelite : ${receipt.loyaltyPoints} / 30 Pwen`,
    `• Biwo / Ajan : ${receipt.branch} (${receipt.agentName})`,
    `• Dat & Lè : ${receipt.dateLabel} · ${receipt.timeLabel}`,
    receipt.notes ? `• Nòt : ${receipt.notes}` : '',
    `━━━━━━━━━━━━━━━━━━━━━━`,
    `🚨 AVI SEKIRITE : Tout peman fèt sèlman nan biwo a oswa sou nimewo ofisyèl sit la. Pa bay okenn ajan kòb nan lari !`,
  ]
    .filter(Boolean)
    .join('\n');
}

export function buildWhatsAppReceiptUrl(phone: string, receipt: DigitalReceipt): string {
  const digits = normalizePhoneDigits(phone);
  const text = encodeURIComponent(formatDigitalReceiptText(receipt));
  return digits ? `https://wa.me/${digits}?text=${text}` : `https://wa.me/?text=${text}`;
}

export function calculateBlockedSavings(amount: number, months: number) {
  const raw = Number(amount);
  const safeAmount = Number.isFinite(raw) ? Math.max(0, Math.min(50000000, raw)) : 0;
  const safeMonths = Math.max(1, Math.min(12, Math.round(Number(months) || 1)));
  const monthlyInterest = (safeAmount * BLOCKED_SAVINGS_ANNUAL_RATE) / 12;
  const totalInterest = monthlyInterest * safeMonths;
  const totalReturn = safeAmount + totalInterest;
  return {
    amount: safeAmount,
    months: safeMonths,
    monthlyInterest: Math.round(monthlyInterest * 100) / 100,
    totalInterest: Math.round(totalInterest * 100) / 100,
    totalReturn: Math.round(totalReturn * 100) / 100,
  };
}

export function formatGoudDecimal(val: number): string {
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(val || 0);
}

export function calculateLoan(amount: number, months: number) {
  const raw = Number(amount);
  const safeAmount = Number.isFinite(raw)
    ? Math.max(1000, Math.min(LOAN_MAX_AMOUNT, Math.round(raw)))
    : 25000;
  const safeMonths = Math.max(1, Math.min(12, Math.round(months || 5)));
  const interestTotal = Math.round(safeAmount * 0.3);
  const totalRepayment = safeAmount + interestTotal;
  const insurance2Pct = Math.round(totalRepayment * REPAYMENT_INSURANCE_RATE);
  const monthlyPayment = Math.ceil(totalRepayment / safeMonths);
  const monthlyRate = 30 / safeMonths;
  const haitianDollars = Math.round((safeAmount / 5) * 100) / 100;
  return {
    amount: safeAmount,
    haitianDollars,
    months: safeMonths,
    interestTotal,
    totalRepayment,
    insurance2Pct,
    monthlyPayment,
    monthlyRate,
  };
}

export function formatGoud(val: number): string {
  return new Intl.NumberFormat('en-US').format(Math.round(val || 0));
}

const HT_MONTHS = [
  'Janvye',
  'Fevriye',
  'Mas',
  'Avril',
  'Me',
  'Jen',
  'Jiyè',
  'Out',
  'Septanm',
  'Oktòb',
  'Novanm',
  'Desanm',
];

export function formatDateKeyToKreyol(dateKey: string): string {
  const parts = dateKey.split('-');
  if (parts.length !== 3) return dateKey;
  const year = parts[0];
  const monthIdx = parseInt(parts[1], 10) - 1;
  const day = parseInt(parts[2], 10);
  const monthName = HT_MONTHS[monthIdx] || parts[1];
  return `${day} ${monthName} ${year}`;
}

export function getHaitiTimeInfo(now = new Date()) {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Port-au-Prince',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
  const parts = formatter.formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value || '00';
  const year = get('year');
  const month = get('month');
  const day = get('day');
  let hour = parseInt(get('hour'), 10);
  if (hour === 24) hour = 0;
  const minute = parseInt(get('minute'), 10);
  const second = parseInt(get('second'), 10);

  const dateKey = `${year}-${month}-${day}`;
  const dateLabel = formatDateKeyToKreyol(dateKey);

  let periodSlot: PeriodSlot = '00:00 - 08:00';
  let nextBoundaryHour = 8;
  if (hour >= 8 && hour < 16) {
    periodSlot = '08:00 - 16:00';
    nextBoundaryHour = 16;
  } else if (hour >= 16) {
    periodSlot = '16:00 - 00:00';
    nextBoundaryHour = 24;
  }

  const secondsNow = hour * 3600 + minute * 60 + second;
  const nextBoundarySeconds = nextBoundaryHour * 3600;
  const diff = Math.max(0, nextBoundarySeconds - secondsNow);
  const remH = String(Math.floor(diff / 3600)).padStart(2, '0');
  const remM = String(Math.floor((diff % 3600) / 60)).padStart(2, '0');
  const remS = String(diff % 60).padStart(2, '0');
  const countdown = `${remH}:${remM}:${remS}`;

  const ampm = hour >= 12 ? 'PM' : 'AM';
  const h12 = String(hour % 12 === 0 ? 12 : hour % 12).padStart(2, '0');
  const mStr = String(minute).padStart(2, '0');
  const timeLabel = `${h12}:${mStr} ${ampm}`;

  return {
    dateKey,
    dateLabel,
    timeLabel,
    periodSlot,
    countdown,
  };
}

export function generateSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

const MAX_UPLOAD_WIDTH_PX = 960;
const MAX_UPLOAD_HEIGHT_PX = 1280;
// 215,000 DataURL chars ~= 160 KB binary (150 KB - 200 KB max target, safe under all Firestore rules)
const MAX_UPLOAD_DATAURL_CHARS = 215000;

function encodeCanvasLowData(canvas: HTMLCanvasElement, quality: number): string {
  const webp = canvas.toDataURL('image/webp', quality);
  if (webp.startsWith('data:image/webp')) {
    return webp;
  }
  return canvas.toDataURL('image/jpeg', quality);
}

function fitCanvasToBudget(
  source: CanvasImageSource,
  srcWidth: number,
  srcHeight: number,
  maxWidth: number,
  maxChars: number,
  initialQuality: number
): string {
  let width = srcWidth;
  let height = srcHeight;
  if (width > maxWidth) {
    height = Math.round((height * maxWidth) / width);
    width = maxWidth;
  }
  if (height > MAX_UPLOAD_HEIGHT_PX) {
    width = Math.round((width * MAX_UPLOAD_HEIGHT_PX) / height);
    height = MAX_UPLOAD_HEIGHT_PX;
  }

  const scales = [1, 0.85, 0.72, 0.6, 0.48, 0.36];
  const qualities = [initialQuality, 0.7, 0.58, 0.46, 0.35, 0.25];
  let latest = '';
  let lastCanvas: HTMLCanvasElement | null = null;

  for (const sc of scales) {
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width * sc));
    canvas.height = Math.max(1, Math.round(height * sc));
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas pa disponib.');
    }
    ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
    lastCanvas = canvas;
    for (const q of qualities) {
      latest = encodeCanvasLowData(canvas, q);
      if (latest.length <= maxChars) {
        return latest;
      }
    }
  }

  let shrinkPass = 0;
  while (latest.length > maxChars && shrinkPass < 5 && lastCanvas && lastCanvas.width > 160) {
    shrinkPass += 1;
    const nextCanvas = document.createElement('canvas');
    nextCanvas.width = Math.max(120, Math.round(lastCanvas.width * 0.75));
    nextCanvas.height = Math.max(120, Math.round(lastCanvas.height * 0.75));
    const ctx = nextCanvas.getContext('2d');
    if (!ctx) break;
    ctx.drawImage(source, 0, 0, nextCanvas.width, nextCanvas.height);
    lastCanvas = nextCanvas;
    latest = encodeCanvasLowData(nextCanvas, 0.28);
  }

  return latest;
}

export async function compressImageToDataUrl(
  file: File,
  options: { maxWidth?: number; quality?: number } = {}
): Promise<string> {
  const maxWidth = Math.min(MAX_UPLOAD_WIDTH_PX, options.maxWidth ?? MAX_UPLOAD_WIDTH_PX);
  const quality = Math.min(0.84, options.quality ?? 0.8);

  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file);
      try {
        return fitCanvasToBudget(
          bitmap,
          bitmap.width,
          bitmap.height,
          maxWidth,
          MAX_UPLOAD_DATAURL_CHARS,
          quality
        );
      } finally {
        bitmap.close();
      }
    } catch {
      // Fall back to ObjectURL + HTMLImageElement below
    }
  }

  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Fòma imaj la pa valid.'));
    };
    img.onload = () => {
      try {
        resolve(
          fitCanvasToBudget(
            img,
            img.naturalWidth || img.width,
            img.naturalHeight || img.height,
            maxWidth,
            MAX_UPLOAD_DATAURL_CHARS,
            quality
          )
        );
      } catch (err) {
        reject(err instanceof Error ? err : new Error('Erè nan konpresyon imaj la.'));
      } finally {
        URL.revokeObjectURL(objectUrl);
      }
    };
    img.src = objectUrl;
  });
}

export async function compressIdPhotoFast(
  file: File
): Promise<{ previewDataUrl: string; verifyDataUrl: string }> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file);
      try {
        const previewDataUrl = fitCanvasToBudget(
          bitmap,
          bitmap.width,
          bitmap.height,
          960,
          MAX_UPLOAD_DATAURL_CHARS,
          0.78
        );
        const verifyDataUrl = fitCanvasToBudget(
          bitmap,
          bitmap.width,
          bitmap.height,
          560,
          140000,
          0.65
        );
        return { previewDataUrl, verifyDataUrl };
      } finally {
        bitmap.close();
      }
    } catch {
      // Fall back to ObjectURL + HTMLImageElement below
    }
  }

  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Fòma imaj la pa valid.'));
    };
    img.onload = () => {
      try {
        const w = img.naturalWidth || img.width;
        const h = img.naturalHeight || img.height;
        resolve({
          previewDataUrl: fitCanvasToBudget(img, w, h, 960, MAX_UPLOAD_DATAURL_CHARS, 0.78),
          verifyDataUrl: fitCanvasToBudget(img, w, h, 560, 140000, 0.65),
        });
      } catch (err) {
        reject(err instanceof Error ? err : new Error('Erè nan konpresyon imaj la.'));
      } finally {
        URL.revokeObjectURL(objectUrl);
      }
    };
    img.src = objectUrl;
  });
}

export function formatTimestampHaiti(ts: unknown): {
  dateKey: string;
  dateLabel: string;
  timeLabel: string;
  periodSlot: PeriodSlot;
  ms: number;
} | null {
  let dt: Date | null = null;
  if (ts && typeof ts === 'object' && 'toDate' in ts) {
    dt = (ts as { toDate: () => Date }).toDate();
  } else if (ts && typeof ts === 'object' && 'seconds' in ts) {
    const sec = Number((ts as { seconds?: unknown }).seconds);
    if (Number.isFinite(sec)) dt = new Date(sec * 1000);
  } else if (typeof ts === 'number' && Number.isFinite(ts) && ts > 0) {
    dt = new Date(ts);
  } else if (ts instanceof Date) {
    dt = ts;
  } else if (typeof ts === 'string' && ts) {
    const parsed = new Date(ts);
    if (!Number.isNaN(parsed.getTime())) dt = parsed;
  }
  if (!dt) return null;
  const info = getHaitiTimeInfo(dt);
  return {
    dateKey: info.dateKey,
    dateLabel: info.dateLabel,
    timeLabel: info.timeLabel,
    periodSlot: info.periodSlot,
    ms: dt.getTime(),
  };
}

export function getKanneActivityStatus(kanne: KanneSabotay): {
  openedAtLabel: string;
  lastPaymentLabel: string;
  daysSinceLastPayment: number;
  inactivitySummary: string;
  severity: 'active' | 'warn' | 'stale';
} {
  const createdInfo = formatTimestampHaiti(kanne.createdAt);
  const updatedInfo = formatTimestampHaiti(kanne.updatedAt);
  const openedAtLabel = createdInfo
    ? `${createdInfo.dateLabel} · ${createdInfo.timeLabel}`
    : 'Poko gen dat ouvèti';

  const filled = Number(kanne.filledCases || 0);
  const lastPaymentLabel =
    filled > 0
      ? kanne.lastDepositAtLabel ||
        (updatedInfo ? `${updatedInfo.dateLabel} · ${updatedInfo.timeLabel}` : openedAtLabel)
      : 'Poko janm peye';

  const refMs =
    filled === 0
      ? createdInfo?.ms || updatedInfo?.ms || 0
      : updatedInfo?.ms || createdInfo?.ms || 0;
  const daysSinceLastPayment =
    refMs > 0 ? Math.max(0, Math.floor((Date.now() - refMs) / (24 * 60 * 60 * 1000))) : 0;

  let inactivitySummary: string;
  if (kanne.status === 'Retire') {
    inactivitySummary = `Kanè retire (${daysSinceLastPayment === 0 ? 'jodi a' : `depi ${daysSinceLastPayment} jou`})`;
  } else if (filled === 0) {
    inactivitySummary =
      daysSinceLastPayment === 0
        ? 'Poko janm peye (Ouvè jodi a)'
        : `Poko janm peye depi ${daysSinceLastPayment} jou`;
  } else if (daysSinceLastPayment === 0) {
    inactivitySummary = `Peye jodi a (${lastPaymentLabel})`;
  } else {
    inactivitySummary = `Pa peye depi ${daysSinceLastPayment} jou (${lastPaymentLabel})`;
  }

  const severity: 'active' | 'warn' | 'stale' =
    kanne.status === 'Retire' ||
    daysSinceLastPayment >= 7 ||
    (filled === 0 && daysSinceLastPayment >= 2)
      ? 'stale'
      : daysSinceLastPayment >= 2 || filled === 0
        ? 'warn'
        : 'active';

  return {
    openedAtLabel,
    lastPaymentLabel,
    daysSinceLastPayment,
    inactivitySummary,
    severity,
  };
}

export function getAppTimestampMs(val: unknown): number {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (val instanceof Date) return Number.isFinite(val.getTime()) ? val.getTime() : 0;
  if (val && typeof val === 'object') {
    const obj = val as { toMillis?: () => number; seconds?: number };
    if (typeof obj.toMillis === 'function') {
      return obj.toMillis();
    }
    if (typeof obj.seconds === 'number') {
      return obj.seconds * 1000;
    }
  }
  return 0;
}

export function getLoanTestCooldown(
  applications: LoanApplication[],
  userId?: string,
  nowMs = Date.now()
): {
  isBlocked: boolean;
  remainingDays: number;
  failedAtMs: number;
  unlockAtMs: number;
  unlockDateLabel: string;
  failedApp: LoanApplication | null;
} {
  const scoped = userId
    ? applications.filter((a) => a.userId === userId)
    : applications;

  let latestFailedApp: LoanApplication | null = null;
  let latestFailedAtMs = 0;

  for (const app of scoped) {
    if (app.status === '⏳ Pa Pase Tès la (Bloke 15 Jou)') {
      const candidateMs =
        Number(app.testFailedAtMs || 0) ||
        getAppTimestampMs(app.updatedAt) ||
        getAppTimestampMs(app.createdAt);
      if (candidateMs > latestFailedAtMs) {
        latestFailedAtMs = candidateMs;
        latestFailedApp = app;
      }
    }
  }

  if (!latestFailedApp || latestFailedAtMs <= 0) {
    return {
      isBlocked: false,
      remainingDays: 0,
      failedAtMs: 0,
      unlockAtMs: 0,
      unlockDateLabel: '',
      failedApp: null,
    };
  }

  // If a newer application already passed the evaluation test or was approved, clear the block
  const hasNewerPass = scoped.some((app) => {
    if (app.status !== '🎉 Kalifye pou Prè' && app.status !== 'Apwouve') return false;
    const evalMs = getAppTimestampMs(app.updatedAt) || getAppTimestampMs(app.createdAt);
    return evalMs > latestFailedAtMs;
  });

  if (hasNewerPass) {
    return {
      isBlocked: false,
      remainingDays: 0,
      failedAtMs: latestFailedAtMs,
      unlockAtMs: 0,
      unlockDateLabel: '',
      failedApp: latestFailedApp,
    };
  }

  const unlockAtMs = latestFailedAtMs + TEST_FAIL_COOLDOWN_MS;
  const remainingMs = unlockAtMs - nowMs;
  if (remainingMs <= 0) {
    return {
      isBlocked: false,
      remainingDays: 0,
      failedAtMs: latestFailedAtMs,
      unlockAtMs,
      unlockDateLabel: getHaitiTimeInfo(new Date(unlockAtMs)).dateLabel,
      failedApp: latestFailedApp,
    };
  }

  const remainingDays = Math.max(1, Math.ceil(remainingMs / (24 * 60 * 60 * 1000)));
  return {
    isBlocked: true,
    remainingDays,
    failedAtMs: latestFailedAtMs,
    unlockAtMs,
    unlockDateLabel: getHaitiTimeInfo(new Date(unlockAtMs)).dateLabel,
    failedApp: latestFailedApp,
  };
}

export function getLoanEvaluationUnlockInfo(
  app: LoanApplication,
  nowMs = Date.now()
): {
  isEligibleStatus: boolean;
  isUnlocked: boolean;
  remainingDays: number;
  unlockAtMs: number;
  unlockDateLabel: string;
  simulatedByAdmin: boolean;
} {
  if (app.status !== 'Ankou') {
    return {
      isEligibleStatus: false,
      isUnlocked: false,
      remainingDays: 0,
      unlockAtMs: 0,
      unlockDateLabel: '',
      simulatedByAdmin: false,
    };
  }

  const simulatedByAdmin =
    typeof app.testUnlockedAtMs === 'number' && app.testUnlockedAtMs > 0;
  const createdMs = getAppTimestampMs(app.createdAt) || nowMs;
  const unlockAtMs = simulatedByAdmin ? Number(app.testUnlockedAtMs) : createdMs + TEST_UNLOCK_MS;
  const remainingMs = unlockAtMs - nowMs;

  if (remainingMs <= 0) {
    return {
      isEligibleStatus: true,
      isUnlocked: true,
      remainingDays: 0,
      unlockAtMs,
      unlockDateLabel: getHaitiTimeInfo(new Date(unlockAtMs)).dateLabel,
      simulatedByAdmin,
    };
  }

  const remainingDays = Math.max(1, Math.ceil(remainingMs / (24 * 60 * 60 * 1000)));
  return {
    isEligibleStatus: true,
    isUnlocked: false,
    remainingDays,
    unlockAtMs,
    unlockDateLabel: getHaitiTimeInfo(new Date(unlockAtMs)).dateLabel,
    simulatedByAdmin,
  };
}

export function getLoanTestDeadlineInfo(
  app: LoanApplication,
  nowMs = Date.now()
): {
  hasDeadline: boolean;
  deadlineMs: number;
  remainingMs: number;
  remainingHours: number;
  remainingMinutes: number;
  deadlineLabel: string;
  isExpired: boolean;
} {
  if (app.status !== 'Ankou') {
    return {
      hasDeadline: false,
      deadlineMs: 0,
      remainingMs: 0,
      remainingHours: 0,
      remainingMinutes: 0,
      deadlineLabel: '',
      isExpired: false,
    };
  }
  const createdMs = getAppTimestampMs(app.createdAt) || nowMs;
  const deadlineMs =
    typeof app.testDeadlineMs === 'number' && app.testDeadlineMs > 0
      ? app.testDeadlineMs
      : createdMs + LOAN_TEST_DEADLINE_MS;
  const remainingMs = deadlineMs - nowMs;
  const info = getHaitiTimeInfo(new Date(deadlineMs));
  const deadlineLabel = `${info.dateLabel} · ${info.timeLabel}`;

  if (remainingMs <= 0) {
    return {
      hasDeadline: true,
      deadlineMs,
      remainingMs: 0,
      remainingHours: 0,
      remainingMinutes: 0,
      deadlineLabel,
      isExpired: true,
    };
  }

  const totalMinutes = Math.floor(remainingMs / (60 * 1000));
  const remainingHours = Math.floor(totalMinutes / 60);
  const remainingMinutes = totalMinutes % 60;
  return {
    hasDeadline: true,
    deadlineMs,
    remainingMs,
    remainingHours,
    remainingMinutes,
    deadlineLabel,
    isExpired: false,
  };
}

export function resolveLoanWorkflowStage(app: LoanApplication): LoanWorkflowStage {
  if (app.status === 'Apwouve') return 'pre_apwouve_pou_retire';
  if (app.status === '⏳ Pa Pase Tès la (Bloke 15 Jou)') return 'echwe_tes_bloke';
  if (app.status === 'Pa Kalifye') {
    return app.workflowStage === 'anile_48h_ekspire' ? 'anile_48h_ekspire' : 'rejet_final';
  }
  if (app.status === '🎉 Kalifye pou Prè') {
    if (
      app.workflowStage === 'verifikasyon_administrasyon' ||
      app.fieldSupervisionStatus === 'Valide'
    ) {
      return 'verifikasyon_administrasyon';
    }
    return 'sipevizyon_ankete_teren';
  }
  return 'tann_tes_evalyasyon';
}

export function generateAutoTournamentCode(year?: number): string {
  const yr = year || Number(getHaitiTimeInfo().dateKey.slice(0, 4)) || 2026;
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase().replace(/[^A-Z0-9]/g, '7');
  return `TDS-${yr}-${rand}`;
}

export function generateAutoInsuranceCode(year?: number): string {
  const yr = year || Number(getHaitiTimeInfo().dateKey.slice(0, 4)) || 2026;
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase().replace(/[^A-Z0-9]/g, '7');
  return `FTR-ASR-${yr}-${rand}`;
}

export function verifyIncidentDateAndYear(
  incidentDate: string,
  documentYear: number,
  hardshipType: InsuranceHardshipType
): {
  status: InsuranceDateVerificationStatus;
  note: string;
} {
  const haitiInfo = getHaitiTimeInfo();
  const todayDate = new Date(`${haitiInfo.dateKey}T12:00:00Z`);
  const parsedIncident = new Date(`${incidentDate}T12:00:00Z`);
  const currentYear = Number(haitiInfo.dateKey.slice(0, 4));
  const incidentYear = Number(incidentDate.slice(0, 4));

  if (Number.isNaN(parsedIncident.getTime()) || incidentDate.length !== 10) {
    return {
      status: 'Avètisman Dat/Ane',
      note: 'Dat evènman an pa nan bon fòma (AAAA-MM-JJ).',
    };
  }

  const diffMs = todayDate.getTime() - parsedIncident.getTime();
  const diffDays = Math.round(diffMs / (1000 * 60 * 60 * 24));

  if (diffDays < -2) {
    return {
      status: 'Avètisman Dat/Ane',
      note: `Dat sa a (${incidentDate}) nan fiti pa rapò ak dat jodi a an Ayiti (${haitiInfo.dateKey}). Verifye pyès la byen!`,
    };
  }

  if (incidentYear !== documentYear) {
    return {
      status: 'Avètisman Dat/Ane',
      note: `Ane dat evènman an (${incidentYear}) pa matche ak ane sou dokiman an (${documentYear}).`,
    };
  }

  if (hardshipType === 'Peye lekòl timoun') {
    if (documentYear < currentYear - 1 || documentYear > currentYear + 1) {
      return {
        status: 'Avètisman Dat/Ane',
        note: `Ane eskolè ${documentYear} pa koresponn ak ane kouran an (${currentYear}). Verifye kanè / resi lekòl la.`,
      };
    }
    return {
      status: 'Verifye Ane Kouran',
      note: `Ane lekòl (${documentYear}) ak dat (${incidentDate}) verifye pou ane kouran an (${diffDays} jou).`,
    };
  }

  if (hardshipType === 'Lanmò nan fanmi') {
    if (documentYear < currentYear || diffDays > 60) {
      return {
        status: 'Avètisman Dat/Ane',
        note: `Dat desè a (${incidentDate}, ane ${documentYear}) depase 60 jou oswa soti nan yon lòt ane (${diffDays} jou).`,
      };
    }
    return {
      status: 'Verifye Ane Kouran',
      note: `Dat ak ane desè a (${incidentDate}, ${diffDays} jou) verifye kòm resan nan ane ${currentYear}.`,
    };
  }

  if (diffDays > 90 || documentYear < currentYear) {
    return {
      status: 'Avètisman Dat/Ane',
      note: `Evènman an gen ${diffDays} jou depi l pase (ane ${documentYear}). Anketè teren dwe tcheke l ak atansyon.`,
    };
  }

  return {
    status: 'Verifye Ane Kouran',
    note: `Dat (${incidentDate}) ak ane (${documentYear}) verifye kòm valid (${Math.max(0, diffDays)} jou).`,
  };
}

export function calculateAutoInsurancePauseDays(
  claim: Pick<InsuranceClaim, 'hardshipType' | 'description' | 'fieldInvestigationStatus'>
): {
  days: number;
  severityLabel: string;
  reason: string;
} {
  if (claim.fieldInvestigationStatus === 'Pa Konfime') {
    return {
      days: 0,
      severityLabel: 'Pa Konfime sou Teren',
      reason: 'Anketè teren an make ka sa a Pa Konfime; 0 jou poz rekòmande.',
    };
  }

  const desc = (claim.description || '').toLowerCase();
  const hasSevereKeyword =
    /lopital|operasyon|aksidan|dife|inondasyon|siklonn|kraze|pèt total|tout machandiz|plizyè/.test(
      desc
    );

  switch (claim.hardshipType) {
    case 'Lanmò nan fanmi': {
      const days = hasSevereKeyword ? 35 : 30;
      return {
        days,
        severityLabel: `Ka Majè (${days} Jou Poz)`,
        reason:
          'Lanmò nan fanmi: sistèm nan bay 30 jou poz solidè (oswa 35 jou pou ka pi konplèks) pou fanmi an ka òganize dèy la san presyon.',
      };
    }
    case 'Malè / Maladi grav': {
      const days = hasSevereKeyword ? 30 : 21;
      return {
        days,
        severityLabel: `Maladi / Malè Grav (${days} Jou Poz)`,
        reason: hasSevereKeyword
          ? 'Maladi grav ak siy lopital/aksidan: 30 jou poz rekòmande pou retablisman kliyan an.'
          : 'Malè / maladi grav: 21 jou poz (3 semèn) rekòmande pou kliyan an ka pran swen sante l.',
      };
    }
    case 'Vòl nan biznis ou': {
      const days = hasSevereKeyword ? 30 : 21;
      return {
        days,
        severityLabel: `Vòl nan Biznis (${days} Jou Poz)`,
        reason: hasSevereKeyword
          ? 'Vòl total / gwo pèt nan biznis: 30 jou poz pou kliyan an ka remonte komès li.'
          : 'Vòl nan biznis: 21 jou poz (3 semèn) rekòmande pou kliyan an ka refè stok li.',
      };
    }
    case 'Peye lekòl timoun': {
      const days = hasSevereKeyword ? 21 : 14;
      return {
        days,
        severityLabel: `Lekòl Timoun (${days} Jou Poz)`,
        reason: hasSevereKeyword
          ? 'Plizyè timoun / frè lekòl lou: 21 jou poz rekòmande.'
          : 'Difikilte pou peye lekòl timoun: 14 jou poz (2 semèn) rekòmande pandan rantre/egzamen lekòl.',
      };
    }
    case 'Ti pwoblèm (Poz sou prè)': {
      const days = hasSevereKeyword ? 14 : 10;
      return {
        days,
        severityLabel: `Ti Poz Rapid (${days} Jou Poz)`,
        reason: 'Ti enprevi biznis: 10 a 14 jou poz kout rekòmande pou kliyan an reprann ritm peman l.',
      };
    }
    default: {
      const days = hasSevereKeyword ? 21 : 14;
      return {
        days,
        severityLabel: `Lòt Enprevi (${days} Jou Poz)`,
        reason: hasSevereKeyword
          ? 'Enprevi grav detekte nan eksplikasyon kliyan an: 21 jou poz rekòmande.'
          : 'Lòt enprevi estanda: 14 jou poz (2 semèn) rekòmande.',
      };
    }
  }
}

export function checkIdExpiryDate(expiryDate: string): {
  expired: boolean;
  message: string;
} {
  const clean = expiryDate.trim();
  if (!clean) {
    return { expired: false, message: '' };
  }
  const haitiDateKey = getHaitiTimeInfo().dateKey;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(clean)) {
    return { expired: false, message: 'Fòma dat ekspirasyon an dwe AAAA-MM-JJ.' };
  }
  if (clean < haitiDateKey) {
    return {
      expired: true,
      message: `Pyès sa a ESPIRE (dat ekspirasyon: ${clean}, jodi a se ${haitiDateKey}). Tanpri itilize yon pyès idantite ki toujou valab.`,
    };
  }
  return {
    expired: false,
    message: `Dat ekspirasyon (${clean}) toujou valab.`,
  };
}

export async function analyzeIdClarityLocally(dataUrl: string): Promise<{
  isClear: boolean;
  reason?: string;
}> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      if (img.width < 260 || img.height < 160) {
        resolve({
          isClear: false,
          reason:
            'Foto pyès idantite a twò piti oubyen li pa byen parèt klè. Pran yon foto ki pi pre ak pi klè kote tout kat la parèt.',
        });
        return;
      }
      const sampleW = 160;
      const sampleH = Math.max(90, Math.round((sampleW * img.height) / img.width));
      const canvas = document.createElement('canvas');
      canvas.width = sampleW;
      canvas.height = sampleH;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve({ isClear: true });
        return;
      }
      ctx.drawImage(img, 0, 0, sampleW, sampleH);
      const pixels = ctx.getImageData(0, 0, sampleW, sampleH).data;
      let sumLum = 0;
      let edgeSum = 0;
      const lums = new Float32Array(sampleW * sampleH);
      for (let i = 0; i < sampleW * sampleH; i++) {
        const lum = 0.299 * pixels[i * 4] + 0.587 * pixels[i * 4 + 1] + 0.114 * pixels[i * 4 + 2];
        lums[i] = lum;
        sumLum += lum;
      }
      const avgLum = sumLum / (sampleW * sampleH);
      for (let y = 1; y < sampleH - 1; y++) {
        for (let x = 1; x < sampleW - 1; x++) {
          const idx = y * sampleW + x;
          const lap = Math.abs(
            4 * lums[idx] - lums[idx - 1] - lums[idx + 1] - lums[idx - sampleW] - lums[idx + sampleW]
          );
          edgeSum += lap;
        }
      }
      const avgEdge = edgeSum / ((sampleW - 2) * (sampleH - 2));

      if (avgLum < 30) {
        resolve({
          isClear: false,
          reason:
            '⚠️ PYÈS LA MAL PARÈT : Foto a twò flou, twò nwa, oswa koupe. Tanpri pran yon lòt foto ki pi klè.',
        });
        return;
      }
      if (avgLum > 248 && avgEdge < 5) {
        resolve({
          isClear: false,
          reason:
            '⚠️ PYÈS LA MAL PARÈT : Foto a twò flou, twò nwa, oswa koupe. Tanpri pran yon lòt foto ki pi klè.',
        });
        return;
      }
      if (avgEdge < 3.5) {
        resolve({
          isClear: false,
          reason:
            '⚠️ PYÈS LA MAL PARÈT : Foto a twò flou, twò nwa, oswa koupe. Tanpri pran yon lòt foto ki pi klè.',
        });
        return;
      }
      resolve({ isClear: true });
    };
    img.onerror = () => resolve({ isClear: false, reason: 'Enposib li imaj la. Eseye yon lòt foto.' });
    img.src = dataUrl;
  });
}

export interface MarketBulletin {
  usdBuyRate: number;
  usdSellRate: number;
  usdReferenceRate: number;
  rateNote: string;
  seasonLabel: string;
  topSellingGoods: string[];
  marketTrendsSummary: string;
  bossTipTitle: string;
  bossTipBody: string;
  updatedByName: string;
  updatedAtLabel: string;
  updatedAt?: unknown;
}

export const DEFAULT_MARKET_BULLETIN: MarketBulletin = {
  usdBuyRate: 130.5,
  usdSellRate: 133.0,
  usdReferenceRate: 131.75,
  rateNote:
    'Kalkile pri machandiz ou yo selon to dola jounen an pou ou pa pèdi sou kapital ou lè w ap ranplase stok la.',
  seasonLabel: 'Tandans Aktyèl · Komès & Pwovizyon',
  topSellingGoods: [
    'Manje debaz (Diri, Lwil, Pwa, Farin, Sik)',
    'Pwodui ijyèn, savon & pwodui kosmetik chak jou',
    'Founiti lekòl, kaye, plim & sakado',
    'Rad, soulye & atik preparasyon pou fèt fen ane',
    'Akseswa telefòn, kat rechaj & ti elektwonik',
    'Bwason fre, dlo potab & ti goute rapid nan mache',
  ],
  marketTrendsSummary:
    'Machandiz ki woule chak jou (manje debaz ak pwodui ijyèn) pote lajan kach pi vit pou peye prè san presyon. Evite bloke tout kapital ou nan yon sèl atik ki vann dousman.',
  bossTipTitle: 'Konsèy Bòs la · Pwoteje Marge Benefis Ou',
  bossTipBody:
    'Toujou verifye pri founisè a ak to dola jounen an anvan ou fikse pri vann ou. Sere omwen 30% nan benefis nèt ou pou ranplase stok ki koute pi chè lè pri mache a monte, epi bay kliyan fidèl ou bon akèy ak pri klè.',
  updatedByName: 'Direksyon Mache Fòtres',
  updatedAtLabel: 'Mizajou Ofisyèl Jounen an',
};

export interface TestimonialItem {
  id: string;
  name: string;
  zone: string;
  businessType: string;
  quote: string;
  photoPreview?: string;
}

export interface TestimonialsConfig {
  enabled: boolean;
  items: TestimonialItem[];
  updatedByName: string;
  updatedAtLabel: string;
  updatedAt?: unknown;
}

export const DEFAULT_TESTIMONIALS_CONFIG: TestimonialsConfig = {
  enabled: true,
  items: [
    {
      id: 't1',
      name: 'Rosemene Jean-Baptiste',
      zone: 'Delmas 24',
      businessType: 'Komès Pwovizyon & Diri',
      quote:
        'Depi m te kòmanse pran prè rapid nan biwo Delmas 24 la, mwen double stok diri ak lwil mwen an. Sistèm 3 Bwat nan Akademi an ede m toujou peye vèsman m alè san pyès strès.',
      photoPreview: '',
    },
    {
      id: 't2',
      name: 'Jean-Claude Pierre',
      zone: 'Solino',
      businessType: 'Boutik Pwodui Ijyèn & Kosmetik',
      quote:
        'Ti Kanè Sabotay la ak Kat Debi Fòtres la chanje fason mwen sere kòb chak jou. Lè m gen yon bezwen nan boutik la, ajan Solino yo toujou resevwa m rapid ak resi dijital klè.',
      photoPreview: '',
    },
    {
      id: 't3',
      name: 'Marie-Ange Désir',
      zone: 'Delmas 30',
      businessType: 'Machann Rad & Atik Lekòl',
      quote:
        'Mwen te pase Tès Evalyasyon an depi premye fwa a e anketè teren an te vizite m vit. Sèvis Asirans Ti Machann nan ban m kè poze pou m travay pou fanmi m.',
      photoPreview: '',
    },
  ],
  updatedByName: 'Direksyon Fòtres',
  updatedAtLabel: 'Temwayaj Kliyan Ofisyèl',
};

export type GameId = 'wou_chans' | 'kat_grate' | 'bwat_kado' | 'defi_konesans';

export type GameGiftRewardType =
  | 'cash_10000'
  | 'cash_5000'
  | 'bonus_epay_1000'
  | 'free_registration'
  | 'interest_10pct_off'
  | 'tourney_ticket'
  | 'good_luck';

export type GameGiftStatus =
  | '⏳ Tann Verifikasyon 24h'
  | '✅ Valide & Kado Voye'
  | '❌ Rejte';

export interface GameGiftClaim {
  id: string;
  userId: string;
  clientCode: string;
  fullName: string;
  phone: string;
  gameId: GameId;
  gameName: string;
  sourceRegistrationId: string;
  giftCode: string;
  rewardType: GameGiftRewardType;
  rewardLabel: string;
  cashValueGoud: number;
  status: GameGiftStatus;
  adminNote: string;
  verifiedByAdmin: string;
  verifiedAtLabel?: string;
  playedAtLabel: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface RegisteredGamePlay {
  playKey: string;
  userId: string;
  gameId: GameId;
  gameName: string;
  sourceRegistrationId: string;
  rewardType: GameGiftRewardType;
  rewardLabel: string;
  giftCode: string;
  createdAt?: unknown;
}

export const SOLO_127_JACKPOT_STEP = 127;

export interface GameStats {
  totalGamesPlayed: number;
  totalCashCommittedGoud: number;
  cash10000WonCount?: number;
  updatedAt?: unknown;
}

export const EMPTY_GAME_STATS: GameStats = {
  totalGamesPlayed: 0,
  totalCashCommittedGoud: 0,
  cash10000WonCount: 0,
};

export const GAME_CATALOG: ReadonlyArray<{
  id: GameId;
  numberLabel: string;
  name: string;
  shortDesc: string;
}> = [
  {
    id: 'wou_chans',
    numberLabel: 'Jwèt 1',
    name: 'Wou Chans Fòtres',
    shortDesc: 'Vire wou ofisyèl la pou w dekouvri kado pa w la an dirèk.',
  },
  {
    id: 'kat_grate',
    numberLabel: 'Jwèt 2',
    name: 'Kat Grate Chans',
    shortDesc: 'Pase dwèt ou oswa sourit la sou kat la pou w grate l epi wè si w genyen.',
  },
  {
    id: 'bwat_kado',
    numberLabel: 'Jwèt 3',
    name: 'Bwat Kado Mistè',
    shortDesc: 'Chwazi epi klike sou 1 sèl pami 3 bwat kado ki fèmen yo.',
  },
  {
    id: 'defi_konesans',
    numberLabel: 'Jwèt 4',
    name: 'Defi Konesans Rapid',
    shortDesc: 'Reponn 3 kesyon kilti jeneral ak spò an Kreyòl nan 30 segonn.',
  },
];

export type SolPlanId = 'sol_100' | 'sol_150' | 'sol_250' | 'sol_500' | 'sol_1000';

export interface SolPlanDefinition {
  id: SolPlanId;
  label: string;
  dailyAmountGoud: number;
  seatsCount: number;
  payoutDaysInterval: number;
  officeFeeRate: number;
  grossPoolGoud: number;
  officeFeeGoud: number;
  netPayoutGoud: number;
}

export const SOL_PLANS: readonly SolPlanDefinition[] = [
  {
    id: 'sol_100',
    label: 'Sòl 100 G / Jou',
    dailyAmountGoud: 100,
    seatsCount: 15,
    payoutDaysInterval: 8,
    officeFeeRate: 0.05,
    grossPoolGoud: 12000,
    officeFeeGoud: 600,
    netPayoutGoud: 11400,
  },
  {
    id: 'sol_150',
    label: 'Sòl 150 G / Jou',
    dailyAmountGoud: 150,
    seatsCount: 15,
    payoutDaysInterval: 8,
    officeFeeRate: 0.05,
    grossPoolGoud: 18000,
    officeFeeGoud: 900,
    netPayoutGoud: 17100,
  },
  {
    id: 'sol_250',
    label: 'Sòl 250 G / Jou',
    dailyAmountGoud: 250,
    seatsCount: 15,
    payoutDaysInterval: 8,
    officeFeeRate: 0.05,
    grossPoolGoud: 30000,
    officeFeeGoud: 1500,
    netPayoutGoud: 28500,
  },
  {
    id: 'sol_500',
    label: 'Sòl 500 G / Jou',
    dailyAmountGoud: 500,
    seatsCount: 15,
    payoutDaysInterval: 8,
    officeFeeRate: 0.05,
    grossPoolGoud: 60000,
    officeFeeGoud: 3000,
    netPayoutGoud: 57000,
  },
  {
    id: 'sol_1000',
    label: 'Sòl 1,000 G / Jou',
    dailyAmountGoud: 1000,
    seatsCount: 15,
    payoutDaysInterval: 8,
    officeFeeRate: 0.05,
    grossPoolGoud: 120000,
    officeFeeGoud: 6000,
    netPayoutGoud: 114000,
  },
];

export interface SolMembership {
  id: string;
  planId: SolPlanId;
  groupNumber: number;
  seatNumber: number;
  dailyAmountGoud: number;
  netPayoutGoud: number;
  userId: string;
  clientCode: string;
  fullName: string;
  phone: string;
  phoneNormalized: string;
  businessAddress: string;
  guarantorName: string;
  idType: 'CIN' | 'Lisans Kondwi' | 'Paspò';
  idNumber: string;
  idPhotoPreview: string;
  facePhotoPreview: string;
  idVerificationStatus?: IdVerificationStatus;
  faceVerified: boolean;
  daysPaidCount: number;
  totalPaidGoud: number;
  lastPaymentDateKey: string;
  lastPaymentAtLabel: string;
  enrolledByType: 'Kliyan Sou Sit' | 'Ajan Biwo';
  enrolledByName: string;
  enrolledByAgentCode?: string;
  status: 'Aktif' | 'Touche';
  joinedDateKey: string;
  joinedAtMs: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SolPayment {
  id: string;
  membershipId: string;
  planId: SolPlanId;
  seatNumber: number;
  userId: string;
  fullName: string;
  phone: string;
  amountGoud: number;
  paymentMethod: 'Biwo Delmas 24' | 'Biwo Solino' | 'MonCash' | 'Natcash';
  dateKey: string;
  paidAtLabel: string;
  recordedBy: string;
  recordedByCode?: string;
  createdAt?: unknown;
}

export interface CloudBackupRecord {
  id: string;
  dateKey: string;
  dateLabel: string;
  timeLabel: string;
  trigger: 'nightly_auto' | 'manual_admin';
  totalClients: number;
  totalLoans: number;
  totalPayments: number;
  totalKanne: number;
  totalSolMemberships: number;
  totalSolPayments: number;
  totalReceiptArchive: number;
  summaryJson: string;
  createdByEmail: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SolSeatLock {
  id: string;
  planId: SolPlanId;
  groupNumber: number;
  seatNumber: number;
  taken: boolean;
  updatedAt?: unknown;
}

export type JackpotTier = 'MAX' | 'SILVER' | 'BRONZE';

export const JACKPOT_LEVELS: ReadonlyArray<{
  tier: JackpotTier;
  rankLabel: string;
  title: string;
  prizeGoud: number;
}> = [
  { tier: 'MAX', rankLabel: 'Nivo 1', title: 'JACKPOT MAX', prizeGoud: 10000 },
  { tier: 'SILVER', rankLabel: 'Nivo 2', title: 'JACKPOT SILVER', prizeGoud: 5000 },
  { tier: 'BRONZE', rankLabel: 'Nivo 3', title: 'JACKPOT BRONZE', prizeGoud: 2000 },
];

export interface JackpotState {
  cycleNumber: number;
  cyclePoolGoud: number;
  totalCyclesCompleted: number;
  lastDrawAtLabel?: string;
  updatedAt?: unknown;
}

export const EMPTY_JACKPOT_STATE: JackpotState = {
  cycleNumber: 1,
  cyclePoolGoud: 0,
  totalCyclesCompleted: 0,
  lastDrawAtLabel: '',
};

export interface JackpotCycleEntry {
  id: string;
  cycleNumber: number;
  userId: string;
  clientCode: string;
  fullName: string;
  phone: string;
  amountGoud: number;
  sourceService: string;
  createdAt?: unknown;
}

export interface JackpotWinnerRecord {
  id: string;
  cycleNumber: number;
  tier: JackpotTier;
  prizeGoud: number;
  userId: string;
  clientCode: string;
  fullName: string;
  phone: string;
  sourceService: string;
  payoutStatus: 'Tann Pèman Biwo' | 'Peye';
  drawnAtLabel: string;
  paidAtLabel?: string;
  paidByAdmin?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type OfficeDossierCategory = 'kesye_biwo' | 'anket_teren';

export interface OfficeDossierBackup {
  id: string;
  dossierCategory: OfficeDossierCategory;
  dossierNumber: string;
  fullName: string;
  cinOrNif: string;
  phone: string;
  phoneNormalized?: string;
  address: string;
  serviceOrLoanType: string;
  amountGoud: number;
  gpsLocation?: string;
  fieldEvaluationSummary?: string;
  documentPhotoUrl: string;
  extraPhoto2Url?: string;
  extraPhoto3Url?: string;
  notes: string;
  recordedByUid: string;
  recordedByCode: string;
  recordedByRole: 'Kesye Biwo' | 'Anketè Teren' | 'Toulede' | 'Admin';
  recordedByZone: string;
  dateLabel: string;
  timeLabel: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type SolidarityGroupFrequency = 'Chak Semèn' | 'Chak 2 Semèn' | 'Chak Mwa';
export type SolidarityGroupWeeklyStatus = 'Peye' | 'An Reta';
export type SolidarityGroupPayoutStatus = 'Poko Touche' | 'Deja Touche';

export const SOLIDARITY_GROUP_LATE_FEE_GOUD_PER_DAY = 50;

export interface SolidarityGroup {
  id: string;
  inviteCode: string;
  groupName: string;
  leaderName: string;
  leaderUserId: string;
  contributionAmountGoud: number;
  frequencyLabel: SolidarityGroupFrequency;
  maxMembers: number;
  memberCount: number;
  currentWeek: number;
  guaranteeFundGoud: number;
  lateFeePerDayGoud: number;
  memberUserIds: string[];
  status: 'Aktif' | 'Konplete';
  createdAtLabel: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SolidarityGroupCodeLookup {
  inviteCode: string;
  groupId: string;
  groupName: string;
  leaderName: string;
  contributionAmountGoud: number;
  maxMembers: number;
  status: 'Aktif' | 'Konplete';
  updatedAt?: unknown;
}

export interface SolidarityGroupMember {
  id: string;
  groupId: string;
  userId: string;
  fullName: string;
  phone: string;
  weeklyStatus: SolidarityGroupWeeklyStatus;
  lastPaidWeek: number;
  lastPaidAtLabel: string;
  lastContributionReceipt: string;
  payoutStatus: SolidarityGroupPayoutStatus;
  payoutOrder: number;
  expectedPayoutDate: string;
  paidOutDate: string;
  payoutAmountGoud: number;
  payoutReceiptNumber: string;
  paidOutByAgentName: string;
  paidOutByAgentCode: string;
  joinedAtLabel: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export const LOAN_TOPUP_MIN_PAID_PERCENT = 75;
export const LOAN_TOPUP_MIN_AMOUNT_GOUD = 5000;
export const LOAN_TOPUP_MAX_AMOUNT_GOUD = 15000;
export const LOAN_LATE_PENALTY_GOUD_PER_DAY = 50;

export type LoanTopUpStatus = 'Ankou' | 'Apwouve' | 'Remèt' | 'Rejte';

export interface LoanTopUpRequest {
  id: string;
  userId: string;
  clientCode: string;
  clientName: string;
  clientPhone: string;
  loanApplicationId: string;
  loanReferenceCode: string;
  originalLoanAmountGoud: number;
  originalTotalRepaymentGoud: number;
  paidAmountAtRequestGoud: number;
  paidPercentAtRequest: number;
  requestedAmountGoud: number;
  topUpTotalRepaymentGoud: number;
  preferredBranch: 'Biwo Delmas 24' | 'Biwo Solino';
  clientNote: string;
  status: LoanTopUpStatus;
  disbursementBranch: '' | 'Biwo Delmas 24' | 'Biwo Solino';
  disbursementDate: string;
  disbursementTime: string;
  adminNote: string;
  approvedBy: string;
  approvedAtLabel: string;
  handedOutByAgentCode: string;
  handedOutAtLabel: string;
  receiptNumber: string;
  createdAtLabel: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}
