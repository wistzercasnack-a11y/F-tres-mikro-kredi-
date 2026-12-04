export interface EvaluationQuestion {
  id: number;
  category:
    | 'Separe Kòb Biznis ak Kay'
    | 'Priyorite Ranbousman Prè'
    | 'Lavant Ralanti & Difikilte'
    | 'Bezwen Esansyèl vs Depans Initil'
    | 'Angajman Moral & Disiplin';
  question: string;
  options: [string, string, string, string];
  correctAnswer: string;
}

export interface RandomizedEvaluationQuestion extends EvaluationQuestion {
  shuffledOptions: string[];
}

export const EVAL_QUIZ_COUNT = 20;
export const EVAL_PASS_SCORE = 18; // >= 18 sou 20 (90%)
export const EVAL_QUESTION_SECONDS = 120; // 2 minit (120 segonn) pa kesyon = 40 minit total pou 20 kesyon
export const EVAL_TOTAL_SECONDS = EVAL_QUIZ_COUNT * EVAL_QUESTION_SECONDS; // 2400 segonn (40 minit)

export const EVALUATION_QUESTION_BANK: EvaluationQuestion[] = [
  // =========================================================================
  // 1. SEPARE KÒB BIZNIS AK KAY (1 - 15)
  // =========================================================================
  {
    id: 1,
    category: 'Separe Kòb Biznis ak Kay',
    question:
      'Kisa ki pi danjere lè yon ti machann mete tout kòb lavant li nan menm bous ak lajan manje lakay li san l pa separe yo?',
    options: [
      'Li p ap ka konnen si komès la ap fè benefis tout bon oswa si l ap manje kapital li dousman',
      'Kliyan yo ap sispann pase nan lari a menm jou a',
      'Machandiz yo ap gate pi vit nan depo a',
      'Bank lan ap refize ba li ti monnen',
    ],
    correctAnswer:
      'Li p ap ka konnen si komès la ap fè benefis tout bon oswa si l ap manje kapital li dousman',
  },
  {
    id: 2,
    category: 'Separe Kòb Biznis ak Kay',
    question:
      'Dapre metòd « 3 Bwat » Akademi Lajan Fòtres la, kisa pou w fè ak lajan ki nan Bwat 1 (Kapital & Ranbousman Prè a)?',
    options: [
      'Sèvi avè l chak fwa gen yon fèt fanmi oswa envite lakay ou',
      'Kite l sakre pou rachte machandiz ak peye vèsman prè a; pa janm touche l pou depans kay',
      'Prete l bay vwazen ki bezwen ti kòb rapid',
      'Depanse l nan rad ak soulye chak fen semèn',
    ],
    correctAnswer:
      'Kite l sakre pou rachte machandiz ak peye vèsman prè a; pa janm touche l pou depans kay',
  },
  {
    id: 3,
    category: 'Separe Kòb Biznis ak Kay',
    question:
      'Si ou gen yon ti kòb fiks ou retire chak semèn kòm « salè pa w » pou okipe kay la, poukisa abitid sa a pwoteje biznis ou?',
    options: [
      'Li anpeche w ap plonje men w nan kapital komès la nenpòt ki lè pou ti depans kay',
      'Li fè machandiz yo vann pou kont yo san w pa la',
      'Li retire obligasyon pou w peye prè w la nan biwo a',
      'Li double pri machandiz yo nan mache a',
    ],
    correctAnswer:
      'Li anpeche w ap plonje men w nan kapital komès la nenpòt ki lè pou ti depans kay',
  },
  {
    id: 4,
    category: 'Separe Kòb Biznis ak Kay',
    question:
      'Lè w al achte machandiz nan gwo mache, ou peye transpò, bwèt ak sache plastik. Poukisa ou dwe konte ti depans sa yo anvan w fikse pri lavant ou?',
    options: [
      'Paske se depans komès la ye tou; si w bliye yo, w ap kwè w fè benefis alòske w ap pèdi nan kapital la',
      'Paske chofè kamyon yo mande resi leta chak maten',
      'Pou w ka vann pi chè pase tout moun nan katye a san rezon',
      'Ti depans transpò pa janm konte nan yon ti komès',
    ],
    correctAnswer:
      'Paske se depans komès la ye tou; si w bliye yo, w ap kwè w fè benefis alòske w ap pèdi nan kapital la',
  },
  {
    id: 5,
    category: 'Separe Kòb Biznis ak Kay',
    question:
      'Ou vann manje oswa bwason, epi pitit ou oswa mari w vin pran nan machandiz la chak jou san peye. Ki pi bon pratik pou komès la pa tonbe?',
    options: [
      'Kite tout fanmi an pran jan yo vle paske se komès pa nou',
      'Ekri sa yo pran an nan kaye a oswa konte l nan ti salè pèsonèl ou pou kapital la pa fonn',
      'Fèmen boutik la chak fwa fanmi an grangou',
      'Ogmante pri a pou lòt kliyan yo peye sa fanmi an manje',
    ],
    correctAnswer:
      'Ekri sa yo pran an nan kaye a oswa konte l nan ti salè pèsonèl ou pou kapital la pa fonn',
  },
  {
    id: 6,
    category: 'Separe Kòb Biznis ak Kay',
    question:
      'Poukisa li enpòtan pou yon ti machann gen yon ti kaye oswa yon nòt kote l ekri sa l achte ak sa l vann chak jou?',
    options: [
      'Pou l ka wè klè konbyen kòb ki dwe retounen nan stock la, konbyen ki pou prè a, ak konbyen ki benefis reyèl li',
      'Pou l ka montre vwazen yo li konn ekri',
      'Paske san kaye, machandiz la p ap janm vann',
      'Sèlman pou gwo magazen nan vil la; ti machann pa bezwen sa',
    ],
    correctAnswer:
      'Pou l ka wè klè konbyen kòb ki dwe retounen nan stock la, konbyen ki pou prè a, ak konbyen ki benefis reyèl li',
  },
  {
    id: 7,
    category: 'Separe Kòb Biznis ak Kay',
    question:
      'Yon jou w fè yon bèl lavant e bous ou plen lajan kach. Kisa ou dwe sonje anvan w santi ou « rich » e kòmanse depanse?',
    options: [
      'Tout lajan ki nan bous la se benefis nèt ou ka depanse menm jou a',
      'Pifò nan kòb sa a se kapital pou rachte machandiz ak vèsman prè a — se ti benefis la sèlman ki pou ou',
      'Ou pa bezwen al nan mache ankò pou 1 mwa',
      'Ou ka bay tout zanmi w kado ak kòb la touswit',
    ],
    correctAnswer:
      'Pifò nan kòb sa a se kapital pou rachte machandiz ak vèsman prè a — se ti benefis la sèlman ki pou ou',
  },
  {
    id: 8,
    category: 'Separe Kòb Biznis ak Kay',
    question:
      'Si pri machandiz yo monte nan gwo mache a epi ou menm ou kontinye vann nan menm ansyen pri a paske w pè kliyan, kisa k ap rive komès ou nan kèk semèn?',
    options: [
      'Stock ou ap vin pi piti chak fwa w al achte jiskaske kapital la fini nèt',
      'Pri machandiz yo ap desann pou kont yo nan depo a',
      'Benefis ou ap double otomatikman',
      'Kliyan yo ap peye w plis kòb san w pa mande',
    ],
    correctAnswer:
      'Stock ou ap vin pi piti chak fwa w al achte jiskaske kapital la fini nèt',
  },
  {
    id: 9,
    category: 'Separe Kòb Biznis ak Kay',
    question:
      'Kijan pou w sèvi ak Bwat 2 (Re-envestisman) nan benefis ou fè chak mwa?',
    options: [
      'Mete tout nan bwat bijou lakay ou pou w pa wè l',
      'Retounen yon pati nan benefis la nan komès la pou achte plis machandiz epi fè biznis la grandi san w pa depann de dèt tout tan',
      'Depanse l nan vwayaj ak fèt nan fen mwa a',
      'Sèvi avè l pou peye kredi telefòn tout katye a',
    ],
    correctAnswer:
      'Retounen yon pati nan benefis la nan komès la pou achte plis machandiz epi fè biznis la grandi san w pa depann de dèt tout tan',
  },
  {
    id: 10,
    category: 'Separe Kòb Biznis ak Kay',
    question:
      'Yon machann vann prèske tout machandiz li yo sou kredi (nan kaye) bay moun katye a. Poukisa komès la ka parèt gen anpil « lavant » men l pa gen kach pou l al achte ni peye prè?',
    options: [
      'Paske kredi ki nan men kliyan yo poko lajan kach; li bloke deyò epi l ka pa janm retounen alè',
      'Paske kaye kredi a tounen lajan kach otomatikman nan bank lan',
      'Paske kliyan ki achte sou kredi toujou peye de fwa',
      'Paske vann sou kredi fè machandiz yo koute mwens chè',
    ],
    correctAnswer:
      'Paske kredi ki nan men kliyan yo poko lajan kach; li bloke deyò epi l ka pa janm retounen alè',
  },
  {
    id: 11,
    category: 'Separe Kòb Biznis ak Kay',
    question:
      'Si w vle pran kòb pou w peye lwaye kay ou oswa ekolaj pitit ou, ki kòb ou dwe itilize?',
    options: [
      'Kòb prè Fòtres ou te fèk touche pou w al achte machandiz la',
      'Ti salè pèsonèl ou oswa pati benefis nèt ou mete apa pou kay la — pa janm kapital la',
      'Tout lajan kach ki nan tiwa boutik la san w pa konte l',
      'Kòb garan w lan san w pa avèti l',
    ],
    correctAnswer:
      'Ti salè pèsonèl ou oswa pati benefis nèt ou mete apa pou kay la — pa janm kapital la',
  },
  {
    id: 12,
    category: 'Separe Kòb Biznis ak Kay',
    question:
      'Kisa yon vrè « bòn jesyon kapital » vle di apre w fin fini peye yon prè Fòtres nèt?',
    options: [
      'Ou pa gen okenn machandiz ki rete epi w ap chèche yon lòt dèt pou w manje',
      'Non sèlman ou peye prè a alè, men biznis ou rete ak plis machandiz ak plis kapital pwòp pase anvan',
      'Ou fèmen komès la pou w pran repo pou toutan',
      'Ou vann tout mèb lakay ou pou w peye dènye mwa a',
    ],
    correctAnswer:
      'Non sèlman ou peye prè a alè, men biznis ou rete ak plis machandiz ak plis kapital pwòp pase anvan',
  },
  {
    id: 13,
    category: 'Separe Kòb Biznis ak Kay',
    question:
      'Poukisa li pa bon pou w kenbe de (2) bous pou komès la ak kay la si w ap pran nan bous komès la chak fwa bous kay la vid?',
    options: [
      'Sa fè menm efè ak melanje kòb la: li montre disiplin nan poko fèm e kapital la ap fin manje kanmenm',
      'Paske de bous twò lou pou pote nan men',
      'Paske lajan kay la pa gen menm koulè ak lajan komès la',
      'Sa pa gen okenn pwoblèm toutotan ou sonje sa nan tèt ou',
    ],
    correctAnswer:
      'Sa fè menm efè ak melanje kòb la: li montre disiplin nan poko fèm e kapital la ap fin manje kanmenm',
  },
  {
    id: 14,
    category: 'Separe Kòb Biznis ak Kay',
    question:
      'Lè w achte machandiz nan men gwo founisè, poukisa li pi bon pou w peye sou plas ak kach ou olye w toujou pran dèt kredi chè?',
    options: [
      'Ou jwenn pi bon pri, ou pa anba presyon founisè a, epi w konnen egzakteman sa ki pou ou',
      'Founisè a ap ba w tout machandiz yo gratis',
      'Ou p ap bezwen vann machandiz yo ankò',
      'Kliyan yo p ap mande w rabè ankò',
    ],
    correctAnswer:
      'Ou jwenn pi bon pri, ou pa anba presyon founisè a, epi w konnen egzakteman sa ki pou ou',
  },
  {
    id: 15,
    category: 'Separe Kòb Biznis ak Kay',
    question:
      'Si mari w oswa madanm ou mande w prete mwatye nan kòb prè Fòtres ou te fèk resevwa a pou l al regle yon zafè pèsonèl, ki desizyon ki pi saj?',
    options: [
      'Ba li l touswit paske se fanmi epi w a wè sa w ap fè apre',
      'Esplike l ak respè ke kòb prè a gen kontra ak enterè sou non w e li dwe travay nan komès la pou l ka peye tèt li',
      'Di ajan Fòtres la se li k ap vin peye vèsman an nan biwo a',
      'Divize kapital la bay tout fanmi an pou pèsonn pa fache',
    ],
    correctAnswer:
      'Esplike l ak respè ke kòb prè a gen kontra ak enterè sou non w e li dwe travay nan komès la pou l ka peye tèt li',
  },

  // =========================================================================
  // 2. PRIYORITE RANBOUSMAN PRÈ (16 - 30)
  // =========================================================================
  {
    id: 16,
    category: 'Priyorite Ranbousman Prè',
    question:
      'Si ou gen yon vèsman prè Fòtres pou w peye nan fen mwa a, ki pi bon fason pou w prepare kòb sa a san w pa pran reta?',
    options: [
      'Tann dènye jou a pou w chèche tout kòb vèsman an yon sèl kou',
      'Mete yon ti montan apa chak jou oswa chak de jou nan Ti Kanè Epay Fòtres ou a pou vèsman an pare davans',
      'Al prete kòb nan lari a ak gwo enterè jou maten vèsman an',
      'Vann tout stock ou a pri pèdi jou anvan dat la',
    ],
    correctAnswer:
      'Mete yon ti montan apa chak jou oswa chak de jou nan Ti Kanè Epay Fòtres ou a pou vèsman an pare davans',
  },
  {
    id: 17,
    category: 'Priyorite Ranbousman Prè',
    question:
      'Lè w ap chwazi montan prè w nan Fòtres, èske li saj pou w mande pi gwo montan posib la menm si w konnen benefis biznis ou p ap ka peye vèsman chak mwa a?',
    options: [
      'Wi, pi gwo montan an toujou pi bon menm si vèsman an twò lou',
      'Non ! Ou dwe chwazi yon montan vèsman ki antre alèz nan benefis nèt ou pou w pa kraze kapital ou epi antre sou Lis Nwa',
      'Wi, paske w ap prete nan men zanmi pou w bouche twou a chak mwa',
      'Wi, toutotan ou gen yon kat idantite valid',
    ],
    correctAnswer:
      'Non ! Ou dwe chwazi yon montan vèsman ki antre alèz nan benefis nèt ou pou w pa kraze kapital ou epi antre sou Lis Nwa',
  },
  {
    id: 18,
    category: 'Priyorite Ranbousman Prè',
    question:
      'Poukisa yon ti machann responsab dwe mete ranbousman prè li an premye priyorite anvan l fè gwo depans pèsonèl?',
    options: [
      'Paske prè a se lajan ki prete l pou fè biznis li mache; onore dèt la alè pwoteje non l, garan l ak aksè li ak pi gwo prè demen',
      'Paske apre w fin peye premye mwa a ou pa bezwen peye lòt mwa yo',
      'Paske biwo a ap fè l kado yon kamyon',
      'Paske depans pèsonèl yo pa janm enpòtan',
    ],
    correctAnswer:
      'Paske prè a se lajan ki prete l pou fè biznis li mache; onore dèt la alè pwoteje non l, garan l ak aksè li ak pi gwo prè demen',
  },
  {
    id: 19,
    category: 'Priyorite Ranbousman Prè',
    question:
      'Si ou gen yon ti kòb vèsman ki pare 2 jou anvan dat limit la, kisa k ap pi pwoteje w?',
    options: [
      'Achte yon ti machandiz rapid pou w wè si w ap ka fè plis benefis ak kòb vèsman an anvan w al peye',
      'Al peye vèsman w la nan biwo a alè pou w jwenn resi dijital #RES ou epi evite nenpòt enprevi oswa penalite',
      'Kite kòb la nan pòch ou jiskaske w bliye l',
      'Prete yon vwazen kòb vèsman an pou l remèt ou l dimanch',
    ],
    correctAnswer:
      'Al peye vèsman w la nan biwo a alè pou w jwenn resi dijital #RES ou epi evite nenpòt enprevi oswa penalite',
  },
  {
    id: 20,
    category: 'Priyorite Ranbousman Prè',
    question:
      'Kilè se vrè bon moman pou yon ti machann mande yon Prè Biznis nan Fòtres Mikro Kredi?',
    options: [
      'Lè l bezwen kòb pou l al peye yon fèt oswa ranbouse yon ansyen dèt katye a',
      'Lè komès li deja ap vire byen, kliyan yo mande plis machandiz, epi benefis li fè ka peye vèsman an alèz',
      'Lè l poko menm konnen ki komès li pral fè',
      'Lè l vle pran kòb la pou l achte telefòn liks',
    ],
    correctAnswer:
      'Lè komès li deja ap vire byen, kliyan yo mande plis machandiz, epi benefis li fè ka peye vèsman an alèz',
  },
  {
    id: 21,
    category: 'Priyorite Ranbousman Prè',
    question:
      'Si premye prè w la nan Fòtres la pa t achte tout sa w te anvi achte a, èske li pridan pou w al pran yon dezyèm dèt ak gwo enterè nan lari a an menm tan?',
    options: [
      'Wi, de prè an menm tan ap fè w touche plis lajan vit',
      'Non ! Doub dèt ak gwo enterè lari ap toufe benefis ou; travay premye prè a byen epi peye l alè pou w kalifye pou pi gwo montan nan Fòtres',
      'Wi, si w pa di anketè teren an anyen',
      'Wi, paske enterè lari a toujou pi piti',
    ],
    correctAnswer:
      'Non ! Doub dèt ak gwo enterè lari ap toufe benefis ou; travay premye prè a byen epi peye l alè pou w kalifye pou pi gwo montan nan Fòtres',
  },
  {
    id: 22,
    category: 'Priyorite Ranbousman Prè',
    question:
      'Poukisa li pi bon pou w kite ti kòb vèsman w nan Ti Kanè Epay Fòtres la olye w kenbe l nan pòch ou pandan tout mwa a?',
    options: [
      'Lajan nan pòch fasil pou fonn nan ti tenten chak jou, tandiske Ti Kanè a sere l an sekirite ak resi jiskaske dat vèsman an rive',
      'Paske lajan nan pòch pèdi valè l nan de (2) èdtan',
      'Paske Ti Kanè a efase tout prè w yo otomatikman',
      'Paske biwo a pa aksepte lajan kach',
    ],
    correctAnswer:
      'Lajan nan pòch fasil pou fonn nan ti tenten chak jou, tandiske Ti Kanè a sere l an sekirite ak resi jiskaske dat vèsman an rive',
  },
  {
    id: 23,
    category: 'Priyorite Ranbousman Prè',
    question:
      'Nan kòb benefis nèt yon komèsan fè chak mwa, ki bon balans pou l kenbe pou l peye prè a san l pa toufe biznis li ni fanmi l?',
    options: [
      'Mete tout 100% benefis la ak mwatye kapital la nan dèt sèlman',
      'Veye pou vèsman an rete nan yon pòsyon rezonab nan benefis la pou l ka rete kòb pou re-envesti ak okipe kay la',
      'Pa peye anyen jiskaske dènye mwa kontra a',
      'Peye vèsman an sèlman lè gen gwo fèt',
    ],
    correctAnswer:
      'Veye pou vèsman an rete nan yon pòsyon rezonab nan benefis la pou l ka rete kòb pou re-envesti ak okipe kay la',
  },
  {
    id: 24,
    category: 'Priyorite Ranbousman Prè',
    question:
      'Ou gen yon prè k ap kouri epi w wè w gen 2 jou anvan dat vèsman w nan men kach ou poko konplè. Ki aksyon responsab ou dwe pran?',
    options: [
      'Fèmen telefòn ou epi kache lakay ou pou ajan an pa jwenn ou',
      'Fè yon ti pwomosyon sou machandiz ki kouche yo oswa kontakte biwo a bonè pou w òganize solisyon alè',
      'Kite jou yo ap pase jiskaske penalite yo monte',
      'Pran yon avans nan men yon kliyan pou yon sèvis ou pa genyen',
    ],
    correctAnswer:
      'Fè yon ti pwomosyon sou machandiz ki kouche yo oswa kontakte biwo a bonè pou w òganize solisyon alè',
  },
  {
    id: 25,
    category: 'Priyorite Ranbousman Prè',
    question:
      'Ki avantaj ki genyen lè w chwazi yon dire ranbousman (egzanp 4, 5 oswa 6 mwa) ki adapte ak vitès machandiz ou yo ap vann?',
    options: [
      'Vèsman chak mwa a rete lejè pou komès la ka respire epi w peye san strès ni reta',
      'Sa fè w pa bezwen siveye stock ou ankò',
      'Sa retire tout enterè sou kontra a',
      'Sa anpeche kliyan yo vin achte nan men w',
    ],
    correctAnswer:
      'Vèsman chak mwa a rete lejè pou komès la ka respire epi w peye san strès ni reta',
  },
  {
    id: 26,
    category: 'Priyorite Ranbousman Prè',
    question:
      'Kisa k ap pase si w pran abitid toujou peye vèsman prè w la kèk jou an reta san w pa avèti biwo a?',
    options: [
      'W ap pran penalite 50 Goud pou chak jou reta, ou pèdi pwen fidelite, epi w riske antre sou Lis Nwa',
      'Yo ap ba w yon diplòm kòm bon kliyan',
      'Vèsman mwa pwochen an ap vin pi piti',
      'Anyen p ap pase toutotan ou peye yon jou',
    ],
    correctAnswer:
      'W ap pran penalite 50 Goud pou chak jou reta, ou pèdi pwen fidelite, epi w riske antre sou Lis Nwa',
  },
  {
    id: 27,
    category: 'Priyorite Ranbousman Prè',
    question:
      'Lè w jwenn yon rezèv lajan nan Epay Bloke oswa Ti Kanè Sabotay ou, kijan rezèv sa a ede w kenbe bon jan disiplin sou prè w la?',
    options: [
      'Li sèvi w tankou yon boukliye lè gen yon semèn ki fèb, pou w pa janm sote vèsman w ni al prete kòb lari',
      'Li pèmèt ou sispann travay nèt pou 6 mwa',
      'Li efase kontra prè a otomatikman',
      'Li sèvi sèlman pou dekore bous dijital ou',
    ],
    correctAnswer:
      'Li sèvi w tankou yon boukliye lè gen yon semèn ki fèb, pou w pa janm sote vèsman w ni al prete kòb lari',
  },
  {
    id: 28,
    category: 'Priyorite Ranbousman Prè',
    question:
      'Yon zanmi konseye w sote vèsman Fòtres mwa sa a pou w mete kòb la nan bòlèt oswa pari foutbòl pou w « double l ». Poukisa konsèy sa a danjere anpil?',
    options: [
      'Jwèt aza ka fè w pèdi kòb vèsman an nèt, pran penalite chak jou, epi voye w sou Lis Nwa',
      'Paske bòlèt la peye sèlman jou dimanch',
      'Paske Fòtres ap ba w pri si w genyen nan bòlèt',
      'Sa pa danjere si w santi w gen chans jou sa a',
    ],
    correctAnswer:
      'Jwèt aza ka fè w pèdi kòb vèsman an nèt, pran penalite chak jou, epi voye w sou Lis Nwa',
  },
  {
    id: 29,
    category: 'Priyorite Ranbousman Prè',
    question:
      'Pou kisa Fòtres Mikro Kredi mande yon ti frè enskripsyon 157.50 Goud (150 Goud + 5% Asirans Ti Machann) anvan etid dosye a?',
    options: [
      'Pou kouvri enskripsyon dosye a epi finanse Fon Solidarite Asirans Ti Machann nan ki pwoteje manm yo lè gen malè',
      'Pou peye fèt anivèsè ajan biwo yo',
      'Se yon amann yo mete sou tout moun ki vin mande prè',
      'Pou ranplase tout vèsman prè a',
    ],
    correctAnswer:
      'Pou kouvri enskripsyon dosye a epi finanse Fon Solidarite Asirans Ti Machann nan ki pwoteje manm yo lè gen malè',
  },
  {
    id: 30,
    category: 'Priyorite Ranbousman Prè',
    question:
      'Lè w peye tout vèsman prè w yo alè san reta, ki gwo benefis sa ouvri pou ou nan Fòtres Mikro Kredi?',
    options: [
      'Ou rete « 🟢 Fidèl », ou ranmase Pwen Fidelite pou Prim 5,000 Goud la, epi w kalifye pou pi gwo montan prè pi vit',
      'Yo fèmen kont ou apre w fin peye premye prè a',
      'Ou pèdi tout pwen w yo lè dènye vèsman an pase',
      'Ou pa gen dwa aplike ankò pandan 1 ane',
    ],
    correctAnswer:
      'Ou rete « 🟢 Fidèl », ou ranmase Pwen Fidelite pou Prim 5,000 Goud la, epi w kalifye pou pi gwo montan prè pi vit',
  },

  // =========================================================================
  // 3. LAVANT RALANTI & DIFIKILTE (31 - 45)
  // =========================================================================
  {
    id: 31,
    category: 'Lavant Ralanti & Difikilte',
    question:
      'Lè lavant lan ralanti pandan yon semèn nan mache a, ki premye reyaksyon yon ti machann entèlijan dwe genyen?',
    options: [
      'Depanse kapital kach la lakay li pandan l ap tann bagay yo chanje',
      'Koupe depans ki pa nesesè, pwoteje kapital la, epi konsantre sou pwodwi ki pi fasil pou vann chak jou yo',
      'Vann tout stock la sou kredi bay nenpòt moun ki pase',
      'Fèmen boutik la tout semèn nan epi rete lakay li',
    ],
    correctAnswer:
      'Koupe depans ki pa nesesè, pwoteje kapital la, epi konsantre sou pwodwi ki pi fasil pou vann chak jou yo',
  },
  {
    id: 32,
    category: 'Lavant Ralanti & Difikilte',
    question:
      'Si yon wout bloke akoz lapli oswa pwoblèm nan lari epi machandiz ou konn vann nan pa ka antre pou 2 semèn, kisa w dwe fè ak kapital ou a?',
    options: [
      'Depanse kapital la nan plezi paske pa gen machandiz',
      'Chèche yon lòt pwodwi bezwen debaz ki disponib nan zòn nan ki vann vit, oswa sere kòb la an sekirite pou vèsman w',
      'Fèmen telefòn ou pou ajan Fòtres la pa rele w',
      'Prete tout kapital la bay yon zanmi san papye',
    ],
    correctAnswer:
      'Chèche yon lòt pwodwi bezwen debaz ki disponib nan zòn nan ki vann vit, oswa sere kòb la an sekirite pou vèsman w',
  },
  {
    id: 33,
    category: 'Lavant Ralanti & Difikilte',
    question:
      'Ou gen anpil machandiz ki kouche sou etajè a depi 2 mwa san yo pa vann, epi dat vèsman prè w la ap pwoche. Ki pi bon desizyon?',
    options: [
      'Kite yo kouche pou 1 lòt ane jiskaske yo pèdi valè oswa gate',
      'Fè yon ti rabè rezonab (pwomosyon) pou w tounen stock ki dòmi an an lajan kach rapid epi mete l nan sa k ap vann oswa peye vèsman w',
      'Jete machandiz yo nan fatra epi plenyen',
      'Refize pale ak biwo Fòtres la',
    ],
    correctAnswer:
      'Fè yon ti rabè rezonab (pwomosyon) pou w tounen stock ki dòmi an an lajan kach rapid epi mete l nan sa k ap vann oswa peye vèsman w',
  },
  {
    id: 34,
    category: 'Lavant Ralanti & Difikilte',
    question:
      'Si w fè yon gwo pèt nan komès la akoz yon malè verifye (dife, vòl, maladi grav) ki anpeche w peye vèsman mwa sa a alè, ki premye pa ou dwe fè?',
    options: [
      'Kouri kite katye a epi chanje nimewo telefòn ou',
      'Vini nan biwo Fòtres Delmas 24 oswa Solino rapidman ak prèv yo pou mande asistans Asirans Ti Machann nan oswa yon plan antant',
      'Sispann reponn apèl ajan yo pou toutan',
      'Refize peye dèt la nèt san eksplike anyen',
    ],
    correctAnswer:
      'Vini nan biwo Fòtres Delmas 24 oswa Solino rapidman ak prèv yo pou mande asistans Asirans Ti Machann nan oswa yon plan antant',
  },
  {
    id: 35,
    category: 'Lavant Ralanti & Difikilte',
    question:
      'Kijan Fon Solidarite « Asirans Ti Machann » nan ede kliyan Fòtres yo lè gwo enprevi frape?',
    options: [
      'Li bay yon ti poz sou prè a oswa yon sipò dirèk nan biwo a lè gen ka verifye (lanmò nan fanmi, vòl nan biznis, maladi grav) pou komès la pa kraze',
      'Li pèmèt kliyan yo pa janm ranbouse okenn prè yo pran',
      'Li bay tout moun telefòn tou nèf chak ane',
      'Li sèvi sèlman pou dekore sit wèb la',
    ],
    correctAnswer:
      'Li bay yon ti poz sou prè a oswa yon sipò dirèk nan biwo a lè gen ka verifye (lanmò nan fanmi, vòl nan biznis, maladi grav) pou komès la pa kraze',
  },
  {
    id: 36,
    category: 'Lavant Ralanti & Difikilte',
    question:
      'Poukisa li pa bon pou w sèlman repoze w sou yon sèl pwodwi ki vann sèlman nan sezon fèt (egzanp dekorasyon Nwèl) pou w peye yon prè tout ane a?',
    options: [
      'Paske apre sezon an fini, lavant yo ap tonbe nèt epi w ap gen difikilte pou w jwenn kòb vèsman mwa k ap vini yo',
      'Paske dekorasyon fèt yo entèdi nan peyi a',
      'Paske moun yo achte dekorasyon chak jou nan ane a',
      'Paske prè a anile apre fèt la',
    ],
    correctAnswer:
      'Paske apre sezon an fini, lavant yo ap tonbe nèt epi w ap gen difikilte pou w jwenn kòb vèsman mwa k ap vini yo',
  },
  {
    id: 37,
    category: 'Lavant Ralanti & Difikilte',
    question:
      'Si yon kliyan gen yon ti reta akòz yon pwoblèm reyèl men l al rankontre ak ajan Fòtres la nan biwo a pou l pran antant, kisa sa montre?',
    options: [
      'Sa montre l se yon moun de bon lafwa, serye, epi sa ouvri pòt pou administrasyon an ede l regilarize dosye l san l pa rete sou Lis Nwa',
      'Sa montre li vle chape anba dèt la',
      'Sa p ap chanje anyen nan respè biwo a gen pou li',
      'Ajan yo ap fèmen pòt biwo a sou li',
    ],
    correctAnswer:
      'Sa montre l se yon moun de bon lafwa, serye, epi sa ouvri pòt pou administrasyon an ede l regilarize dosye l san l pa rete sou Lis Nwa',
  },
  {
    id: 38,
    category: 'Lavant Ralanti & Difikilte',
    question:
      'Poukisa li pi bon pou w gen de (2) ti aktivite oswa pwodwi konplemantè (egzanp manje chak jou + pwodwi netwayaj) lè sa posib?',
    options: [
      'Si youn ralanti yon semèn, lòt la ka toujou antre kach pou kenbe biznis la ak vèsman an kanpe',
      'Sa double enterè prè w la otomatikman',
      'Sa fè w pa bezwen pyès idantite pou w aplike',
      'Sa anpeche w peye lwaye oswa transpò',
    ],
    correctAnswer:
      'Si youn ralanti yon semèn, lòt la ka toujou antre kach pou kenbe biznis la ak vèsman an kanpe',
  },
  {
    id: 39,
    category: 'Lavant Ralanti & Difikilte',
    question:
      'Yon jou w wè yon konpetitè vin vann menm bagay avè w tou pre kote w chita a e lavant ou bese. Ki pi bon fason pou w fè fas ak sa?',
    options: [
      'Fè kont avè l nan lari a devan kliyan yo',
      'Amelyore akèy ou, pwòpte pwodwi w yo, fidèl ak kliyan w yo, oswa ajoute yon ti pwodwi li pa genyen pou w kenbe kliyan w yo',
      'Vann tout bagay pi ba pase pri w te achte yo jiskaske kapital ou fini',
      'Abandone komès la menm jou a',
    ],
    correctAnswer:
      'Amelyore akèy ou, pwòpte pwodwi w yo, fidèl ak kliyan w yo, oswa ajoute yon ti pwodwi li pa genyen pou w kenbe kliyan w yo',
  },
  {
    id: 40,
    category: 'Lavant Ralanti & Difikilte',
    question:
      'Lè w wè lavant lan ap desann, poukisa ou dwe evite fèmen boutik la oswa sispann soti al travay?',
    options: [
      'Paske se lè w prezan chak jou kliyan yo kontinye fè w konfyans epi w ka wè sa y ap chèche pou w adapte w',
      'Paske machandiz yo ap vann pi byen lè pòt la fèmen',
      'Paske chita lakay ou fè enterè prè a desann',
      'Paske tout kliyan renmen achte lè w pa la',
    ],
    correctAnswer:
      'Paske se lè w prezan chak jou kliyan yo kontinye fè w konfyans epi w ka wè sa y ap chèche pou w adapte w',
  },
  {
    id: 41,
    category: 'Lavant Ralanti & Difikilte',
    question:
      'Si w gen yon ti reta ki kòmanse (egzanp 1 ti vèsman ki poko konplè), poukisa li danjere pou w kite l akimile pandan plizyè mwa?',
    options: [
      'Ti reta a vin tounen yon gwo mòn dèt ak penalite, ou pèdi pwen fidelite, ou pase sou Lis Nwa, epi garan w nan pran responsablite',
      'Dèt la ap efase pou kont li apre de mwa',
      'Fòtres ap fè w kado lajan anplis',
      'Kont ou ap tounen kont VIP otomatikman',
    ],
    correctAnswer:
      'Ti reta a vin tounen yon gwo mòn dèt ak penalite, ou pèdi pwen fidelite, ou pase sou Lis Nwa, epi garan w nan pran responsablite',
  },
  {
    id: 42,
    category: 'Lavant Ralanti & Difikilte',
    question:
      'Nan yon semèn kote lavant lan fèb, yon kliyan vin mande w pou l pran machandiz sou kredi pou l peye w « lè l jwenn ». Kisa ki pi pridan?',
    options: [
      'Ba li tout sa l mande a pou etajè a ka vid',
      'Rete fèm ak respè pou w mande peman kach oswa yon bon avans, paske nan moman difisil ou bezwen kach ou plis toujou',
      'Ba li l gratis pou l ka tounen semèn pwochèn',
      'Fèmen boutik la pou w pa pale avè l',
    ],
    correctAnswer:
      'Rete fèm ak respè pou w mande peman kach oswa yon bon avans, paske nan moman difisil ou bezwen kach ou plis toujou',
  },
  {
    id: 43,
    category: 'Lavant Ralanti & Difikilte',
    question:
      'Kijan « Tablo Mache Jounalye » ki sou sit Fòtres Mikro Kredi a ka ede w lè w santi biznis ou ap ralanti?',
    options: [
      'Li montre w ki machandiz ki pi byen vann nan moman an, to dola a, ak Konsèy Bòs la pou w ajiste komès ou',
      'Li vann machandiz yo pou ou san w pa gen stock',
      'Li peye tout vèsman prè w yo otomatikman',
      'Li sèvi sèlman pou jèn ki nan lekòl',
    ],
    correctAnswer:
      'Li montre w ki machandiz ki pi byen vann nan moman an, to dola a, ak Konsèy Bòs la pou w ajiste komès ou',
  },
  {
    id: 44,
    category: 'Lavant Ralanti & Difikilte',
    question:
      'Si w gen yon ti pwoblèm pou w fin konprann kijan pou w jere lajan prè a lè bagay yo di, ki resous gratis ou ka konsilte sou sit Fòtres la?',
    options: [
      'Seksyon « Akademi Jesyon Lajan & Kredi » a ak Asistan Dijital 24/24 la oswa ajan biwo Delmas 24 / Solino yo',
      'Ale sou rezo sosyal pou w kopye nenpòt konsèy san verifye',
      'Sispann konte kòb ou nèt',
      'Chanje nimewo telefòn ou chak semèn',
    ],
    correctAnswer:
      'Seksyon « Akademi Jesyon Lajan & Kredi » a ak Asistan Dijital 24/24 la oswa ajan biwo Delmas 24 / Solino yo',
  },
  {
    id: 45,
    category: 'Lavant Ralanti & Difikilte',
    question:
      'Si w mete lajan sou kote nan Ti Kanè Sabotay Fòtres la epi yon ti ijans sante rive w, poukisa Ti Kanè sa a sove komès ou?',
    options: [
      'Ou ka retire kòb epay ou nan biwo a pou w regle ijans lan san w pa oblije manje kapital machandiz ou a',
      'Ou pa bezwen al kay doktè ankò',
      'Biwo a ba w yon nouvo magazen gratis',
      'Ti Kanè a bloke pou 10 zan anvan w ka wè l',
    ],
    correctAnswer:
      'Ou ka retire kòb epay ou nan biwo a pou w regle ijans lan san w pa oblije manje kapital machandiz ou a',
  },

  // =========================================================================
  // 4. BEZWEN ESANSYÈL VS DEPANS INITIL (46 - 60)
  // =========================================================================
  {
    id: 46,
    category: 'Bezwen Esansyèl vs Depans Initil',
    question:
      'Parmi depans sa yo pou yon ti machann ki gen yon prè k ap kouri, kilès ki yon vrè « Bezwen Esansyèl »?',
    options: [
      'Achte yon telefòn chè dènye modèl alòske pa w la ap mache nòmalman',
      'Achte machandiz ki vann vit, peye manje debaz kay la, oswa peye lekòl timoun ak sante',
      'Òganize yon gwo fèt anivèsè ak kòb kapital la',
      'Achte rad mòd pou chak dimanch san plan',
    ],
    correctAnswer:
      'Achte machandiz ki vann vit, peye manje debaz kay la, oswa peye lekòl timoun ak sante',
  },
  {
    id: 47,
    category: 'Bezwen Esansyèl vs Depans Initil',
    question:
      'Poukisa li danjere pou w pran yon prè biznis Fòtres pou w al achte telefòn liks, fè gwo fèt oswa achte mèb dekorasyon?',
    options: [
      'Paske depans konsomasyon sa yo pa rapòte okenn benefis chak jou pou ranbouse prè a ak enterè l',
      'Paske Fòtres entèdi kliyan l yo gen mèb lakay yo',
      'Paske telefòn nan ap kraze nan 3 jou',
      'Paske enterè prè a ap triple otomatikman',
    ],
    correctAnswer:
      'Paske depans konsomasyon sa yo pa rapòte okenn benefis chak jou pou ranbouse prè a ak enterè l',
  },
  {
    id: 48,
    category: 'Bezwen Esansyèl vs Depans Initil',
    question:
      'Ou wè yon bèl pè soulye oswa yon rad mòd nan mache a ki pa t nan plan w, men w gen kòb kapital komès la nan men w. Kisa yon machann ki gen disiplin fè?',
    options: [
      'Li achte l touswit paske l pa vle rate l, epi l a wè sa l ap fè pou l rachte machandiz',
      'Li di tèt li « Non, se yon Anvi — kòb sa a se pou machandiz »; l ap tann lè l fè benefis nèt ki pèmèt li sa',
      'Li prete kòb nan men yon kliyan pou l achte l',
      'Li itilize kòb vèsman Fòtres la pou l achte l',
    ],
    correctAnswer:
      'Li di tèt li « Non, se yon Anvi — kòb sa a se pou machandiz »; l ap tann lè l fè benefis nèt ki pèmèt li sa',
  },
  {
    id: 49,
    category: 'Bezwen Esansyèl vs Depans Initil',
    question:
      'Ki gwo diferans ki genyen ant yon « Bezwen » ak yon « Anvi » nan lavi yon ti machann?',
    options: [
      'Yon Bezwen endispansab pou fanmi an viv ak biznis la fonksyone; yon Anvi se yon dezi ki ka tann jiskaske benefis la pèmèt li',
      'Pa gen okenn diferans; tout sa w anvi se yon bezwen',
      'Yon Anvi toujou pi enpòtan pase lekòl timoun ak manje',
      'Yon Bezwen se sèlman bagay ki koute anpil lajan',
    ],
    correctAnswer:
      'Yon Bezwen endispansab pou fanmi an viv ak biznis la fonksyone; yon Anvi se yon dezi ki ka tann jiskaske benefis la pèmèt li',
  },
  {
    id: 50,
    category: 'Bezwen Esansyèl vs Depans Initil',
    question:
      'Si frijidè oswa balanse w ap sèvi nan komès la gen yon ti pan ki bloke travay ou, nan ki kategori depans reparasyon sa a ye?',
    options: [
      'Se yon Bezwen Esansyèl biznis la, paske san li lavant ou ak kapital ou ap pèdi',
      'Se yon depans initil ki ka tann 2 zan',
      'Se yon fèt san plan',
      'Li pa gen anyen pou l wè ak biznis la',
    ],
    correctAnswer:
      'Se yon Bezwen Esansyèl biznis la, paske san li lavant ou ak kapital ou ap pèdi',
  },
  {
    id: 51,
    category: 'Bezwen Esansyèl vs Depans Initil',
    question:
      'Poukisa ti depans san planifye chak jou (bwason chè, ti goute san konte, ti kredi initil) ka detwi yon ti biznis san machann nan pa menm wè sa?',
    options: [
      'Paske lè w mete tout ti kòb sa yo ansanm nan fen mwa a, yo manje tout benefis la ak yon pati nan kapital la',
      'Paske boutik ki vann bwason yo fèmen bonè',
      'Ti depans chak jou pa janm gen okenn enpak sou lajan w',
      'Paske sa fè kliyan yo pa achte nan men w',
    ],
    correctAnswer:
      'Paske lè w mete tout ti kòb sa yo ansanm nan fen mwa a, yo manje tout benefis la ak yon pati nan kapital la',
  },
  {
    id: 52,
    category: 'Bezwen Esansyèl vs Depans Initil',
    question:
      'Ou gen yon ti kòb siplemantè ki soti nan benefis ou. Kilès nan chwa sa yo k ap fè avni w ak fanmi w pi solid?',
    options: [
      'Depanse tout nan yon sèl sware ak zanmi pou fè moun wè w gen lajan',
      'Ranfòse stock machandiz la epi mete yon pati nan Epay Bloke oswa Ti Kanè w pou pwoteje fanmi an demen',
      'Jwe tout nan pari espòtif',
      'Achte yon dezyèm telefòn san w pa bezwen l',
    ],
    correctAnswer:
      'Ranfòse stock machandiz la epi mete yon pati nan Epay Bloke oswa Ti Kanè w pou pwoteje fanmi an demen',
  },
  {
    id: 53,
    category: 'Bezwen Esansyèl vs Depans Initil',
    question:
      'Lè w al nan gwo mache pou w achte machandiz, poukisa li enpòtan pou w fè yon lis klè anvan w kite lakay ou?',
    options: [
      'Pou w achte sèlman sa kliyan w yo bezwen e ki vann vit, san w pa gaspiye kòb nan bagay ki rete ap dòmi',
      'Pou w montre gwo machann yo ou konn li',
      'Paske san lis ou p ap ka monte kamyon',
      'Pou w achte tout bagay ki pa vann nan katye a',
    ],
    correctAnswer:
      'Pou w achte sèlman sa kliyan w yo bezwen e ki vann vit, san w pa gaspiye kòb nan bagay ki rete ap dòmi',
  },
  {
    id: 54,
    category: 'Bezwen Esansyèl vs Depans Initil',
    question:
      'Si w ap fè konparezon ant peye ekolaj pitit ou ak patisipe nan yon gwo fèt katye a lè bidjè a sere, ki priyorite yon bon responsab pran?',
    options: [
      'Peye ekolaj la an premye (Bezwen Esansyèl), epi sote fèt la (Anvi)',
      'Ale nan fèt la an premye epi kite lekòl la pou ane pwochèn',
      'Pran kòb vèsman Fòtres la pou w fè toulede',
      'Vann machandiz ou yo pou w al nan fèt la',
    ],
    correctAnswer:
      'Peye ekolaj la an premye (Bezwen Esansyèl), epi sote fèt la (Anvi)',
  },
  {
    id: 55,
    category: 'Bezwen Esansyèl vs Depans Initil',
    question:
      'Kijan « Presyon Sosyal » (vle fè kòb parèt devan vwazen oswa zanmi) ka met yon ti machann nan gwo dèt?',
    options: [
      'Li pouse l fè depans initil ki depase mwayen l ak manje kapital komès la sèlman pou l fè moun plezi',
      'Li ede l vann machandiz li yo pi chè',
      'Li peye vèsman prè l la nan biwo a',
      'Li ogmante pwen fidelite l otomatikman',
    ],
    correctAnswer:
      'Li pouse l fè depans initil ki depase mwayen l ak manje kapital komès la sèlman pou l fè moun plezi',
  },
  {
    id: 56,
    category: 'Bezwen Esansyèl vs Depans Initil',
    question:
      'Si w resevwa yon prè Fòtres pou w ranfòse komès pwovizyon alimantè w la, èske w gen dwa pran mwatye kòb la pou w al achte yon moto pèsonèl pou flannen?',
    options: [
      'Non ! Kòb prè a dwe ale nan pwojè komès ki pral pwodwi benefis pou peye dèt la',
      'Wi, depi moto a bèl',
      'Wi, paske pèsonn pa p vin verifye kote kòb la ale',
      'Wi, si w pa gen anpil machandiz',
    ],
    correctAnswer:
      'Non ! Kòb prè a dwe ale nan pwojè komès ki pral pwodwi benefis pou peye dèt la',
  },
  {
    id: 57,
    category: 'Bezwen Esansyèl vs Depans Initil',
    question:
      'Ki bon règ pou w suiv anvan w fè nenpòt depans ki pa pou komès la?',
    options: [
      'Mande tèt ou: « Èske sa esansyèl kounye a, èske vèsman m pare, epi èske l soti nan benefis nèt mwen (pa nan kapital)? »',
      'Achte touswit anvan w reflechi pou w pa gen regrè',
      'Sèlman gade si gen kòb nan tiwa boutik la',
      'Toujou prete kòb la si l pa nan pòch ou',
    ],
    correctAnswer:
      'Mande tèt ou: « Èske sa esansyèl kounye a, èske vèsman m pare, epi èske l soti nan benefis nèt mwen (pa nan kapital)? »',
  },
  {
    id: 58,
    category: 'Bezwen Esansyèl vs Depans Initil',
    question:
      'Poukisa yon machann ki konn kontwole anvi l jodi a rive konstwi yon pi gwo magazen nan kèk ane?',
    options: [
      'Paske chak ti depans initil li evite a tounen kapital ak epay ki fè biznis li grandi etap pa etap',
      'Paske l sispann manje nèt',
      'Paske pri machandiz yo toujou gratis pou li',
      'Paske l pa janm vann bay pèsonn',
    ],
    correctAnswer:
      'Paske chak ti depans initil li evite a tounen kapital ak epay ki fè biznis li grandi etap pa etap',
  },
  {
    id: 59,
    category: 'Bezwen Esansyèl vs Depans Initil',
    question:
      'Nan ki ka yon depans pou sante (egzanp achte medikaman lè w malad) dwe pase anvan tout anvi?',
    options: [
      'Toujou ! Sante se yon Bezwen Esansyèl: si w pa an sante ou p ap ka travay pou fè biznis la mache',
      'Jamè; sante pa enpòtan devan achte rad mòd',
      'Sèlman lè w gen gwo fèt lakay ou',
      'Sèlman apre w fin achte yon nouvo televizyon',
    ],
    correctAnswer:
      'Toujou ! Sante se yon Bezwen Esansyèl: si w pa an sante ou p ap ka travay pou fè biznis la mache',
  },
  {
    id: 60,
    category: 'Bezwen Esansyèl vs Depans Initil',
    question:
      'Ki bon fason pou w sèvi ak Ti Kanè Sabotay oswa Epay Bloke Fòtres la pou w prepare gwo depans esansyèl (tankou lekòl timoun oswa agrandi komès)?',
    options: [
      'Mete ti kòb regilye davans pou lè dat la rive lajan an deja la, san w pa kraze kapital boutik la',
      'Tann jou lekòl la louvri pou w al pran kòb nan kapital la',
      'Pran yon dèt ak gwo enterè lari chak mwa septanm',
      'Vann tout stock boutik la jou anvan rantre lekòl la',
    ],
    correctAnswer:
      'Mete ti kòb regilye davans pou lè dat la rive lajan an deja la, san w pa kraze kapital boutik la',
  },

  // =========================================================================
  // 5. ANGAJMAN MORAL & DISIPLIN (61 - 75)
  // =========================================================================
  {
    id: 61,
    category: 'Angajman Moral & Disiplin',
    question:
      'Kisa yon « Garan (Aval) » ye nan yon kontra prè Fòtres Mikro Kredi?',
    options: [
      'Moun serye ki siyen pou l pran responsablite moral ak legal pou peye dèt la nan plas ou si w ta refize peye',
      'Moun ki konn achte machandiz nan men w chak jou',
      'Kesye ki resevwa vèsman nan biwo a',
      'Nenpòt vwazen ki rete nan menm lari avè w la',
    ],
    correctAnswer:
      'Moun serye ki siyen pou l pran responsablite moral ak legal pou peye dèt la nan plas ou si w ta refize peye',
  },
  {
    id: 62,
    category: 'Angajman Moral & Disiplin',
    question:
      'Poukisa siyati w sou kontra prè Fòtres Mikro Kredi a se yon gwo angajman moral ak legal?',
    options: [
      'Paske lajan w prete a soti nan kapital k ap ede tout kominote ti machann yo, epi pawòl ou ak siyati w gen valè devan lwa a ak garan w nan',
      'Se sèlman yon ti papye pou fè dosye a parèt bèl',
      'Li gen valè sèlman pandan 7 jou apre w fin pran kòb la',
      'Li pa angaje w ankò si w efase aplikasyon an sou telefòn ou',
    ],
    correctAnswer:
      'Paske lajan w prete a soti nan kapital k ap ede tout kominote ti machann yo, epi pawòl ou ak siyati w gen valè devan lwa a ak garan w nan',
  },
  {
    id: 63,
    category: 'Angajman Moral & Disiplin',
    question:
      'Yon moun abòde w nan lari epi li mande w ba l lajan kach pou l « akselere » dosye prè Fòtres ou a. Kisa règleman Fòtres la di?',
    options: [
      'Refize touswit ! Okenn ajan pa gen dwa pran kòb nan men kliyan nan lari — tout peman fèt nan biwo a ak resi ofisyèl #RES oswa sou kont ofisyèl',
      'Ba li kòb la vit pou dosye a ka pase demen',
      'Ba li mwatye kòb la san resi',
      'Prete l kòb la epi kite l ale',
    ],
    correctAnswer:
      'Refize touswit ! Okenn ajan pa gen dwa pran kòb nan men kliyan nan lari — tout peman fèt nan biwo a ak resi ofisyèl #RES oswa sou kont ofisyèl',
  },
  {
    id: 64,
    category: 'Angajman Moral & Disiplin',
    question:
      'Èske yon kliyan ka itilize yon fo CIN, foto kat yon lòt moun, oswa yon dezyèm nimewo pou l twonpe sistèm Fòtres la?',
    options: [
      'Non ! Sistèm verifikasyon ak achiv CIN/selfie a detekte fwòd ak doublon touswit epi li bloke kont lan',
      'Wi, depi l chanje premye non l sèlman',
      'Wi, si l soumèt demann nan lannwit',
      'Wi, si montan prè a pa twò gwo',
    ],
    correctAnswer:
      'Non ! Sistèm verifikasyon ak achiv CIN/selfie a detekte fwòd ak doublon touswit epi li bloke kont lan',
  },
  {
    id: 65,
    category: 'Angajman Moral & Disiplin',
    question:
      'Ki premye etap ki fèt apre yon kliyan fin reyisi Tès Evalyasyon Kredi a ak 18/20 (90%) oswa plis?',
    options: [
      'Dosye a pase nan etap « Sipèvizyon Anketè Teren » pou anketè a al verifye plas komès la ak garan an an pèsòn anvan Administrasyon fikse dat retrè a',
      'Yo voye kòb la san okenn verifikasyon si biznis la egziste tout bon',
      'Kliyan an dwe rekòmanse tout fòmilè a ankò',
      'Yo bloke kont lan pou 15 jou',
    ],
    correctAnswer:
      'Dosye a pase nan etap « Sipèvizyon Anketè Teren » pou anketè a al verifye plas komès la ak garan an an pèsòn anvan Administrasyon fikse dat retrè a',
  },
  {
    id: 66,
    category: 'Angajman Moral & Disiplin',
    question:
      'Kisa k ap pase si yon kliyan refize peye prè l la oswa li fè reta grav san okenn regilarizasyon?',
    options: [
      'Li antre sou Lis Nwa (Blacklist), aksè ak nouvo prè bloke, epi dosye a ale bay garan an jiskaske dèt la regilarize',
      'Li resevwa +5 Pwen Fidelite kòm ankourajman',
      'Yo ba li yon lòt prè pi gwo nan 2 semèn',
      'Li ka ouvri yon lòt kont ak menm CIN nan san pwoblèm',
    ],
    correctAnswer:
      'Li antre sou Lis Nwa (Blacklist), aksè ak nouvo prè bloke, epi dosye a ale bay garan an jiskaske dèt la regilarize',
  },
  {
    id: 67,
    category: 'Angajman Moral & Disiplin',
    question:
      'Kijan yon kliyan ki te tonbe sou Lis Nwa (Blacklist) ka fè pou l soti ladan l epi retounen jwenn aksè ak sèvis prè yo?',
    options: [
      'Pran yon randevou nan biwo Delmas 24 oswa Solino, rankontre ak yon ajan, epi regilarize/peye dèt li nèt',
      'Kreye yon nouvo adrès imèl epi eseye aplike ankò',
      'Tann 3 jou san l pa fè anyen',
      'Efase istorik telefòn li epi rekòmanse',
    ],
    correctAnswer:
      'Pran yon randevou nan biwo Delmas 24 oswa Solino, rankontre ak yon ajan, epi regilarize/peye dèt li nèt',
  },
  {
    id: 68,
    category: 'Angajman Moral & Disiplin',
    question:
      'Poukisa li esansyèl pou w bay vrè adrès komès ou ak vrè enfòmasyon garan w lan lè w ap ranpli fòmilè demand prè a?',
    options: [
      'Paske Anketè Teren an pral vizite kote w ap travay la pou l valide dosye w la; nenpòt manti fè dosye a rejte touswit',
      'Sèlman pou fè fòmilè a parèt pi long',
      'Paske anketè a p ap janm deplase vin wè w',
      'Pou yo ka voye piblisite pa lapòs',
    ],
    correctAnswer:
      'Paske Anketè Teren an pral vizite kote w ap travay la pou l valide dosye w la; nenpòt manti fè dosye a rejte touswit',
  },
  {
    id: 69,
    category: 'Angajman Moral & Disiplin',
    question:
      'Pandan w ap pase Tès Evalyasyon Kredi a, kisa k ap pase si w soti sou paj egzamen an pou w al nan lòt aplikasyon oswa chèche repons deyò?',
    options: [
      'Sistèm anti-trichri a anile tès la touswit epi li bloke kont ou pou 15 jou',
      'Revèy la ap kanpe pou l tann ou retounen',
      'W ap jwenn yon bonis sou nòt ou',
      'Anyen p ap pase toutotan ou retounen apre 30 minit',
    ],
    correctAnswer:
      'Sistèm anti-trichri a anile tès la touswit epi li bloke kont ou pou 15 jou',
  },
  {
    id: 70,
    category: 'Angajman Moral & Disiplin',
    question:
      'Ki nòt minimòm ou dwe fè nan Tès Evalyasyon Kredi 20 kesyon an pou dosye w la pase nan etap « Sipèvizyon Anketè Teren »?',
    options: [
      '10 sou 20 (50%)',
      '14 sou 20 (70%)',
      '16 sou 20 (80%)',
      '18 sou 20 (90%)',
    ],
    correctAnswer: '18 sou 20 (90%)',
  },
  {
    id: 71,
    category: 'Angajman Moral & Disiplin',
    question:
      'Kisa k ap pase otomatikman si yon kliyan fè mwens pase 18 sou 20 (90%) nan Tès Evalyasyon Kredi a?',
    options: [
      'Demann prè a anile otomatikman epi kont li bloke pou 15 jou anvan l ka refè yon lòt demand',
      'Li pase kanmenm nan biwo a nan menm jou a',
      'Li ka rekòmanse tès la 10 fwa nan menm minit lan',
      'Yo mande l peye 50 Goud pou l pase',
    ],
    correctAnswer:
      'Demann prè a anile otomatikman epi kont li bloke pou 15 jou anvan l ka refè yon lòt demand',
  },
  {
    id: 72,
    category: 'Angajman Moral & Disiplin',
    question:
      'Konbyen tan ou genyen apre w fin soumèt demann prè w la pou w pase Tès Evalyasyon Kredi 20 kesyon an, epi konbyen tan revèy tès la ba ou?',
    options: [
      'Ou gen 48 èdtan pou w pase l, ak 2 minit (120 segonn) pa kesyon (40 minit total)',
      'Ou gen 1 èdtan sèlman, ak 10 segonn pa kesyon',
      'Ou gen 30 jou, san okenn revèy',
      'Ou gen 2 èdtan, ak 5 minit pa kesyon',
    ],
    correctAnswer:
      'Ou gen 48 èdtan pou w pase l, ak 2 minit (120 segonn) pa kesyon (40 minit total)',
  },
  {
    id: 73,
    category: 'Angajman Moral & Disiplin',
    question:
      'Lè w peye tout vèsman w yo nan biwo a, poukisa ou dwe toujou mande epi konsève resi dijital ofisyèl (#RES) ou a?',
    options: [
      'Li se prèv ofisyèl ki pwouve peman w lan anrejistre nan sistèm nan epi li pwoteje w kont nenpòt erè',
      'Se sèlman pou w jete l lè w soti nan pòt biwo a',
      'Li sèvi pou w al achte nan restoran',
      'Li pèmèt ou sote pwochen vèsman an gratis',
    ],
    correctAnswer:
      'Li se prèv ofisyèl ki pwouve peman w lan anrejistre nan sistèm nan epi li pwoteje w kont nenpòt erè',
  },
  {
    id: 74,
    category: 'Angajman Moral & Disiplin',
    question:
      'Poukisa onore dèt ou alè se pi gwo fòs ak fyète yon ti machann nan kominote l?',
    options: [
      'Paske konfyans ak bon repitasyon vo plis pase lajan: founisè, garan ak Fòtres ap toujou louvri pòt pou ou',
      'Paske pèsonn pa gade si moun peye dèt yo nan peyi a',
      'Paske lè w peye alè ou pa bezwen travay ankò',
      'Paske sa fè pri lwaye kay ou desann',
    ],
    correctAnswer:
      'Paske konfyans ak bon repitasyon vo plis pase lajan: founisè, garan ak Fòtres ap toujou louvri pòt pou ou',
  },
  {
    id: 75,
    category: 'Angajman Moral & Disiplin',
    question:
      'Ki jou ak ki lè biwo fizik Fòtres Mikro Kredi yo nan Delmas 24 ak Solino louvri pou sèvi kliyan yo?',
    options: [
      'Lendi rive Samdi (8:00 AM – 4:00 PM) · Fèmen Dimanch',
      'Dimanch sèlman (9:00 AM – 12:00 PM)',
      'Madi ak Vandredi sèlman',
      'Biwo fizik la louvri 24 èdtan sou 24, 7 jou sou 7',
    ],
    correctAnswer: 'Lendi rive Samdi (8:00 AM – 4:00 PM) · Fèmen Dimanch',
  },
];

