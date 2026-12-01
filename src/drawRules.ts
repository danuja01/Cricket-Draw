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

/**
 * Bye positions (match-draws.md): B = capacity − teams,
 * B_top = ceil(B/2), B_bottom = floor(B/2) — extra bye on top when B is odd.
 * Top byes: slots 1…B_top. Bottom byes: end of bracket (8-slot) or highest team slots (16-slot, teams 1…N).
 */
export function byeSlots(capacity: 8 | 16, teams: number): number[] {
  const B = capacity - teams;
  if (B <= 0) return [];

  const bTop = Math.ceil(B / 2);
  const bBottom = Math.floor(B / 2);

  const top = Array.from({ length: bTop }, (_, i) => i + 1);
  const bottom =
    capacity === 8
      ? Array.from({ length: bBottom }, (_, i) => capacity - bBottom + 1 + i)
      : Array.from({ length: bBottom }, (_, i) => teams - bBottom + 1 + i);

  return [...top, ...bottom].sort((a, c) => a - c);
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