import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthFrame, NewWorkspaceForm } from "@/components/auth-forms";
import { getSessionUser } from "@/lib/server/session";

export const metadata: Metadata = { title: "New workspace" };

/** Workspaces of your own need an account; visitors without one are sent to sign up. */
export default async function StartPage() {
  const user = await getSessionUser();
  if (!user || user.is_guest) redirect("/signup");
  return (
    <AuthFrame title="New workspace." subtitle="Each workspace keeps its own meetings, people, decisions and commitments. You can switch between them at any time.">
      <NewWorkspaceForm />
    </AuthFrame>
  );
}
