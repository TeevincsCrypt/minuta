import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Check } from "lucide-react";
import { AuthFrame, SignupForm } from "@/components/auth-forms";
import { getSessionUser } from "@/lib/server/session";

export const metadata: Metadata = { title: "Create your account" };

export default async function SignupPage() {
  const user = await getSessionUser();
  if (user && !user.is_guest) redirect("/app");
  return (
    <AuthFrame
      title="Start your workspace."
      subtitle="Bring your team’s meetings into MINUTA. Add a transcript or recording and get decisions, commitments and tasks to review in seconds."
      aside={
        <ul className="mt-8 space-y-3 text-[13.5px] text-ink-2">
          {[
            "Free for your team. No card needed.",
            "Your data lives in Netlify Database and can be deleted at any time.",
            "Exploring the demo already? Signing up keeps it in your account.",
          ].map((t) => (
            <li key={t} className="flex gap-2.5">
              <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent-text">
                <Check className="size-3" strokeWidth={3} />
              </span>
              {t}
            </li>
          ))}
        </ul>
      }
    >
      <SignupForm />
    </AuthFrame>
  );
}
