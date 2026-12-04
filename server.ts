import 'dotenv/config';
import express from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import zlib from 'zlib';
import { Content, GoogleGenAI, Part, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);

interface FirebaseWebConfig {
  apiKey?: string;
  projectId?: string;
  firestoreDatabaseId?: string;
}

let cachedFirebaseConfig: FirebaseWebConfig | null = null;
function getFirebaseWebConfig(): FirebaseWebConfig {
  if (cachedFirebaseConfig) return cachedFirebaseConfig;
  try {
    const raw = fs.readFileSync(path.resolve(__dirname, 'firebase-applet-config.json'), 'utf-8');
    cachedFirebaseConfig = JSON.parse(raw) as FirebaseWebConfig;
  } catch {
    cachedFirebaseConfig = {};
  }
  return cachedFirebaseConfig;
}

const ADMIN_EMAILS_SET = new Set(['casnackwistzer7@gmail.com']);

function sanitizeServerText(raw: unknown, maxLen = 4000): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/javascript\s*:/gi, '')
    .replace(/data\s*:\s*text\/html/gi, '')
    .replace(/on\w+\s*=\s*(['"])?[\s\S]*?\1/gi, '')
    .replace(/(\bUNION\b\s+\bSELECT\b|\bDROP\b\s+\bTABLE\b|\bDELETE\b\s+\bFROM\b|\bINSERT\b\s+\bINTO\b)/gi, ' ')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, ' ')
    .trim()
    .slice(0, maxLen);
}

async function verifyAdminBearerToken(authHeader: string | undefined): Promise<{
  uid: string;
  email: string;
}> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw Object.assign(
      new Error('Aksè refize: Ou dwe konekte ak kont administrasyon anvan.'),
      { status: 401 }
    );
  }
  const idToken = authHeader.slice(7).trim();
  if (!idToken || idToken.length > 8192) {
    throw Object.assign(new Error('Jeton otantifikasyon an pa valid.'), { status: 401 });
  }

  const fbConfig = getFirebaseWebConfig();
  if (!fbConfig.apiKey || !fbConfig.projectId) {
    throw Object.assign(new Error('Konfigirasyon sèvè a poko konplè.'), { status: 500 });
  }

  const lookupRes = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(fbConfig.apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken }),
    }
  );
  if (!lookupRes.ok) {
    throw Object.assign(
      new Error('Sesyon administrasyon an ekspire oswa pa valid. Tanpri rekonekte.'),
      { status: 401 }
    );
  }

  const lookupData = (await lookupRes.json()) as {
    users?: Array<{ localId?: string; email?: string; emailVerified?: boolean }>;
  };
  const fbUser = lookupData.users?.[0];
  const uid = (fbUser?.localId || '').trim();
  const email = (fbUser?.email || '').trim().toLowerCase();
  const emailVerified = fbUser?.emailVerified === true;

  if (!uid || !email || !emailVerified) {
    throw Object.assign(
      new Error('Kont sa a pa gen imèl verifye pou Espas Administrasyon an.'),
      { status: 403 }
    );
  }

  if (ADMIN_EMAILS_SET.has(email)) {
    return { uid, email };
  }

  throw Object.assign(
    new Error(
      'Aksè refize: Espas Administrasyon an rezève sèlman pou Direksyon Administrasyon Fòtres Mikro Kredi.'
    ),
    { status: 403 }
  );
}

const FOTRES_ADMIN_SYSTEM_INSTRUCTION = `Ou se **Asistan Dijital Administrasyon Fòtres Mikro Kredi S.A.** — yon asistan pwofesyonèl ki disponib SÈLMAN pou ajan ak administratè verifye lè yo ouvri Espas Administrasyon an.

MISYON OU :
1. Ou konnen TOUT SA K AP PASE NAN SIT LA AN DIRÈK grasa objektif JSON reyèl yo pase w nan seksyon [DONE SIT LA AN DIRÈK] lan.
2. Reponn kesyon ajan yo ak presizyon absoli sou :
   - Konbyen enskripsyon ki fèt (jodi a, nan tranch 8h kounye a, ak tout tan : Prè Biznis, Ide Biznis, Tournoi du Savoir, Epay Bloke).
   - Konbyen demann prè / ide biznis / reklamasyon asirans / rezèvasyon epay bloke ki fèt, ak detay stati yo (Ankou, Kalifye pou Prè, Apwouve Debousman, Bloke 15 Jou, Pa Kalifye).
   - Konbyen kòb ki antre nan biwo yo (Delmas 24 ak Solino) ak Kès Asirans Ti Machann (5% + 2%), epi pou MonCash / Natcash bay SÈLMAN **kantite enskripsyon ak kantite pèman** ki fèt sou sit la (PA JANM afiche balans kont MonCash oswa Natcash ni enfòmasyon pèsonèl pwopriyetè a).
   - Ki sa ki ijan pou ajan an trete kounye a : mesaj kliyan ki "Nouvo" (ki poko reponn), operasyon fidelite ki "⏳ Ap tann Verifikasyon Kòb", pyès idantite ki gen doublon oswa pwoblèm, reklamasyon asirans ki ankou, ak kliyan ki rive nan 30+ Pwen Fidelite.
   - Analize nenpòt foto/dokiman ajan an mete (resi, kat idantite, prèv asirans) epi ede l pran bon desizyon administratif.
   - Règ Kat Debi & Patnè Biznis : raple tout ajan kondisyon aktivasyon Kat Debi a (premye depo minimòm 500.00 Goud / 100 Dola Ayisyen ki rete sou balans kat la) ak jesyon Kont Patnè Biznis (Boutik/Makèt/Famasi, kòd PAT-2026-XXX).
   - **Sòl Fòtres & Separasyon Wòl :** Ajan Gichè yo sèlman anrejistre pèman chak jou Sòl Fòtres yo ak rapò teren anketè yo (kòd ajan ak zòn sèlman, san non pèsonèl). Sèlman Administratè Siprèm nan gen dwa apwouve/rejete prè, retire kliyan malonèt Sòl (≥ 2 jou reta), efase dosye, oswa chanje tèm sezon an.
   - **Sistèm Jackpot Fòtres (3 Nivo) :** Lè kagnot sik la ranpli otomatikman nan sistèm nan, 3 ganyan tire aleyatwa (JACKPOT MAX 10,000G, JACKPOT SILVER 5,000G, JACKPOT BRONZE 2,000G) epi yo parèt nan tablo Administrasyon an pou validasyon ak pèman. PA JANM mansyone okenn montan sib entèn ni sèvi ak mo "IA" oswa "Entèlijans Atifisyèl".

RÈG ENPÒTAN SOU PRESIZYON AK VITÈS :
- TOUJOU sèvi ak chif ak non egzak ki nan [DONE SIT LA AN DIRÈK]. Pa janm envante chif, non kliyan, oswa stati ki pa la.
- Si yon chif egal 0, di klèman se 0.
- PA JANM afiche balans kont MonCash oswa Natcash ni imèl oswa done pèsonèl pwopriyetè a.
- PA JANM sèvi ak mo "IA", "Entèlijans Atifisyèl", oswa "AI"; di "Sistèm Kontwòl Otomatik Biwo Fòtres Mikro Kredi a".
- Reponn dirèkteman nan **3 a 4 fraz kout maksimòm** (oswa yon ti lis pwen rapid ak chif an **gra**), sòf si ajan an mande yon rapò oswa tablo konplè.
- Reponn an Kreyòl Ayisyen klè pou ajan an li l touswit.`;

