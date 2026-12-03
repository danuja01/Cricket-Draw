import { useMemo, useState } from 'react';
import { buildBracket } from '../bracket/buildBracket';
import { layoutBracket } from '../bracket/layoutBracket';
import { byeSlots, MAX_POOL_TEAMS, MIN_POOL_TEAMS, planPool } from '../drawRules';
import { BracketSvg } from './BracketSvg';

const PRESETS = [64, 59, 48, 43, 32, 27, 16, 12] as const;

export function DrawPlanner() {
  const [teamInput, setTeamInput] = useState('64');

  const teamCount = useMemo(() => parseTeamInput(teamInput), [teamInput]);

  const plan = useMemo(
    () => (teamCount === null ? null : planPool(teamCount)),
    [teamCount],
  );

  const diagrams = useMemo(() => {
    if (!plan || plan.status !== 'ok') return [];
    const out: { title: string; layout: ReturnType<typeof layoutBracket> }[] = [];

    const sample16 = plan.draws.find((d) => d.teams === 16 && d.byes === 0);
    const sampleByes = plan.draws.find((d) => d.byes > 0);

    if (sample16) {
      const g = buildBracket(16, 16, []);
      out.push({
        title: '16-team draw',
        layout: layoutBracket(g),
      });
    } else if (plan.drawCount === 1 && plan.draws[0]) {
      const d = plan.draws[0];
      const g = buildBracket(d.teams, d.capacity, d.byeSlots);
      out.push({
        title: `${d.teams} teams in ${d.capacity}-slot draw`,
        layout: layoutBracket(g),
      });
    }

    if (sampleByes) {
      const g = buildBracket(sampleByes.teams, sampleByes.capacity, sampleByes.byeSlots);
      out.push({
        title: `${sampleByes.teams} teams — ${sampleByes.byes} byes (teams ${sampleByes.byeSlots.join(', ')})`,
        layout: layoutBracket(g),
      });
    }

    if (plan.drawCount >= 2) {
      const g = buildBracket(plan.qualifiers, plan.finalCapacity, byeForFinal(plan.qualifiers, plan.finalCapacity));
      out.push({
        title: `District final — ${plan.qualifiers} qualifiers`,
        layout: layoutBracket(g),
      });
    }

    return out;
  }, [plan]);

  return (
    <div className="app">
      <header className="header">
        <h1>Draw planner</h1>
        <p className="lede">
          Knockout charts with team column, hex match nodes, and bye-aware slot rules.
        </p>
      </header>

      <section className="controls panel">
        <label htmlFor="teams">
          Registered teams in pool ({MIN_POOL_TEAMS}–{MAX_POOL_TEAMS})
        </label>
        <div className="control-row">
          <input
            id="teams"
            type="text"
            inputMode="numeric"
            autoComplete="off"
            placeholder="e.g. 64"
            value={teamInput}
            onChange={(e) => {
              const v = e.target.value;
              if (v === '' || /^\d+$/.test(v)) setTeamInput(v);
            }}
            onBlur={() => {
              if (teamInput === '') return;
              const n = parseInt(teamInput, 10);
              if (!Number.isFinite(n) || n < 1) setTeamInput('64');
            }}
          />
          <div className="presets">
            {PRESETS.map((p) => (
              <button
                key={p}
                type="button"
                className={p === teamCount ? 'preset active' : 'preset'}
                onClick={() => setTeamInput(String(p))}
              >
                {p}
              </button>
            ))}
          </div>
        </div>
      </section>

      {teamCount === null ? (
        <section className="panel">
          <p className="muted-hint">Enter the number of registered teams to build the draw plan.</p>
        </section>
      ) : plan!.status === 'belowMinimum' ? (
        <section className="panel warn">
          <strong>Pool abandoned</strong> — fewer than {MIN_POOL_TEAMS} teams (no draw). Draws start
          at {plan!.nextPlayable} teams.
        </section>
      ) : plan!.status === 'aboveMaximum' ? (
        <section className="panel warn">
          <strong>Too many teams</strong> — registration is capped at {MAX_POOL_TEAMS} teams per
          pool.
        </section>
      ) : plan!.status === 'notDrawable' ? (
        <section className="panel warn">
          <strong>Cannot be drawn</strong> — {teamCount} teams leaves a leftover draw that is too
          small. Next playable count is {plan!.nextPlayable} teams.
        </section>
      ) : (
        <section className="panel summary">
          <h2>Draw plan</h2>
          {plan!.drawCount === 1 ? (
            <ul>
              <li>
                Single draw: {plan!.draws[0].teams} teams in {plan!.draws[0].capacity} slots
                {plan!.draws[0].byes > 0 && (
                  <> — {plan!.draws[0].byes} byes (teams {plan!.draws[0].byeSlots.join(', ')})</>
                )}
                {' · '}
                {plan!.draws[0].matches} matches
              </li>
            </ul>
          ) : (
            <ul>
              <li>
                {plan!.draws.filter((d) => d.teams === 16 && d.byes === 0).length} × 16-team prelim
                draws
                {plan!.draws.some((d) => d.label.includes('leftover')) && (
                  <>
                    {' '}
                    + leftover ({plan!.draws.find((d) => d.label.includes('leftover'))!.teams}{' '}
                    teams, {plan!.draws.find((d) => d.label.includes('leftover'))!.byes} byes)
                  </>
                )}
              </li>
              <li>
                {plan!.drawCount} draws → {plan!.qualifiers} qualifiers → final in{' '}
                {plan!.finalCapacity} slots
                {plan!.finalByes > 0 && ` (${plan!.finalByes} byes)`} · {plan!.totalMatches} total
                matches
              </li>
            </ul>
          )}
        </section>
      )}

      {diagrams.map((d) => (
        <BracketSvg
          key={d.title}
          title={d.title}
          nodes={d.layout.nodes}
          edges={d.layout.edges}
          width={d.layout.width}
          height={d.layout.height}
        />
      ))}
    </div>
  );
}

function byeForFinal(qualifiers: number, capacity: 8 | 16): number[] {
  return byeSlots(capacity, qualifiers);
}

function parseTeamInput(input: string): number | null {
  if (input === '') return null;
  const n = parseInt(input, 10);
  if (!Number.isFinite(n) || n < 1) return null;
  return n;
}