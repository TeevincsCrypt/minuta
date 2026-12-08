// Types shared between server (API responses) and client components.

export type CommitmentStatus = "open" | "in_progress" | "fulfilled" | "abandoned";
export type EffectiveCommitmentStatus = CommitmentStatus | "overdue";
export type TaskStatus = "not_started" | "in_progress" | "completed" | "blocked";
export type TaskPriority = "low" | "medium" | "high" | "urgent";

export type PersonRef = { id: string; name: string; color: string; title?: string | null };
export type ProjectRef = { id: string; name: string; color: string };

export type Person = PersonRef & { email: string | null; title: string | null; meeting_count?: number; open_commitments?: number };
export type Project = ProjectRef & { description: string | null; status: string; meeting_count?: number; open_commitments?: number };

export type MeetingListItem = {
  id: string;
  title: string;
  meeting_type: string;
  occurred_at: string;
  duration_minutes: number | null;
  source: "transcript" | "audio" | "sample";
  summary: string | null;
  analysis_status: "pending" | "analyzed" | "failed";
  is_sample: boolean;
  project: ProjectRef | null;
  participants: PersonRef[];
  decision_count: number;
  commitment_count: number;
  task_count: number;
};

export type Mention = {
  id: string;
  kind: "origin" | "follow_up" | "repeated" | "progress" | "deadline_changed" | "fulfilled" | "blocked";
  statement: string | null;
  previous_due_date: string | null;
  new_due_date: string | null;
  meeting: { id: string; title: string; occurred_at: string };
};

export type Commitment = {
  id: string;
  original_statement: string;
  normalized: string;
  due_date: string | null;
  due_text: string | null;
  status: CommitmentStatus;
  effective_status: EffectiveCommitmentStatus;
  completion_evidence: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
  owner: PersonRef | null;
  project: ProjectRef | null;
  meeting: { id: string; title: string; occurred_at: string };
  decision: { id: string; title: string } | null;
  previous: { id: string; normalized: string; effective_status: EffectiveCommitmentStatus } | null;
  mention_count: number;
  deadline_changes: number;
  missed_deadlines: number;
  task_count: number;
  mentions?: Mention[];
  related?: { id: string; normalized: string; effective_status: EffectiveCommitmentStatus; relation: string }[];
  tasks?: Task[];
};

export type Decision = {
  id: string;
  title: string;
  explanation: string | null;
  status: "active" | "revisited" | "superseded" | "reversed";
  decided_on: string;
  meeting: { id: string; title: string; occurred_at: string };
  project: ProjectRef | null;
  people: PersonRef[];
  commitment_count: number;
};

export type Task = {
  id: string;
  title: string;
  description: string | null;
  due_date: string | null;
  priority: TaskPriority;
  status: TaskStatus;
  is_overdue: boolean;
  completed_at: string | null;
  created_at: string;
  owner: PersonRef | null;
  project: ProjectRef | null;
  meeting: { id: string; title: string } | null;
  commitment: { id: string; normalized: string } | null;
};

export type MeetingDetail = MeetingListItem & {
  topics: { title: string; detail: string }[];
  unresolved_questions: string[];
  ai_model: string | null;
  transcript: { content: string; word_count: number; audio_filename: string | null } | null;
  decisions: Decision[];
  commitments: Commitment[];
  tasks: Task[];
  follow_ups: { commitment: Commitment; mention: Mention }[];
  draft_analysis: MeetingAnalysisDraft | null;
};

export type ActivityItem = {
  id: string;
  actor: "user" | "ai" | "system";
  action: string;
  entity_type: string;
  entity_id: string | null;
  summary: string;
  created_at: string;
};

export type SignalRef = { type: "meeting" | "commitment" | "decision" | "project" | "task" | "person"; id: string; label: string };
export type Signal = {
  kind: "repeated_discussion" | "missed_deadline" | "overdue" | "repeated_promise" | "unresolved_responsibility" | "blocked" | "recurring_question";
  severity: "high" | "medium" | "low";
  title: string;
  detail: string;
  refs: SignalRef[];
};

export type DailyBriefing = {
  greeting: string;
  briefing: string;
  focus: { title: string; detail: string; refs: SignalRef[] }[];
  generated_at: string;
  model: string;
};

export type DashboardData = {
  workspace: { id: string; name: string; is_demo: boolean };
  stats: {
    meetings: number;
    decisions: number;
    active_commitments: number;
    fulfilled_commitments: number;
    overdue_commitments: number;
    due_soon: number;
    follow_through_score: number | null;
    missed_deadlines: number;
    open_tasks: number;
  };
  upcoming: Commitment[];
  overdue: Commitment[];
  recent_meetings: MeetingListItem[];
  activity: ActivityItem[];
  signals: Signal[];
  briefing: DailyBriefing | null;
  ai_available: boolean;
};

// The structured result of AI meeting analysis (validated server-side), reviewed by the user before saving.
export type AnalysisDecision = { title: string; explanation: string; people: string[]; project: string | null; quote: string | null };
export type AnalysisCommitment = {
  original_statement: string;
  normalized: string;
  owner: string | null;
  due_date: string | null;
  due_text: string | null;
  project: string | null;
  decision_index: number | null;
  related_commitment_ref: string | null;
};
export type AnalysisActionItem = {
  title: string;
  description: string | null;
  owner: string | null;
  due_date: string | null;
  priority: TaskPriority;
  commitment_index: number | null;
};
export type AnalysisUpdate = {
  commitment_ref: string;
  kind: "fulfilled" | "progress" | "repeated" | "deadline_changed" | "blocked" | "follow_up";
  evidence: string;
  new_due_date: string | null;
};
export type MeetingAnalysisDraft = {
  summary: string;
  meeting_type: string;
  project: string | null;
  participants: string[];
  topics: { title: string; detail: string }[];
  decisions: AnalysisDecision[];
  commitments: AnalysisCommitment[];
  action_items: AnalysisActionItem[];
  unresolved_questions: string[];
  commitment_updates: AnalysisUpdate[];
  // Server-filled: mapping of refs (C1..) to existing commitments shown to the model.
  refs: Record<string, { id: string; normalized: string; owner: string | null; due_date: string | null }>;
  model: string;
  generated_at: string;
};

export type Source = {
  ref: string;
  type: "meeting" | "decision" | "commitment" | "transcript" | "task";
  id: string;
  title: string;
  meeting_id: string | null;
  meeting_title: string | null;
  date: string | null;
  snippet?: string;
};

export type AssistantMessage = { id: string; role: "user" | "assistant"; content: string; sources: Source[]; created_at: string };

export type GraphNodeKind = "meeting" | "decision" | "commitment" | "person" | "task" | "project";
export type GraphNode = {
  id: string;
  kind: GraphNodeKind;
  label: string;
  sublabel?: string;
  status?: string;
  color?: string;
  date?: string | null;
  entityId: string;
};
export type GraphEdge = { id: string; source: string; target: string; label?: string; kind: string; emphasis?: boolean };
