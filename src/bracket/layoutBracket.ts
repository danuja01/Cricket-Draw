import type { BracketEdge, BracketGraph, BracketNode, MatchNode, TeamNode } from './buildBracket';

export type PositionedNode = BracketNode & {
  x: number;
  y: number;
  width: number;
  height: number;
};

export type PositionedEdge = BracketEdge & {
  path: string;
};

const TEAM_W = 88;
const TEAM_H = 28;
const MATCH_W = 96;
const MATCH_H = 36;
const CHAMP_W = 88;
const CHAMP_H = 32;
const COL_GAP = 120;
const ROW_GAP = 10;

const MATCH_ROUND_GAP = 4;

export function layoutBracket(graph: BracketGraph): {
  nodes: PositionedNode[];
  edges: PositionedEdge[];
  width: number;
  height: number;
} {
  const teams = graph.nodes.filter((n) => n.kind === 'team') as TeamNode[];
  const matches = graph.nodes.filter((n) => n.kind === 'match') as MatchNode[];
  const champion = graph.nodes.find((n) => n.kind === 'champion');

  const childrenOf = new Map<string, string[]>();
  const parentsOf = new Map<string, string[]>();
  for (const e of graph.edges) {
    childrenOf.set(e.to, [...(childrenOf.get(e.to) ?? []), e.from]);
    parentsOf.set(e.from, [...(parentsOf.get(e.from) ?? []), e.to]);
  }

  const matchById = new Map(matches.map((m) => [m.id, m]));
  const teamById = new Map(teams.map((t) => [t.id, t]));

  const depthOf = new Map<string, number>();

  function maxDepthToSink(id: string, seen = new Set<string>()): number {
    if (seen.has(id)) return 0;
    seen.add(id);
    const outs = parentsOf.get(id) ?? [];
    if (outs.length === 0) return 0;
    return 1 + Math.max(...outs.map((o) => maxDepthToSink(o, seen)));
  }

  for (const n of graph.nodes) {
    depthOf.set(n.id, maxDepthToSink(n.id));
  }

  const maxDepth = Math.max(0, ...depthOf.values());

  const yById = new Map<string, number>();

  const teamOrder = [...teams].sort((a, b) => a.slot - b.slot);
  teamOrder.forEach((t, i) => {
    yById.set(t.id, i * (TEAM_H + ROW_GAP) + TEAM_H / 2);
  });

  function nodeCenterY(id: string): number {
    const kids = childrenOf.get(id);
    if (!kids || kids.length === 0) return yById.get(id) ?? 0;
    const ys = kids.map((k) => nodeCenterY(k));
    const cy = (Math.min(...ys) + Math.max(...ys)) / 2;
    yById.set(id, cy);
    return cy;
  }

  for (const m of matches) nodeCenterY(m.id);
  if (champion) {
    const finalMatches = matches.filter((m) => m.isFinal);
    const final = finalMatches[finalMatches.length - 1] ?? matches[matches.length - 1];
    yById.set('champion', final ? (yById.get(final.id) ?? 0) : 0);
  }

  const positioned: PositionedNode[] = [];

  for (const t of teams) {
    const depth = depthOf.get(t.id) ?? maxDepth;
    const x = (maxDepth - depth) * COL_GAP;
    positioned.push({
      ...t,
      x,
      y: (yById.get(t.id) ?? 0) - TEAM_H / 2,
      width: TEAM_W,
      height: TEAM_H,
    });
  }

  for (const m of matches) {
    const depth = depthOf.get(m.id) ?? 0;
    const x = (maxDepth - depth) * COL_GAP + TEAM_W + MATCH_ROUND_GAP;
    positioned.push({
      ...m,
      x,
      y: (yById.get(m.id) ?? 0) - MATCH_H / 2,
      width: MATCH_W,
      height: MATCH_H,
    });
  }

  if (champion) {
    const x = (maxDepth + 1) * COL_GAP + TEAM_W;
    positioned.push({
      ...champion,
      x,
      y: (yById.get('champion') ?? 0) - CHAMP_H / 2,
      width: CHAMP_W,
      height: CHAMP_H,
    });
  }

  const posMap = new Map(positioned.map((p) => [p.id, p]));

  const edges: PositionedEdge[] = graph.edges.map((e) => {
    const from = posMap.get(e.from);
    const to = posMap.get(e.to);
    if (!from || !to) return { ...e, path: '' };

    const x1 = from.x + from.width;
    const y1 = from.y + from.height / 2;
    const x2 = to.x;
    const y2 = to.y + to.height / 2;
    const midX = x1 + (x2 - x1) * 0.55;

    const path = `M ${x1} ${y1} L ${midX} ${y1} L ${midX} ${y2} L ${x2} ${y2}`;
    return { ...e, path };
  });

  const width =
    Math.max(...positioned.map((p) => p.x + p.width)) + COL_GAP + 40;
  const height =
    Math.max(...positioned.map((p) => p.y + p.height)) + 40;

  void teamById;
  void matchById;

  return { nodes: positioned, edges, width, height };
}