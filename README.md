# BRO Draw Planner (React)

Client-style knockout diagrams (teams, hexagonal match nodes, elbow connectors) aligned with `diagrams/requirements/f10_b16.png` and `f11_b11.png`.

## Run

```bash
cd draw-preview/bracket-app
npm install
npm run dev
```

Open the URL shown (usually `http://localhost:5173`). Try presets **64**, **75**, **16**, **11**.

## Stack

- Vite + React + TypeScript
- Custom SVG layout (no React Flow) for Photoshop-like orthogonAL edges and hexagon matches
- **11-team / 16-slot** graph is hardcoded to match REQUIREMENTS.md §9
- **16 full** and other sizes use the slot + bye rules from `match-draws.md`