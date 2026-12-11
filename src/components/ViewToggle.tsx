import { Box, Map } from 'lucide-react';

export type MapView = '3d' | 'plan';

/**
 * The 3D view is the one people recognise the building from; the plan is the
 * one they navigate by. Neither replaces the other, so both stay available.
 */
export function ViewToggle({
  view,
  onChange,
}: {
  view: MapView;
  onChange: (view: MapView) => void;
}) {
  const options: { id: MapView; label: string; icon: React.ReactNode }[] = [
    { id: '3d', label: '3D', icon: <Box size={24} aria-hidden /> },
    { id: 'plan', label: 'Plan', icon: <Map size={24} aria-hidden /> },
  ];
  return (
    <div className="inline-flex gap-2 rounded-tile bg-sky-100 p-2">
      {options.map((option) => (
        <button
          key={option.id}
          type="button"
          aria-pressed={view === option.id}
          onClick={() => onChange(option.id)}
          className={`flex min-h-16 items-center gap-2 rounded-tile px-6 text-k-base font-semibold transition-colors duration-100 ${
            view === option.id
              ? 'bg-white text-navy-900 shadow-card'
              : 'text-navy-500 active:bg-sky-200'
          }`}
        >
          {option.icon}
          {option.label}
        </button>
      ))}
    </div>
  );
}
