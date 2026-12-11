"use client";
import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Background, Controls, Handle, MarkerType, MiniMap, Position, ReactFlow, useEdgesState, useNodesState, type Edge, type Node, type NodeProps } from "@xyflow/react";
import dagre from "@dagrejs/dagre";
import { CalendarDays, CheckSquare, Gavel, Handshake, Network, User } from "lucide-react";
import { Card, EmptyState, ErrorNote, PageHeader, Select, Skeleton } from "@/components/ui";
import { useInspector } from "@/components/inspector";
import { useApi } from "@/lib/client";
import { cn, formatDate, initials } from "@/lib/utils";
import type { GraphEdge, GraphNode, Project } from "@/lib/types";

type NodeData = GraphNode & { dim: boolean; focus: boolean };
type FlowNode = Node<NodeData>;

const SIZE: Record<GraphNode["kind"], { w: number; h: number }> = {
  meeting: { w: 210, h: 58 },
  decision: { w: 220, h: 58 },
  commitment: { w: 240, h: 66 },
  person: { w: 150, h: 40 },
  task: { w: 200, h: 44 },
  project: { w: 160, h: 40 },
};

const STATUS_STYLE: Record<string, string> = {
  overdue: "bg-bad-soft text-bad",
  in_progress: "bg-info-soft text-info",
  open: "bg-surface-2 text-ink-3",
  fulfilled: "bg-good-soft text-good",
  abandoned: "bg-surface-2 text-ink-4",
  blocked: "bg-warn-soft text-warn",
  completed: "bg-good-soft text-good",
  not_started: "bg-surface-2 text-ink-3",
  superseded: "bg-surface-2 text-ink-4",
  revisited: "bg-warn-soft text-warn",
  reversed: "bg-surface-2 text-ink-4",
};

const statusLabel = (s?: string) => (s ? s.replace(/_/g, " ") : "");

function Shell({ data, children, className }: { data: NodeData; children: React.ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        "relative rounded-lg border bg-surface text-left shadow-card transition-opacity duration-150",
        data.focus ? "border-ink ring-2 ring-accent" : "border-line",
        data.dim && "opacity-25",
        className,
      )}
      style={{ width: SIZE[data.kind].w, minHeight: SIZE[data.kind].h }}
    >
      <Handle type="target" position={Position.Left} className="!size-1.5 !border-0 !bg-line-strong" />
      {children}
      <Handle type="source" position={Position.Right} className="!size-1.5 !border-0 !bg-line-strong" />
    </div>
  );
}

function MeetingNode({ data }: NodeProps<FlowNode>) {
  return (
    <Shell data={data} className="bg-ink text-bg">
      <div className="px-3 py-2">
        <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wide opacity-60">
          <CalendarDays className="size-3" /> {data.date ? formatDate(data.date) : "Meeting"}
        </div>
        <div className="mt-0.5 line-clamp-2 text-[12.5px] font-semibold leading-snug">{data.label}</div>
      </div>
    </Shell>
  );
}

function DecisionNode({ data }: NodeProps<FlowNode>) {
  const inactive = data.status === "superseded" || data.status === "reversed";
  return (
    <Shell data={data}>
      <div className="flex gap-2 px-3 py-2">
        <Gavel className="mt-0.5 size-3.5 shrink-0 text-ink-3" />
        <div className="min-w-0">
          <div className={cn("line-clamp-2 text-[12px] font-medium leading-snug", inactive && "text-ink-4 line-through")}>{data.label}</div>
          {data.status && data.status !== "active" && <div className="mt-0.5 text-[10px] capitalize text-warn">{data.status}</div>}
        </div>
      </div>
    </Shell>
  );
}

function CommitmentNode({ data }: NodeProps<FlowNode>) {
  return (
    <Shell data={data} className={cn(data.status === "overdue" && "border-bad/50")}>
      <div className="h-1 rounded-t-lg bg-accent" />
      <div className="flex gap-2 px-3 py-2">
        <Handshake className="mt-0.5 size-3.5 shrink-0 text-ink-3" />
        <div className="min-w-0 flex-1">
          <div className="line-clamp-2 text-[12px] font-medium leading-snug">{data.label}</div>
          <div className="mt-1 flex items-center gap-1.5 text-[10px]">
            <span className={cn("rounded px-1 py-px font-medium capitalize", STATUS_STYLE[data.status ?? "open"])}>{statusLabel(data.status)}</span>
            {data.date && <span className="text-ink-4">due {formatDate(data.date)}</span>}
          </div>
        </div>
      </div>
    </Shell>
  );
}

function PersonNode({ data }: NodeProps<FlowNode>) {
  return (
    <Shell data={data} className="rounded-full">
      <div className="flex items-center gap-2 px-1.5 py-1.5">
        <span className="flex size-7 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold text-white" style={{ background: data.color ?? "#71717a" }}>
          {initials(data.label)}
        </span>
        <span className="truncate pr-2 text-[12px] font-medium">{data.label}</span>
      </div>
    </Shell>
  );
}

