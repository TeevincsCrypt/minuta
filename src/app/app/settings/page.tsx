"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { CheckCircle2, Compass, Database, LogOut, RotateCcw, ShieldCheck, Sparkles, Trash2, UserRound, XCircle } from "lucide-react";
import { mutate as clearCache } from "swr";
import { Avatar, Button, Card, CardHeader, ErrorNote, Input, Label, Modal, PageHeader, useToast } from "@/components/ui";
import { useWorkspace } from "@/components/app-shell";
import { api, refreshAll, useApi } from "@/lib/client";
import { plural } from "@/lib/utils";
import type { Person, Project } from "@/lib/types";

type Me = NonNullable<ReturnType<typeof useWorkspace>>;

export default function SettingsPage() {
  const me = useWorkspace();
  if (!me) return null;
  return <Settings key={me.workspace.id} me={me} />;
}

function Settings({ me }: { me: Me }) {
  const router = useRouter();
  const toast = useToast();
  const { data: dir, mutate: mutateDir } = useApi<{ people: Person[]; projects: Project[] }>("/api/people");
  const { data: health } = useApi<{ database: boolean; ai_gateway: boolean; transcription: boolean }>("/api/health");
  const [wsName, setWsName] = React.useState(me.workspace.name);
  const [displayName, setDisplayName] = React.useState(me.user.display_name);
  const [saving, setSaving] = React.useState(false);
  const [newPerson, setNewPerson] = React.useState({ name: "", title: "" });
  const [newProject, setNewProject] = React.useState("");
  const [confirmOpen, setConfirmOpen] = React.useState(false);
  const [confirmText, setConfirmText] = React.useState("");
  const [deleting, setDeleting] = React.useState(false);
  const [deleteError, setDeleteError] = React.useState<unknown>(null);
  const [resetting, setResetting] = React.useState(false);


  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api("/api/workspace", { method: "PATCH", json: { name: wsName, display_name: displayName } });
      await refreshAll();
      toast("Settings saved");
    } catch (err) {
      toast(err instanceof Error ? err.message : "Save failed", "error");
    } finally {
      setSaving(false);
    }
  };

  const addPerson = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPerson.name.trim()) return;
    try {
      await api("/api/people", { method: "POST", json: { name: newPerson.name, title: newPerson.title || null } });
      setNewPerson({ name: "", title: "" });
      mutateDir();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not add person", "error");
    }
  };

  const removePerson = async (p: Person) => {
    if (!confirm(`Remove ${p.name}? Their commitments and tasks stay but become unassigned.`)) return;
    await api(`/api/people/${p.id}`, { method: "DELETE" });
    await refreshAll();
    toast(`${p.name} removed`);
  };

  const addProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProject.trim()) return;
    await api("/api/projects", { method: "POST", json: { name: newProject } });
    setNewProject("");
    mutateDir();
  };

  const resetDemo = async () => {
    setResetting(true);
    try {
      await api("/api/workspace/reset-demo", { method: "POST" });
      localStorage.removeItem("minuta-demo-guide");
      await refreshAll();
      toast("Demo workspace reset to its original sample data");
      router.push("/app");
    } catch (err) {
      toast(err instanceof Error ? err.message : "Reset failed", "error");
    } finally {
      setResetting(false);
    }
  };

  const deleteWorkspace = async () => {
    setDeleting(true);
    setDeleteError(null);
    try {
      await api("/api/workspace", { method: "DELETE", json: { confirm: confirmText } });
      await refreshAll();
      toast("Workspace deleted");
      window.location.href = me.workspaces.length > 1 ? "/app" : "/";
    } catch (err) {
      setDeleteError(err);
      setDeleting(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl animate-fade-in">
      <PageHeader title="Settings" description={`${me.workspace.name} · you are ${me.workspace.role}`} />
      <div className="space-y-5">
        <Card>
          <CardHeader title="Workspace & profile" />
          <form onSubmit={saveProfile} className="grid gap-4 border-t border-line p-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="ws">Workspace name</Label>
              <Input id="ws" value={wsName} onChange={(e) => setWsName(e.target.value)} maxLength={80} required />
            </div>
            <div>
              <Label htmlFor="dn">Your display name</Label>
              <Input id="dn" value={displayName} onChange={(e) => setDisplayName(e.target.value)} maxLength={60} required />
            </div>
            <div className="sm:col-span-2">
              <Button type="submit" variant="primary" loading={saving}>
                Save
              </Button>
            </div>
          </form>
        </Card>

        <Card id="people" className="scroll-mt-20">
          <CardHeader title="People" description="Commitment owners. MINUTA adds people automatically when they speak in a transcript." />
          <div className="divide-y divide-line border-t border-line">
            {dir?.people.map((p) => (
              <div key={p.id} className="flex items-center gap-3 px-4 py-2.5">
                <Avatar name={p.name} color={p.color} size={26} />
                <div className="min-w-0 flex-1">
                  <div className="text-[13px] font-medium">{p.name}</div>
                  <div className="text-xs text-ink-4">
                    {p.title ? `${p.title} · ` : ""}
                    {plural(p.open_commitments ?? 0, "open commitment")} · {plural(p.meeting_count ?? 0, "meeting")}
                  </div>
                </div>
                <Button variant="ghost" size="icon-sm" aria-label={`Remove ${p.name}`} onClick={() => removePerson(p)}>
                  <Trash2 />
                </Button>
              </div>
            ))}
          </div>
          <form onSubmit={addPerson} className="flex flex-wrap gap-2 border-t border-line p-3">
            <Input value={newPerson.name} onChange={(e) => setNewPerson({ ...newPerson, name: e.target.value })} placeholder="Name" className="min-w-[160px] flex-1" maxLength={120} />
            <Input value={newPerson.title} onChange={(e) => setNewPerson({ ...newPerson, title: e.target.value })} placeholder="Role (optional)" className="min-w-[160px] flex-1" maxLength={120} />
            <Button type="submit" variant="secondary">
              Add person
            </Button>
          </form>
        </Card>

        <Card>
          <CardHeader title="Projects" />
          <div className="flex flex-wrap gap-2 border-t border-line p-4">
            {dir?.projects.map((p) => (
              <span key={p.id} className="inline-flex items-center gap-1.5 rounded-md border border-line px-2 py-1 text-[13px]">
                <span className="size-2 rounded-full" style={{ background: p.color }} />
                {p.name}
              </span>
            ))}
            {dir?.projects.length === 0 && <span className="text-[13px] text-ink-4">No projects yet. The AI suggests them from transcripts.</span>}
          </div>
          <form onSubmit={addProject} className="flex gap-2 border-t border-line p-3">
            <Input value={newProject} onChange={(e) => setNewProject(e.target.value)} placeholder="New project name" className="flex-1" maxLength={120} />
            <Button type="submit" variant="secondary">
              Add project
            </Button>
          </form>
        </Card>

        <Card>
          <CardHeader title="Platform status" description="Netlify primitives powering this workspace" />
          <div className="grid gap-px border-t border-line bg-line sm:grid-cols-3">
            <Status icon={<Database />} label="Netlify Database" ok={health?.database} detail="Postgres storage for every record" />
            <Status icon={<Sparkles />} label="Netlify AI Gateway" ok={health?.ai_gateway} detail="Analysis, memory, briefings" />
            <Status icon={<Sparkles />} label="Audio transcription" ok={health?.transcription} detail="Speech-to-text via AI Gateway" />
          </div>
        </Card>

        <Card>
          <CardHeader title="Privacy & data processing" icon={<ShieldCheck />} />
          <div className="space-y-2 border-t border-line p-4 text-[13px] leading-relaxed text-ink-2">
            <p>
              <strong>Storage.</strong> Transcripts, meetings, decisions, commitments, tasks and assistant conversations are stored in this workspace’s Netlify Database (Postgres). Every query is scoped to your workspace, and access is checked against workspace membership on each request.
            </p>
            <p>
              <strong>AI processing.</strong> When you analyse a meeting, ask a question or generate a briefing, the relevant transcript excerpts and records are sent server-side to an AI model through Netlify AI Gateway. API keys never reach your browser. Uploaded audio is passed to the transcription model and not stored; only the resulting text is saved.
            </p>
            <p>
              <strong>Review first.</strong> AI output is saved only after you approve it. Insights and patterns are labelled as observations from recorded meeting data. MINUTA does not independently verify whether work was done.
            </p>
            <p>
              <strong>Deletion.</strong> Delete any meeting (with everything extracted from it), any conversation, the whole workspace, or your whole account below. Deletion is permanent. Unused demo workspaces are removed automatically after 30 days.
            </p>
          </div>
        </Card>

        {me.workspace.is_demo && (
          <Card>
            <CardHeader title="Demo workspace" />
            <div className="flex flex-wrap items-center gap-3 border-t border-line p-4">
              <p className="flex-1 text-[13px] text-ink-3">Restore Acme Studio’s original sample meetings and remove anything you added.</p>
              <Button
                variant="secondary"
                onClick={() => {
                  localStorage.removeItem("minuta-demo-guide");
                  router.push("/app");
                }}
              >
                <Compass /> Show guide
              </Button>
              <Button variant="secondary" onClick={resetDemo} loading={resetting}>
                <RotateCcw /> Reset demo data
              </Button>
            </div>
          </Card>
        )}

        <AccountCard me={me} />

        <Card className="border-bad/30">
          <CardHeader title="Delete workspace" />
          <div className="flex flex-wrap items-center gap-3 border-t border-line p-4">
            <p className="flex-1 text-[13px] text-ink-3">Permanently delete {me.workspace.name} and every meeting, transcript, commitment, task and AI output in it.</p>
            <Button variant="danger" onClick={() => setConfirmOpen(true)} disabled={me.workspace.role !== "owner"}>
              <Trash2 /> Delete workspace
            </Button>
          </div>
        </Card>
      </div>

      <Modal
        open={confirmOpen}
        onOpenChange={(o) => {
          setConfirmOpen(o);
          setConfirmText("");
          setDeleteError(null);
        }}
        title="Delete workspace permanently?"
        description={`This cannot be undone. Type “${me.workspace.name}” to confirm.`}
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirmOpen(false)}>
              Cancel
            </Button>
            <Button variant="danger" onClick={deleteWorkspace} loading={deleting} disabled={confirmText !== me.workspace.name}>
              Delete everything
            </Button>
          </>
        }
      >
        <Input value={confirmText} onChange={(e) => setConfirmText(e.target.value)} placeholder={me.workspace.name} aria-label="Workspace name" />
        {deleteError ? <ErrorNote className="mt-2" error={deleteError} /> : null}
      </Modal>
    </div>
  );
}

