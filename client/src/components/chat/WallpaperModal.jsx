import { X, Check } from 'lucide-react';

export const WALLPAPER_PRESETS = [
  { id: 'default', label: 'Deep Obsidian', preview: 'bg-[#060913]' },
  { id: 'emerald', label: 'Telegram Forest', preview: 'bg-gradient-to-br from-emerald-950 via-teal-900 to-slate-950' },
  { id: 'sapphire', label: 'Royal Sapphire', preview: 'bg-gradient-to-br from-slate-950 via-blue-950 to-indigo-950' },
  { id: 'plum', label: 'Midnight Plum', preview: 'bg-gradient-to-br from-slate-950 via-purple-950 to-fuchsia-950' },
  { id: 'carbon', label: 'Pure Carbon', preview: 'bg-neutral-950' },
];

export default function WallpaperModal({ currentWallpaper = 'default', onSelect, onClose }) {
  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-tg-darkSurface text-slate-900 dark:text-slate-100 rounded-2xl w-full max-w-sm p-5 border border-slate-200 dark:border-slate-800 shadow-2xl">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-semibold text-base">Set Chat Wallpaper</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3">
          {WALLPAPER_PRESETS.map((preset) => {
            const active = currentWallpaper === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  onSelect(preset.id);
                  onClose();
                }}
                className={`relative h-24 rounded-xl overflow-hidden border-2 transition-all ${
                  active ? 'border-brand-500 scale-[1.02]' : 'border-slate-300 dark:border-slate-700'
                }`}
              >
                <div className={`w-full h-full ${preset.preview}`} />
                <div className="absolute inset-x-0 bottom-0 px-2 py-1 bg-black/55 text-white text-xs font-medium flex items-center justify-between">
                  <span>{preset.label}</span>
                  {active && <Check className="w-3.5 h-3.5 text-brand-400" />}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