function TaskNode({ data }: NodeProps<FlowNode>) {
  return (
    <Shell data={data} className="border-dashed">
      <div className="flex items-start gap-2 px-3 py-2">
        <CheckSquare className="mt-0.5 size-3.5 shrink-0 text-ink-4" />
        <div className="min-w-0">
          <div className={cn("line-clamp-1 text-[11.5px] leading-snug", data.status === "completed" && "text-ink-4 line-through")}>{data.label}</div>
          <span className={cn("mt-0.5 inline-block rounded px-1 py-px text-[10px] capitalize", STATUS_STYLE[data.status ?? "not_started"])}>{statusLabel(data.status)}</span>
        </div>
      </div>
    </Shell>
  );
}

const nodeTypes = { meeting: MeetingNode, decision: DecisionNode, commitment: CommitmentNode, person: PersonNode, task: TaskNode };

function layout(nodes: GraphNode[], edges: GraphEdge[]) {
  const g = new dagre.graphlib.Graph();
  g.setGraph({ rankdir: "LR", nodesep: 18, ranksep: 90, marginx: 20, marginy: 20 });
  g.setDefaultEdgeLabel(() => ({}));
  for (const n of nodes) g.setNode(n.id, { width: SIZE[n.kind].w, height: SIZE[n.kind].h });
  // Follow-up edges point back to later meetings; leave them out of ranking so the flow reads left → right.
  for (const e of edges) if (e.kind !== "follow_up") g.setEdge(e.source, e.target);
  dagre.layout(g);
  return nodes.map((n) => {
    const p = g.node(n.id);
    return { id: n.id, x: p.x - SIZE[n.kind].w / 2, y: p.y - SIZE[n.kind].h / 2 };
  });
}

export default function GraphPage() {
  return (
    <React.Suspense>
      <Graph />
    </React.Suspense>
  );
}