function shuffleArray<T>(items: readonly T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

const RECENT_QIDS_STORAGE_PREFIX = 'fotres_eval_recent_qids_v2_';

function readRecentQuestionIds(userKey: string): number[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    const raw = window.localStorage.getItem(`${RECENT_QIDS_STORAGE_PREFIX}${userKey}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? parsed.filter((n): n is number => typeof n === 'number') : [];
  } catch {
    return [];
  }
}

function saveRecentQuestionIds(userKey: string, qids: number[]): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(
      `${RECENT_QIDS_STORAGE_PREFIX}${userKey}`,
      JSON.stringify(qids.slice(-60))
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function pickRandomizedEvaluationQuiz(
  count = EVAL_QUIZ_COUNT,
  userKey = 'guest'
): RandomizedEvaluationQuestion[] {
  const recentIds = readRecentQuestionIds(userKey);
  const lastRoundIds = new Set(recentIds.slice(-count));
  const recentSet = new Set(recentIds);

  // 1. Prioritize questions never seen in recent attempts
  const unseen = shuffleArray(EVALUATION_QUESTION_BANK.filter((q) => !recentSet.has(q.id)));
  // 2. Next prioritize questions not in the immediately preceding round
  const olderSeen = shuffleArray(
    EVALUATION_QUESTION_BANK.filter((q) => recentSet.has(q.id) && !lastRoundIds.has(q.id))
  );
  // 3. Fallback pool only if bank is exhausted
  const lastRound = shuffleArray(EVALUATION_QUESTION_BANK.filter((q) => lastRoundIds.has(q.id)));

  const orderedPool = [...unseen, ...olderSeen, ...lastRound];
  const picked = shuffleArray(orderedPool.slice(0, count));

  const nextRecent = unseen.length >= count
    ? [...recentIds, ...picked.map((q) => q.id)]
    : picked.map((q) => q.id);
  saveRecentQuestionIds(userKey, nextRecent);

  return picked.map((q) => ({
    ...q,
    shuffledOptions: shuffleArray(q.options),
  }));
}
