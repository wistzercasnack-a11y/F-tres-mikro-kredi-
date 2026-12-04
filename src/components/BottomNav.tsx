import React from 'react';
import { Calculator, FileText, Home, LayoutGrid, Users, Wallet } from 'lucide-react';
import type { AppTab } from '../types/fotres';

interface BottomNavProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({ activeTab, onSelectTab }) => {
  const items: { id: AppTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'akey', label: 'Akèy', icon: Home },
    { id: 'sevis', label: 'Sèvis', icon: LayoutGrid },
    { id: 'gwoup', label: 'Gwoup', icon: Users },
    { id: 'kalkil', label: 'Kalkil', icon: Calculator },
    { id: 'demand', label: 'Demand', icon: FileText },
    { id: 'bous', label: 'Bous', icon: Wallet },
  ];

  return (
    <nav
      aria-label="Navigasyon prensipal"
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 pb-safe no-print"
    >
      <div className="grid grid-cols-6 h-16 items-center">
        {items.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`flex flex-col items-center justify-center h-full min-w-0 px-0.5 transition-colors ${
                active ? 'text-[#0B2241] font-bold' : 'text-slate-500 hover:text-slate-800 font-medium'
              }`}
            >
              <Icon className={`w-5 h-5 shrink-0 ${active ? 'stroke-[2.4]' : 'stroke-[1.8]'}`} />
              <span className="text-[10.5px] sm:text-[11px] mt-1 leading-none whitespace-nowrap">
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