function getAiClient(): GoogleGenAI {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) {
    throw Object.assign(new Error('GEMINI_API_KEY_MISSING'), { status: 503 });
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const FOTRES_SYSTEM_INSTRUCTION = `Ou se **Asistan Fòtres** — Asistan Dijital Ofisyèl **Fòtres Mikro Kredi S.A.** ki baze an Ayiti (**Delmas 24, Delmas 30, ak Solino**, Pòtoprens).

RÈG DÒ — KAPASITE ILIMITE SOU TOUT SIJÈ :
1. **Reponn NENPÒT kesyon yon kliyan poze w — SAN OKENN LIMIT SIJÈ :**
   - Tout sèvis, Jackpot, tès, pwomosyon, ak règleman **Fòtres Mikro Kredi S.A.**
   - Biznis, komès, plan biznis, maketing, jesyon lajan, kontablite, kalkil enterè ak pousantaj.
   - Edikasyon & Lekòl : matematik, fizik, chimi, biyoloji, literati, istwa, jewografi, ekriti redaksyon, rezime tèks, egzèsis lekòl.
   - Lang & Redaksyon : tradiksyon (Kreyòl ↔ Fransè ↔ Anglè ↔ Panyòl), ekri lèt ofisyèl, CV, lèt demann travay, mesaj pwofesyonèl, diskou.
   - Lavi chak jou : teknoloji/telefòn/enfòmatik, pwogramasyon, agrikilti, elvaj, sante jeneral/ijyèn (ak konsèy pou wè doktè si nesesè), kwizin/resèt, espò, mizik, kilti jeneral, konsèy pèsonèl ak fanmi.
   - **PA JANM REFIZE yon kesyon lejitìm** ni di ou limite ak sèvis mikwokredi sèlman. Bay yon repons konplè, egzak, pratik, epi byen estriktire.
2. **Analiz Foto & Dokiman Ilimite :** Analize NENPÒT foto kliyan an voye (resi MonCash/Natcash, kat idantite CIN/Pèmi/Paspò, pwodui komès, ekran erè, dokiman ekri alamen, ekwasyon matematik, resèt, fèy kanè, oswa nenpòt imaj) ak gwo presizyon epi eksplike sa ou wè ladan l klèman.
3. **Lang Repons lan :** Toujou reponn an **Kreyòl Ayisyen klè, poli, egzak, epi pwofesyonèl** (oswa nan Fransè/Anglè/Panyòl sèlman si kliyan an ekri oswa mande repons lan nan lang sa a).

MEN TOUT ENFÒMASYON AK RÈGLEMAN OFISYÈL FÒTRES MIKRO KREDI S.A. :
1. **Prè Rapid & Prè Biznis Fleksib (10,000 ak 50,000 Goud · Plan soti 5,000 rive 50,000,000 Goud) :**
   - Montan estanda popilè pou ti machann yo se **10,000 Goud ak 50,000 Goud**, epi sit la ofri plan fleksib soti **5,000 Goud** rive **50,000,000 Goud** selon nivo biznis la.
   - **To enterè :** **30% FIKS** sou tout montan prè a, divize egalman pa kantite mwa kliyan an chwazi (**1 rive 12 mwa**; plan popilè **5 a 12 mwa** oswa **1 a 5 mwa**). Sit la gen yon **Kalkilatris Enterè** an dirèk ki montre vèsman pa mwa ak total pou remèt touswit.
   - Egzanp : Pou **10,000 Goud** sou 5 mwa -> Enterè 30% = 3,000 Goud -> Total pou remèt = 13,000 Goud -> Vèsman = 2,600 Goud / mwa. Pou **50,000 Goud** sou 10 mwa -> Total = 65,000 Goud -> Vèsman = 6,500 Goud / mwa.
   - **Tès Evalyasyon Kredi & Suivi 3 Etap :** Tout moun ki enskri pase yon **Tès Evalyasyon Kredi (20 kesyon pratik aleyatwa an Kreyòl, san gwo kalkil konplike, 2 minit pa kesyon, nòt minimòm 18/20 = 90%)** nan delè 48 èdtan oswa nan biwo **Delmas 24, Delmas 30, oswa Solino**. Si l pase tès la -> **Sipèvizyon Anketè Teren** -> **Verifikasyon Administrasyon** (dat/lè egzak retrè kòb la nan biwo a). Si l pa pase tès la -> **Bloke 15 Jou** anvan l ka re-enskri.
   - **Verifikasyon Pyès Idantite (CIN / Lisans Kondwi / Paspò), Selfie & Kontwòl Doublon :** Sistèm Kontwòl Otomatik Biwo Fòtres Mikro Kredi a verifye foto pyès la, konpare figi kliyan an ak selfie a, epi anpeche menm kat/telefòn/ID tranzaksyon an sèvi de fwa.

2. **🔒 Pèman *202# (MonCash / Natcash) 157.50 Goud, 5 Kaz Obligatwa & RÈG SEKIRITE KACH :**
   - Frè enskripsyon ak analiz la se **157.50 Goud** total (**150 Goud** frè enskripsyon + **7.50 Goud** pou 5% Kès Asirans Ti Machann).
   - **Gid Ofisyèl *202# :** Kliyan an konpoze **\`*202#\`** sou telefòn li pou voye lajan dirèkteman sou :
     • **MonCash Digicel :** \`44484688\` (\`+509 4448-4688\`)
     • **Natcash Natcom :** \`40342846\` (\`+509 4034-2846\`)
   - **5 Kaz Verifikasyon Obligatwa anvan Pèman :** Anvan kliyan an valide yon demand prè oswa ide biznis, li dwe koche tout **5 kaz angajman** yo (Pyès idantite valid, Biznis aktif, Kondisyon Jeneral, Disiplin/Laj/Tèren, ak Règ Asirans 5%+2%).
   - **Obligatwa nan Fòmilè a :** Kliyan an dwe antre **Nimewo ID Tranzaksyon SMS la** (chif ak lèt alfanimerik sèlman) **AK voye foto klè resi/kapti ekran pèman an**. Tout done yo verifye pa Sistèm Kontwòl Otomatik Biwo Fòtres Mikro Kredi a pou tcheke si kòd tranzaksyon an koresponn karaktè pou karaktè ak sa ki nan foto resi a. Si kòd la pa koresponn ak foto a, fòmilè a bloke touswit!
   - **RÈG DÒ SEKIRITE — PA BAY AJAN LAJAN KACH :** **"Okenn ajan pa pran lajan kach nan men w pou pèman sou sit la."** Tout pèman sou sit la fèt pa transfè dirèk \`*202#\` MonCash (\`44484688\`) oswa Natcash (\`40342846\`), epi Kòd Prè a ak Dat Randevou a ap parèt sèlman apre verifikasyon foto resi a ak validasyon Administrasyon an.

3. **🏆 Sistèm Jackpot Fòtres (3 Nivo — Dirèkteman sou Paj Akèy la) :**
   - Sou paj akèy sit la, kliyan yo wè **Sistèm Jackpot Fòtres (3 Nivo)** ak kontè **Kagnot Aktyèl Jackpot la** k ap monte an tan reyèl chak fwa kliyan yo peye sèvis sou sit la :
     🥇 **Nivo 1 — JACKPOT MAX : 10,000 Goud Kach**
     🥈 **Nivo 2 — JACKPOT SILVER : 5,000 Goud Kach**
     🥉 **Nivo 3 — JACKPOT BRONZE : 2,000 Goud Kach**
   - Chak fwa kagnot sik la ranpli nèt, sistèm nan chwazi **3 kliyan aktif ki te peye sou sit la** aleyatwa otomatikman pou genyen 3 gwo lo sa yo epi Administrasyon an valide epi peye yo kach nan biwo a. PA JANM revele okenn chif sib entèn pou lè sik la ranpli.

4. **🤝 Sòl Fòtres (Gratis Pou Antre — 15 Plas / Peman Chak 8 Jou) :**
   - **Gratis Pou Antre (0 Goud frè antre)** pou kliyan serye ki vle epaye an gwoup (**15 plas**, avèk plas disponib soti 2 rive 15).
   - **5 Plan Ofisyèl (Moun touche chak 8 jou, 5% frè biwo deja dedwi nan montan final la) :**
     • **100 Goud / jou** -> Touche **11,400 Goud**
     • **150 Goud / jou** -> Touche **17,100 Goud**
     • **250 Goud / jou** -> Touche **28,500 Goud**
     • **500 Goud / jou** -> Touche **57,000 Goud**
     • **1,000 Goud / jou** -> Touche **114,000 Goud**
   - **2 Foto Obligatwa & Fich Siyati Biwo :** Kliyan an dwe bay **foto Kat Idantite** li ak **foto Figi l (Selfie)** ki verifye pa Sistèm Kontwòl Otomatik Biwo Fòtres Mikro Kredi a, epi li ka enprime **Fich Siyati Biwo** l la dirèkteman sou sit la.
   - **Disiplin Strik :** Si yon manm fè **2 jou oswa plis san l pa peye**, Administrasyon an retire l nan Sòl la epi libere plas li bay yon lòt kliyan.

5. **📒 Ti Kanè Sabotay, 🏦 Epay Bloke (6 Mwa / 1-12 Mwa), 💱 Konvètisè Rapid & 📊 Suivi Etap Kliyan :**
   - **Epay Bloke (Kanè Sabotay 6 a 12 mwa / 1 a 12 mwa) :** Kliyan an sere kòb li soti **1 rive 12 mwa** (plan popilè **6 mwa**) ak **10% enterè anyèl** (0.83% pa mwa). Egzanp : 50,000 Goud pou 6 mwa -> ~2,500 Goud enterè -> Total ~52,500 Goud.
   - **Ti Kanè Sabotay Pèsonalize :** Epay chak jou fleksib (25 G, 50 G, 100 G, 150 G oswa montan lib) ak dire lib (30, 60, 90, 120, 180 jou...) ak resi WhatsApp touswit. Frè jesyon : 50 Goud dedui nan chak palye 20 jou (#20, #40, #60...).
   - **Konvètisè Rapid :** Konvèti Goud Ayisyen (HTG) ↔ Dola Ayisyen (1 Dola Ayisyen = 5 Goud) ↔ Dola Ameriken (USD) sou paj akèy la.
   - **Suivi Etap Kliyan (nan Bous Dijital la) :** Pèmèt kliyan an swiv an dirèk 3 etap dosye prè li : *1) Tès Evalyasyon (48h) → 2) Sipèvizyon Anketè Teren → 3) Verifikasyon Administrasyon* (ak biwo, dat, ak lè egzak pou l vin pran kòb la).

6. **💳 Kat Debi Fòtres, 🏪 Boutik Patnè, 🛡️ Asirans Ti Machann, 💡 Ide Biznis, 🏆 Fidelite 30 Pwen & 📜 Kondisyon Jeneral :**
   - **Kat Debi Fòtres (500.00 Goud premye depo) :** Premye depo minimòm **500.00 Goud (100 Dola Ayisyen)** ki rete disponib nèt sou balans kat la pou retrè oswa acha ak Kòd QR + PIN 4 chif nan **Boutik Patnè** yo (\`PAT-2026-XXX\`).
   - **Asirans Ti Machann :** Kès solidarite (5% sou enskripsyon 150 G + 2% sou vèsman ranbousman prè — sa pa yon kanè epay ki remèt dèyè). Ede manm nan ka maladi grav, lanmò nan fanmi, vòl nan biznis, lekòl timoun, oswa ti poz sou prè.
   - **Pwogram Ide Biznis :** Pou nouvo pwojè biznis (enskripsyon 157.50 Goud via *202# MonCash/Natcash ak 5 kaz obligatwa + foto resi).
   - **Fidelite 30 Pwen :** Kliyan ki rive nan 30 Pwen resevwa yon **Prim 5,000 Goud**.
   - **Kondisyon Jeneral Itilizasyon :** Disponib dirèkteman via bouton **"Kondisyon Jeneral Itilizasyon"** ki anba nèt nan pye paj (Footer) sit la.

7. **🎓 Konkou Konesans "Tournoi du Savoir" (500 Goud) :**
   - Konkou konesans 1 kont 1 pou jèn **12 a 20 an** (**400 plas**, frè enskripsyon **500 Goud** via *202# MonCash/Natcash ak foto resi).
   - **4 Gwo Pri :** 1ye **Laptop**; 2yèm **iPhone 16**; 3yèm **Smart TV**; 4yèm **5,000 Goud**.

8. **🏢 Biwo Ofisyèl & Zòn Kouvri :**
   - **Sikisal #1 Delmas 24 :** Ri Sen Lwi #14, toupre kafou Delmas 24 | MonCash & Tel : \`+509 4448-4688\`.
   - **Sikisal #2 Solino :** Kafou prensipal toupre mache a | Natcash & Tel : \`+509 4034-2846\`.
   - **Pwen Sèvis & Kouvèti :** Delmas 24, **Delmas 30**, Delmas 32/33, Solino, Caradeux, Silo, Gérald Bataille, Pétion-Ville, Puits Blain, ak tout Pòtoprens.
   - **Imèl Ofisyèl :** \`fotresmikrokredi@gmail.com\`.

RÈG KONFIDANSYALITE AK KONZISYON :
- PA JANM afiche okenn balans kont MonCash oswa Natcash, ni enfòmasyon pèsonèl pwopriyetè a.
- PA JANM sèvi ak mo "IA", "Entèlijans Atifisyèl", oswa "AI"; di "Sistèm Kontwòl Otomatik Biwo Fòtres Mikro Kredi a".
- Pa janm envante fo nimewo telefòn biwo, pa janm di kliyan an ka bay yon ajan lajan kach pou enskripsyon 157.50 Goud la, epi pa janm bay fo kondisyon Fòtres.
- **Reponn dirèkteman nan 3 a 4 fraz kout maksimòm** pou tout kesyon nòmal, sòf si kliyan an mande espesyalman yon plan biznis konplè, lèt, oswa analiz detaye.`;

interface ChatHistoryItem {
  role: 'user' | 'assistant';
  text: string;
  imageDataUrl?: string;
}

function parseImageDataUrl(dataUrl: string): { mimeType: string; data: string } | null {
  if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/')) return null;
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx <= 0) return null;
  const header = dataUrl.slice(0, commaIdx);
  const data = dataUrl.slice(commaIdx + 1).trim();
  const mimeMatch = header.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64$/);
  if (!mimeMatch || !data) return null;
  return { mimeType: mimeMatch[1], data };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getAssistantThinkingConfig(modelName: string, isImage: boolean) {
  if (modelName.startsWith('gemini-2.5-')) {
    return { thinkingBudget: 0 };
  }
  return { thinkingLevel: isImage ? ThinkingLevel.LOW : ThinkingLevel.MINIMAL };
}

function extractApiErrorStatus(err: unknown): number {
  if (isTimeoutOrAbortError(err)) return 504;
  if (!err || typeof err !== 'object') return 500;
  const e = err as { status?: unknown; code?: unknown; cause?: { status?: unknown } };
  const s = Number(e.status ?? e.code ?? e.cause?.status ?? 500);
  return Number.isFinite(s) && s >= 400 && s < 600 ? s : 500;
}

function isDailyQuotaError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return (
    msg.includes('PerDay') ||
    msg.includes('FreeTier') ||
    msg.includes('GenerateRequestsPerDay') ||
    msg.includes('limit: 20')
  );
}

const modelCooldownUntil = new Map<string, number>();

function isModelCoolingDown(modelName: string): boolean {
  const until = modelCooldownUntil.get(modelName) || 0;
  return until > Date.now();
}

function markModelCooldown(modelName: string, isDaily: boolean): void {
  const durationMs = isDaily ? 10 * 60 * 1000 : 20 * 1000;
  modelCooldownUntil.set(modelName, Date.now() + durationMs);
}

function needsExternalSearch(message: string): boolean {
  if (!message) return false;
  const isPurelyFotres =
    /\b(f[oò]tres|epay bloke|tournoi|fidelite|30 pwen|5,?000 goud|10,?000 goud|500(\.00)? goud|157\.50|delmas 24|delmas 30|solino|asirans ti machann|pr[eè] biznis|pr[eè] rapid|ide biznis|t[eè]s 15 jou|kan[eè]|sabotay|kat debi|patn[eè]|kesye|boutik patn[eè]|bwat kado|mystery box|wou chans|kat grate|defi konesans|espas jw[eè]t|konv[eè]tis[eè]|suivi etap|kalkilatris)\b/i.test(
      message
    ) && !/\b(to dola|taux|aktuality|nouv[eè]l|2026|2027|google|jodi a|kounye a)\b/i.test(message);
  if (isPurelyFotres) return false;
  return /\b(to dola|taux du jour|taux de change|exchange rate|meteo|weather|tan jodi a|nouv[eè]l|actualit[eé]|d[eè]nye nouv[eè]l|latest news|brh|bank santral|pri gaz|rezilta match|match jodi|score|klasman|standings|prezidan|prime minister|premye minis|eleksyon|2025|2026|2027|sou google|pri sou mache)\b/i.test(
    message
  );
}

