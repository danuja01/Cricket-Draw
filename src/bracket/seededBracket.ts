import type { BracketEdge, BracketGraph, BracketNode, MatchNode } from './buildBracket';

function seedOrderRecursive(bracketSize: number): number[] {
  if (bracketSize === 2) return [1, 2];
  const half = seedOrderRecursive(bracketSize / 2);
  const result: number[] = [];
  for (const s of half) {
    result.push(s);
    result.push(bracketSize + 1 - s);
  }
  return result;
}

/** Classic bracket seed line order (1 v 16, 8 v 9, …). */
export function generateSeedOrder(bracketSize: 8 | 16): number[] {
  return seedOrderRecursive(bracketSize);
}

/** Opponent seed in round 1 (standard chalk layout). */
export function round1Opponent(seed: number, bracketSize: number): number {
  return bracketSize + 1 - seed;
}

/** Seeds that skip round 1 because the opponent line is empty. */
export function firstRoundByeSeeds(teams: number, capacity: 8 | 16): number[] {
  const byes: number[] = [];
  for (let s = 1; s <= teams; s++) {
    if (round1Opponent(s, capacity) > teams) byes.push(s);
  }
  return byes;
}

/** Vertical stack order used on print brackets (seed order, only 1..N). */
export function bracketTeamDisplayOrder(teams: number, capacity: 8 | 16): number[] {
  return generateSeedOrder(capacity).filter((s) => s <= teams);
}

/**
 * Teams are numbered by registration order, top to bottom of the chart.
 * Maps each bracket seed position to that team number.
 */
export function teamNumberBySeed(teams: number, capacity: 8 | 16): Map<number, number> {
  return new Map(bracketTeamDisplayOrder(teams, capacity).map((seed, i) => [seed, i + 1]));
}

/** Team numbers (registration order) that skip round 1. */
export function byeTeamNumbers(teams: number, capacity: 8 | 16): number[] {
  const numberOf = teamNumberBySeed(teams, capacity);
  return firstRoundByeSeeds(teams, capacity)
    .map((seed) => numberOf.get(seed)!)
    .sort((a, b) => a - b);
}

type Feeder = string;

function buildKnockoutTree(
  teams: number,
  capacity: 8 | 16,
): { nodes: BracketNode[]; edges: BracketEdge[] } {
  const nodes: BracketNode[] = [];
  const edges: BracketEdge[] = [];
  const order = generateSeedOrder(capacity);
  const pairCount = capacity / 2;
  // With no real first-round match the chart would collapse to a smaller bracket,
  // so draw every line and pair each team with an empty BYE line instead.
  const showEmptyLines = teams <= pairCount;
  const byeSet = new Set(showEmptyLines ? [] : firstRoundByeSeeds(teams, capacity));

  const numberOf = teamNumberBySeed(teams, capacity);
  for (let s = 1; s <= teams; s++) {
    const teamNumber = numberOf.get(s)!;
    nodes.push({
      id: `team-${s}`,
      kind: 'team',
      label: `Team ${teamNumber}`,
      slot: teamNumber,
      isBye: byeSet.has(s),
    });
  }

  let matchSeq = 0;
  const link = (from: string, to: string) => edges.push({ from, to });

  const addMatch = (roundIndex: number): MatchNode => {
    matchSeq += 1;
    const m: MatchNode = {
      id: `match-${matchSeq}`,
      kind: 'match',
      label: `Match ${matchSeq}`,
      roundIndex,
    };
    nodes.push(m);
    return m;
  };

  const feeders: (Feeder[] | null)[] = [];

  for (let p = 0; p < pairCount; p++) {
    const seedA = order[p * 2];
    const seedB = order[p * 2 + 1];
    const inA = seedA <= teams;
    const inB = seedB <= teams;

    if (!inA && !inB) {
      feeders.push(null);
      continue;
    }

    if (inA && inB) {
      const m = addMatch(0);
      link(`team-${seedA}`, m.id);
      link(`team-${seedB}`, m.id);
      feeders.push([m.id]);
      continue;
    }

    const only = inA ? seedA : seedB;
    if (showEmptyLines) {
      const empty = inA ? seedB : seedA;
      nodes.push({
        id: `empty-${empty}`,
        kind: 'team',
        label: 'BYE',
        slot: empty,
        isBye: true,
        isEmpty: true,
      });
      const m = addMatch(0);
      m.isWalkover = true;
      link(inA ? `team-${seedA}` : `empty-${seedA}`, m.id);
      link(inB ? `team-${seedB}` : `empty-${seedB}`, m.id);
      feeders.push([m.id]);
      continue;
    }
    feeders.push([`team-${only}`]);
  }

  const combineFeeders = (
    left: Feeder[] | null,
    right: Feeder[] | null,
    roundIndex: number,
  ): Feeder[] => {
    const all = [...(left ?? []), ...(right ?? [])];
    if (all.length === 0) return [];
    if (all.length === 1) return all;
    const m = addMatch(roundIndex);
    for (const f of all) link(f, m.id);
    return [m.id];
  };

  const qf: Feeder[][] = [];
  for (let i = 0; i < feeders.length; i += 2) {
    qf.push(combineFeeders(feeders[i], feeders[i + 1], 1));
  }

  let rounds: Feeder[][] = qf;
  let round = 2;
  while (rounds.length > 1) {
    const next: Feeder[][] = [];
    for (let i = 0; i < rounds.length; i += 2) {
      next.push(
        combineFeeders(
          rounds[i]?.length ? rounds[i] : null,
          rounds[i + 1]?.length ? rounds[i + 1] : null,
          round,
        ),
      );
    }
    rounds = next;
    round += 1;
  }

  const finalFeeders = rounds[0] ?? [];
  const finalMatch = nodes.filter((n) => n.kind === 'match').pop() as MatchNode | undefined;
  if (finalMatch) {
    finalMatch.isFinal = true;
  }

  nodes.push({ id: 'champion', kind: 'champion', label: 'Champion' });
  if (finalFeeders[0]) link(finalFeeders[0], 'champion');

  const matches = nodes.filter((n) => n.kind === 'match') as MatchNode[];
  let num = 1;
  for (const m of matches) {
    if (m.isWalkover) {
      m.label = 'Bye';
      continue;
    }
    m.label = m.isFinal ? `Match ${num} FINAL` : `Match ${num}`;
    num += 1;
  }

  return { nodes, edges };
}

export function buildSeededBracket(teams: number, capacity: 8 | 16): BracketGraph {
  const { nodes, edges } = buildKnockoutTree(teams, capacity);
  return {
    nodes,
    edges,
    meta: { teams, capacity, layout: 'seeded' as const },
  };
}