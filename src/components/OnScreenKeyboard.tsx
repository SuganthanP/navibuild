import { Delete } from 'lucide-react';
import { TouchButton } from './TouchButton';

const ROWS = ['1234567890', 'QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];

/** Widest row, used to keep every key the same size across rows. */
const COLUMNS = 10;

/**
 * There is no physical keyboard on a kiosk, so any text field needs one of
 * these. Letters and digits only: room names and doctor names need nothing
 * else.
 *
 * Keys are sized by fraction of the row rather than in pixels. A fixed key
 * width overflowed a phone screen at both edges — the outer keys of the top
 * two rows were clipped and unreachable — and any fixed value would break
 * again on the next narrower device.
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
    <div className="flex w-full flex-col items-center gap-1.5 lg:gap-3">
      {ROWS.map((row) => (
        <div
          key={row}
          className="flex w-full gap-1.5 lg:gap-2"
          // Shorter rows stay centred and keep the key size of the top row,
          // the way a real keyboard indents its lower rows.
          style={{ maxWidth: `${(row.length / COLUMNS) * 100}%` }}
        >
          {row.split('').map((key) => (
            <Key key={key} value={key} onKey={onKey} />
          ))}
        </div>
      ))}

      <div className="mt-1 flex w-full justify-center gap-2 lg:gap-3">
        <TouchButton variant="quiet" className="min-h-12 flex-1 px-2 lg:min-h-16" onClick={onClear}>
          Clear
        </TouchButton>
        <TouchButton
          variant="quiet"
          className="min-h-12 flex-[2] px-2 lg:min-h-16"
          onClick={() => onKey(' ')}
          aria-label="Space"
        >
          Space
        </TouchButton>
        <TouchButton
          variant="quiet"
          className="min-h-12 flex-1 px-2 lg:min-h-16"
          onClick={onBackspace}
          aria-label="Delete last character"
        >
          <Delete size={26} aria-hidden />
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
      className="h-12 min-w-0 flex-1 rounded-tile bg-white text-k-base font-semibold text-navy-900 shadow-card ring-1 ring-navy-100 transition-colors duration-100 active:bg-sky-100 active:shadow-none lg:h-16 lg:text-k-lg"
    >
      {value}
    </button>
  );
}