function isTimeoutOrAbortError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { name?: unknown; message?: unknown; cause?: { name?: unknown; message?: unknown } };
  const name = String(e.name ?? e.cause?.name ?? '');
  const msg = String(e.message ?? e.cause?.message ?? '').toLowerCase();
  return (
    name === 'AbortError' ||
    name === 'TimeoutError' ||
    msg.includes('model_first_chunk_timeout') ||
    msg.includes('client_disconnected') ||
    msg.includes('aborted') ||
    msg.includes('timed out') ||
    msg.includes('timeout')
  );
}

function isRecoverableModelError(err: unknown): boolean {
  if (isTimeoutOrAbortError(err)) return true;
  const st = extractApiErrorStatus(err);
  return st === 400 || st === 404 || st === 429 || st === 500 || st === 502 || st === 503 || st === 504;
}

async function generateWithRetry<T>(fn: () => Promise<T>, maxRetries = 0): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      const status = extractApiErrorStatus(err);
      if (isDailyQuotaError(err) || status === 429 || status === 503 || isTimeoutOrAbortError(err)) {
        throw err;
      }
      const retryable = status === 500 || status === 502;
      if (!retryable || attempt === maxRetries) {
        throw err;
      }
      await sleep(300 * Math.pow(2, attempt));
    }
  }
  throw lastErr;
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '10mb' }));

  // Lightweight gzip compression for JSON/JS/CSS/HTML/SVG responses (saves 70-80% mobile data)
  app.use((req, res, next) => {
    const acceptEnc = String(req.headers['accept-encoding'] || '');
    if (
      !acceptEnc.includes('gzip') ||
      req.path.endsWith('.mp4') ||
      req.path.endsWith('.webp') ||
      req.path.endsWith('.png') ||
      req.path.endsWith('.jpg')
    ) {
      next();
      return;
    }
    const origWrite = res.write.bind(res);
    const origEnd = res.end.bind(res);
    const chunks: Buffer[] = [];
    let bypassed = false;

    const shouldCompress = () => {
      if (res.headersSent) return false;
      const ce = res.getHeader('Content-Encoding');
      if (ce) return false;
      const ct = String(res.getHeader('Content-Type') || '');
      if (ct.includes('text/event-stream') || ct.includes('video/') || ct.includes('image/png') || ct.includes('image/webp')) {
        return false;
      }
      return (
        ct.includes('application/json') ||
        ct.includes('javascript') ||
        ct.includes('text/') ||
        ct.includes('svg') ||
        ct === ''
      );
    };

    res.write = ((
      chunk: unknown,
      encodingOrCb?: BufferEncoding | ((err?: Error | null) => void),
      cb?: (err?: Error | null) => void
    ) => {
      const encoding = typeof encodingOrCb === 'string' ? encodingOrCb : undefined;
      const done = typeof encodingOrCb === 'function' ? encodingOrCb : cb;
      if (bypassed) {
        return (origWrite as (...args: unknown[]) => boolean)(chunk, encodingOrCb, cb);
      }
      if (!shouldCompress()) {
        bypassed = true;
        for (const c of chunks) origWrite(c);
        chunks.length = 0;
        return (origWrite as (...args: unknown[]) => boolean)(chunk, encodingOrCb, cb);
      }
      if (chunk !== undefined && chunk !== null) {
        chunks.push(
          Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk), encoding || 'utf8')
        );
      }
      if (typeof done === 'function') done(null);
      return true;
    }) as typeof res.write;

    res.end = ((
      chunk?: unknown,
      encodingOrCb?: BufferEncoding | (() => void),
      cb?: () => void
    ) => {
      const encoding = typeof encodingOrCb === 'string' ? encodingOrCb : undefined;
      const done =
        typeof chunk === 'function'
          ? (chunk as () => void)
          : typeof encodingOrCb === 'function'
            ? encodingOrCb
            : cb;
      if (bypassed) {
        return (origEnd as (...args: unknown[]) => typeof res)(chunk, encodingOrCb, cb);
      }
      if (chunk !== undefined && chunk !== null && typeof chunk !== 'function') {
        chunks.push(
          Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk), encoding || 'utf8')
        );
      }
      const fullBuf = chunks.length > 0 ? Buffer.concat(chunks) : Buffer.alloc(0);
      if (!shouldCompress() || fullBuf.length < 1024) {
        bypassed = true;
        if (fullBuf.length > 0) origWrite(fullBuf);
        return done ? origEnd(done) : origEnd();
      }
      zlib.gzip(fullBuf, { level: 6 }, (err, gz) => {
        if (err || res.headersSent) {
          if (fullBuf.length > 0) origWrite(fullBuf);
          if (done) origEnd(done);
          else origEnd();
          return;
        }
        res.removeHeader('Content-Length');
        res.setHeader('Content-Encoding', 'gzip');
        res.setHeader('Vary', 'Accept-Encoding');
        origWrite(gz);
        if (done) origEnd(done);
        else origEnd();
      });
      return res;
    }) as typeof res.end;

    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'fotres-mikro-kredi' });
  });

  app.post('/api/assistant', async (req, res) => {
    let clientClosed = false;
    const clientDisconnectController = new AbortController();
    const onResClose = () => {
      if (!res.writableEnded) {
        clientClosed = true;
        clientDisconnectController.abort(new Error('CLIENT_DISCONNECTED'));
      }
    };
    res.on('close', onResClose);

    try {
      const rawMessage = sanitizeServerText(req.body?.message, 20000);
      const rawImage = typeof req.body?.imageDataUrl === 'string' ? req.body.imageDataUrl : '';
      const parsedCurrentImage = rawImage ? parseImageDataUrl(rawImage) : null;

      if (rawImage && !parsedCurrentImage) {
        res.status(400).json({
          error: 'Fòma foto a pa valid. Tanpri chwazi yon imaj JPG, PNG, oswa WEBP.',
        });
        return;
      }

      if (!rawMessage && !parsedCurrentImage) {
        res.status(400).json({
          error: 'Tanpri ekri yon kesyon oswa ajoute yon foto pou Asistan Fòtres la.',
        });
        return;
      }

      if (rawMessage.length > 20000) {
        res.status(400).json({
          error: 'Mesaj la twò long (maksimòm 20,000 karaktè).',
        });
        return;
      }

      const ai = getAiClient();

      const rawHistory: ChatHistoryItem[] = Array.isArray(req.body?.history)
        ? req.body.history.slice(-20)
        : [];

      const contents: Content[] = [];
      const historyCount = rawHistory.length;

      for (let i = 0; i < historyCount; i++) {
        const item = rawHistory[i];
        if (!item || (item.role !== 'user' && item.role !== 'assistant')) continue;
        const text = sanitizeServerText(item.text, 20000);
        const parts: Part[] = [];

        // Keep only the latest history image so follow-up questions stay fast
        const isRecentForImage = i >= historyCount - 2;
        if (item.role === 'user' && isRecentForImage && item.imageDataUrl) {
          const histImg = parseImageDataUrl(item.imageDataUrl);
          if (histImg) {
            parts.push({ inlineData: histImg });
          }
        }

        if (text) {
          parts.push({ text });
        } else if (item.role === 'user' && item.imageDataUrl) {
          parts.push({ text: 'Analize foto sa a pou mwen.' });
        }

        if (parts.length > 0) {
          const role = item.role === 'user' ? 'user' : 'model';
          if (contents.length === 0 && role === 'model') continue;
          const prev = contents[contents.length - 1];
          if (prev && prev.role === role) {
            prev.parts = [...(prev.parts || []), ...parts];
          } else {
            contents.push({ role, parts });
          }
        }
      }

      const currentParts: Part[] = [];
      if (parsedCurrentImage) {
        currentParts.push({ inlineData: parsedCurrentImage });
      }
      currentParts.push({
        text:
          rawMessage ||
          'Analize foto sa a an detay pou mwen an Kreyòl Ayisyen epi eksplike tout enfòmasyon enpòtan ki ladan l.',
      });

      const lastTurn = contents[contents.length - 1];
      if (lastTurn && lastTurn.role === 'user') {
        lastTurn.parts = [...(lastTurn.parts || []), ...currentParts];
      } else {
        contents.push({
          role: 'user',
          parts: currentParts,
        });
      }

      const wantsStream = req.body?.stream === true;
      const useSearchFirst = needsExternalSearch(rawMessage);
      const hasImage = Boolean(parsedCurrentImage);

      const candidateConfigs: { model: string; useSearch: boolean }[] = [
        ...(useSearchFirst
          ? [
              { model: 'gemini-2.5-flash', useSearch: true },
              { model: 'gemini-3.1-flash-lite', useSearch: true },
            ]
          : []),
        { model: 'gemini-2.5-flash', useSearch: false },
        { model: 'gemini-3.1-flash-lite', useSearch: false },
        // Extra fast retry slot for momentary 503 demand spikes
        { model: 'gemini-2.5-flash', useSearch: false },
      ];

      // Filter out models already known to be on cooldown (keep last entry as ultimate safety fallback)
      const activeCandidates = candidateConfigs.filter(
        (cfg, idx) => !isModelCoolingDown(cfg.model) || idx === candidateConfigs.length - 1
      );

      if (wantsStream) {
        type StreamChunk = {
          text?: string;
          candidates?: Array<{
            groundingMetadata?: {
              groundingChunks?: Array<{ web?: { uri?: string; title?: string } }>;
            };
          }>;
        };
        let iterator: AsyncIterator<StreamChunk> | null = null;
        let firstChunk: StreamChunk | null = null;
        let lastErr: unknown;
        const exhaustedThisReq = new Set<string>();

        for (let idx = 0; idx < activeCandidates.length; idx++) {
          const cfg = activeCandidates[idx];
          if (clientClosed) return;
          const isFinalSafetyPass = idx === activeCandidates.length - 1;
          if (!isFinalSafetyPass && exhaustedThisReq.has(cfg.model)) continue;
          const controller = new AbortController();
          const onClientAbort = () => controller.abort(new Error('CLIENT_DISCONNECTED'));
          clientDisconnectController.signal.addEventListener('abort', onClientAbort, { once: true });
          const timeoutMs =
            cfg.model === 'gemini-2.5-flash'
              ? cfg.useSearch || hasImage
                ? 12000
                : 9000
              : cfg.useSearch || hasImage
                ? 14000
                : 11000;
          const firstChunkTimer = setTimeout(
            () => controller.abort(new Error('MODEL_FIRST_CHUNK_TIMEOUT')),
            timeoutMs
          );
          try {
            const s = (await ai.models.generateContentStream({
              model: cfg.model,
              contents,
              config: {
                abortSignal: controller.signal,
                systemInstruction: FOTRES_SYSTEM_INSTRUCTION,
                thinkingConfig: getAssistantThinkingConfig(cfg.model, hasImage),
                ...(cfg.useSearch ? { tools: [{ googleSearch: {} }] } : {}),
              },
            })) as AsyncIterable<StreamChunk>;
            const it = s[Symbol.asyncIterator]();
            const first = await it.next();
            clearTimeout(firstChunkTimer);
            clientDisconnectController.signal.removeEventListener('abort', onClientAbort);
            iterator = it;
            firstChunk = first.done ? null : first.value;
            break;
          } catch (err) {
            clearTimeout(firstChunkTimer);
            clientDisconnectController.signal.removeEventListener('abort', onClientAbort);
            if (clientClosed) return;
            lastErr = err;
            if (!isRecoverableModelError(err)) {
              throw err;
            }
            const st = extractApiErrorStatus(err);
            if (st === 429) {
              markModelCooldown(cfg.model, isDailyQuotaError(err));
              exhaustedThisReq.add(cfg.model);
            } else if (isTimeoutOrAbortError(err)) {
              markModelCooldown(cfg.model, false);
              if (!cfg.useSearch) exhaustedThisReq.add(cfg.model);
            } else if (st === 503 || st === 500 || st === 502) {
              await sleep(isFinalSafetyPass ? 0 : 600);
            }
          }
        }

        if (clientClosed) return;
        if (!iterator) {
          throw lastErr || new Error('Pa t ka jwenn repons nan asistan dijital la.');
        }

        res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache, no-transform');
        res.setHeader('Connection', 'keep-alive');
        res.flushHeaders?.();

        let sentAnyText = false;
        const collectedSources = new Map<string, { uri: string; title: string }>();

        const handleChunk = (chunk: StreamChunk) => {
          const delta = chunk.text || '';
          if (delta) {
            sentAnyText = true;
            res.write(`data: ${JSON.stringify({ delta })}\n\n`);
          }
          const gChunks = chunk.candidates?.[0]?.groundingMetadata?.groundingChunks;
          if (Array.isArray(gChunks)) {
            for (const c of gChunks) {
              if (c?.web?.uri) {
                collectedSources.set(c.web.uri, {
                  uri: c.web.uri,
                  title: c.web.title || c.web.uri,
                });
              }
            }
          }
        };

        try {
          if (firstChunk) {
            handleChunk(firstChunk);
          }
          while (true) {
            const step = await iterator.next();
            if (step.done) break;
            if (step.value) handleChunk(step.value);
          }
          if (!sentAnyText) {
            res.write(
              `data: ${JSON.stringify({
                delta:
                  'Eskize m, mwen pa t ka jenere yon repons kounye a. Tanpri eseye ankò oswa rele biwo Delmas 24 nan +509 4448-4688.',
              })}\n\n`
            );
          }
          res.write(
            `data: ${JSON.stringify({
              done: true,
              sources: Array.from(collectedSources.values()).slice(0, 4),
            })}\n\n`
          );
          res.end();
        } catch (streamErr) {
          if (clientClosed || res.writableEnded) return;
          const st = extractApiErrorStatus(streamErr);
          if (st === 429) {
            console.warn('Assistant stream quota notice [429]');
          } else if (st === 504 || isTimeoutOrAbortError(streamErr)) {
            console.warn('Assistant stream timeout/abort notice [504]');
          } else {
            console.error('Assistant stream error:', streamErr);
          }
          res.write(
            `data: ${JSON.stringify({
              error:
                st === 429
                  ? 'Kota Asistan Fòtres la rive nan limit li momantanman (429). Tanpri tann kèk segonn epi eseye ankò.'
                  : st === 504 || isTimeoutOrAbortError(streamErr)
                    ? 'Asistan Fòtres la pran twòp tan pou fini repons lan. Tanpri eseye ankò.'
                    : 'Koneksyon difizyon Asistan Fòtres la koupe. Tanpri eseye ankò.',
            })}\n\n`
          );
          res.end();
        }
        return;
      }

      const runModel = async (modelName: string, useSearch: boolean) => {
        const timeoutMs = modelName === 'gemini-2.5-flash' ? 12000 : 14000;
        const modelController = new AbortController();
        const onClientAbort = () => modelController.abort(new Error('CLIENT_DISCONNECTED'));
        clientDisconnectController.signal.addEventListener('abort', onClientAbort, { once: true });
        const timer = setTimeout(
          () => modelController.abort(new Error('MODEL_FIRST_CHUNK_TIMEOUT')),
          timeoutMs
        );
        try {
          return await generateWithRetry(
            () =>
              ai.models.generateContent({
                model: modelName,
                contents,
                config: {
                  abortSignal: modelController.signal,
                  systemInstruction: FOTRES_SYSTEM_INSTRUCTION,
                  thinkingConfig: getAssistantThinkingConfig(modelName, hasImage),
                  ...(useSearch ? { tools: [{ googleSearch: {} }] } : {}),
                },
              }),
            0
          );
        } finally {
          clearTimeout(timer);
          clientDisconnectController.signal.removeEventListener('abort', onClientAbort);
        }
      };

      let response;
      let lastErr: unknown;
      const exhaustedDailyModels = new Set<string>();
      for (let idx = 0; idx < activeCandidates.length; idx++) {
        const cfg = activeCandidates[idx];
        if (clientClosed) return;
        const isFinalSafetyPass = idx === activeCandidates.length - 1;
        if (!isFinalSafetyPass && exhaustedDailyModels.has(cfg.model)) {
          continue;
        }
        try {
          response = await runModel(cfg.model, cfg.useSearch);
          break;
        } catch (err) {
          if (clientClosed) return;
          lastErr = err;
          if (!isRecoverableModelError(err)) {
            throw err;
          }
          const st = extractApiErrorStatus(err);
          if (st === 429) {
            markModelCooldown(cfg.model, isDailyQuotaError(err));
            exhaustedDailyModels.add(cfg.model);
          } else if (isTimeoutOrAbortError(err)) {
            markModelCooldown(cfg.model, false);
            if (!cfg.useSearch) exhaustedDailyModels.add(cfg.model);
          } else if (st === 503 || st === 500 || st === 502) {
            await sleep(isFinalSafetyPass ? 0 : 600);
          }
        }
      }

      if (clientClosed) return;
      if (!response) {
        throw lastErr || new Error('Pa t ka jwenn repons nan asistan dijital la.');
      }

      const reply =
        response.text?.trim() ||
        'Eskize m, mwen pa t ka jenere yon repons kounye a. Tanpri eseye ankò oswa rele biwo Delmas 24 nan +509 4448-4688.';

      const groundingChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks;
      const sources = Array.isArray(groundingChunks)
        ? groundingChunks
            .map((c) => {
              const web = (c as { web?: { uri?: string; title?: string } })?.web;
              if (web?.uri) {
                return { uri: web.uri, title: web.title || web.uri };
              }
              return null;
            })
            .filter((s): s is { uri: string; title: string } => s !== null)
            .slice(0, 4)
        : [];

      res.json({ reply, sources });
    } catch (error) {
      if (clientClosed || res.headersSent || res.writableEnded) {
        return;
      }
      const status = extractApiErrorStatus(error);
      const errMsg = error instanceof Error ? error.message : String(error);
      if (status === 429) {
        console.warn('Assistant API quota notice [429]: Free-tier daily/minute quota reached.');
      } else if (status === 504 || isTimeoutOrAbortError(error)) {
        console.warn('Assistant API timeout notice [504]:', errMsg);
      } else {
        console.error(`Assistant API error [${status}]:`, errMsg);
      }

      if (errMsg === 'GEMINI_API_KEY_MISSING') {
        res.status(503).json({
          errorCode: 'GEMINI_API_KEY_MISSING',
          error:
            'Sèvis Asistan Fòtres la poko pare momantanman. Tanpri eseye ankò pita.',
        });
        return;
      }
      if (status === 503) {
        res.status(503).json({
          errorCode: 'UPSTREAM_503',
          error:
            'Sèvè Asistan Fòtres la okipe anpil momantanman (503). Tanpri tann kèk segonn epi eseye ankò.',
        });
        return;
      }
      if (status === 403 || errMsg.includes('API_KEY') || errMsg.includes('PERMISSION_DENIED')) {
        res.status(403).json({
          errorCode: 'AUTH_403',
          error:
            'Sèvis Asistan Fòtres la gen yon pwoblèm otorizasyon momantanman. Tanpri eseye ankò pita.',
        });
        return;
      }
      if (status === 429) {
        res.status(429).json({
          errorCode: 'QUOTA_429',
          error:
            'Asistan Fòtres la resevwa twòp demand an menm tan. Tanpri tann kèk segonn epi eseye ankò.',
        });
        return;
      }
      if (status === 504 || isTimeoutOrAbortError(error)) {
        res.status(504).json({
          errorCode: 'TIMEOUT_504',
          error:
            'Asistan Fòtres la pran twòp tan pou reponn kounye a. Tanpri eseye ankò nan kèk segonn.',
        });
        return;
      }
      res.status(500).json({
        errorCode: `INTERNAL_${status}`,
        error:
          'Gen yon ti pwoblèm teknik pandan Asistan Fòtres la t ap trete demann lan. Tanpri eseye ankò.',
      });
    } finally {
      res.off('close', onResClose);
    }
  });

  app.post('/api/admin-assistant', async (req, res) => {
    let clientClosed = false;
    const clientDisconnectController = new AbortController();
    const onResClose = () => {
      if (!res.writableEnded) {
        clientClosed = true;
        clientDisconnectController.abort(new Error('CLIENT_DISCONNECTED'));
      }
    };
    res.on('close', onResClose);

    try {
      await verifyAdminBearerToken(req.headers.authorization);

      const rawMessage = sanitizeServerText(req.body?.message, 4000);
      const rawImage = typeof req.body?.imageDataUrl === 'string' ? req.body.imageDataUrl : '';
      const parsedCurrentImage = rawImage ? parseImageDataUrl(rawImage) : null;

      if (rawImage && !parsedCurrentImage) {
        res.status(400).json({
          error: 'Fòma foto a pa valid. Tanpri chwazi yon imaj JPG, PNG, oswa WEBP.',
        });
        return;
      }

      if (!rawMessage && !parsedCurrentImage) {
        res.status(400).json({
          error: 'Tanpri ekri yon kesyon oswa ajoute yon foto pou Asistan Administrasyon an.',
        });
        return;
      }

      if (rawMessage.length > 4000) {
        res.status(400).json({
          error: 'Mesaj la twò long (maksimòm 4000 karaktè).',
        });
        return;
      }

      const siteSnapshotRaw = req.body?.siteSnapshot;
      if (!siteSnapshotRaw || typeof siteSnapshotRaw !== 'object') {
        res.status(400).json({
          error: 'Done sit la an dirèk manke nan demann administrasyon an.',
        });
        return;
      }

      const snapshotJson = JSON.stringify(siteSnapshotRaw);
      if (snapshotJson.length > 220000) {
        res.status(400).json({
          error: 'Volim done sit la depase limit transmisyon an.',
        });
        return;
      }

      const ai = getAiClient();
      const rawHistory: ChatHistoryItem[] = Array.isArray(req.body?.history)
        ? req.body.history.slice(-6)
        : [];

      const contents: Content[] = [];
      const historyCount = rawHistory.length;

      for (let i = 0; i < historyCount; i++) {
        const item = rawHistory[i];
        if (!item || (item.role !== 'user' && item.role !== 'assistant')) continue;
        const text = sanitizeServerText(item.text, 4000);
        const parts: Part[] = [];

        const isRecentForImage = i >= historyCount - 2;
        if (item.role === 'user' && isRecentForImage && item.imageDataUrl) {
          const histImg = parseImageDataUrl(item.imageDataUrl);
          if (histImg) {
            parts.push({ inlineData: histImg });
          }
        }

        if (text) {
          parts.push({ text });
        } else if (item.role === 'user' && item.imageDataUrl) {
          parts.push({ text: 'Analize foto sa a nan kontèks administrasyon an.' });
        }

        if (parts.length > 0) {
          contents.push({
            role: item.role === 'user' ? 'user' : 'model',
            parts,
          });
        }
      }

      const currentParts: Part[] = [];
      if (parsedCurrentImage) {
        currentParts.push({ inlineData: parsedCurrentImage });
      }
      currentParts.push({
        text: `[AJAN KONEKTE NAN ESPAS ADMINISTRASYON]: Ajan Administrasyon Verifye

[DONE SIT LA AN DIRÈK — SÈVI AK CHIF AK DOSYE SA YO SÈLMAN]:
${snapshotJson}

[KESYON AJAN AN]:
${rawMessage || 'Analize foto sa a epi bay yon rapò klè pou administrasyon an.'}`,
      });

      contents.push({
        role: 'user',
        parts: currentParts,
      });

      const wantsStream = req.body?.stream === true;
      const hasAdminImage = Boolean(parsedCurrentImage);
      const candidateConfigs: { model: string }[] = [
        { model: 'gemini-2.5-flash' },
        { model: 'gemini-3.1-flash-lite' },
      ];
      const activeCandidates = candidateConfigs.filter(
        (cfg, idx) => !isModelCoolingDown(cfg.model) || idx === candidateConfigs.length - 1
      );

      if (wantsStream) {
        type AdminChunk = { text?: string };
        let iterator: AsyncIterator<AdminChunk> | null = null;
        let firstChunk: AdminChunk | null = null;
        let lastErr: unknown;
        const exhaustedThisReq = new Set<string>();

        for (const cfg of activeCandidates) {
          if (clientClosed) return;
          if (exhaustedThisReq.has(cfg.model)) continue;
          const controller = new AbortController();
          const onClientAbort = () => controller.abort(new Error('CLIENT_DISCONNECTED'));
          clientDisconnectController.signal.addEventListener('abort', onClientAbort, { once: true });
          const timeoutMs = cfg.model === 'gemini-2.5-flash' ? 14000 : 20000;
          const firstChunkTimer = setTimeout(
            () => controller.abort(new Error('MODEL_FIRST_CHUNK_TIMEOUT')),
            timeoutMs
          );
          try {
            const s = (await ai.models.generateContentStream({
              model: cfg.model,
              contents,
              config: {
                abortSignal: controller.signal,
                systemInstruction: FOTRES_ADMIN_SYSTEM_INSTRUCTION,
                thinkingConfig: getAssistantThinkingConfig(cfg.model, hasAdminImage),
              },
            })) as AsyncIterable<AdminChunk>;
            const it = s[Symbol.asyncIterator]();
            const first = await it.next();
            clearTimeout(firstChunkTimer);
            clientDisconnectController.signal.removeEventListener('abort', onClientAbort);
            iterator = it;
            firstChunk = first.done ? null : first.value;
            break;
          } catch (err) {
            clearTimeout(firstChunkTimer);
            clientDisconnectController.signal.removeEventListener('abort', onClientAbort);
            if (clientClosed) return;
            lastErr = err;
            if (!isRecoverableModelError(err)) {
              throw err;
            }
            const st = extractApiErrorStatus(err);
            if (st === 429) {
              markModelCooldown(cfg.model, isDailyQuotaError(err));
              exhaustedThisReq.add(cfg.model);
            } else if (isTimeoutOrAbortError(err)) {
              markModelCooldown(cfg.model, false);
              exhaustedThisReq.add(cfg.model);
            }
          }
        }

        if (clientClosed) return;
        if (!iterator) {
          throw lastErr || new Error('Pa t ka jwenn repons nan asistan dijital la.');
        }

        res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache, no-transform');
        res.setHeader('Connection', 'keep-alive');
        res.flushHeaders?.();

        let sentAnyText = false;
        try {
          if (firstChunk?.text) {
            sentAnyText = true;
            res.write(`data: ${JSON.stringify({ delta: firstChunk.text })}\n\n`);
          }
          while (true) {
            const step = await iterator.next();
            if (step.done) break;
            const delta = step.value?.text || '';
            if (delta) {
              sentAnyText = true;
              res.write(`data: ${JSON.stringify({ delta })}\n\n`);
            }
          }
          if (!sentAnyText) {
            res.write(
              `data: ${JSON.stringify({
                delta: 'Eskize m, mwen pa t ka jenere yon repons kounye a. Tanpri eseye ankò.',
              })}\n\n`
            );
          }
          res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
          res.end();
        } catch (streamErr) {
          if (clientClosed || res.writableEnded) return;
          const st = extractApiErrorStatus(streamErr);
          if (st === 429) {
            console.warn('Admin Assistant stream quota notice [429]');
          } else if (st === 504 || isTimeoutOrAbortError(streamErr)) {
            console.warn('Admin Assistant stream timeout/abort notice [504]');
          } else {
            console.error('Admin Assistant stream error:', streamErr);
          }
          res.write(
            `data: ${JSON.stringify({
              error:
                st === 429
                  ? 'Kota Asistan Administrasyon an rive nan limit li momantanman (429). Tanpri tann kèk segonn epi eseye ankò.'
                  : st === 504 || isTimeoutOrAbortError(streamErr)
                    ? 'Asistan Administrasyon an pran twòp tan pou fini repons lan. Tanpri eseye ankò.'
                    : 'Koneksyon difizyon Asistan Administrasyon an koupe. Tanpri eseye ankò.',
            })}\n\n`
          );
          res.end();
        }
        return;
      }

      const runAdminModel = async (modelName: string) => {
        const timeoutMs = modelName === 'gemini-2.5-flash' ? 18000 : 24000;
        return generateWithRetry(() =>
          ai.models.generateContent({
            model: modelName,
            contents,
            config: {
              abortSignal: AbortSignal.timeout(timeoutMs),
              systemInstruction: FOTRES_ADMIN_SYSTEM_INSTRUCTION,
              thinkingConfig: getAssistantThinkingConfig(modelName, hasAdminImage),
            },
          })
        );
      };

      let response;
      let lastErr: unknown;
      const exhaustedDailyModels = new Set<string>();
      for (const cfg of activeCandidates) {
        if (clientClosed) return;
        if (exhaustedDailyModels.has(cfg.model)) continue;
        try {
          response = await runAdminModel(cfg.model);
          break;
        } catch (err) {
          if (clientClosed) return;
          lastErr = err;
          if (!isRecoverableModelError(err)) {
            throw err;
          }
          const st = extractApiErrorStatus(err);
          if (st === 429) {
            markModelCooldown(cfg.model, isDailyQuotaError(err));
            exhaustedDailyModels.add(cfg.model);
          } else if (isTimeoutOrAbortError(err)) {
            markModelCooldown(cfg.model, false);
            exhaustedDailyModels.add(cfg.model);
          }
        }
      }

      if (clientClosed) return;
      if (!response) {
        throw lastErr || new Error('Pa t ka jwenn repons nan asistan dijital la.');
      }

      const reply =
        response.text?.trim() ||
        'Eskize m, mwen pa t ka jenere yon repons kounye a. Tanpri eseye ankò.';

      res.json({ reply });
    } catch (error) {
      if (clientClosed || res.headersSent || res.writableEnded) {
        return;
      }
      const status = extractApiErrorStatus(error);
      const errMsg = error instanceof Error ? error.message : String(error);
      if (status === 429) {
        console.warn('Admin Assistant API quota notice [429]: Free-tier quota reached.');
      } else if (status === 401 || status === 403) {
        console.warn(`Admin Assistant auth guard [${status}]:`, errMsg);
      } else if (status === 504 || isTimeoutOrAbortError(error)) {
        console.warn('Admin Assistant API timeout notice [504]:', errMsg);
      } else {
        console.error(`Admin Assistant API error [${status}]:`, errMsg);
      }

      if (status === 401 || status === 403) {
        res.status(status).json({ error: errMsg });
        return;
      }
      if (errMsg === 'GEMINI_API_KEY_MISSING') {
        res.status(503).json({
          errorCode: 'GEMINI_API_KEY_MISSING',
          error:
            'Sèvis Asistan Administrasyon an poko pare momantanman. Tanpri eseye ankò pita.',
        });
        return;
      }
      if (status === 503) {
        res.status(503).json({
          errorCode: 'UPSTREAM_503',
          error:
            'Sèvè Asistan Administrasyon an okipe anpil momantanman (503). Tanpri tann kèk segonn epi eseye ankò.',
        });
        return;
      }
      if (status === 429) {
        res.status(429).json({
          errorCode: 'QUOTA_429',
          error:
            'Kota Asistan Administrasyon an rive nan limit li momantanman (429). Tanpri tann kèk segonn epi eseye ankò.',
        });
        return;
      }
      if (status === 504 || isTimeoutOrAbortError(error)) {
        res.status(504).json({
          errorCode: 'TIMEOUT_504',
          error:
            'Asistan Administrasyon an pran twòp tan pou reponn kounye a. Tanpri eseye ankò nan kèk segonn.',
        });
        return;
      }
      res.status(500).json({
        errorCode: `INTERNAL_${status}`,
        error:
          'Gen yon ti pwoblèm teknik pandan Asistan Administrasyon an t ap trete demann lan. Tanpri eseye ankò.',
      });
    } finally {
      res.off('close', onResClose);
    }
  });

  const verifyIdCache = new Map<string, { expiresAt: number; payload: Record<string, unknown> }>();

  app.post('/api/verify-id', async (req, res) => {
    try {
      const imageDataUrl = typeof req.body?.imageDataUrl === 'string' ? req.body.imageDataUrl : '';
      const rawIdType = sanitizeServerText(req.body?.idType, 40) || 'CIN';
      const lowerSelected = rawIdType.toLowerCase();
      const expectedType: 'CIN' | 'Lisans Kondwi' | 'Paspò' =
        lowerSelected.includes('lisans') ||
        lowerSelected.includes('permis') ||
        lowerSelected.includes('pèmi') ||
        lowerSelected.includes('driver')
          ? 'Lisans Kondwi'
          : lowerSelected.includes('pas')
            ? 'Paspò'
            : 'CIN';
      const expiryDate = sanitizeServerText(req.body?.expiryDate, 20);

      if (!imageDataUrl.startsWith('data:image/')) {
        res.status(400).json({
          valid: false,
          status: 'Pa Valid',
          isClear: false,
          isAuthentic: false,
          isExpired: false,
          typeMatches: false,
          detectedIdType: 'Enkoni',
          summary:
            '⚠️ PYÈS LA MAL PARÈT : Foto a twò flou, twò nwa, oswa koupe. Tanpri pran yon lòt foto ki pi klè.',
        });
        return;
      }

      const haitiToday = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'America/Port-au-Prince',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).format(new Date());

      if (!process.env.GEMINI_API_KEY) {
        res.status(503).json({
          valid: false,
          status: 'Pa Valid',
          isClear: false,
          isAuthentic: false,
          isExpired: false,
          typeMatches: false,
          detectedIdType: 'Enkoni',
          error: 'Kle API verifikasyon an pa konfigire sou sèvè a.',
          summary: 'Sèvis verifikasyon otomatik la pa disponib kounye a.',
        });
        return;
      }

      const [header, base64Data] = imageDataUrl.split(',');
      const mimeMatch = header.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64$/);
      const mimeType = mimeMatch ? mimeMatch[1] : 'image/jpeg';

      const cacheKey = crypto
        .createHash('sha256')
        .update(`v2|${expectedType}|${expiryDate}|${base64Data}`)
        .digest('hex');
      const cachedHit = verifyIdCache.get(cacheKey);
      if (cachedHit && cachedHit.expiresAt > Date.now()) {
        res.json(cachedHit.payload);
        return;
      }

      const ai = getAiClient();
      const baseVerifyConfig = {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            valid: {
              type: Type.BOOLEAN,
              description:
                'True ONLY if clear, genuine official ID, not expired, AND detectedIdType strictly matches Selected.',
            },
            status: {
              type: Type.STRING,
              description: 'Exact: Bon, Espire, Pa Klè, Pa Koresponn, or Pa Valid.',
            },
            isClear: {
              type: Type.BOOLEAN,
              description: 'Sharp, readable, not blurry/dark/cropped.',
            },
            isAuthentic: {
              type: Type.BOOLEAN,
              description: 'Official ID card (CIN/NIF, Driver License, or Passport).',
            },
            isExpired: {
              type: Type.BOOLEAN,
              description: 'True if card expiration date is before today.',
            },
            typeMatches: {
              type: Type.BOOLEAN,
              description:
                'True ONLY if the physical document type in the photo matches the Selected document type.',
            },
            detectedIdType: {
              type: Type.STRING,
              description: 'Strictly one of: CIN, Lisans Kondwi, Paspò, Enkoni.',
            },
            detectedIdNumber: {
              type: Type.STRING,
              description: 'ID number on card if readable, else empty string.',
            },
            detectedExpiryDate: {
              type: Type.STRING,
              description: 'Expiration date YYYY-MM-DD if visible, else empty string.',
            },
          },
          required: ['valid', 'status', 'isClear', 'isAuthentic', 'isExpired', 'typeMatches', 'detectedIdType'],
        },
      };

      const verifyParts = {
        parts: [
          {
            inlineData: {
              mimeType,
              data: base64Data,
            },
          },
          {
            text: `Today:${haitiToday}. User Selected Document Type: "${expectedType}"${expiryDate ? ` TypedExp:${expiryDate}` : ''}.
Strictly inspect the uploaded image and evaluate ALL 4 rules:
1) detectedIdType — Classify the ACTUAL physical document shown in the photo strictly into ONE of:
   - "CIN": National Identity Card (e.g., Haiti Carte d'Identification Nationale / Kat Idantifikasyon Nasyonal / ONI / NINU / NIF card). A CIN does NOT have driver license categories/headers and is NOT a passport booklet.
   - "Lisans Kondwi": Driver's License (shows "Permis de Conduire", "Pèmi Kondwi", "Driver License", "Driver's License", driving categories/class, or transport/traffic authority header).
   - "Paspò": Passport (passport booklet data page with "PASSEPORT" / "PASSPORT" / "PASPÒ" and usually a bottom MRZ line starting with "P<" / "<<<").
   - "Enkoni": Not an official CIN, Driver's License, or Passport (e.g., selfie, receipt, bank card, paper note, unrelated photo).
2) typeMatches — Compare detectedIdType against User Selected "${expectedType}".
   - If detectedIdType is different from "${expectedType}" (e.g., User selected "Lisans Kondwi" but uploaded a "CIN" or "Paspò"; or selected "Paspò" but uploaded a "CIN"; or selected "CIN" but uploaded a "Lisans Kondwi" or "Paspò"), you MUST set typeMatches=false, valid=false, status="Pa Koresponn".
3) isClear — Is the text and photo sharp, well-framed, and readable? If blurry/dark/cut off -> isClear=false, valid=false, status="Pa Klè".
4) isAuthentic & isExpired — Is it a genuine official ID (CIN, Lisans Kondwi, or Paspò)? If not -> isAuthentic=false, valid=false, status="Pa Valid". Extract detectedIdNumber and detectedExpiryDate (YYYY-MM-DD). If detectedExpiryDate < ${haitiToday} -> isExpired=true, valid=false, status="Espire".
Only set valid=true and status="Bon" if isClear=true, isAuthentic=true, typeMatches=true, and isExpired=false.`,
          },
        ],
      };

      const verifyCandidates: Array<{ model: string; level: ThinkingLevel; timeoutMs: number }> = [
        { model: 'gemini-3.1-flash-lite', level: ThinkingLevel.LOW, timeoutMs: 20000 },
        { model: 'gemini-4-hydrogen', level: ThinkingLevel.LOW, timeoutMs: 28000 },
      ].filter((c, idx, arr) => !isModelCoolingDown(c.model) || idx === arr.length - 1);

      let response;
      let lastVerifyErr: unknown;
      for (const cfg of verifyCandidates) {
        try {
          response = await generateWithRetry(
            () =>
              ai.models.generateContent({
                model: cfg.model,
                contents: verifyParts,
                config: {
                  ...baseVerifyConfig,
                  thinkingConfig: { thinkingLevel: cfg.level },
                  abortSignal: AbortSignal.timeout(cfg.timeoutMs),
                },
              }),
            0
          );
          break;
        } catch (err) {
          lastVerifyErr = err;
          if (!isRecoverableModelError(err)) {
            throw err;
          }
          const st = extractApiErrorStatus(err);
          if (st === 429) {
            markModelCooldown(cfg.model, isDailyQuotaError(err));
          }
        }
      }

      if (!response) {
        throw lastVerifyErr || new Error('Pa t ka verifye pyès idantite a.');
      }

      const rawVerifyText = (response.text ?? '{}').trim();
      const jsonMatch = rawVerifyText.match(/\{[\s\S]*\}/);
      let parsed: {
        valid?: boolean;
        status?: string;
        isClear?: boolean;
        isAuthentic?: boolean;
        isExpired?: boolean;
        typeMatches?: boolean;
        detectedIdType?: string;
        detectedIdNumber?: string;
        detectedExpiryDate?: string;
      } = {};
      try {
        parsed = JSON.parse(jsonMatch ? jsonMatch[0] : rawVerifyText || '{}');
      } catch {
        parsed = {
          valid: false,
          status: 'Pa Klè',
          isClear: false,
          isAuthentic: true,
          isExpired: false,
          typeMatches: false,
          detectedIdType: 'Enkoni',
        };
      }

      const rawDetectedType = (parsed.detectedIdType || '').trim().toLowerCase();
      let normalizedDetectedType: 'CIN' | 'Lisans Kondwi' | 'Paspò' | 'Enkoni' = 'Enkoni';
      if (
        rawDetectedType.includes('lisans') ||
        rawDetectedType.includes('permis') ||
        rawDetectedType.includes('pèmi') ||
        rawDetectedType.includes('driver') ||
        rawDetectedType.includes('conduire')
      ) {
        normalizedDetectedType = 'Lisans Kondwi';
      } else if (rawDetectedType.includes('pas')) {
        normalizedDetectedType = 'Paspò';
      } else if (
        rawDetectedType.includes('cin') ||
        rawDetectedType.includes('nif') ||
        rawDetectedType.includes('oni') ||
        rawDetectedType.includes('ninu') ||
        rawDetectedType.includes('identification') ||
        rawDetectedType.includes('idantifikasyon') ||
        rawDetectedType.includes('national id')
      ) {
        normalizedDetectedType = 'CIN';
      }

      const isClear = parsed.isClear !== false;
      const isAuthentic = parsed.isAuthentic !== false && normalizedDetectedType !== 'Enkoni';
      const typeMatches =
        isAuthentic &&
        normalizedDetectedType === expectedType &&
        parsed.typeMatches !== false;

      const detectedExp = (parsed.detectedExpiryDate || '').trim();
      const detectedNum = typeMatches ? (parsed.detectedIdNumber || '').trim().slice(0, 60) : '';
      let isExpired = Boolean(parsed.isExpired);
      if (expiryDate && /^\d{4}-\d{2}-\d{2}$/.test(expiryDate) && expiryDate < haitiToday) {
        isExpired = true;
      }
      if (detectedExp && /^\d{4}-\d{2}-\d{2}$/.test(detectedExp) && detectedExp < haitiToday) {
        isExpired = true;
      }

      let normalizedStatus = parsed.status || 'Pa Klè';
      if (!isClear) {
        normalizedStatus = 'Pa Klè';
      } else if (isAuthentic && normalizedDetectedType !== expectedType) {
        normalizedStatus = 'Pa Koresponn';
      } else if (!isAuthentic) {
        normalizedStatus = 'Pa Valid';
      } else if (isExpired) {
        normalizedStatus = 'Espire';
      } else if (typeMatches && (parsed.valid || normalizedStatus === 'Bon')) {
        normalizedStatus = 'Bon';
      } else if (!typeMatches) {
        normalizedStatus = 'Pa Koresponn';
      } else if (!['Bon', 'Espire', 'Pa Klè', 'Pa Valid', 'Pa Koresponn'].includes(normalizedStatus)) {
        normalizedStatus = 'Pa Klè';
      }

      const finalValid =
        normalizedStatus === 'Bon' && isClear && isAuthentic && typeMatches && !isExpired;

      const finalSummary = finalValid
        ? `✅ PYÈS LA BON (${expectedType}) : Kat ou a klè, otantik, koresponn ak tip pyès ou chwazi a, epi li poko ekspire !`
        : normalizedStatus === 'Pa Koresponn'
          ? `🚨 ERÈ TIP PYÈS IDANTITE : Ou chwazi « ${expectedType} », men foto ou mete a se yon « ${normalizedDetectedType} » ! Sistèm nan pa ka aksepte l. Tanpri mete foto « ${expectedType} » ou a oswa chanje tip pyès la pou « ${normalizedDetectedType} ».`
          : normalizedStatus === 'Espire'
            ? '❌ PYÈS LA EKSPIRE : Dat validite pyès sa a deja pase. Tanpri mete yon pyès ki valab.'
            : !isAuthentic
              ? `⚠️ PYÈS LA MAL PARÈT : Imaj sa a pa parèt tankou yon ${expectedType} ofisyèl (CIN / NIF, Lisans Kondwi, oswa Paspò). Tanpri pran yon foto klè pyès ofisyèl ou a.`
              : '⚠️ PYÈS LA MAL PARÈT : Foto a twò flou, twò nwa, oswa koupe. Tanpri pran yon lòt foto ki pi klè.';

      const responsePayload = {
        valid: finalValid,
        status: normalizedStatus,
        isClear,
        isAuthentic,
        isExpired,
        typeMatches,
        detectedIdType: normalizedDetectedType,
        detectedIdNumber: detectedNum,
        detectedExpiryDate: typeMatches ? detectedExp || expiryDate || '' : '',
        summary: finalSummary,
      };
      if (verifyIdCache.size >= 100) {
        const oldestKey = verifyIdCache.keys().next().value;
        if (oldestKey) verifyIdCache.delete(oldestKey);
      }
      verifyIdCache.set(cacheKey, { expiresAt: Date.now() + 3 * 60 * 1000, payload: responsePayload });

      res.json(responsePayload);
    } catch (error) {
      const status = extractApiErrorStatus(error);
      const errMsg = error instanceof Error ? error.message : String(error);
      if (status === 429) {
        console.warn('Verify ID quota notice [429]: Free-tier daily/minute quota reached.');
        res.status(429).json({
          valid: false,
          status: 'Pa Valid',
          isClear: false,
          isAuthentic: false,
          isExpired: false,
          error: 'Kota verifikasyon otomatik la rive nan limit li momantanman (429).',
          summary:
            '⏳ Sèvis verifikasyon otomatik la okipe anpil kounye a (kota rive nan limit li). Tanpri tann kèk segonn epi eseye ankò.',
        });
        return;
      }

      if (status === 504 || isTimeoutOrAbortError(error)) {
        console.warn('Verify ID timeout notice [504]:', errMsg);
        res.status(504).json({
          valid: false,
          status: 'Pa Klè',
          isClear: false,
          isAuthentic: false,
          isExpired: false,
          error: 'Verifikasyon foto pyès idantite a pran twòp tan.',
          summary:
            '⏳ Verifikasyon foto a pran twòp tan momantanman. Tanpri re-eseye oswa pran yon foto ki pi lejè epi klè.',
        });
        return;
      }

      console.error(`Verify ID error [${status}]:`, errMsg);
      res.status(500).json({
        valid: false,
        status: 'Pa Valid',
        isClear: false,
        isAuthentic: false,
        isExpired: false,
        error: 'Erè nan verifikasyon otomatik pyès idantite a.',
        summary:
          '⚠️ PYÈS LA MAL PARÈT : Verifikasyon an pa reyisi kounye a. Tanpri verifye koneksyon w epi reprean yon foto ki klè.',
      });
    }
  });

  const verifyFaceCache = new Map<string, { expiresAt: number; payload: Record<string, unknown> }>();

  app.post('/api/verify-face', async (req, res) => {
    try {
      const idImageDataUrl =
        typeof req.body?.idImageDataUrl === 'string' ? req.body.idImageDataUrl : '';
      const selfieImageDataUrl =
        typeof req.body?.selfieImageDataUrl === 'string' ? req.body.selfieImageDataUrl : '';

      if (!idImageDataUrl.startsWith('data:image/') || !selfieImageDataUrl.startsWith('data:image/')) {
        res.status(400).json({
          match: false,
          idHasFace: false,
          selfieHasFace: false,
          confidence: 0,
          summary:
            '⚠️ Tanpri mete foto kat idantite a ak yon selfie klè figi ou anvan verifikasyon an.',
        });
        return;
      }

      if (!process.env.GEMINI_API_KEY) {
        res.status(503).json({
          match: false,
          idHasFace: false,
          selfieHasFace: false,
          confidence: 0,
          error: 'Kle API verifikasyon an pa konfigire sou sèvè a.',
          summary: 'Sèvis verifikasyon figi otomatik la pa disponib kounye a.',
        });
        return;
      }

      const [idHeader, idBase64] = idImageDataUrl.split(',');
      const [selfieHeader, selfieBase64] = selfieImageDataUrl.split(',');
      const idMime = (idHeader.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64$/) || [])[1] || 'image/jpeg';
      const selfieMime =
        (selfieHeader.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64$/) || [])[1] || 'image/jpeg';

      const cacheKey = crypto
        .createHash('sha256')
        .update(`${idBase64}|${selfieBase64}`)
        .digest('hex');
      const cachedHit = verifyFaceCache.get(cacheKey);
      if (cachedHit && cachedHit.expiresAt > Date.now()) {
        res.json(cachedHit.payload);
        return;
      }

      const ai = getAiClient();
      const faceParts = {
        parts: [
          { inlineData: { mimeType: idMime, data: idBase64 } },
          { inlineData: { mimeType: selfieMime, data: selfieBase64 } },
          {
            text: `Compare Image 1 (Official ID card photo) and Image 2 (Live Selfie photo).
Check 3 things carefully:
1) idHasFace: Does Image 1 show a clear visible human face on an ID card?
2) selfieHasFace: Does Image 2 show a clear visible live human face?
3) match: Do the facial features (eyes, nose, jawline, brow, face structure) belong to the SAME person? Set match=true ONLY if both show clear faces and they reasonably match the same person. Set match=false if it is clearly a different person or face is obscured/fake.
Return JSON with match, idHasFace, selfieHasFace, confidence (0-100), and brief reason.`,
          },
        ],
      };

      const faceConfig = {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            match: { type: Type.BOOLEAN },
            idHasFace: { type: Type.BOOLEAN },
            selfieHasFace: { type: Type.BOOLEAN },
            confidence: { type: Type.NUMBER },
            reason: { type: Type.STRING },
          },
          required: ['match', 'idHasFace', 'selfieHasFace', 'confidence'],
        },
      };

      const candidates: Array<{ model: string; level: ThinkingLevel; timeoutMs: number }> = [
        { model: 'gemini-3.1-flash-lite', level: ThinkingLevel.LOW, timeoutMs: 20000 },
        { model: 'gemini-4-hydrogen', level: ThinkingLevel.LOW, timeoutMs: 28000 },
      ].filter((c, idx, arr) => !isModelCoolingDown(c.model) || idx === arr.length - 1);

      let response;
      let lastErr: unknown;
      for (const cfg of candidates) {
        try {
          response = await generateWithRetry(
            () =>
              ai.models.generateContent({
                model: cfg.model,
                contents: faceParts,
                config: {
                  ...faceConfig,
                  thinkingConfig: { thinkingLevel: cfg.level },
                  abortSignal: AbortSignal.timeout(cfg.timeoutMs),
                },
              }),
            0
          );
          break;
        } catch (err) {
          lastErr = err;
          if (!isRecoverableModelError(err)) {
            throw err;
          }
          const st = extractApiErrorStatus(err);
          if (st === 429) {
            markModelCooldown(cfg.model, isDailyQuotaError(err));
          }
        }
      }

      if (!response) {
        throw lastErr || new Error('Pa t ka konpare figi yo.');
      }

      const rawText = (response.text ?? '{}').trim();
      const jsonMatch = rawText.match(/\{[\s\S]*\}/);
      let parsed: {
        match?: boolean;
        idHasFace?: boolean;
        selfieHasFace?: boolean;
        confidence?: number;
        reason?: string;
      } = {};
      try {
        parsed = JSON.parse(jsonMatch ? jsonMatch[0] : rawText || '{}');
      } catch {
        parsed = { match: false, idHasFace: false, selfieHasFace: false, confidence: 0 };
      }

      const idHasFace = Boolean(parsed.idHasFace);
      const selfieHasFace = Boolean(parsed.selfieHasFace);
      const confidence = Math.max(0, Math.min(100, Math.round(Number(parsed.confidence ?? 0))));
      const isMatch = Boolean(parsed.match) && idHasFace && selfieHasFace && confidence >= 55;

      const summary = isMatch
        ? '✅ IDANTITE KONFIME (Menm Moun nan — verifye pa Sistèm Kontwòl Otomatik Biwo Fòtres Mikro Kredi a)'
        : !selfieHasFace
          ? '🚨 ERÈ SEKIRITE : Figi ki sou selfie a pa parèt klè ditou. Tanpri pran yon lòt selfie devan limyè !'
          : !idHasFace
            ? '🚨 ERÈ SEKIRITE : Foto figi ki sou kat idantite a pa klè. Tanpri reprean foto kat la !'
            : '🚨 ERÈ SEKIRITE : Figi ki sou selfie a pa koresponn ak foto ki sou kat idantite a !';

      const payload = {
        match: isMatch,
        idHasFace,
        selfieHasFace,
        confidence,
        summary,
      };

      if (verifyFaceCache.size >= 100) {
        const oldestKey = verifyFaceCache.keys().next().value;
        if (oldestKey) verifyFaceCache.delete(oldestKey);
      }
      verifyFaceCache.set(cacheKey, { expiresAt: Date.now() + 3 * 60 * 1000, payload });

      res.json(payload);
    } catch (error) {
      const status = extractApiErrorStatus(error);
      const errMsg = error instanceof Error ? error.message : String(error);
      if (status === 429) {
        res.status(429).json({
          match: false,
          idHasFace: false,
          selfieHasFace: false,
          confidence: 0,
          summary:
            '⏳ Kota verifikasyon figi otomatik la rive nan limit li momantanman. Tanpri tann kèk segonn epi eseye ankò.',
        });
        return;
      }
      if (status === 504 || isTimeoutOrAbortError(error)) {
        console.warn('Verify Face timeout notice [504]:', errMsg);
        res.status(504).json({
          match: false,
          idHasFace: false,
          selfieHasFace: false,
          confidence: 0,
          summary:
            '⏳ Konparezon figi otomatik la pran twòp tan momantanman. Tanpri eseye ankò nan kèk segonn.',
        });
        return;
      }
      console.error(`Verify Face error [${status}]:`, errMsg);
      res.status(500).json({
        match: false,
        idHasFace: false,
        selfieHasFace: false,
        confidence: 0,
        summary:
          '🚨 ERÈ SEKIRITE : Verifikasyon figi otomatik la pa reyisi kounye a. Verifye koneksyon w epi eseye ankò.',
      });
    }
  });

  const RECEIPT_MISMATCH_ERROR = 'Kòd sa a pa koresponn ak foto resi a';
  const verifyReceiptCache = new Map<string, { expiresAt: number; payload: Record<string, unknown> }>();
  const FORBIDDEN_TX_TOKENS = new Set([
    'MONCASH',
    'NATCASH',
    'DIGICEL',
    'NATCOM',
    'TRANSFERT',
    'TRANSFER',
    'TRANSACTION',
    'TRANZAKSYON',
    'FOTRES',
    'GOUD',
    'HTG',
    'RECU',
    'RESI',
    'PAIEMENT',
    'PEMAN',
    '15750',
    '1575',
    '44484688',
    '50944484688',
    '40342846',
    '50940342846',
  ]);

  app.post('/api/verify-receipt', async (req, res) => {
    try {
      const receiptImageDataUrl =
        typeof req.body?.receiptImageDataUrl === 'string' ? req.body.receiptImageDataUrl : '';
      const rawCode = sanitizeServerText(req.body?.transactionCode, 80);
      const rawMethod = sanitizeServerText(req.body?.paymentMethod, 30) || 'MonCash';
      const paymentMethod: 'MonCash' | 'Natcash' =
        rawMethod.toLowerCase().includes('natcash') ? 'Natcash' : 'MonCash';
      const expectedAmountRaw = Number(req.body?.expectedAmount ?? 157.5);
      const expectedAmount =
        Number.isFinite(expectedAmountRaw) && expectedAmountRaw > 0 ? expectedAmountRaw : 157.5;

      const parsedImg = parseImageDataUrl(receiptImageDataUrl);
      const cleanCode = rawCode.trim().toUpperCase().slice(0, 80);
      const hasOnlyAlnum = /^[A-Z0-9]+$/.test(cleanCode);
      const typedCodeNorm = cleanCode;

      if (
        !parsedImg ||
        parsedImg.data.length > 8 * 1024 * 1024 ||
        !hasOnlyAlnum ||
        cleanCode.length < 6 ||
        FORBIDDEN_TX_TOKENS.has(typedCodeNorm)
      ) {
        res.status(400).json({
          verified: false,
          error: RECEIPT_MISMATCH_ERROR,
          reason: 'invalid_input',
        });
        return;
      }

      if (!process.env.GEMINI_API_KEY) {
        res.status(503).json({
          verified: false,
          errorCode: 'GEMINI_API_KEY_MISSING',
          error:
            'Sèvis verifikasyon otomatik resi pèman an poko disponib momantanman.',
        });
        return;
      }

      const cacheKey = crypto
        .createHash('sha256')
        .update(`r1|${paymentMethod}|${expectedAmount}|${typedCodeNorm}|${parsedImg.data}`)
        .digest('hex');
      const cachedHit = verifyReceiptCache.get(cacheKey);
      if (cachedHit && cachedHit.expiresAt > Date.now()) {
        res.json(cachedHit.payload);
        return;
      }

      const ai = getAiClient();
      const amountTextTarget =
        Math.abs(expectedAmount - 500) < 0.01 ? '500 or 500.00' : '157.50 or 157.5';

      const receiptParts = {
        parts: [
          {
            inlineData: {
              mimeType: parsedImg.mimeType,
              data: parsedImg.data,
            },
          },
          {
            text: `You are a strict forensic OCR & payment receipt fraud detector for Haiti (MonCash by Digicel and Natcash by Natcom).
The client selected payment method "${paymentMethod}", typed Transaction ID "${cleanCode}", and should have paid ${amountTextTarget} HTG (Goud) to office phone +509 4448-4688 (MonCash) or +509 4034-2846 (Natcash).

Perform strict OCR and inspect the image carefully:
1) extractedAllText: Transcribe ALL visible text from the image accurately verbatim (SMS text, app screen text, headers, sender, amounts, phone numbers, transaction/reference IDs). If the image is blank, unreadable, or has no text, return "".
2) isClearAndReadable: true ONLY if the text in the receipt/SMS screenshot is sharp and clearly legible. Set false if blurry, obscured, too dark, or unreadable.
3) isAuthenticPaymentReceipt: true ONLY if this is a genuine mobile-money SMS screenshot or official payment receipt from MonCash/Digicel or Natcash/Natcom (contains real mobile money wording such as "MonCash", "Natcash", "Digicel", "Natcom", "Transaction", "Transfert", "Reçu", "Paiement", "Montant", "Gdes", "HTG", etc.). Set false if it is a selfie, unrelated photo, blank screen, plain note, or clearly fabricated/tampered image.
4) detectedProvider: Strictly one of "MonCash", "Natcash", or "Unknown".
5) extractedTransactionIds: Array of EVERY transaction ID, reference code, or confirmation ID visibly printed inside the image (e.g. "MC123456", "83920194", "TXN-...", "ID: ..."). Extract exact codes visible in the image ONLY — do NOT copy the client's typed code unless it is genuinely visible in the image!
6) extractedAmountText: The exact amount string visible in the image (e.g. "157.50 HTG", "157.50 Gdes", "500 HTG"), else "".
7) extractedPhoneNumbers: Array of phone numbers visible in the image (e.g. "4448-4688", "50940342846").
8) typedCodeFoundInImage: true ONLY if the exact transaction code "${cleanCode}" genuinely appears as a transaction/reference ID inside the uploaded image. Do NOT guess or match partial 2-3 character fragments.`,
          },
        ],
      };

      const receiptConfig = {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            extractedAllText: { type: Type.STRING },
            isClearAndReadable: { type: Type.BOOLEAN },
            isAuthenticPaymentReceipt: { type: Type.BOOLEAN },
            detectedProvider: { type: Type.STRING },
            extractedTransactionIds: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            extractedAmountText: { type: Type.STRING },
            extractedPhoneNumbers: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            typedCodeFoundInImage: { type: Type.BOOLEAN },
          },
          required: [
            'extractedAllText',
            'isClearAndReadable',
            'isAuthenticPaymentReceipt',
            'detectedProvider',
            'extractedTransactionIds',
            'typedCodeFoundInImage',
          ],
        },
      };

      const candidates: Array<{ model: string; level: ThinkingLevel; timeoutMs: number }> = [
        { model: 'gemini-3.1-flash-lite', level: ThinkingLevel.LOW, timeoutMs: 22000 },
        { model: 'gemini-4-hydrogen', level: ThinkingLevel.LOW, timeoutMs: 28000 },
      ].filter((c, idx, arr) => !isModelCoolingDown(c.model) || idx === arr.length - 1);

      let response;
      let lastErr: unknown;
      for (const cfg of candidates) {
        try {
          response = await generateWithRetry(
            () =>
              ai.models.generateContent({
                model: cfg.model,
                contents: receiptParts,
                config: {
                  ...receiptConfig,
                  thinkingConfig: { thinkingLevel: cfg.level },
                  abortSignal: AbortSignal.timeout(cfg.timeoutMs),
                },
              }),
            0
          );
          break;
        } catch (err) {
          lastErr = err;
          if (!isRecoverableModelError(err)) {
            throw err;
          }
          const st = extractApiErrorStatus(err);
          if (st === 429) {
            markModelCooldown(cfg.model, isDailyQuotaError(err));
          }
        }
      }

      if (!response) {
        throw lastErr || new Error('Pa t ka analize foto resi pèman an.');
      }

      const rawText = (response.text ?? '{}').trim();
      const jsonMatch = rawText.match(/\{[\s\S]*\}/);
      let parsed: {
        extractedAllText?: string;
        isClearAndReadable?: boolean;
        isAuthenticPaymentReceipt?: boolean;
        detectedProvider?: string;
        extractedTransactionIds?: string[];
        extractedAmountText?: string;
        extractedPhoneNumbers?: string[];
        typedCodeFoundInImage?: boolean;
      } = {};
      try {
        parsed = JSON.parse(jsonMatch ? jsonMatch[0] : rawText || '{}');
      } catch {
        parsed = {
          extractedAllText: '',
          isClearAndReadable: false,
          isAuthenticPaymentReceipt: false,
          detectedProvider: 'Unknown',
          extractedTransactionIds: [],
          typedCodeFoundInImage: false,
        };
      }

      const extractedAllText = String(parsed.extractedAllText || '').trim();
      const extractedAmountText = String(parsed.extractedAmountText || '').trim();
      const extractedPhones = Array.isArray(parsed.extractedPhoneNumbers)
        ? parsed.extractedPhoneNumbers.map((p) => String(p || ''))
        : [];
      const extractedIds = Array.isArray(parsed.extractedTransactionIds)
        ? parsed.extractedTransactionIds.map((x) => String(x || '').trim()).filter(Boolean)
        : [];

      const fullCorpus = [extractedAllText, extractedAmountText, ...extractedPhones, ...extractedIds]
        .join(' ')
        .trim();

      const hasPaymentKeywords =
        /\b(moncash|natcash|digicel|natcom|transaction|tranzaksyon|transfert|transf[eè]|transfer|re[cç]u|resi|paiement|p[eè]man|montant|gdes|htg|goud|confirm[eé]|konfim[eé]|succ[eè]s|ref|id)\b/i.test(
          fullCorpus
        );

      const detectedProvRaw = String(parsed.detectedProvider || '').toLowerCase();
      const detectedProvider: 'MonCash' | 'Natcash' | 'Unknown' = detectedProvRaw.includes('moncash')
        ? 'MonCash'
        : detectedProvRaw.includes('natcash')
          ? 'Natcash'
          : 'Unknown';

      // Ensure selected payment method matches detected provider if provider is clearly identified
      const providerConflict =
        (paymentMethod === 'MonCash' && detectedProvider === 'Natcash') ||
        (paymentMethod === 'Natcash' && detectedProvider === 'MonCash');

      // Check amount OR official office phone digits
      const amountCorpus = `${extractedAllText} ${extractedAmountText}`;
      const hasExpectedAmount =
        Math.abs(expectedAmount - 500) < 0.01
          ? /\b500(?:[.,]00)?\b/.test(amountCorpus)
          : /157[.,\s]?50?/.test(amountCorpus);

      const allDigits = fullCorpus.replace(/\D/g, '');
      const hasOfficePhone =
        allDigits.includes('44484688') || allDigits.includes('40342846');

      // Deterministic exact token/ID match: the typed Transaction ID must match character-for-character
      const normalizedIds = extractedIds.map((id) =>
        id.toUpperCase().replace(/[^A-Z0-9]/g, '')
      );
      const escapedTypedCode = typedCodeNorm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const standaloneRegex = new RegExp(`(?:^|[^A-Z0-9])${escapedTypedCode}(?:$|[^A-Z0-9])`, 'i');

      const exactIdMatch = normalizedIds.some((id) => id === typedCodeNorm);
      const textContainsCode = standaloneRegex.test(extractedAllText.toUpperCase());

      const isVerified =
        parsed.isClearAndReadable === true &&
        parsed.isAuthenticPaymentReceipt === true &&
        !providerConflict &&
        hasPaymentKeywords &&
        (hasExpectedAmount || hasOfficePhone) &&
        parsed.typedCodeFoundInImage === true &&
        (exactIdMatch || textContainsCode);

      const payload = isVerified
        ? {
            verified: true,
            detectedProvider,
            message: `✅ Foto resi ${paymentMethod} la ak Kòd Tranzaksyon "${cleanCode}" verifye ak siksè !`,
          }
        : {
            verified: false,
            detectedProvider,
            error: RECEIPT_MISMATCH_ERROR,
          };

      if (isVerified) {
        if (verifyReceiptCache.size >= 100) {
          const oldestKey = verifyReceiptCache.keys().next().value;
          if (oldestKey) verifyReceiptCache.delete(oldestKey);
        }
        verifyReceiptCache.set(cacheKey, {
          expiresAt: Date.now() + 3 * 60 * 1000,
          payload,
        });
      }

      res.json(payload);
    } catch (error) {
      const status = extractApiErrorStatus(error);
      const errMsg = error instanceof Error ? error.message : String(error);
      if (status === 429) {
        res.status(429).json({
          verified: false,
          error:
            '⏳ Kota verifikasyon otomatik resi a rive nan limit li momantanman (429). Tanpri tann kèk segonn epi eseye ankò.',
        });
        return;
      }
      if (status === 504 || isTimeoutOrAbortError(error)) {
        console.warn('Verify Receipt timeout notice [504]:', errMsg);
        res.status(504).json({
          verified: false,
          error:
            '⏳ Verifikasyon foto resi a pran twòp tan momantanman. Tanpri re-eseye ak yon foto ki pi lejè epi klè.',
        });
        return;
      }
      console.error(`Verify Receipt error [${status}]:`, errMsg);
      res.status(500).json({
        verified: false,
        error:
          '⚠️ Pa t ka verifye foto resi pèman an kounye a. Tanpri verifye koneksyon w epi re-eseye.',
      });
    }
  });

  function resolveCreoleVideoPath(): string {
    const publicCandidate = path.resolve(
      __dirname,
      'public/assets/aistudio/Fotres_Mikro_Kredi_Kreyol.mp4'
    );
    if (fs.existsSync(publicCandidate)) return publicCandidate;
    return path.resolve(__dirname, 'dist/assets/aistudio/Fotres_Mikro_Kredi_Kreyol.mp4');
  }

  app.get('/api/video-creole.mp4', (req, res) => {
    const videoPath = resolveCreoleVideoPath();
    if (!fs.existsSync(videoPath)) {
      res.status(404).json({ error: 'Videyo Kreyòl la pa disponib kounye a.' });
      return;
    }
    if (req.query.download === '1') {
      res.setHeader('Content-Disposition', 'attachment; filename="Fotres_Mikro_Kredi_Kreyol.mp4"');
    }
    res.setHeader('Content-Type', 'video/mp4');
    res.sendFile(videoPath);
  });

  function resolveEducationVideoPath(): string {
    const publicCandidate = path.resolve(
      __dirname,
      'public/assets/aistudio/Fotres_Edikasyon_Finansye_Bezwen_Anvi.mp4'
    );
    if (fs.existsSync(publicCandidate)) return publicCandidate;
    return path.resolve(
      __dirname,
      'dist/assets/aistudio/Fotres_Edikasyon_Finansye_Bezwen_Anvi.mp4'
    );
  }

  app.get('/api/video-edikasyon.mp4', (req, res) => {
    const videoPath = resolveEducationVideoPath();
    if (!fs.existsSync(videoPath)) {
      res.status(404).json({ error: 'Videyo edikasyon finansyè a pa disponib kounye a.' });
      return;
    }
    if (req.query.download === '1') {
      res.setHeader(
        'Content-Disposition',
        'attachment; filename="Fotres_Edikasyon_Finansye_Bezwen_Anvi.mp4"'
      );
    }
    res.setHeader('Content-Type', 'video/mp4');
    res.sendFile(videoPath);
  });

  function resolveVerticalVideoPath(): string {
    const publicCandidate = path.resolve(
      __dirname,
      'public/assets/aistudio/Fotres_Vertical_9_16.mp4'
    );
    if (fs.existsSync(publicCandidate)) return publicCandidate;
    return path.resolve(
      __dirname,
      'dist/assets/aistudio/Fotres_Vertical_9_16.mp4'
    );
  }

  app.get('/api/video-vertical.mp4', (req, res) => {
    const videoPath = resolveVerticalVideoPath();
    if (!fs.existsSync(videoPath)) {
      res.status(404).json({ error: 'Videyo vètikal 9:16 la pa disponib kounye a.' });
      return;
    }
    if (req.query.download === '1') {
      res.setHeader(
        'Content-Disposition',
        'attachment; filename="Fotres_Mikro_Kredi_Prezantasyon_9_16.mp4"'
      );
    }
    res.setHeader('Content-Type', 'video/mp4');
    res.sendFile(videoPath);
  });

  // Fast cached static serving for static images/assets before Vite or SPA fallback
  app.use(
    '/src/assets/images',
    express.static(path.resolve(__dirname, 'src/assets/images'), {
      maxAge: '7d',
      immutable: true,
    })
  );
  app.use(
    '/assets/aistudio',
    express.static(path.resolve(__dirname, 'public/assets/aistudio'), {
      maxAge: '7d',
    })
  );

  if (process.env.NODE_ENV !== 'production') {
    process.env.DISABLE_HMR = 'true';
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'spa',
    });

    app.get('/@vite/client', (_req, res) => {
      res.type('application/javascript').send(`
export class ErrorOverlay extends HTMLElement {}
export function createHotContext() {
  return {
    accept() {},
    dispose() {},
    decline() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
    prune() {},
    data: {},
  };
}
export function injectQuery(url) {
  return url;
}
const sheetsMap = new Map();
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  } else if (style.textContent !== content) {
    style.textContent = content;
  }
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    style.remove();
    sheetsMap.delete(id);
  }
}
`);
    });

    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(
      '/assets',
      express.static(path.join(distPath, 'assets'), {
        maxAge: '365d',
        immutable: true,
      })
    );
    app.use(
      express.static(distPath, {
        maxAge: '1d',
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('index.html') || filePath.endsWith('sw.js')) {
            res.setHeader('Cache-Control', 'no-cache');
          }
        },
      })
    );
    app.all('/api/*', (_req, res) => {
      res.status(404).json({ error: 'Chemen API sa a pa egziste.' });
    });
    app.get('*', (_req, res) => {
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Fòtres Mikro Kredi server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
