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
const COL_GAP = 150;
const PAIR_GAP = 6;
const BLOCK_GAP = 16;

const AFTER_TEAM_GAP = 72;
const MIN_H_STUB = 24;

/**
 * Tree layout: teams are stacked in bracket order (depth-first from the final),
 * every match is centred on its two feeders. First-round teams sit in the left
 * column; a bye team sits just before the round-2 match it enters.
 */
export function layoutBracket(graph: BracketGraph): {
  nodes: PositionedNode[];
  edges: PositionedEdge[];
  width: number;
  height: number;
} {
  const teams = graph.nodes.filter((n) => n.kind === 'team') as TeamNode[];
  const matches = graph.nodes.filter((n) => n.kind === 'match') as MatchNode[];
  const champion = graph.nodes.find((n) => n.kind === 'champion');

  const teamById = new Map(teams.map((t) => [t.id, t]));
  const matchById = new Map(matches.map((m) => [m.id, m]));

  const childrenOf = new Map<string, string[]>();
  const parentOf = new Map<string, string>();
  for (const e of graph.edges) {
    childrenOf.set(e.to, [...(childrenOf.get(e.to) ?? []), e.from]);
    parentOf.set(e.from, e.to);
  }

  const maxRound = matches.length > 0 ? Math.max(...matches.map((m) => m.roundIndex)) : 0;
  const matchColumnX = (roundIndex: number) => TEAM_W + AFTER_TEAM_GAP + roundIndex * COL_GAP;

  const finalMatch = matches.find((m) => m.isFinal) ?? matches[matches.length - 1];

  const leaves: string[] = [];
  const collectLeaves = (id: string) => {
    const kids = childrenOf.get(id) ?? [];
    if (kids.length === 0) {
      leaves.push(id);
      return;
    }
    for (const k of kids) collectLeaves(k);
  };
  if (finalMatch) collectLeaves(finalMatch.id);

  const yById = new Map<string, number>();
  let cursor = 0;
  leaves.forEach((id, i) => {
    if (i > 0) {
      const sameFirstRoundMatch =
        parentOf.get(id) === parentOf.get(leaves[i - 1]) &&
        matchById.get(parentOf.get(id) ?? '')?.roundIndex === 0;
      cursor += sameFirstRoundMatch ? PAIR_GAP : BLOCK_GAP;
    }
    yById.set(id, cursor + TEAM_H / 2);
    cursor += TEAM_H;
  });

  const centerY = (id: string): number => {
    const known = yById.get(id);
    if (known !== undefined) return known;
    const ys = (childrenOf.get(id) ?? []).map(centerY);
    const cy = ys.length ? (Math.min(...ys) + Math.max(...ys)) / 2 : 0;
    yById.set(id, cy);
    return cy;
  };
  for (const m of matches) centerY(m.id);
  if (champion && finalMatch) yById.set(champion.id, centerY(finalMatch.id));

  const positioned: PositionedNode[] = [];

  for (const t of teams) {
    const target = matchById.get(parentOf.get(t.id) ?? '');
    const x =
      t.isBye && target && target.roundIndex > 0
        ? matchColumnX(target.roundIndex - 1) + MATCH_W - TEAM_W
        : 0;
    positioned.push({
      ...t,
      x,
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
      y: (yById.get(champion.id) ?? 0) - CHAMP_H / 2,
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
    const midX = x1 + Math.min(Math.max(MIN_H_STUB, span * 0.5), span - 12);

    const path = `M ${x1} ${y1} L ${midX} ${y1} L ${midX} ${y2} L ${x2} ${y2}`;
    return { ...e, path };
  });

  void teamById;

  const width = Math.max(...positioned.map((p) => p.x + p.width)) + 40;
  const height = Math.max(...positioned.map((p) => p.y + p.height)) + 40;

  return { nodes: positioned, edges, width, height };
}