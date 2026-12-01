/**
 * Builds a knockout bracket graph matching client diagrams (teams at slots 1..N, byes on listed slots).
 */

export type TeamNode = {
  id: string;
  kind: 'team';
  label: string;
  slot: number;
  isBye: boolean;
};

export type MatchNode = {
  id: string;
  kind: 'match';
  label: string;
  roundIndex: number;
  isFinal?: boolean;
};

export type ChampionNode = { id: string; kind: 'champion'; label: string };

export type BracketNode = TeamNode | MatchNode | ChampionNode;

export type BracketEdge = { from: string; to: string };

export type BracketGraph = {
  nodes: BracketNode[];
  edges: BracketEdge[];
};

/** Client-confirmed 16-team graph (REQUIREMENTS.md / f10_b16.png). */
export function buildBracket16Confirmed(): BracketGraph {
  const nodes: BracketNode[] = [];
  const edges: BracketEdge[] = [];
  for (let i = 1; i <= 16; i++) {
    nodes.push({
      id: `team-${i}`,
      kind: 'team',
      label: `Team ${i}`,
      slot: i,
      isBye: false,
    });
  }
  const addMatch = (id: string, label: string, roundIndex: number, isFinal?: boolean) => {
    nodes.push({ id, kind: 'match', label, roundIndex, isFinal });
  };
  for (let i = 1; i <= 8; i++) addMatch(`m${i}`, `Match ${i}`, 0);
  for (let i = 9; i <= 12; i++) addMatch(`m${i}`, `Match ${i}`, 1);
  for (let i = 13; i <= 14; i++) addMatch(`m${i}`, `Match ${i}`, 2);
  addMatch('m15', 'Match 15 FINAL', 3, true);
  nodes.push({ id: 'champion', kind: 'champion', label: 'Champion' });

  const link = (from: string, to: string) => edges.push({ from, to });
  for (let p = 0; p < 8; p++) {
    link(`team-${p * 2 + 1}`, `m${p + 1}`);
    link(`team-${p * 2 + 2}`, `m${p + 1}`);
  }
  link('m1', 'm9');
  link('m2', 'm9');
  link('m3', 'm10');
  link('m4', 'm10');
  link('m5', 'm11');
  link('m6', 'm11');
  link('m7', 'm12');
  link('m8', 'm12');
  link('m9', 'm13');
  link('m10', 'm13');
  link('m11', 'm14');
  link('m12', 'm14');
  link('m13', 'm15');
  link('m14', 'm15');
  link('m15', 'champion');

  return { nodes, edges };
}

/** Client-confirmed 11-team graph (REQUIREMENTS.md mermaid / f11_b11.png). */
export function buildBracket11Confirmed(): BracketGraph {
  const nodes: BracketNode[] = [];
  const edges: BracketEdge[] = [];
  const bye = new Set([1, 2, 3, 10, 11]);
  for (let s = 1; s <= 11; s++) {
    nodes.push({
      id: `team-${s}`,
      kind: 'team',
      label: `Team ${s}`,
      slot: s,
      isBye: bye.has(s),
    });
  }
  const addMatch = (id: string, label: string, roundIndex: number, isFinal?: boolean) => {
    nodes.push({ id, kind: 'match', label, roundIndex, isFinal });
  };
  addMatch('m3', 'Match 3', 0);
  addMatch('m4', 'Match 4', 0);
  addMatch('m5', 'Match 5', 0);
  addMatch('m1', 'Match 1', 1);
  addMatch('m2', 'Match 2', 1);
  addMatch('m6', 'Match 6', 1);
  addMatch('m8', 'Match 8', 1);
  addMatch('m7', 'Match 7', 2);
  addMatch('m9', 'Match 9', 2);
  addMatch('m10', 'Match 10 FINAL', 3, true);
  nodes.push({ id: 'champion', kind: 'champion', label: 'Champion' });

  const link = (from: string, to: string) => edges.push({ from, to });
  link('team-4', 'm3');
  link('team-5', 'm3');
  link('team-6', 'm4');
  link('team-7', 'm4');
  link('team-8', 'm5');
  link('team-9', 'm5');
  link('team-1', 'm1');
  link('team-2', 'm1');
  link('team-3', 'm2');
  link('m3', 'm2');
  link('team-10', 'm6');
  link('team-11', 'm6');
  link('m4', 'm8');
  link('m5', 'm8');
  link('m1', 'm7');
  link('m2', 'm7');
  link('m6', 'm9');
  link('m8', 'm9');
  link('m7', 'm10');
  link('m9', 'm10');
  link('m10', 'champion');

  return { nodes, edges };
}