function AccountCard({ me }: { me: Me }) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [password, setPassword] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<unknown>(null);

  const leave = async (request: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try {
      await request();
      await clearCache(() => true, undefined, { revalidate: false });
      router.push("/");
      router.refresh();
    } catch (err) {
      setError(err);
      setBusy(false);
    }
  };

  if (me.user.is_guest) {
    return (
      <Card>
        <CardHeader title="Account" icon={<UserRound />} />
        <div className="flex flex-wrap items-center gap-3 border-t border-line p-4">
          <p className="flex-1 text-[13px] text-ink-3">You’re exploring as a guest. Create an account to keep this workspace and start your own, or log in to an existing one.</p>
          <Button asChild variant="secondary">
            <Link href="/login">Log in</Link>
          </Button>
          <Button asChild variant="primary">
            <Link href="/signup">Create an account</Link>
          </Button>
        </div>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader title="Account" icon={<UserRound />} />
      <div className="flex flex-wrap items-center gap-3 border-t border-line p-4">
        <div className="flex-1 text-[13px]">
          <div className="font-medium text-ink">{me.user.display_name}</div>
          <div className="text-ink-3">{me.user.email}</div>
        </div>
        <Button variant="secondary" onClick={() => leave(() => api("/api/auth/logout", { method: "POST" }))} disabled={busy}>
          <LogOut /> Log out
        </Button>
        <Button variant="danger" onClick={() => setOpen(true)}>
          <Trash2 /> Delete account
        </Button>
      </div>
      <Modal
        open={open}
        onOpenChange={(o) => {
          setOpen(o);
          setPassword("");
          setError(null);
        }}
        title="Delete your account permanently?"
        description="This deletes your account and every workspace you own, with all meetings, transcripts, commitments, tasks and AI output. Enter your password to confirm."
        footer={
          <>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button variant="danger" loading={busy} disabled={!password} onClick={() => leave(() => api("/api/auth/account", { method: "DELETE", json: { password } }))}>
              Delete account
            </Button>
          </>
        }
      >
        <Input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password" aria-label="Password" />
        {error ? <ErrorNote className="mt-2" error={error} /> : null}
      </Modal>
    </Card>
  );
}

function Status({ icon, label, ok, detail }: { icon: React.ReactNode; label: string; ok: boolean | undefined; detail: string }) {
  return (
    <div className="bg-surface p-4">
      <div className="flex items-center gap-2 text-[13px] font-medium">
        <span className="text-ink-3 [&_svg]:size-4">{icon}</span>
        {label}
      </div>
      <div className="mt-2 flex items-center gap-1.5 text-xs">
        {ok === undefined ? (
          <span className="text-ink-4">Checking…</span>
        ) : ok ? (
          <>
            <CheckCircle2 className="size-3.5 text-good" /> <span className="text-good">Connected</span>
          </>
        ) : (
          <>
            <XCircle className="size-3.5 text-ink-4" /> <span className="text-ink-3">Not configured</span>
          </>
        )}
      </div>
      <p className="mt-1 text-[11px] text-ink-4">{detail}</p>
    </div>
  );
}
