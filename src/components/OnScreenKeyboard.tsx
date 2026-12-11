import { Delete } from 'lucide-react';
import { TouchButton } from './TouchButton';

const ROWS = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];

/**
 * There is no physical keyboard on a kiosk, so any text field needs one of
 * these. Letters only, plus digits on the top row: room names are numbered
 * and doctor names are letters, and nothing here needs punctuation.
 */
export function OnScreenKeyboard({
  onKey,
  onBackspace,
  onClear,
}: {
  onKey: (character: string) => void;
  onBackspace: () => void;
  onClear: () => void;
}) {
  return (
    <div className="flex flex-col items-center gap-2 lg:gap-3">
      <div className="flex gap-1.5 lg:gap-3">
        {'1234567890'.split('').map((key) => (
          <Key key={key} value={key} onKey={onKey} />
        ))}
      </div>
      {ROWS.map((row) => (
        <div key={row} className="flex gap-1.5 lg:gap-3">
          {row.split('').map((key) => (
            <Key key={key} value={key} onKey={onKey} />
          ))}
        </div>
      ))}
      <div className="flex gap-1.5 lg:gap-3">
        <TouchButton variant="quiet" className="min-h-12 px-5 lg:min-h-16 lg:px-8" onClick={onClear}>
          Clear
        </TouchButton>
        <TouchButton
          variant="quiet"
          className="min-h-12 px-8 lg:min-h-16 lg:px-12"
          onClick={() => onKey(' ')}
          aria-label="Space"
        >
          Space
        </TouchButton>
        <TouchButton
          variant="quiet"
          className="min-h-12 px-5 lg:min-h-16 lg:px-8"
          onClick={onBackspace}
          aria-label="Delete last character"
        >
          <Delete size={28} aria-hidden />
        </TouchButton>
      </div>
    </div>
  );
}

function Key({ value, onKey }: { value: string; onKey: (c: string) => void }) {
  return (
    <button
      type="button"
      onClick={() => onKey(value)}
      className="h-12 w-[7.2vw] max-w-16 min-w-9 rounded-tile bg-white text-k-base font-semibold lg:h-16 lg:text-k-lg text-navy-900 shadow-card ring-1 ring-navy-100 transition-colors duration-100 active:bg-sky-100 active:shadow-none"
    >
      {value}
    </button>
  );
}