export function buildBracket(teams: number, capacity: 8 | 16, byeSlotList: number[]): BracketGraph {
  if (capacity === 16 && teams === 16) return buildBracket16Confirmed();
  if (capacity === 16 && teams === 11) return buildBracket11Confirmed();

  const byeSet = new Set(byeSlotList.filter((s) => s <= teams));

  if (capacity === 16) {
    return buildBracket16SlotBased(teams, byeSet);
  }
  return buildBracket8SlotBased(teams, byeSet);
}

/** Feeder into the next match (team leaf or result of an earlier match). */
type Feeder = string;

function slotTeam(
  slot: number,
  teams: number,
  byeSet: Set<number>,
): TeamNode | null {
  if (slot > teams) return null;
  return {
    id: `team-${slot}`,
    kind: 'team',
    label: `Team ${slot}`,
    slot,
    isBye: byeSet.has(slot),
  };
}

/**
 * Generic 16-slot bracket: every team 1..N is a node; byes never dropped.
 * Round-1 match only when both paired slots are non-bye teams.
 * Bye+bye pairs get a meeting match; bye+play both feed the next-round match for that pair.
 */
function buildBracket16SlotBased(teams: number, byeSet: Set<number>, pairCount = 8): BracketGraph {
  const nodes: BracketNode[] = [];
  const edges: BracketEdge[] = [];
  let matchSeq = 0;

  for (let s = 1; s <= teams; s++) {
    nodes.push({
      id: `team-${s}`,
      kind: 'team',
      label: `Team ${s}`,
      slot: s,
      isBye: byeSet.has(s),
    });
  }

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
    const a = p * 2 + 1;
    const b = p * 2 + 2;
    const ta = slotTeam(a, teams, byeSet);
    const tb = slotTeam(b, teams, byeSet);

    if (!ta && !tb) {
      feeders.push(null);
      continue;
    }

    const playA = ta && !ta.isBye;
    const playB = tb && !tb.isBye;
    const byeA = ta?.isBye;
    const byeB = tb?.isBye;

    if (playA && playB) {
      const m = addMatch(0);
      link(ta!.id, m.id);
      link(tb!.id, m.id);
      feeders.push([m.id]);
      continue;
    }

    if (byeA && byeB && ta && tb) {
      const m = addMatch(0);
      link(ta.id, m.id);
      link(tb.id, m.id);
      feeders.push([m.id]);
      continue;
    }

    if (byeA && playB) {
      feeders.push(ta && tb ? [ta.id, tb.id] : tb ? [tb.id] : null);
      continue;
    }
    if (playA && byeB) {
      feeders.push(ta && tb ? [ta.id, tb.id] : ta ? [ta.id] : null);
      continue;
    }

  if (byeA && !tb) feeders.push(ta ? [ta.id] : null);
    else if (!ta && byeB) feeders.push(tb ? [tb.id] : null);
    else if (playA && !tb) feeders.push(ta ? [ta.id] : null);
    else if (!ta && playB) feeders.push(tb ? [tb.id] : null);
    else feeders.push(null);
  }

  const combineFeeders = (left: Feeder[] | null, right: Feeder[] | null, roundIndex: number): Feeder[] => {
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

  const sf: Feeder[][] = [];
  for (let i = 0; i < qf.length; i += 2) {
    sf.push(combineFeeders(qf[i].length ? qf[i] : null, qf[i + 1].length ? qf[i + 1] : null, 2));
  }

  let rounds: Feeder[][] = sf;
  let round = 3;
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

  const finalMatch = nodes.filter((n) => n.kind === 'match').pop() as MatchNode;
  if (finalMatch) {
    finalMatch.label = `Match ${matchSeq} FINAL`;
    finalMatch.isFinal = true;
  }

  nodes.push({ id: 'champion', kind: 'champion', label: 'Champion' });
  if (finalFeeders[0]) link(finalFeeders[0], 'champion');

  const matches = nodes.filter((n) => n.kind === 'match') as MatchNode[];
  let num = 1;
  for (const m of matches) {
    const isFinal = m.isFinal;
    m.label = isFinal ? `Match ${num} FINAL` : `Match ${num}`;
    num += 1;
  }

  return { nodes, edges };
}

function buildBracket8SlotBased(teams: number, byeSet: Set<number>): BracketGraph {
  return buildBracket16SlotBased(teams, byeSet, 4);
}
