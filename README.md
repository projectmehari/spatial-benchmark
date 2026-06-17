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

### One file, no code

1. **Fork** this repo
2. **Add a `.json` file** to `src/benchmarks/`
3. **Deploy** on Vercel — the tab appears automatically

That's it. `import.meta.glob` auto-discovers every JSON file in `src/benchmarks/` and creates a tab for it. No JavaScript edits needed.

### Benchmark JSON Schema

```jsonc
{
  "name": "Your Benchmark Name",
  "short_label": "Short Tab Label",
  "paper": "https://link-to-your-paper",
  "paper_title": "Your Paper Title",
  "author": "Your Name / Lab",
  "description": "A brief summary of what this benchmark tests.",
  "note": "Optional: key insight about results (shown below description).",

  "question_types": [
    // Define your question categories with colors
    { "id": "my-category", "label": "My Category", "color": "#ff6600", "count": 15 }
  ],

  "models": [
    // List models you evaluated, sorted by performance
    { "id": "my-model", "name": "My Model v1", "overall": 85.0, "overall_raw": "17/20" }
  ],

  "categories": [
    {
      "id": "my-category",
      "name": "My Category",
      "description": "Optional: description of what this category tests.",
      "questions": [
        {
          "id": "q1",
          "index": 1,
          "question": "Your question text here...",
          "type": "my-category",  // Must match a question_types id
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

### Question Types (3D Visualizations)

Each question's `type` field maps to a pre-built Three.js visualization. The template provides these visualization types:

| Type | 3D Visualization | Best For |
|------|-----------------|----------|
| `coordinate_math`, `vector_methods`, `absolute_location`, `tile_query`, `absolute_orientation`, `relative` | 3D coordinate axes + sample points | Point positions, distances, spatial queries |
| `transformations`, `orientation` | Dual coordinate frames (local/world) | Rotations, Euler angles, local-to-world |
| `constraint_satisfaction`, `height`, `location` | Bounding box with packed objects | Packing, non-overlap, containment |
| `spatial_arrangement`, `multi_object` | 2D grid layout with positioned items | Layout, arrangement, multi-object |
| `relational_topological` | Graph with nodes + edges | Occlusion, relations, topology |
| `hierarchical_structuring` | Tree structure with parent-child links | Scene graphs, hierarchies |
| `instruction_following`, `commonsense` | Film strip / timeline frames | Video instruction evaluation |
| `physics_adherence` | Physics simulation visual | Physical law adherence |

**New visualization types** can be added by extending the `switch (q.type)` block in `src/main.js`. The mapping is flexible — multiple types can share the same visualization.

### Custom Visualizations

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
├── src/
│   ├── benchmarks/          ← YOUR DATA HERE — drop .json files
│   │   ├── snap-spatial.json
│   │   ├── world-model-bench.json
│   │   ├── 3dsrbench.json
│   │   └── snorkel-spatial.json
│   └── main.js              ← App logic + visualization components
├── index.html               ← Page shell
├── package.json
├── vite.config.js
├── vercel.json
└── README.md
```

## License

MIT — use freely, fork freely, cite the original [Snap Spatial Benchmark](https://eng.snap.com/spatial_intelligence) if you use their data.
