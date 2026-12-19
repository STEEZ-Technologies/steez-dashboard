"use client";

import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type CSSProperties,
  type ReactNode,
} from "react";
import { flushSync } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  sweepFrom,
  sweepPage,
  type SWEEP,
  type SweepFrom,
} from "@/components/liquid-glass/glass-sweep";
import { useTenantGlassPalette } from "@/lib/use-glass-palette";
import { cn } from "@/lib/utils";

export type ActionButtonState = "idle" | "pending" | "success";

export type ActionButtonSweep = {
  change?: () => unknown;
  from?: SweepFrom;
  colors?: readonly string[] | null;
  tune?: Partial<typeof SWEEP>;
};

export type ActionButtonProps = {
  /** Idle label; also the accessible button name. */
  children: ReactNode;
  /** Runs on click. Return a Promise to remain pending until it settles. */
  onAction: () => unknown;
  /** Called if `onAction` throws or rejects; button returns to idle. */
  onActionError?: (error: unknown) => void;
  /** Label shown while pending. */
  pendingLabel?: ReactNode;
  /** Label shown on success. */
  successLabel?: ReactNode;
  /** Optional label shown after an error until next click. */
  errorLabel?: ReactNode;
  /** Idle icon inside the detached gooey droplet. Defaults to an arrow. */
  icon?: ReactNode;
  /** Milliseconds after success before splitting back to idle (0 stays merged). */
  resetAfter?: number;
  /** Change to reset back to idle programmatically. */
  resetKey?: unknown;
  /** Center-origin Distortion Wave on success (`sweepPage`). Defaults to `true`. */
  sweep?: boolean | ActionButtonSweep;
  variant?: "primary" | "secondary";
  size?: "sm" | "md" | "lg";
  className?: string;
} & Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children" | "className" | "onClick">;

const SIZES = {
  sm: {
    host: "h-8 pl-4 text-[13px]",
    drop: "size-8 [&_svg]:size-3.5",
    dropPx: 32,
    gapPx: 10,
    mergedRightPad: 30,
    apartRightPad: 16,
  },
  md: {
    host: "h-10 pl-5 text-sm",
    drop: "size-10 [&_svg]:size-4",
    dropPx: 40,
    gapPx: 11,
    mergedRightPad: 36,
    apartRightPad: 20,
  },
  lg: {
    host: "h-12 pl-6 text-[15px]",
    drop: "size-12 [&_svg]:size-[18px]",
    dropPx: 48,
    gapPx: 12,
    mergedRightPad: 42,
    apartRightPad: 24,
  },
} as const;

const GOO_SPRING = {
  type: "spring",
  stiffness: 340,
  damping: 26,
  mass: 0.85,
} as const;

const EXPO_EASE = [0.16, 1, 0.3, 1] as const;

const LETTERS_CSS = `
@keyframes cb-action-letter {
  from { opacity: 0; filter: blur(8px); }
  to { opacity: 1; filter: blur(0); }
}
[data-cb-letter] {
  display: inline-block;
  animation: cb-action-letter 0.25s ease-out both;
  animation-delay: calc(var(--cb-c, 0) * 10ms);
}
@media (prefers-reduced-motion: reduce) {
  [data-cb-letter] { animation: none; }
}
`;

const svgProps = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
};

function ArrowIcon() {
  return (
    <svg {...svgProps} strokeWidth="2">
      <path d="M4 12h14" />
      <path d="m11 5 7 7-7 7" />
    </svg>
  );
}

function SpinnerIcon() {
  return (
    <svg {...svgProps} strokeWidth="2.4" className="animate-spin">
      <path d="M21 12a9 9 0 1 1-6.22-8.56" />
    </svg>
  );
}

function CheckIcon({ reduce }: { reduce: boolean }) {
  return (
    <svg {...svgProps} strokeWidth="2.5">
      <motion.path
        d="M4.5 12.75l6 6 9-13.5"
        initial={reduce ? { pathLength: 1 } : { pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.32, ease: EXPO_EASE }}
      />
    </svg>
  );
}

/**
 * Matte Corbel action button with:
 * - Real SVG metaball gooey droplet that merges into the pill on click and
 *   pulls away on a liquid neck when resetting (no glass surface, zero idle GPU).
 * - Smooth width spring, letter-by-letter blur reveal, spinner -> drawn checkmark,
 *   and tactile swell on success.
 * - Official center-origin Distortion Wave (`sweepPage`, `from: "center"`)
 *   erupting directly from under the button in the active tenant's palette.
 */
