import type { PositionedEdge, PositionedNode } from '../bracket/layoutBracket';

type Props = {
  nodes: PositionedNode[];
  edges: PositionedEdge[];
  width: number;
  height: number;
  title?: string;
  /** How many draws use this chart (shown as a red "× N" badge). */
  count?: number;
};

function hexPoints(cx: number, cy: number, w: number, h: number) {
  const inset = h * 0.22;
  return [
    [cx - w / 2 + inset, cy - h / 2],
    [cx + w / 2 - inset, cy - h / 2],
    [cx + w / 2, cy],
    [cx + w / 2 - inset, cy + h / 2],
    [cx - w / 2 + inset, cy + h / 2],
    [cx - w / 2, cy],
  ]
    .map((p) => p.join(','))
    .join(' ');
}

export function BracketSvg({ nodes, edges, width, height, title, count }: Props) {
  return (
    <div className="bracket-card">
      {title && (
        <h3 className="bracket-title">
          {title}
          {count !== undefined && <span className="bracket-count">× {count}</span>}
        </h3>
      )}
      <div className="bracket-scroll">
        <svg
          width={width}
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          className="bracket-svg"
        >
          <defs>
            <filter id="nodeShadow" x="-20%" y="-20%" width="140%" height="140%">
              <feDropShadow dx="0" dy="2" stdDeviation="2" floodOpacity="0.18" />
            </filter>
            <marker
              id="arrow"
              viewBox="0 0 10 10"
              refX="9"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 0 L 10 5 L 0 10 z" fill="#1e4d8c" />
            </marker>
          </defs>

          {edges.map((e, i) => (
            <path
              key={`${e.from}-${e.to}-${i}`}
              d={e.path}
              fill="none"
              stroke="#1e4d8c"
              strokeWidth={1.75}
              markerEnd="url(#arrow)"
            />
          ))}

          {nodes.map((n) => {
            const cx = n.x + n.width / 2;
            const cy = n.y + n.height / 2;
            if (n.kind === 'team') {
              return (
                <g key={n.id} filter="url(#nodeShadow)">
                  <rect
                    x={n.x}
                    y={n.y}
                    width={n.width}
                    height={n.height}
                    rx={6}
                    className={n.isBye ? 'node-team node-bye' : 'node-team'}
                  />
                  <text
                    x={cx}
                    y={cy + 4}
                    textAnchor="middle"
                    className="node-label"
                  >
                    {n.isBye && !n.isEmpty ? `${n.label} — BYE` : n.label}
                  </text>
                </g>
              );
            }
            if (n.kind === 'match') {
              const pts = hexPoints(cx, cy, n.width, n.height);
              return (
                <g key={n.id} filter="url(#nodeShadow)">
                  <polygon
                    points={pts}
                    className={
                      n.isFinal
                        ? 'node-match node-final'
                        : n.isWalkover
                          ? 'node-match node-walkover'
                          : 'node-match'
                    }
                  />
                  <text
                    x={cx}
                    y={cy + (n.isFinal ? 3 : 4)}
                    textAnchor="middle"
                    className="node-match-label"
                  >
                    {n.label}
                  </text>
                </g>
              );
            }
            return (
              <g key={n.id} filter="url(#nodeShadow)">
                <rect
                  x={n.x}
                  y={n.y}
                  width={n.width}
                  height={n.height}
                  rx={n.height / 2}
                  className="node-champion"
                />
                <text x={cx} y={cy + 4} textAnchor="middle" className="node-champion-label">
                  {n.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}