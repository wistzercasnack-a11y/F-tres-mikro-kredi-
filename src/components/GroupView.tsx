import React, { useMemo, useState } from 'react';
import { Megaphone, Pin, Shield, Sparkles, Users } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { AppTab, GroupPost, GroupPostCategory } from '../types/fotres';
import { SolidarityGroupSection } from './SolidarityGroupSection';

interface GroupViewProps {
  posts: GroupPost[];
  onNavigateTab: (tab: AppTab) => void;
}

const CATEGORIES: ('Tout' | GroupPostCategory)[] = [
  'Tout',
  'Anons Jeneral',
  'Pwogram Prè',
  'Ide Biznis',
  'Tournoi du Savoir',
  'Aviz Enpòtan',
  'Piblisite Sponsorize',
];

function formatPostDate(createdAt: unknown): string {
  if (!createdAt) return 'Resan';
  if (typeof createdAt === 'object' && createdAt !== null && 'toDate' in createdAt) {
    const dt = (createdAt as { toDate: () => Date }).toDate();
    return dt.toLocaleDateString('fr-HT', { day: '2-digit', month: 'short', year: 'numeric' });
  }
  return 'Resan';
}

export const GroupView: React.FC<GroupViewProps> = ({ posts, onNavigateTab }) => {
  const { isAdmin } = useAuth();
  const [selectedCategory, setSelectedCategory] = useState<'Tout' | GroupPostCategory>('Tout');

  const filteredPosts = useMemo(() => {
    const base =
      selectedCategory === 'Tout'
        ? posts
        : posts.filter((post) => post.category === selectedCategory);
    return [...base].sort((a, b) => {
      if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
      return 0;
    });
  }, [posts, selectedCategory]);

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-[#0B2241] text-[#FACC15] flex items-center justify-center shrink-0">
            <Users className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-[#0B2241]">
              Gwoup Enfòmasyon &amp; Anons Fòtres
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
              Nouvèl ofisyèl biwo Delmas 24 &amp; Solino, pwogram prè, konkou ak piblisite sponsorize.
            </p>
          </div>
        </div>

        {isAdmin && (
          <button
            type="button"
            onClick={() => onNavigateTab('admin')}
            className="h-10 px-4 rounded-xl bg-[#0B2241] hover:bg-[#14335d] text-white text-xs font-bold flex items-center gap-2 whitespace-nowrap shrink-0"
          >
            <Shield className="w-4 h-4 text-[#FACC15]" />
            <span>Pibliye nan Gwoup la</span>
          </button>
        )}
      </div>

      {/* Sòl Rezo & Gwoup Solidarite (100% Transparan) */}
      <SolidarityGroupSection mode={isAdmin ? 'admin' : 'client'} />

      {/* Category Filter */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setSelectedCategory(cat)}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 transition-colors border ${
              selectedCategory === cat
                ? 'bg-[#0B2241] text-white border-[#0B2241]'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Feed */}
      {filteredPosts.length === 0 ? (
        <div className="bg-white rounded-3xl border border-slate-200 p-8 text-left space-y-3 shadow-xs">
          <div className="w-12 h-12 rounded-2xl bg-slate-100 text-[#0B2241] flex items-center justify-center">
            <Megaphone className="w-6 h-6" />
          </div>
          <h2 className="text-base font-extrabold text-[#0B2241]">
            Poko gen piblikasyon nan kategori sa a
          </h2>
          <p className="text-xs text-slate-500 max-w-md">
            Direksyon Fòtres Mikro Kredi pibliye anons ofisyèl yo, òf prè ak aviz Tournoi du Savoir
            yo dirèkteman isit la.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredPosts.map((post) => (
            <article
              key={post.id}
              className={`rounded-3xl border overflow-hidden shadow-xs transition-shadow ${
                post.isSponsored
                  ? 'bg-amber-50/40 border-amber-300'
                  : 'bg-white border-slate-200'
              }`}
            >
              {post.imagePreview && (
                <div className="max-h-64 overflow-hidden bg-slate-100 border-b border-slate-200">
                  <img
                    src={post.imagePreview}
                    alt={post.title}
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
              )}

              <div className="p-5 sm:p-6 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                    <span
                      className={`px-2.5 py-1 rounded-lg ${
                        post.isSponsored
                          ? 'bg-amber-100 text-amber-900'
                          : 'bg-emerald-50 text-[#137A4B]'
                      }`}
                    >
                      {post.category}
                    </span>

                    {post.isPinned && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0B2241] text-[#FACC15]">
                        <Pin className="w-3 h-3" />
                        <span>Epingle</span>
                      </span>
                    )}

                    {post.isSponsored && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#C9931B] text-white">
                        <Sparkles className="w-3 h-3" />
                        <span>Sponsorize</span>
                      </span>
                    )}
                  </div>

                  <span className="text-xs font-semibold text-slate-500">
                    {post.duration} · {formatPostDate(post.createdAt)}
                  </span>
                </div>

                <h2 className="text-lg font-extrabold text-[#0B2241] leading-snug">{post.title}</h2>
                <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                  {post.message}
                </p>

                <div className="pt-2 border-t border-slate-200/70 flex items-center justify-between gap-3 text-[11px] text-slate-500">
                  <span>Pibliye pa Direksyon Fòtres Mikro Kredi S.A.</span>
                  <button
                    type="button"
                    onClick={() => onNavigateTab('demand')}
                    className="font-bold text-[#137A4B] hover:text-[#0B2241] whitespace-nowrap"
                  >
                    Fè Demand Prè -&gt;
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
};
