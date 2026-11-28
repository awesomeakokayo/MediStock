import { useId, type ReactNode } from "react";

export const INPUT = "block h-11 w-full min-w-0 rounded-sm border border-line-strong bg-surface px-3 text-ink placeholder:text-ink-2 disabled:bg-canvas disabled:text-ink-2 aria-invalid:border-critical sm:h-10";

/** Label, helper text and an inline error that names the field and the fix (PRD 10.7). */
export function Field({ label, required, hint, error, children, className = "" }: { label: string; required?: boolean; hint?: ReactNode; error?: string; className?: string; children: (props: { id: string; "aria-describedby"?: string; "aria-invalid"?: boolean; required?: boolean }) => ReactNode }) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errId = `${id}-err`;
  const describedBy = [hint ? hintId : null, error ? errId : null].filter(Boolean).join(" ") || undefined;
  return (
    <div className={`min-w-0 ${className}`}>
      <label htmlFor={id} className="mb-1 block text-sm font-medium text-ink">
        {label}
        {required ? <span className="text-ink-2"> (required)</span> : <span className="font-normal text-ink-2"> (optional)</span>}
      </label>
      {children({ id, "aria-describedby": describedBy, "aria-invalid": error ? true : undefined, required })}
      {hint && (
        <div id={hintId} className="mt-1 text-[13px] text-ink-2">
          {hint}
        </div>
      )}
      {error && (
        <p id={errId} className="mt-1 text-[13px] font-medium text-critical-text">
          {error}
        </p>
      )}
    </div>
  );
}
