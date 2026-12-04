import React, { useEffect, useState } from 'react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  ImagePlus,
  MessageSquareQuote,
  Plus,
  RotateCcw,
  Save,
  Trash2,
} from 'lucide-react';
import { db, OperationType, reportFirestoreError } from '../lib/firebase';
import { formatSubmissionError, runWithTrafficWaitingRoom } from '../lib/trafficGuard';
import {
  DEFAULT_TESTIMONIALS_CONFIG,
  getHaitiTimeInfo,
  type TestimonialItem,
  type TestimonialsConfig,
} from '../types/fotres';

interface TestimonialsAdminPanelProps {
  config: TestimonialsConfig;
  publisherName: string;
  onShowToast?: (message: string) => void;
}

async function compressAvatarDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Erè lekti foto a'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Fòma foto a pa valid'));
      img.onload = () => {
        const size = 180;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Enposib trete imaj la'));
          return;
        }
        const minSide = Math.min(img.width, img.height);
        const sx = Math.max(0, Math.round((img.width - minSide) / 2));
        const sy = Math.max(0, Math.round((img.height - minSide) / 2));
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        const webp = canvas.toDataURL('image/webp', 0.7);
        resolve(webp.startsWith('data:image/webp') ? webp : canvas.toDataURL('image/jpeg', 0.7));
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

