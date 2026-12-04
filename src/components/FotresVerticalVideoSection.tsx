import React, { useRef, useState } from 'react';
import {
  ArrowRight,
  Download,
  MapPin,
  Phone,
  Share2,
  Smartphone,
} from 'lucide-react';
import {
  MONCASH_NUMBER,
  NATCASH_NUMBER,
  VERTICAL_PRESENTATION_VIDEO_URL,
  type AppTab,
  type ServiceKey,
} from '../types/fotres';

interface FotresVerticalVideoSectionProps {
  onNavigateTab: (tab: AppTab) => void;
  onOpenService: (service: ServiceKey) => void;
}

const VERTICAL_SCENES: Array<{
  step: string;
  time: string;
  title: string;
  summary: string;
  targetService?: ServiceKey;
  targetTab?: AppTab;
}> = [
  {
    step: '01',
    time: '00:00',
    title: 'Entwodiksyon ak Logo Fòtres',
    summary: 'Mesaj konfyans pou tout ti machann ak antreprenè Ayiti yo.',
  },
  {
    step: '02',
    time: '00:13',
    title: 'Prè Rapid : Chwazi Montan, Tès & Suivi',
    summary: 'Fòmilè sou telefòn, Tès Evalyasyon, Anketè Teren ak Dat pou pran kòb nan biwo a.',
    targetTab: 'demand',
  },
  {
    step: '03',
    time: '00:30',
    title: 'Epay Bloke & Ti Kanè Sabotay (6 – 12 Mwa)',
    summary: 'Mete lajan w sou kote an sekirite ak 10% enterè anyèl epi suiv kaz ou chak jou.',
    targetService: 'epay_bloke',
  },
  {
    step: '04',
    time: '00:37',
    title: 'Kat Debi Fòtres (QR + PIN)',
    summary: 'Peye nan boutik patnè oswa retire kòb nan biwo Delmas 24 ak Solino.',
    targetService: 'kat_debi',
  },
  {
    step: '05',
    time: '00:44',
    title: 'Asirans Ti Machann',
    summary: 'Pwoteksyon kont malè, maladi grav, vòl nan biznis ak sipò lekòl timoun.',
    targetService: 'asirans',
  },
  {
    step: '06',
    time: '00:51',
    title: 'Asistans Dijital 24/24 & Kontak Biwo',
    summary: 'Poze kesyon sou sit la touswit, oswa rele 4448-4688 / 4034-2846 (Delmas 24 & Solino).',
    targetService: 'biwo_sipo',
  },
];

