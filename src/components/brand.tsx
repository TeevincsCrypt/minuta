"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { Button, type ButtonProps } from "./ui";
import { api } from "@/lib/client";
import { cn } from "@/lib/utils";

export function LogoMark({ size = 22, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden>
      <rect width="24" height="24" rx="6" fill="var(--ink)" />
      <rect x="4.5" y="14.2" width="15" height="4.6" rx="1.2" fill="var(--accent)" />
      <path d="M6 13V7.4l3 3.4 3-3.4 3 3.4 3-3.4V13" fill="none" stroke="var(--bg)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Logo({ className, size = 22 }: { className?: string; size?: number }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <LogoMark size={size} />
      <span className="text-[15px] font-semibold tracking-[0.14em] text-ink">MINUTA</span>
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
