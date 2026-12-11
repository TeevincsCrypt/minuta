"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { Button, type ButtonProps } from "./ui";
import { api } from "@/lib/client";
import { cn } from "@/lib/utils";

// The MINUTA mark: a calendar with a hand pointing at a day. The hand is cut out of the calendar with a
// mask so the gap between them stays transparent on any background.
const HAND = "M70 87V64.5a3.5 3.5 0 0 1 7 0V81a3.5 3.5 0 0 1 7 0a3.5 3.5 0 0 1 7 0a3.5 3.5 0 0 1 7 0V98q0 7.5-7.5 7.5H81q-5 0-9-3.5L58.5 88.5q-3-3.5-.5-7q3-3.2 6.5-.5Z";
const DOTS: [number, number][] = [[40, 46.5], [55, 46.5], [70, 46.5], [85, 46.5], [40, 61.5], [55, 61.5], [85, 61.5], [40, 78]];

export function LogoMark({ size = 24, className, color = "var(--accent-text)" }: { size?: number; className?: string; color?: string }) {
  const id = React.useId().replace(/:/g, "");
  return (
    <svg width={size} height={size} viewBox="20 14 92 92" className={className} aria-hidden fill={color}>
      <mask id={`m${id}`} maskUnits="userSpaceOnUse" x="0" y="0" width="140" height="130">
        <rect width="140" height="130" fill="#fff" />
        <path d={HAND} fill="#000" stroke="#000" strokeWidth="5" strokeLinejoin="round" />
        <rect x="54" y="19" width="5" height="8" fill="#000" />
        <rect x="83.5" y="19" width="5" height="8" fill="#000" />
      </mask>
      <g mask={`url(#m${id})`}>
        <rect x="34.5" y="23.2" width="61.6" height="67" rx="6.5" fill="none" stroke={color} strokeWidth="4.6" />
        <rect x="32.2" y="35.8" width="66" height="4.6" />
        {DOTS.map(([x, y]) => (
          <rect key={`${x}-${y}`} x={x} y={y} width="7" height="7" rx="1.6" />
        ))}
      </g>
      <rect x="48" y="15" width="6" height="16.5" rx="3" />
      <rect x="77.5" y="15" width="6" height="16.5" rx="3" />
      <path d={HAND} />
    </svg>
  );
}

export function Logo({ className, size = 26 }: { className?: string; size?: number }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <LogoMark size={size} />
      <span className="font-display text-[17px] font-extrabold tracking-[0.04em] text-ink">MINUTA</span>
    </span>
  );
}

/** Creates a private copy of the sample workspace and opens the app. */
export function DemoButton({ children = "Explore the demo", withArrow, ...props }: ButtonProps & { withArrow?: boolean }) {
  const router = useRouter();
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  return (
    <span className={cn("inline-flex flex-col items-start gap-1", props.className?.includes("w-full") && "w-full")}>
      <Button
        {...props}
        loading={loading}
        onClick={async () => {
          setLoading(true);
          setError(null);
          try {
            await api("/api/session/demo", { method: "POST" });
            router.push("/app?tour=1");
          } catch (e) {
            setError(e instanceof Error ? e.message : "Could not open the demo");
            setLoading(false);
          }
        }}
      >
        {children}
        {withArrow && !loading && <ArrowRight />}
      </Button>
      {error && <span className="text-xs text-bad">{error}</span>}
    </span>
  );
}
