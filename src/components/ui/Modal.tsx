import { useEffect, useId, type ReactNode } from "react";
import { X } from "lucide-react";

type ModalProps = {
  title: string;
  description?: string;
  onClose: () => void;
  children: ReactNode;
  size?: "md" | "lg";
};

/** Dialog shell: backdrop, title bar, close on Escape or backdrop click. */
export function Modal({ title, description, onClose, children, size = "lg" }: ModalProps) {
  const titleId = useId();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/70 p-4 backdrop-blur-sm"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={`my-auto w-full ${size === "md" ? "max-w-md" : "max-w-xl"} rounded-2xl border border-slate-800 bg-slate-900 p-5 shadow-2xl sm:p-6`}
      >
        <div className="mb-6 flex items-center justify-between gap-4">
          <div>
            <h2 id={titleId} className="text-xl font-bold text-white">
              {title}
            </h2>
            {description && <p className="mt-1 text-sm text-slate-400">{description}</p>}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-800 hover:text-white"
          >
            <X size={20} />
          </button>
        </div>

        {children}
      </div>
    </div>
  );
}

export const fieldInputClass =
  "w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-base sm:text-sm text-white outline-none placeholder:text-slate-500 focus:border-violet-500 aria-[invalid=true]:border-red-500";

export function FieldError({ message }: { message?: string }) {
  return message ? <p className="mt-1.5 text-xs text-red-400">{message}</p> : null;
}

export function FormAlert({ message }: { message?: string | null }) {
  if (!message) return null;
  return (
    <div role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
      {message}
    </div>
  );
}

export function ModalActions({ onCancel, pending, submitLabel }: { onCancel: () => void; pending: boolean; submitLabel: string }) {
  return (
    <div className="flex flex-col-reverse gap-3 border-t border-slate-800 pt-5 sm:flex-row sm:justify-end">
      <button
        type="button"
        onClick={onCancel}
        className="rounded-xl border border-slate-700 px-5 py-3 text-sm font-medium text-slate-300 transition hover:bg-slate-800"
      >
        Cancel
      </button>
      <button
        type="submit"
        disabled={pending}
        className="rounded-xl bg-violet-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {pending ? "Saving..." : submitLabel}
      </button>
    </div>
  );
}

export function ColorPicker({ colors, value, onChange, swatch }: {
  colors: readonly string[];
  value: string;
  onChange: (color: string) => void;
  swatch: (color: string) => string;
}) {
  return (
    <div role="radiogroup" aria-label="Color" className="flex flex-wrap gap-3">
      {colors.map((c) => (
        <button
          key={c}
          type="button"
          role="radio"
          aria-checked={value === c}
          aria-label={c}
          onClick={() => onChange(c)}
          className={`h-8 w-8 rounded-full ${swatch(c)} transition ${
            value === c ? "ring-2 ring-white ring-offset-2 ring-offset-slate-900" : "opacity-70 hover:opacity-100"
          }`}
        />
      ))}
    </div>
  );
}
