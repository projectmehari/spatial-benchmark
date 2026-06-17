# Benchmark Explorer Template

**Interactive 3D visualization for AI benchmarks.**

Fork this repo to turn any benchmark dataset into an interactive exploration — per-question Three.js visualizations, category accuracy matrices, model leaderboards, and a forkable template. Drop a JSON file, deploy, and your benchmark gets its own tab.

Live instance: [spatial-index.xyz](https://spatial-index.xyz)

## Quick Start

```bash
git clone <your-fork>
cd spatial-benchmark
npm install
npm run dev
```

Then open http://localhost:3000.

## How to Add a Benchmark

### One file, no code

1. **Fork** this repo
2. **Add a `.json` file** to `src/benchmarks/`
3. **Deploy** on Vercel — a tab appears automatically

`import.meta.glob` auto-discovers every JSON file in `src/benchmarks/` and creates a tab. No JavaScript edits needed.

### JSON Schema

```jsonc
{
  "name": "Your Benchmark Name",
  "short_label": "Tab Label",
  "paper": "https://link-to-your-paper",
  "author": "Your Name / Lab",
  "description": "Summary of what this benchmark tests.",

  "models": [
    { "id": "my-model", "name": "My Model", "overall": 85.0, "overall_raw": "85%" }
  ],

  "question_types": [
    { "id": "my-type", "label": "My Type", "color": "#ff6600", "count": 15 }
  ],

  "categories": [
    {
      "id": "my-category",
      "name": "My Category",
      "questions": [
        {
          "id": "q1",
          "index": 1,
          "question": "Your question...",
          "type": "my-type",
          "answer_format": "Text",
          "answer": "Expected answer",
          "difficulty": "medium",
          "scene": { /* optional 3D scene, see below */ },
          "results": {
            "my-model": { "correct": true }
          }
        }
      ]
    }
  ]
}
```

### 3D Scene Support

Each question can optionally define a **custom 3D scene** using the `scene` field:

```jsonc
"scene": {
  "camera": [0, 2, 6],
  "target": [0, 0, 0],
  "objects": [
    {
      "type": "box",
      "position": [0, 0.25, 0],
      "size": [1.8, 0.5, 1],
      "color": "#8B4513",
      "label": "Desk"
    },
    {
      "type": "sphere",
      "position": [1.5, 2.5, 0],
      "size": 0.3,
      "color": "#f1c40f"
    }
  ]
}
```

**Supported object types:** `box`, `sphere`, `cylinder`, `cone`, `plane`, `arrow`

Without a `scene` field, the question falls back to a type-based generic visualization (axes, grid, sample points).

### Visualization Type Mapping

Questions without custom scenes use the `type` field to pick a generic 3D view:

| Type | Visualization |
|------|--------------|
| `coordinate_math`, `vector_methods`, `absolute_location`, `tile_query`, `absolute_orientation`, `relative` | 3D axes + sample points |
| `transformations`, `orientation` | Dual coordinate frames |
| `constraint_satisfaction`, `height`, `location` | Bounding box + packed objects |
| `spatial_arrangement`, `multi_object` | 2D grid layout |
| `relational_topological` | Graph nodes + edges |
| `hierarchical_structuring` | Tree structure |
| `instruction_following`, `commonsense` | Film strip frames |
| `physics_adherence` | Physics simulation |

Add new types by extending the `switch (q.type)` block in `src/main.js`.

## Deploy

```bash
npm run build
vercel --prod
```

Or use the Vercel deploy button after forking.

## Project Structure

```
spatial-benchmark/
├── src/
│   ├── benchmarks/     ← Drop your JSON files here
│   └── main.js         ← App + Three.js visualizations
├── index.html
├── package.json
├── vite.config.js
├── vercel.json
└── README.md
```

## License

MIT — use freely, fork freely.