export const FotresVerticalVideoSection: React.FC<FotresVerticalVideoSectionProps> = ({
  onNavigateTab,
  onOpenService,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [videoSrc, setVideoSrc] = useState<string>(VERTICAL_PRESENTATION_VIDEO_URL);
  const [shareNote, setShareNote] = useState<string | null>(null);

  const handleJumpToTime = (timeLabel: string) => {
    const v = videoRef.current;
    if (!v) return;
    const [m, s] = timeLabel.split(':').map(Number);
    const sec = (m || 0) * 60 + (s || 0);
    v.currentTime = sec;
    void v.play().catch(() => {});
  };

  const handleShareVideo = async () => {
    const shareUrl = `${window.location.origin}${VERTICAL_PRESENTATION_VIDEO_URL}`;
    try {
      if (navigator.share) {
        await navigator.share({
          title: 'Fòtres Mikro Kredi S.A. — Prezantasyon 9:16',
          text: 'Gade tout sèvis Fòtres Mikro Kredi yo sou telefòn ou (Prè Rapid, Epay Bloke, Kat Debi, Asirans, Asistans 24/24).',
          url: window.location.href,
        });
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(shareUrl);
        setShareNote('Lyen videyo vètikal 9:16 la kopye!');
        window.setTimeout(() => setShareNote(null), 3200);
      }
    } catch {
      // Cancelled share
    }
  };

  return (
    <section
      aria-label="Videyo Prezantasyon Vètikal 9:16 pou Telefòn, WhatsApp ak TikTok"
      className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-7 space-y-6"
    >
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 pb-5">
        <div className="space-y-1 max-w-2xl">
          <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-[#137A4B]">
            <span>Fòma Vètikal 9:16</span>
            <span aria-hidden="true">·</span>
            <span>WhatsApp &amp; TikTok</span>
            <span aria-hidden="true">·</span>
            <span>Mizik &amp; Demonstrasyon Telefòn</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-[#0B2241] tracking-tight text-balance">
            Videyo Prezantasyon Vètikal 9:16 — Tout Sèvis Fòtres Sou Telefòn Ou
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
            Gade oswa telechaje videyo ofisyèl 9:16 sa a ak mizik pwofesyonèl pou w pataje sou
            Estati WhatsApp ak TikTok.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <a
            href={`${VERTICAL_PRESENTATION_VIDEO_URL}?download=1`}
            download="Fotres_Mikro_Kredi_Prezantasyon_9_16.mp4"
            className="h-11 px-5 rounded-xl bg-[#0B2241] hover:bg-[#14335d] text-[#FACC15] text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 transition-colors shadow-xs"
          >
            <Download className="w-4 h-4 shrink-0" />
            <span>Telechaje Videyo 9:16 (MP4)</span>
          </a>

          <button
            type="button"
            onClick={() => void handleShareVideo()}
            className="h-11 px-4 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-[#0B2241] text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
          >
            <Share2 className="w-4 h-4 shrink-0" />
            <span>Pataje</span>
          </button>
        </div>
      </div>

      {shareNote && (
        <p className="text-xs font-bold text-[#137A4B]">{shareNote}</p>
      )}

      {/* Main Split: 9:16 Vertical Phone Video + Structured Steps */}
      <div className="grid lg:grid-cols-12 gap-7 items-center">
        {/* Left: Crisp 9:16 Vertical Video Player */}
        <div className="lg:col-span-5 flex justify-center">
          <div className="w-full max-w-[330px] rounded-[2rem] p-2.5 bg-[#0B2241] shadow-xl border border-slate-800">
            <div className="rounded-[1.5rem] overflow-hidden bg-black aspect-[9/16] relative">
              <video
                ref={videoRef}
                src={videoSrc}
                controls
                playsInline
                preload="none"
                onError={() => {
                  if (videoSrc !== '/assets/aistudio/Fotres_Vertical_9_16.mp4') {
                    setVideoSrc('/assets/aistudio/Fotres_Vertical_9_16.mp4');
                  }
                }}
                className="w-full h-full object-contain bg-[#07172E] block"
              />
            </div>
          </div>
        </div>

        {/* Right: Step-by-Step Timeline & Office Contact */}
        <div className="lg:col-span-7 space-y-4">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-500">
            <Smartphone className="w-4 h-4 text-[#0B2241] shrink-0" />
            <span>Klike sou nenpòt etap pou w ale dirèkteman nan moman sa a nan videyo a :</span>
          </div>

          <div className="divide-y divide-slate-100 border border-slate-200 rounded-2xl overflow-hidden bg-slate-50/40">
            {VERTICAL_SCENES.map((item) => (
              <div
                key={item.step}
                className="p-3.5 sm:px-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 hover:bg-white transition-colors"
              >
                <button
                  type="button"
                  onClick={() => handleJumpToTime(item.time)}
                  className="text-left flex items-start gap-3 min-w-0 flex-1"
                >
                  <span className="text-xs font-mono font-extrabold text-[#137A4B] tabular-nums pt-0.5 shrink-0">
                    {item.step}.
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-extrabold text-[#0B2241] text-sm">{item.title}</span>
                      <span className="text-slate-400 font-mono tabular-nums">{item.time}</span>
                    </div>
                    <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">{item.summary}</p>
                  </div>
                </button>

                {(item.targetService || item.targetTab) && (
                  <button
                    type="button"
                    onClick={() => {
                      if (item.targetTab) onNavigateTab(item.targetTab);
                      else if (item.targetService) onOpenService(item.targetService);
                    }}
                    className="text-xs font-bold text-[#0B2241] hover:text-[#137A4B] inline-flex items-center gap-1 whitespace-nowrap shrink-0 self-start sm:self-center"
                  >
                    <span>Ouvè Sèvis</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>

          {/* Office Contact Strip matching video conclusion */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1 text-xs text-slate-700">
              <p className="font-extrabold text-[#0B2241] flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-[#137A4B] shrink-0" />
                <span>Adrès Biwo Ofisyèl : Delmas 24 &amp; Solino</span>
              </p>
              <p className="flex flex-wrap items-center gap-3 font-bold text-[#0B2241] tabular-nums">
                <span className="inline-flex items-center gap-1">
                  <Phone className="w-3.5 h-3.5 text-[#137A4B]" />
                  {MONCASH_NUMBER}
                </span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1">
                  <Phone className="w-3.5 h-3.5 text-[#137A4B]" />
                  {NATCASH_NUMBER}
                </span>
              </p>
            </div>

            <button
              type="button"
              onClick={() => onNavigateTab('demand')}
              className="h-10 px-4 rounded-xl bg-[#137A4B] hover:bg-[#0f643d] text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <span>Fè Demand Prè Kounye a</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