export function ActionButton({
  children,
  onAction,
  onActionError,
  pendingLabel,
  successLabel,
  errorLabel,
  icon,
  resetAfter = 2600,
  resetKey,
  sweep = true,
  variant = "primary",
  size = "md",
  disabled = false,
  className,
  type = "button",
  ...rest
}: ActionButtonProps) {
  const rawId = useId();
  const gooId = `cb-goo-${rawId.replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const reduce = Boolean(useReducedMotion());
  const palette = useTenantGlassPalette();
  const s = SIZES[size];

  const [state, setState] = useState<ActionButtonState>("idle");
  const [failed, setFailed] = useState(false);
  const [touched, setTouched] = useState(false);
  const [landed, setLanded] = useState(0);
  const [shakeCount, setShakeCount] = useState(0);
  const [labelWidth, setLabelWidth] = useState<number>();

  const sizerRef = useRef<HTMLSpanElement>(null);
  const aliveRef = useRef(true);
  const runIdRef = useRef(0);
  const lastKeyRef = useRef(resetKey);

  const label =
    state === "pending"
      ? (pendingLabel ?? children)
      : state === "success"
        ? (successLabel ?? children)
        : failed
          ? (errorLabel ?? children)
          : children;

  const merged = state !== "idle";
  const spelled = typeof label === "string";

  const resolvedSweep = useMemo<ActionButtonSweep | null>(() => {
    if (!sweep) return null;
    const base: ActionButtonSweep = {
      from: "center",
      colors: palette.sweepColors,
      tune: { gather: 750 },
    };
    if (sweep === true) return base;
    return {
      ...base,
      ...sweep,
      from: sweep.from ?? base.from,
      colors: sweep.colors !== undefined ? sweep.colors : base.colors,
      tune: { ...base.tune, ...sweep.tune },
    };
  }, [sweep, palette.sweepColors]);

  useEffect(() => {
    const el = sizerRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setLabelWidth(el.offsetWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (state !== "success" || !resetAfter) return;
    const id = window.setTimeout(() => setState("idle"), resetAfter);
    return () => window.clearTimeout(id);
  }, [state, resetAfter]);

  useEffect(() => {
    if (Object.is(lastKeyRef.current, resetKey)) return;
    lastKeyRef.current = resetKey;
    runIdRef.current++;
    setState("idle");
    setFailed(false);
  }, [resetKey]);

  function run(host: HTMLButtonElement) {
    if (state !== "idle" || disabled) return;
    const id = ++runIdRef.current;
    const current = () => aliveRef.current && id === runIdRef.current;
    setTouched(true);
    setFailed(false);
    setState("pending");

    const work = new Promise<unknown>((resolve) => resolve(onAction()));
    const land = () => {
      if (!current()) return;
      setState("success");
      setLanded((n) => n + 1);
    };
    const fail = (error: unknown) => {
      if (current()) {
        setState("idle");
        setFailed(true);
        setShakeCount((n) => n + 1);
      }
      onActionError?.(error);
    };

    if (!resolvedSweep) {
      void work.then(land, fail);
      return;
    }

    const change = () => {
      if (!current()) return;
      let turned: unknown;
      flushSync(() => {
        land();
        turned = resolvedSweep.change?.();
      });
      return turned;
    };

    const from = sweepFrom(host, resolvedSweep.from);
    if (
      sweepPage({
        ...from,
        colors: resolvedSweep.colors,
        tune: resolvedSweep.tune,
        work,
        change,
      })
    ) {
      work.catch(fail);
    } else {
      work.then(change, fail);
    }
  }

  const fillClass =
    variant === "primary"
      ? "bg-[var(--cb-pill)]"
      : "bg-[var(--cb-primary-soft)]";

  const textClass =
    variant === "primary"
      ? "text-[var(--cb-on-pill)]"
      : "text-[var(--cb-primary-ink)]";

  const apartGap = s.dropPx + s.gapPx;

  return (
    <motion.button
      type={type}
      data-action-button=""
      data-state={state}
      aria-busy={state === "pending"}
      aria-disabled={state !== "idle" || undefined}
      disabled={disabled}
      onClick={(e) => run(e.currentTarget)}
      whileTap={state === "idle" && !disabled && !reduce ? { scale: 0.97 } : undefined}
      animate={
        reduce
          ? undefined
          : state === "success" && landed > 0
            ? { scale: [1, 1.06, 0.992, 1], x: 0 }
            : shakeCount > 0 && failed
              ? { x: [0, -4, 4, -2, 0], scale: 1 }
              : { scale: 1, x: 0 }
      }
      transition={{ duration: 0.46, ease: EXPO_EASE }}
      className={cn(
        "group/action relative isolate inline-flex shrink-0 cursor-pointer items-center whitespace-nowrap font-semibold outline-none select-none focus-visible:ring-2 focus-visible:ring-[var(--cb-primary)] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-45 aria-disabled:cursor-default",
        s.host,
        textClass,
        className,
      )}
      {...(rest as Omit<
        React.ComponentProps<typeof motion.button>,
        "children" | "className" | "onClick" | "type"
      >)}
    >
      <style href="cb-action-letters" precedence="default">
        {LETTERS_CSS}
      </style>

      {/* Inline SVG metaball filter for the matte gooey liquid bridge (zero WebGL, zero glass) */}
      {!reduce && (
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute size-0 overflow-hidden"
        >
          <defs>
            <filter
              id={gooId}
              x="-25%"
              y="-40%"
              width="150%"
              height="180%"
              colorInterpolationFilters="sRGB"
            >
              <feGaussianBlur in="SourceGraphic" stdDeviation="5" result="blur" />
              <feColorMatrix
                in="blur"
                mode="matrix"
                values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 24 -10"
                result="goo"
              />
              <feComposite in="SourceGraphic" in2="goo" operator="atop" />
            </filter>
          </defs>
        </svg>
      )}

      {/* Layer 1: Matte pill + circular droplet inside the gooey metaball filter */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10"
        style={reduce ? undefined : { filter: `url(#${gooId})` }}
      >
        <motion.span
          className={cn("absolute inset-y-0 left-0 rounded-full", fillClass)}
          animate={{ right: merged ? 0 : apartGap }}
          transition={reduce ? { duration: 0 } : GOO_SPRING}
        />
        <motion.span
          className={cn("absolute right-0 top-0 rounded-full", s.drop, fillClass)}
          animate={{
            x: merged ? -4 : 0,
            scale: merged ? 0.92 : 1,
          }}
          transition={reduce ? { duration: 0 } : GOO_SPRING}
        />
      </span>

      {/* Layer 2: Crisp, unfiltered foreground label */}
      <span
        aria-hidden="true"
        className="relative -m-2 box-content inline-flex overflow-hidden p-2 transition-[width] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]"
        style={{ width: labelWidth }}
      >
        <span ref={sizerRef} className="invisible absolute whitespace-nowrap">
          {label}
        </span>
        {spelled ? (
          <span key={`${state}-${failed ? "e" : "o"}`} className="whitespace-nowrap">
            {Array.from(label, (char, i) => (
              <span
                key={i}
                {...(touched ? { "data-cb-letter": "" } : {})}
                style={{ "--cb-c": i } as CSSProperties}
              >
                {char === " " ? "\u00A0" : char}
              </span>
            ))}
          </span>
        ) : (
          <span key={`${state}-${failed ? "e" : "o"}`} className="whitespace-nowrap">
            {label}
          </span>
        )}
      </span>

      {/* Collapsible spacer that holds room for the detached droplet when idle */}
      <motion.span
        aria-hidden="true"
        className="shrink-0"
        animate={{
          width: merged
            ? s.mergedRightPad
            : s.apartRightPad + apartGap,
        }}
        transition={reduce ? { duration: 0 } : GOO_SPRING}
      />

      {/* Crisp, unfiltered icon sitting on top of the droplet */}
      <motion.span
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute right-0 top-0 flex items-center justify-center [&_svg]:shrink-0",
          s.drop,
        )}
        animate={{ x: merged ? -3 : 0 }}
        transition={reduce ? { duration: 0 } : GOO_SPRING}
      >
        <AnimatePresence initial={false}>
          <motion.span
            key={state}
            className="absolute inset-0 flex items-center justify-center transition-transform duration-200 group-hover/action:translate-x-[1.5px]"
            initial={reduce ? false : { opacity: 0, scale: 0.6 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={reduce ? undefined : { opacity: 0, scale: 0.6 }}
            transition={{ duration: 0.14, ease: EXPO_EASE }}
          >
            {state === "pending" ? (
              <SpinnerIcon />
            ) : state === "success" ? (
              <CheckIcon reduce={reduce} />
            ) : (
              (icon ?? <ArrowIcon />)
            )}
          </motion.span>
        </AnimatePresence>
      </motion.span>

      <span className="sr-only">{children}</span>
      <span role="status" className="sr-only">
        {state === "pending"
          ? (pendingLabel ?? "")
          : state === "success"
            ? (successLabel ?? "")
            : failed
              ? (errorLabel ?? "")
              : ""}
      </span>
    </motion.button>
  );
}
