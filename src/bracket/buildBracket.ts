/**
 * Single-elimination brackets (standard seeded layout: 1v16, 8v9, …).
 */

import { buildSeededBracket } from './seededBracket';

export type TeamNode = {
  id: string;
  kind: 'team';
  label: string;
  slot: number;
  isBye: boolean;
  /** Empty bracket line (no team), drawn as a BYE placeholder. */
  isEmpty?: boolean;
};

export type MatchNode = {
  id: string;
  kind: 'match';
  label: string;
  roundIndex: number;
  isFinal?: boolean;
  /** Team vs empty line: advances without playing, not counted as a match. */
  isWalkover?: boolean;
};

export type ChampionNode = { id: string; kind: 'champion'; label: string };

export type BracketNode = TeamNode | MatchNode | ChampionNode;

export type BracketEdge = { from: string; to: string };

export type BracketGraph = {
  nodes: BracketNode[];
  edges: BracketEdge[];
  meta: {
    teams: number;
    capacity: 8 | 16;
    layout: 'seeded';
  };
};

export function buildBracket(
  teams: number,
  capacity: 8 | 16,
  _byeSlotList?: number[],
): BracketGraph {
  return buildSeededBracket(teams, capacity);
}