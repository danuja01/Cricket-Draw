import type { BracketEdge, BracketGraph, BracketNode, MatchNode, TeamNode } from './buildBracket';
import { bracketTeamDisplayOrder } from './seededBracket';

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
const PAIR_GAP = 6;

/** Clear horizontal run from team column before the first match column */
const AFTER_TEAM_GAP = 72;
const MIN_H_STUB = 36;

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

  const maxRound =
    matches.length > 0 ? Math.max(...matches.map((m) => m.roundIndex)) : 0;

  const matchColumnX = (roundIndex: number) =>
    TEAM_W + AFTER_TEAM_GAP + roundIndex * COL_GAP;

  const yById = new Map<string, number>();
  const playing = teams.filter((t) => !t.isBye);
  const byes = teams.filter((t) => t.isBye);

  const r0Matches = [...matches]
    .filter((m) => m.roundIndex === 0)
    .sort((a, b) => {
      const kidsA = childrenOf.get(a.id) ?? [];
      const kidsB = childrenOf.get(b.id) ?? [];
      const minA = Math.min(...kidsA.map((id) => parseInt(id.replace('team-', ''), 10) || 999));
      const minB = Math.min(...kidsB.map((id) => parseInt(id.replace('team-', ''), 10) || 999));
      return minA - minB;
    });

  let pairRow = 0;
  for (const m of r0Matches) {
    const kids = (childrenOf.get(m.id) ?? []).filter((id) => id.startsWith('team-'));
    kids.sort((a, b) => parseInt(a.replace('team-', ''), 10) - parseInt(b.replace('team-', ''), 10));
    const blockTop = pairRow * (TEAM_H * 2 + PAIR_GAP + ROW_GAP);
    if (kids.length === 2) {
      yById.set(kids[0], blockTop + TEAM_H / 2);
      yById.set(kids[1], blockTop + TEAM_H + PAIR_GAP + TEAM_H / 2);
      yById.set(m.id, blockTop + TEAM_H + PAIR_GAP / 2 + TEAM_H / 2);
    } else if (kids.length === 1) {
      yById.set(kids[0], blockTop + TEAM_H / 2);
      yById.set(m.id, blockTop + TEAM_H / 2);
    }
    pairRow += 1;
  }

  if (r0Matches.length === 0 && playing.length > 0) {
    const order =
      graph.meta?.layout === 'seeded'
        ? bracketTeamDisplayOrder(graph.meta.teams, graph.meta.capacity).filter((s) =>
            playing.some((t) => t.slot === s),
          )
        : playing.map((t) => t.slot).sort((a, b) => a - b);
    order.forEach((slot, i) => {
      yById.set(`team-${slot}`, i * (TEAM_H + ROW_GAP) + TEAM_H / 2);
    });
  }

  function nodeCenterY(id: string): number {
    if (yById.has(id)) return yById.get(id)!;
    const kids = childrenOf.get(id);
    if (!kids || kids.length === 0) return 0;
    const ys = kids.map((k) => nodeCenterY(k));
    const cy = (Math.min(...ys) + Math.max(...ys)) / 2;
    yById.set(id, cy);
    return cy;
  }

  for (const m of matches) {
    if (m.roundIndex > 0) nodeCenterY(m.id);
  }

  for (const t of byes) {
    const outs = parentsOf.get(t.id) ?? [];
    const entry = outs
      .map((id) => matchById.get(id))
      .filter((m): m is MatchNode => !!m)
      .sort((a, b) => a.roundIndex - b.roundIndex)[0];
    if (entry) {
      const cy = nodeCenterY(entry.id);
      yById.set(t.id, cy);
    }
  }

  if (champion) {
    const finalMatches = matches.filter((m) => m.isFinal);
    const final = finalMatches[finalMatches.length - 1] ?? matches[matches.length - 1];
    yById.set('champion', final ? (yById.get(final.id) ?? 0) : 0);
  }

  const playingColumnX = 0;

  function byeColumnX(roundIndex: number) {
    return matchColumnX(roundIndex) - TEAM_W - AFTER_TEAM_GAP / 2;
  }

  const positioned: PositionedNode[] = [];

  for (const t of playing) {
    positioned.push({
      ...t,
      x: playingColumnX,
      y: (yById.get(t.id) ?? 0) - TEAM_H / 2,
      width: TEAM_W,
      height: TEAM_H,
    });
  }

  for (const t of byes) {
    const outs = parentsOf.get(t.id) ?? [];
    const entry = outs
      .map((id) => matchById.get(id))
      .filter((m): m is MatchNode => !!m)
      .sort((a, b) => a.roundIndex - b.roundIndex)[0];
    const round = entry?.roundIndex ?? 1;
    positioned.push({
      ...t,
      x: byeColumnX(round),
      y: (yById.get(t.id) ?? 0) - TEAM_H / 2,
      width: TEAM_W,
      height: TEAM_H,
    });
  }

  for (const m of matches) {
    positioned.push({
      ...m,
      x: matchColumnX(m.roundIndex),
      y: (yById.get(m.id) ?? 0) - MATCH_H / 2,
      width: MATCH_W,
      height: MATCH_H,
    });
  }

  if (champion) {
    positioned.push({
      ...champion,
      x: matchColumnX(maxRound) + MATCH_W + AFTER_TEAM_GAP,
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
    const span = x2 - x1;
    const midX =
      span <= AFTER_TEAM_GAP + 20
        ? x1 + Math.max(MIN_H_STUB, span * 0.42)
        : x1 + Math.max(MIN_H_STUB, span * 0.5);

    const path = `M ${x1} ${y1} L ${midX} ${y1} L ${midX} ${y2} L ${x2} ${y2}`;
    return { ...e, path };
  });

  const width = Math.max(...positioned.map((p) => p.x + p.width)) + COL_GAP + 40;
  const height = Math.max(...positioned.map((p) => p.y + p.height)) + 40;

  void matchById;

  return { nodes: positioned, edges, width, height };
}