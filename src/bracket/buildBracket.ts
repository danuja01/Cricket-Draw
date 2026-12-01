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

type Unit =
  | { type: 'team'; team: TeamNode }
  | { type: 'match'; match: MatchNode; left: Unit; right: Unit };

function teamAtSlot(slot: number, teams: number, byeSet: Set<number>): TeamNode | null {
  if (slot > teams) return null;
  const isBye = byeSet.has(slot);
  return {
    id: `team-${slot}`,
    kind: 'team',
    label: isBye ? `Team ${slot}` : `Team ${slot}`,
    slot,
    isBye,
  };
}

function unitId(u: Unit): string {
  if (u.type === 'team') return u.team.id;
  return u.match.id;
}

function collectTeams(u: Unit, out: TeamNode[]) {
  if (u.type === 'team') out.push(u.team);
  else {
    collectTeams(u.left, out);
    collectTeams(u.right, out);
  }
}

/** Two units feed the next round — may create a match or pass through. */
function mergeUnits(
  left: Unit,
  right: Unit,
  roundIndex: number,
  matchLabel: string,
  matchId: string,
): Unit {
  const leftTeams: TeamNode[] = [];
  const rightTeams: TeamNode[] = [];
  collectTeams(left, leftTeams);
  collectTeams(right, rightTeams);

  const teams = [...leftTeams, ...rightTeams];
  const playing = teams.filter((t) => !t.isBye);

  if (left.type === 'team' && right.type === 'team') {
    if (left.team.isBye && right.team.isBye) {
      const match: MatchNode = {
        id: matchId,
        kind: 'match',
        label: matchLabel,
        roundIndex,
      };
      return { type: 'match', match, left, right };
    }
    if (left.team.isBye) return right;
    if (right.team.isBye) return left;
    const match: MatchNode = {
      id: matchId,
      kind: 'match',
      label: matchLabel,
      roundIndex,
    };
    return { type: 'match', match, left, right };
  }

  if (playing.length === 0) {
    const match: MatchNode = {
      id: matchId,
      kind: 'match',
      label: matchLabel,
      roundIndex,
    };
    return { type: 'match', match, left, right };
  }

  if (playing.length === 1 && left.type === 'team' && right.type === 'team') {
    return playing[0].isBye ? left : { type: 'team', team: playing[0] };
  }

  const match: MatchNode = {
    id: matchId,
    kind: 'match',
    label: matchLabel,
    roundIndex,
  };
  return { type: 'match', match, left, right };
}

function pairToUnit(
  slotA: number,
  slotB: number,
  teams: number,
  byeSet: Set<number>,
  roundIndex: number,
  matchLabel: string,
  matchId: string,
): Unit | null {
  const a = teamAtSlot(slotA, teams, byeSet);
  const b = teamAtSlot(slotB, teams, byeSet);
  if (!a && !b) return null;
  if (a && !b) return { type: 'team', team: a };
  if (!a && b) return { type: 'team', team: b };
  return mergeUnits(
    { type: 'team', team: a! },
    { type: 'team', team: b! },
    roundIndex,
    matchLabel,
    matchId,
  );
}

function flattenUnit(u: Unit, nodes: BracketNode[], edges: BracketEdge[]) {
  if (u.type === 'team') {
    if (!nodes.some((n) => n.id === u.team.id)) nodes.push(u.team);
    return;
  }
  flattenUnit(u.left, nodes, edges);
  flattenUnit(u.right, nodes, edges);
  if (!nodes.some((n) => n.id === u.match.id)) nodes.push(u.match);
  edges.push({ from: unitId(u.left), to: u.match.id });
  edges.push({ from: unitId(u.right), to: u.match.id });
}

function buildRound(
  units: Unit[],
  roundIndex: number,
  matchOffset: { n: number },
): Unit[] {
  if (units.length <= 1) return units;
  const next: Unit[] = [];
  for (let i = 0; i < units.length; i += 2) {
    const left = units[i];
    const right = units[i + 1];
    if (!right) {
      next.push(left);
      continue;
    }
    matchOffset.n += 1;
    const label =
      units.length === 2
        ? `Match ${matchOffset.n} FINAL`
        : `Match ${matchOffset.n}`;
    const id = `match-${matchOffset.n}`;
    const merged = mergeUnits(left, right, roundIndex, label, id);
    if (units.length === 2 && merged.type === 'match') {
      merged.match.isFinal = true;
    }
    next.push(merged);
  }
  return buildRound(next, roundIndex + 1, matchOffset);
}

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

  const byeSet = new Set(
    teams < capacity
      ? byeSlotList.filter((s) => s <= teams)
      : [],
  );

  const pairCount = capacity / 2;
  const round0: Unit[] = [];
  let matchNum = 0;

  for (let p = 0; p < pairCount; p++) {
    const slotA = p * 2 + 1;
    const slotB = p * 2 + 2;
    matchNum += 1;
    const u = pairToUnit(
      slotA,
      slotB,
      teams,
      byeSet,
      0,
      `Match ${matchNum}`,
      `match-r0-${p}`,
    );
    if (u) round0.push(u);
  }

  const matchOffset = { n: matchNum };
  const winner = buildRound(round0, 1, matchOffset);

  const nodes: BracketNode[] = [];
  const edges: BracketEdge[] = [];
  if (winner.length === 1) flattenUnit(winner[0], nodes, edges);

  const lastMatch = [...nodes].reverse().find((n) => n.kind === 'match') as MatchNode | undefined;
  if (lastMatch && !lastMatch.isFinal) {
    lastMatch.label = `${lastMatch.label.replace(/ FINAL$/, '')} FINAL`;
    lastMatch.isFinal = true;
  }

  nodes.push({ id: 'champion', kind: 'champion', label: 'Champion' });
  if (lastMatch) edges.push({ from: lastMatch.id, to: 'champion' });

  renumberMatchesClientStyle(nodes, capacity, teams);

  return { nodes, edges };
}

/** 16-team full draw: matches 1–8 R1, 9–12 QF, 13–14 SF, 15 FINAL. */
function renumberMatchesClientStyle(nodes: BracketNode[], capacity: 8 | 16, teams: number) {
  const matches = nodes.filter((n) => n.kind === 'match') as MatchNode[];
  if (matches.length === 0) return;

  if (capacity === 16 && teams === 16) {
    const byRound = new Map<number, MatchNode[]>();
    for (const m of matches) {
      const list = byRound.get(m.roundIndex) ?? [];
      list.push(m);
      byRound.set(m.roundIndex, list);
    }
    const order = [0, 1, 2, 3];
    let num = 1;
    for (const r of order) {
      const list = byRound.get(r) ?? [];
      list.sort((a, b) => a.id.localeCompare(b.id));
      for (const m of list) {
        const isFinal = r === 3;
        m.label = isFinal ? `Match ${num} FINAL` : `Match ${num}`;
        m.isFinal = isFinal;
        num += 1;
      }
    }
    return;
  }

  let num = 1;
  for (const m of matches.sort((a, b) => a.roundIndex - b.roundIndex || a.id.localeCompare(b.id))) {
    const isFinal = m === matches[matches.length - 1];
    m.label = isFinal ? `Match ${num} FINAL` : `Match ${num}`;
    m.isFinal = isFinal;
    num += 1;
  }
}