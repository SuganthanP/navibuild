import { TouchButton } from './TouchButton';

/**
 * Shown during the final countdown before the session resets.
 * Deliberately blocks the screen: if a visitor is still reading directions,
 * this is the only thing that will make them touch the screen in time.
 */
export function IdleOverlay({
  secondsLeft,
  onStay,
}: {
  secondsLeft: number;
  onStay: () => void;
}) {
  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-label="Session about to reset"
      className="fixed inset-0 z-50 grid place-items-center bg-navy-900/70 backdrop-blur-sm"
    >
      <div className="mx-8 max-w-xl rounded-card bg-white p-12 text-center shadow-lift">
        <p className="text-k-xl font-bold text-navy-900">Are you still there?</p>
        <p className="mt-4 text-k-base text-navy-500">
          This screen will return to the start in
        </p>
        <p
          aria-live="polite"
          className="my-6 text-k-3xl font-bold tabular-nums text-teal-700"
        >
          {Math.max(secondsLeft, 0)}
        </p>
        <TouchButton variant="primary" size="lg" className="w-full" onClick={onStay}>
          I'm still here
        </TouchButton>
      </div>
    </div>
  );
}
