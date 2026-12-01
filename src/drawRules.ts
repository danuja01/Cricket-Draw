export type PrelimDraw = {
  teams: number;
  capacity: 8 | 16;
  label: string;
  byes: number;
  matches: number;
  byeSlots: number[];
};

/** Confirmed 16-slot bye positions (match-draws.md / client diagrams). */
const BYE_SLOTS_16: Record<number, number[]> = {
  9: [1, 2, 3, 4, 5, 6, 7],
  10: [1, 2, 3, 4, 5, 6],
  11: [1, 2, 3, 10, 11],
  12: [1, 2, 11, 12],
  13: [1, 2, 13],
  14: [1, 14],
  15: [1],
};

const BYE_SLOTS_8: Record<number, number[]> = {
  5: [1, 2, 8],
  6: [1, 8],
  7: [1],
};

export function capacityForTeams(n: number): 8 | 16 {
  if (n <= 8) return 8;
  return 16;
}

export function byeSlots(capacity: 8 | 16, teams: number): number[] {
  const b = capacity - teams;
  if (b <= 0) return [];
  if (capacity === 16 && BYE_SLOTS_16[teams]) return [...BYE_SLOTS_16[teams]];
  if (capacity === 8 && BYE_SLOTS_8[teams]) return [...BYE_SLOTS_8[teams]];
  const bTop = Math.ceil(b / 2);
  const bBot = Math.floor(b / 2);
  const slots: number[] = [];
  for (let i = 1; i <= bTop; i++) slots.push(i);
  for (let i = 0; i < bBot; i++) slots.push(capacity - i);
  return slots.sort((a, c) => a - c);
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