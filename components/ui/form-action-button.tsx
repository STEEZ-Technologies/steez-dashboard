"use client";

import { useEffect, useMemo, useRef, type ReactNode } from "react";
import { ActionButton, type ActionButtonProps } from "@/components/ui/action-button";
import { useT } from "@/lib/i18n/provider";

type Deferred = {
  resolve: () => void;
  reject: (err: Error) => void;
};

export type FormActionButtonProps = {
  children: ReactNode;
  /** Transition / useActionState pending flag for the enclosing form. */
  pending: boolean;
  /** Form error string, if the last submission failed. */
  error?: string | null;
  /** Called once when the form action completes without an error. */
  onSuccess?: () => void;
  /** Minimum pending duration (ms) so the droplet-merge transition completes before checkmark swell. */
  minPendingMs?: number;
  pendingLabel?: ReactNode;
  successLabel?: ReactNode;
  errorLabel?: ReactNode;
  icon?: ReactNode;
  resetAfter?: number;
  sweep?: ActionButtonProps["sweep"];
  variant?: ActionButtonProps["variant"];
  size?: ActionButtonProps["size"];
  disabled?: boolean;
  className?: string;
};

/**
 * Form submit button backed by `ActionButton`.
 * Pressing it merges the floating icon droplet into the pill, submits the
 * enclosing `<form>` via `requestSubmit()`, spins while the Server Action runs,
 * and swells into a checkmark with a button-origin ripple on success before
 * springing back out.
 */
export function FormActionButton({
  children,
  pending,
  error,
  onSuccess,
  minPendingMs = 200,
  pendingLabel,
  successLabel,
  errorLabel,
  icon,
  resetAfter = 2600,
  sweep = true,
  variant = "primary",
  size = "md",
  disabled = false,
  className,
}: FormActionButtonProps) {
  const { locale } = useT();
  const zh = locale === "zh";
  const wrapRef = useRef<HTMLSpanElement>(null);
  const deferredRef = useRef<Deferred | null>(null);
  const sawPendingRef = useRef(false);
  const startedAtRef = useRef(0);
  const settleTimerRef = useRef<number | null>(null);
  const fallbackTimerRef = useRef<number | null>(null);
  const onSuccessRef = useRef(onSuccess);

  useEffect(() => {
    onSuccessRef.current = onSuccess;
  }, [onSuccess]);

  useEffect(() => {
    if (pending) {
      sawPendingRef.current = true;
      if (fallbackTimerRef.current !== null) {
        window.clearTimeout(fallbackTimerRef.current);
        fallbackTimerRef.current = null;
      }
      return;
    }

    if (sawPendingRef.current && deferredRef.current) {
      sawPendingRef.current = false;
      const deferred = deferredRef.current;
      deferredRef.current = null;
      if (error) {
        deferred.reject(new Error(error));
      } else {
        const remaining = Math.max(
          0,
          minPendingMs - (performance.now() - startedAtRef.current),
        );
        const finish = () => {
          settleTimerRef.current = null;
          if (!sweep) onSuccessRef.current?.();
          deferred.resolve();
        };
        if (remaining > 0) {
          settleTimerRef.current = window.setTimeout(finish, remaining);
        } else {
          finish();
        }
      }
    }
  }, [pending, error, minPendingMs, sweep]);

  useEffect(() => {
    return () => {
      if (fallbackTimerRef.current !== null) {
        window.clearTimeout(fallbackTimerRef.current);
      }
      if (settleTimerRef.current !== null) {
        window.clearTimeout(settleTimerRef.current);
      }
      deferredRef.current = null;
    };
  }, []);

  function handleAction() {
    const form = wrapRef.current?.closest("form");
    if (!form) return;

    if (!form.reportValidity()) {
      throw new Error("INVALID_FORM");
    }

    return new Promise<void>((resolve, reject) => {
      sawPendingRef.current = false;
      startedAtRef.current = performance.now();
      deferredRef.current = { resolve, reject };
      form.requestSubmit();

      fallbackTimerRef.current = window.setTimeout(() => {
        fallbackTimerRef.current = null;
        if (!sawPendingRef.current && deferredRef.current) {
          const deferred = deferredRef.current;
          deferredRef.current = null;
          deferred.reject(new Error("SUBMIT_NOT_STARTED"));
        }
      }, 600);
    });
  }

  const resolvedSweep = useMemo<ActionButtonProps["sweep"]>(() => {
    if (!sweep) return false;
    const base = sweep === true ? {} : sweep;
    return {
      ...base,
      change: () => {
        const res = base.change?.();
        // Wait until the button's center sweep clears before firing the toast
        // so the toast's own gather ripple after-effect plays cleanly right after.
        const start = performance.now();
        const notifyAfterSweep = () => {
          const active = document.documentElement.hasAttribute("data-sweep");
          if (active && performance.now() - start < 2200) {
            window.requestAnimationFrame(notifyAfterSweep);
            return;
          }
          onSuccessRef.current?.();
        };
        window.setTimeout(notifyAfterSweep, 180);
        return res;
      },
    };
  }, [sweep]);

  return (
    <span ref={wrapRef} className="inline-flex">
      <ActionButton
        variant={variant}
        size={size}
        icon={icon}
        pendingLabel={pendingLabel ?? (zh ? "保存中…" : "Saving…")}
        successLabel={successLabel ?? (zh ? "已保存" : "Saved")}
        errorLabel={errorLabel}
        resetAfter={resetAfter}
        sweep={resolvedSweep}
        disabled={disabled}
        onAction={handleAction}
        onActionError={() => {
          // Validation / server errors are surfaced inline by the form.
        }}
        className={className}
      >
        {children}
      </ActionButton>
    </span>
  );
}
