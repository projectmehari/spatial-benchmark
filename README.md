# Spatial Benchmark Template

**Interactive 3D visualization for spatial intelligence benchmarks.**

Fork this repo to turn your benchmark dataset into an interactive exploration with per-question Three.js visualizations, category accuracy matrices, leaderboards, and model comparison — no coding required.

Live instance: [spatial-index.xyz/benchmark](https://spatial-index.xyz/benchmark)

## Quick Start

```bash
git clone <your-fork>
cd spatial-benchmark
npm install
npm run dev
```

Then open http://localhost:3000.

## How to Add Your Own Benchmark

### 1. Edit `benchmark-data.json`

The entire benchmark is defined in a single JSON file. Here's what to change:

```jsonc
{
  "name": "Your Benchmark Name",
  "paper": "https://link-to-your-paper",
  "paper_title": "Your Paper Title",
  "author": "Your Name / Lab",

  "question_types": [
    // Define your question categories with colors
    { "id": "my-category", "label": "My Category", "color": "#ff6600", "count": 15 }
  ],

  "models": [
    // List models you evaluated
    { "id": "my-model", "name": "My Model v1", "overall": 85.0, "overall_raw": "17/20" }
  ],

  "categories": [
    {
      "id": "my-category",
      "name": "My Category",
      "questions": [
        {
          "id": "q1",
          "index": 1,
          "question": "Your question text here...",
          "type": "coordinate_math",  // See question types below
          "answer_format": "JSON [x,y,z]",
          "answer": "[1, 2, 3]",
          "difficulty": "medium",
          "results": {
            "my-model": { "correct": true },
            "other-model": { "correct": false, "notes": "sign error" }
          }
        }
      ]
    }
  ]
}
```

### 2. Question Types

The template provides pre-built Three.js visualizations for these question types. Match your questions to the closest type:

| Type | 3D Visualization | Best For |
|------|-----------------|----------|
| `coordinate_math` | 3D coordinate axes + sample points | Point positions, distances, interpolation |
| `transformations` | Dual coordinate frames (local/world) | Rotations, Euler angles, local-to-world |
| `constraint_satisfaction` | Bounding box with packed objects | Packing, non-overlap, containment |
| `spatial_arrangement` | 2D grid layout with positioned items | UI layout, spatial arrangement |
| `relational_topological` | Graph with nodes + edges | Occlusion, relations, topology |
| `hierarchical_structuring` | Tree structure with parent-child links | Scene graphs, hierarchies |
| `vector_methods` | 3D arrows + vector gizmos | Dot/cross products, projections, reflections |

### 3. Deploy

**One-click Vercel deploy:**

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https://github.com/YOUR_USER/spatial-benchmark)

Or manually:

```bash
npm run build    # outputs to dist/
vercel --prod    # or vercel deploy
```

## Custom Visualizations

To add a custom question type visualization:

1. Add the type to `question_types` in `benchmark-data.json`
2. In `src/main.js`, add a new `case` to the `switch (q.type)` block inside `buildQuestionScene()`

Example:

```javascript
case 'my_custom_type': {
  // Your Three.js code here
  const mesh = new THREE.Mesh(
    new THREE.TorusKnotGeometry(1, 0.3, 64, 16),
    new THREE.MeshStandardMaterial({ color: 0x8aba1a })
  );
  scene.add(mesh);
  break;
}
```

## Project Structure

```
spatial-benchmark/
├── benchmark-data.json    ← YOUR DATA HERE
├── index.html             ← Page shell
├── src/
│   └── main.js            ← App logic + visualization components
├── package.json
├── vite.config.js
├── vercel.json
└── README.md
```

## License

MIT — use freely, fork freely, cite the original [Snap Spatial Benchmark](https://eng.snap.com/spatial_intelligence) if you use their data.
