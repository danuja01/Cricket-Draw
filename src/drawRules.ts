export type PrelimDraw = {
  teams: number;
  capacity: 8 | 16;
  label: string;
  byes: number;
  matches: number;
  byeSlots: number[];
};

export function capacityForTeams(n: number): 8 | 16 {
  if (n <= 8) return 8;
  return 16;
}

/** Seeds that receive a first-round bye (standard 1 vs bracketSize+1−seed layout). */
export function byeSlots(capacity: 8 | 16, teams: number): number[] {
  const B = capacity - teams;
  if (B <= 0) return [];
  const byes: number[] = [];
  for (let s = 1; s <= teams; s++) {
    if (capacity + 1 - s > teams) byes.push(s);
  }
  return byes;
}

export function splitPool(n: number): PrelimDraw[] {
  const full = Math.floor(n / 16);
  const rem = n % 16;
  const draws: PrelimDraw[] = [];
  for (let i = 0; i < full; i++) {
    draws.push(makeDraw(16, 16, `Draw ${String.fromCharCode(65 + i)}`));
  }
  if (rem > 0) {
    const cap = rem <= 8 ? 8 : 16;
    draws.push(makeDraw(rem, cap, `Draw ${String.fromCharCode(65 + draws.length)} (leftover)`));
  }
  return draws;
}

function makeDraw(teams: number, capacity: 8 | 16, label: string): PrelimDraw {
  const byeList = byeSlots(capacity, teams);
  return {
    teams,
    capacity,
    label,
    byes: capacity - teams,
    matches: teams - 1,
    byeSlots: byeList,
  };
}

export type PoolPlan = {
  draws: PrelimDraw[];
  drawCount: number;
  prelimMatches: number;
  qualifiers: number;
  finalCapacity: 8 | 16;
  finalByes: number;
  finalMatches: number;
  totalMatches: number;
  abandoned: boolean;
};

export function planPool(teamCount: number): PoolPlan {
  if (teamCount < 4) {
    return {
      draws: [],
      drawCount: 0,
      prelimMatches: 0,
      qualifiers: 0,
      finalCapacity: 8,
      finalByes: 0,
      finalMatches: 0,
      totalMatches: 0,
      abandoned: true,
    };
  }
  const draws = splitPool(teamCount);
  const D = draws.length;
  const prelimMatches = draws.reduce((s, d) => s + d.matches, 0);
  const Q = D * 2;
  const finalCapacity = capacityForTeams(Q);
  const finalByes = finalCapacity - Q;
  const finalMatches = Q - 1;
  const totalMatches = D >= 2 ? teamCount + D - 1 : teamCount - 1;
  return {
    draws,
    drawCount: D,
    prelimMatches,
    qualifiers: Q,
    finalCapacity,
    finalByes,
    finalMatches,
    totalMatches,
    abandoned: false,
  };
}