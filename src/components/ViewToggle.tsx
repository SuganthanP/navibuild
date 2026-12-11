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
    { id: '3d', label: '3D', icon: <Box size={22} aria-hidden /> },
    { id: 'plan', label: 'Plan', icon: <Map size={22} aria-hidden /> },
  ];
  return (
    <div className="inline-flex gap-1 rounded-tile bg-sky-100 p-1.5 lg:gap-2 lg:p-2">
      {options.map((option) => (
        <button
          key={option.id}
          type="button"
          aria-pressed={view === option.id}
          onClick={() => onChange(option.id)}
          className={`flex min-h-12 items-center gap-2 whitespace-nowrap rounded-tile px-4 text-k-base font-semibold lg:min-h-16 lg:px-6 transition-colors duration-100 ${
            view === option.id
              ? 'bg-white text-navy-900 shadow-card'
              : 'text-navy-500 active:bg-sky-200'
          }`}
        >
          {option.icon}
          <span data-long className="hidden sm:inline">
            {option.label}
          </span>
        </button>
      ))}
    </div>
  );
}