export const TestimonialsAdminPanel: React.FC<TestimonialsAdminPanelProps> = ({
  config,
  publisherName,
  onShowToast,
}) => {
  const [enabled, setEnabled] = useState<boolean>(config.enabled);
  const [items, setItems] = useState<TestimonialItem[]>(config.items);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    setEnabled(config.enabled);
    setItems(config.items);
  }, [config]);

  const persistConfig = async (nextEnabled: boolean, nextItems: TestimonialItem[], successText: string) => {
    const cleanedItems = nextItems
      .map((item, idx) => ({
        id: (item.id || `t_${idx + 1}`).trim().slice(0, 60),
        name: item.name.trim().slice(0, 100),
        zone: item.zone.trim().slice(0, 60),
        businessType: item.businessType.trim().slice(0, 100),
        quote: item.quote.trim().slice(0, 500),
        photoPreview: (item.photoPreview || '').slice(0, 90000),
      }))
      .filter((item) => item.name.length >= 2 && item.quote.length >= 5)
      .slice(0, 6);

    setSaving(true);
    setStatusMsg(null);
    try {
      const haiti = getHaitiTimeInfo();
      const payload: TestimonialsConfig = {
        enabled: nextEnabled,
        items: cleanedItems,
        updatedByName: (publisherName || 'Administrasyon Fòtres').trim().slice(0, 100),
        updatedAtLabel: `${haiti.dateLabel} · ${haiti.timeLabel}`.slice(0, 80),
        updatedAt: serverTimestamp(),
      };
      await runWithTrafficWaitingRoom(() =>
        setDoc(doc(db, 'publicMeta', 'testimonials'), payload)
      );
      setStatusMsg({ type: 'ok', text: successText });
      if (onShowToast) onShowToast(successText);
    } catch (err) {
      reportFirestoreError(err, OperationType.WRITE, 'publicMeta/testimonials');
      setStatusMsg({
        type: 'err',
        text: formatSubmissionError(err, 'Pa t kapab sove temwayaj yo kounye a.'),
      });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleVisibility = () => {
    const next = !enabled;
    setEnabled(next);
    void persistConfig(
      next,
      items,
      next
        ? '✅ Seksyon « Sa Ti Machann Nou Yo Di » aktive sou paj akèy la!'
        : '🙈 Seksyon temwayaj la kache tanporèman sou paj akèy la.'
    );
  };

  const handleUpdateItem = (idx: number, patch: Partial<TestimonialItem>) => {
    setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, ...patch } : it)));
  };

  const handlePhotoSelect = async (idx: number, file?: File | null) => {
    if (!file) return;
    try {
      const dataUrl = await compressAvatarDataUrl(file);
      handleUpdateItem(idx, { photoPreview: dataUrl });
    } catch {
      setStatusMsg({ type: 'err', text: 'Enposib chaje foto sa a. Eseye yon lòt imaj JPG/PNG.' });
    }
  };

  const handleAddItem = () => {
    if (items.length >= 6) {
      setStatusMsg({ type: 'err', text: 'Ou ka mete maksimòm 6 temwayaj an menm tan.' });
      return;
    }
    setItems((prev) => [
      ...prev,
      {
        id: `t_${Date.now()}`,
        name: '',
        zone: 'Delmas 24',
        businessType: '',
        quote: '',
        photoPreview: '',
      },
    ]);
  };

  const handleRemoveItem = (idx: number) => {
    if (saving) return;
    const nextItems = items.filter((_, i) => i !== idx);
    setItems(nextItems);
    void persistConfig(
      enabled,
      nextItems,
      `🗑️ Temwayaj #${idx + 1} efase nèt nan baz done a epi sou paj Akèy la!`
    );
  };

  const handleDeleteAllItems = () => {
    if (saving || items.length === 0) return;
    setItems([]);
    void persistConfig(
      enabled,
      [],
      '🗑️ Tout temwayaj yo efase nèt nan baz done a epi sou paj Akèy la!'
    );
  };

  const handleResetDefaults = () => {
    setEnabled(true);
    setItems(DEFAULT_TESTIMONIALS_CONFIG.items);
    setStatusMsg({
      type: 'ok',
      text: '3 temwayaj debaz yo remèt nan fòmilè a — peze « Sove & Pibliye » pou konfime.',
    });
  };

  return (
    <section
      aria-label="Jesyon Temwayaj Kliyan"
      className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-5 no-print text-left"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4 text-left">
        <div className="flex items-start gap-3 text-left">
          <div className="w-10 h-10 rounded-2xl bg-[#0B2241] text-[#FACC15] flex items-center justify-center shrink-0">
            <MessageSquareQuote className="w-5 h-5" />
          </div>
          <div className="text-left">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#137A4B] text-left">
              Prèv Sosyal Paj Akèy · {config.updatedAtLabel}
            </p>
            <h2 className="text-base sm:text-lg font-extrabold text-[#0B2241] text-left">
              Jesyon Seksyon « Sa Ti Machann Nou Yo Di »
            </h2>
            <p className="text-xs text-slate-600 text-left">
              Ajoute, modifye, kache oswa efase temwayaj ak foto kliyan yo imedyatman sou premye paj sit la.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-left">
          <button
            type="button"
            disabled={saving}
            onClick={handleToggleVisibility}
            className={`h-10 px-4 rounded-xl text-xs font-extrabold inline-flex items-center gap-2 border whitespace-nowrap transition-colors ${
              enabled
                ? 'bg-emerald-50 border-emerald-300 text-[#137A4B] hover:bg-emerald-100'
                : 'bg-slate-100 border-slate-300 text-slate-700 hover:bg-slate-200'
            }`}
          >
            {enabled ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
            <span>{enabled ? 'Seksyon Aktif (Peze pou Kache)' : 'Seksyon Kache (Peze pou Afiche)'}</span>
          </button>

          <button
            type="button"
            disabled={saving || items.length === 0}
            onClick={handleDeleteAllItems}
            className="h-10 px-3.5 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Efase Tout Temwayaj yo</span>
          </button>

          <button
            type="button"
            onClick={handleResetDefaults}
            className="h-10 px-3 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-bold text-[#0B2241] inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Remèt 3 Debaz Yo</span>
          </button>
        </div>
      </div>

      {items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-5 text-left text-xs text-slate-600">
          Pa gen okenn temwayaj afiche sou paj Akèy la kounye a. Peze « Ajoute yon Lòt Temwayaj » oswa « Remèt 3 Debaz Yo » si w vle mete nouvo temwayaj.
        </div>
      ) : (
        <div className="space-y-4 text-left">
          {items.map((item, idx) => (
            <div
              key={item.id || idx}
              className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-3 text-left"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-extrabold text-[#0B2241] text-left">
                  Temwayaj #{idx + 1}
                </p>
                <div className="flex items-center gap-2">
                  <label className="h-8 px-3 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-xs font-bold text-[#0B2241] inline-flex items-center gap-1.5 cursor-pointer">
                    <ImagePlus className="w-3.5 h-3.5 text-[#137A4B]" />
                    <span>{item.photoPreview ? 'Chanje Foto' : 'Mete Foto Kliyan'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => void handlePhotoSelect(idx, e.target.files?.[0])}
                    />
                  </label>
                  {item.photoPreview && (
                    <button
                      type="button"
                      onClick={() => handleUpdateItem(idx, { photoPreview: '' })}
                      className="h-8 px-2.5 rounded-lg bg-white border border-slate-200 text-xs font-bold text-slate-600 hover:text-red-600"
                    >
                      Retire Foto
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleRemoveItem(idx)}
                    aria-label={`Efase temwayaj ${idx + 1}`}
                    className="h-8 px-3 rounded-lg bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white text-xs font-extrabold inline-flex items-center gap-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Efase</span>
                  </button>
                </div>
              </div>

              <div className="grid sm:grid-cols-3 gap-3 text-left">
                <div className="space-y-1 text-left">
                  <label className="block text-[11px] font-bold text-[#0B2241] text-left">Non Kliyan an</label>
                  <input
                    type="text"
                    maxLength={100}
                    value={item.name}
                    onChange={(e) => handleUpdateItem(idx, { name: e.target.value })}
                    placeholder="egz: Rosemene Jean-Baptiste"
                    className="w-full h-9 px-3 rounded-xl border border-slate-300 bg-white text-xs text-[#0B2241] text-left"
                  />
                </div>
                <div className="space-y-1 text-left">
                  <label className="block text-[11px] font-bold text-[#0B2241] text-left">Zòn (egz: Delmas 24 / Solino)</label>
                  <input
                    type="text"
                    maxLength={60}
                    value={item.zone}
                    onChange={(e) => handleUpdateItem(idx, { zone: e.target.value })}
                    placeholder="egz: Delmas 24"
                    className="w-full h-9 px-3 rounded-xl border border-slate-300 bg-white text-xs text-[#0B2241] text-left"
                  />
                </div>
                <div className="space-y-1 text-left">
                  <label className="block text-[11px] font-bold text-[#0B2241] text-left">Kalite Komès</label>
                  <input
                    type="text"
                    maxLength={100}
                    value={item.businessType}
                    onChange={(e) => handleUpdateItem(idx, { businessType: e.target.value })}
                    placeholder="egz: Komès Pwovizyon & Diri"
                    className="w-full h-9 px-3 rounded-xl border border-slate-300 bg-white text-xs text-[#0B2241] text-left"
                  />
                </div>
              </div>

              <div className="flex items-start gap-3 text-left">
                {item.photoPreview && (
                  <img
                    src={item.photoPreview}
                    alt={item.name || 'Foto kliyan'}
                    loading="lazy"
                    decoding="async"
                    className="w-12 h-12 rounded-full object-cover border border-slate-200 shrink-0 mt-1"
                  />
                )}
                <div className="flex-1 space-y-1 text-left">
                  <label className="block text-[11px] font-bold text-[#0B2241] text-left">
                    Eksperyans Pozitif Kliyan an ak Fòtres
                  </label>
                  <textarea
                    rows={2}
                    maxLength={500}
                    value={item.quote}
                    onChange={(e) => handleUpdateItem(idx, { quote: e.target.value })}
                    placeholder="Ekri sa kliyan an di sou sèvis Fòtres Mikro Kredi yo..."
                    className="w-full p-2.5 rounded-xl border border-slate-300 bg-white text-xs text-[#0B2241] text-left"
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {statusMsg && (
        <div
          className={`rounded-xl px-4 py-2.5 text-xs font-bold flex items-center gap-2 border text-left ${
            statusMsg.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-[#137A4B]'
              : 'bg-red-50 border-red-200 text-red-700'
          }`}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{statusMsg.text}</span>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={handleAddItem}
          disabled={items.length >= 6}
          className="h-10 px-4 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 disabled:opacity-50 text-xs font-extrabold text-[#0B2241] inline-flex items-center gap-1.5"
        >
          <Plus className="w-4 h-4 text-[#137A4B]" />
          <span>Ajoute yon Lòt Temwayaj ({items.length}/6)</span>
        </button>

        <button
          type="button"
          disabled={saving}
          onClick={() =>
            void persistConfig(
              enabled,
              items,
              '✅ Temwayaj kliyan yo sove epi pibliye sou paj akèy la!'
            )
          }
          className="h-11 px-5 rounded-xl bg-[#137A4B] hover:bg-[#0f643d] disabled:opacity-60 text-white text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 shadow-xs"
        >
          <Save className="w-4 h-4" />
          <span>{saving ? 'Ap Sove...' : 'Sove & Pibliye Temwayaj Yo'}</span>
        </button>
      </div>
    </section>
  );
};