function Graph() {
  const params = useSearchParams();
  const router = useRouter();
  const inspector = useInspector();
  const [project, setProject] = React.useState(params.get("project") ?? "");
  const [showDone, setShowDone] = React.useState(false);
  const qs = new URLSearchParams();
  if (project) qs.set("project", project);
  if (showDone) qs.set("done", "1");
  const { data, error, mutate } = useApi<{ nodes: GraphNode[]; edges: GraphEdge[] }>(`/api/graph${qs.size ? `?${qs}` : ""}`);
  const { data: dir } = useApi<{ projects: Project[] }>("/api/people");
  const [hover, setHover] = React.useState<string | null>(null);

  const [nodes, setNodes, onNodesChange] = useNodesState<FlowNode>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([]);

  React.useEffect(() => {
    if (!data) return;
    const pos = new Map(layout(data.nodes, data.edges).map((p) => [p.id, p]));
    setNodes(
      data.nodes.map((n) => ({
        id: n.id,
        type: n.kind,
        position: { x: pos.get(n.id)!.x, y: pos.get(n.id)!.y },
        data: { ...n, dim: false, focus: false },
      })),
    );
  }, [data, setNodes]);

  const neighbours = React.useMemo(() => {
    if (!hover || !data) return null;
    const set = new Set([hover]);
    for (const e of data.edges) {
      if (e.source === hover) set.add(e.target);
      if (e.target === hover) set.add(e.source);
    }
    return set;
  }, [hover, data]);

  React.useEffect(() => {
    setNodes((ns) => ns.map((n) => ({ ...n, data: { ...n.data, dim: Boolean(neighbours && !neighbours.has(n.id)), focus: n.id === hover } })));
  }, [neighbours, hover, setNodes]);

  React.useEffect(() => {
    if (!data) return;
    setEdges(
      data.edges.map((e) => {
        const active = hover ? e.source === hover || e.target === hover : false;
        const follow = e.kind === "follow_up";
        const stroke = e.emphasis ? "var(--bad)" : follow ? "var(--accent-line)" : "var(--border-strong)";
        return {
          id: e.id,
          source: e.source,
          target: e.target,
          label: active || (e.emphasis && !hover) ? e.label : undefined,
          type: follow ? "default" : "smoothstep",
          animated: follow && (active || e.emphasis),
          style: { stroke, strokeWidth: active ? 2 : 1.25, strokeDasharray: follow ? "5 4" : undefined, opacity: hover && !active ? 0.15 : 1 },
          markerEnd: { type: MarkerType.ArrowClosed, width: 14, height: 14, color: stroke },
          labelStyle: { fontSize: 10, fill: "var(--ink-2)" },
          labelBgStyle: { fill: "var(--surface)" },
          labelBgPadding: [4, 2] as [number, number],
          zIndex: active ? 10 : 0,
        };
      }),
    );
  }, [data, hover, setEdges]);

  const onNodeClick = (_: React.MouseEvent, node: FlowNode) => {
    const n = node.data;
    if (n.kind === "meeting") router.push(`/app/meetings/${n.entityId}`);
    else if (n.kind === "person") router.push(`/app/commitments?owner=${n.entityId}`);
    else if (n.kind === "commitment" || n.kind === "decision" || n.kind === "task") inspector.open(n.kind, n.entityId);
  };

  const counts = React.useMemo(() => {
    const c: Record<string, number> = {};
    for (const n of data?.nodes ?? []) c[n.kind] = (c[n.kind] ?? 0) + 1;
    return c;
  }, [data]);

  return (
    <div className="flex h-[calc(100dvh-7.5rem)] min-h-[560px] flex-col animate-fade-in">
      <PageHeader
        title="Commitment Graph"
        description="How meetings, decisions, promises, owners and tasks connect. Built from relationships stored in Netlify Database. Hover to trace a thread; click to open."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Select value={project} onChange={(e) => setProject(e.target.value)} className="w-auto min-w-[180px]" aria-label="Project">
              <option value="">All projects</option>
              {dir?.projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </Select>
            <label className="flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-line bg-surface px-3 text-[13px]">
              <input type="checkbox" checked={showDone} onChange={(e) => setShowDone(e.target.checked)} className="accent-[var(--accent)]" />
              Show all fulfilled
            </label>
          </div>
        }
      />
      {error ? <ErrorNote error={error} onRetry={() => mutate()} /> : null}
      <Card className="relative min-h-0 flex-1 overflow-hidden">
        {!data ? (
          <Skeleton className="h-full w-full rounded-none" />
        ) : data.nodes.length === 0 ? (
          <EmptyState icon={<Network />} title="Nothing to graph yet" description="The graph fills in as meetings produce decisions and commitments." className="h-full" />
        ) : (
          <ReactFlow
            nodes={nodes}
            edges={edges}
            nodeTypes={nodeTypes}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onNodeClick={onNodeClick}
            onNodeMouseEnter={(_, n) => setHover(n.id)}
            onNodeMouseLeave={() => setHover(null)}
            nodesConnectable={false}
            fitView
            fitViewOptions={{ padding: 0.12 }}
            minZoom={0.2}
            maxZoom={1.75}
            proOptions={{ hideAttribution: true }}
          >
            <Background gap={22} size={1} color="var(--grid)" />
            <Controls showInteractive={false} position="bottom-right" />
            <MiniMap
              pannable
              zoomable
              position="bottom-left"
              className="!hidden md:!block"
              nodeColor={(n) => ((n.data as NodeData).kind === "meeting" ? "var(--ink)" : (n.data as NodeData).kind === "commitment" ? "var(--accent)" : "var(--border-strong)")}
              maskColor="color-mix(in oklab, var(--bg) 70%, transparent)"
            />
          </ReactFlow>
        )}
        {data && data.nodes.length > 0 && (
          <div className="pointer-events-none absolute left-3 top-3 rounded-lg border border-line bg-surface/95 p-2.5 text-[11px] shadow-card backdrop-blur">
            <div className="grid gap-1.5">
              <LegendItem swatch={<span className="size-3 rounded-sm bg-ink" />} label="Meeting" count={counts.meeting} />
              <LegendItem swatch={<Gavel className="size-3 text-ink-3" />} label="Decision" count={counts.decision} />
              <LegendItem swatch={<span className="h-1 w-3 rounded-full bg-accent" />} label="Commitment" count={counts.commitment} />
              <LegendItem swatch={<User className="size-3 text-ink-3" />} label="Owner" count={counts.person} />
              <LegendItem swatch={<CheckSquare className="size-3 text-ink-4" />} label="Task" count={counts.task} />
              <div className="mt-1 border-t border-line pt-1.5 text-ink-3">
                <div className="flex items-center gap-2">
                  <svg width="18" height="6"><line x1="0" y1="3" x2="18" y2="3" stroke="var(--accent-line)" strokeWidth="1.5" strokeDasharray="4 3" /></svg>
                  Follow-up in a later meeting
                </div>
                <div className="mt-1 flex items-center gap-2">
                  <svg width="18" height="6"><line x1="0" y1="3" x2="18" y2="3" stroke="var(--bad)" strokeWidth="1.5" strokeDasharray="4 3" /></svg>
                  Deadline moved / blocked
                </div>
              </div>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}

function LegendItem({ swatch, label, count }: { swatch: React.ReactNode; label: string; count?: number }) {
  return (
    <div className="flex items-center gap-2">
      <span className="flex w-3 justify-center">{swatch}</span>
      <span className="flex-1 text-ink-2">{label}</span>
      <span className="tabular-nums text-ink-4">{count ?? 0}</span>
    </div>
  );
}
