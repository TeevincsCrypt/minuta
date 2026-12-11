import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthFrame, LoginForm } from "@/components/auth-forms";
import { getSessionUser } from "@/lib/server/session";

export const metadata: Metadata = { title: "Log in" };

export default async function LoginPage() {
  const user = await getSessionUser();
  if (user && !user.is_guest) redirect("/app");
  return (
    <AuthFrame title="Welcome back." subtitle="Pick up where your last meeting left off: open commitments, recent decisions and what’s due this week.">
      <LoginForm />
    </AuthFrame>
  );
}
