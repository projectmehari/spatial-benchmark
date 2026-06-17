import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import data from '../benchmark-data.json' with { type: 'json' };

/* ── App State ── */
const state = {
  activeCategory: null,
  openQuestion: null,
  currentModelFilter: null,
  scenes: {},       // qid -> {scene, camera, renderer, controls, active}
  backgroundScene: null,
  bgCamera: null,
  bgRenderer: null,
};

/* ── DOM refs ── */
const $app = document.getElementById('app');
const $threeContainer = document.getElementById('three-canvas');

/* ── Init Background Scene ── */
function initBackground() {
  const scene = new THREE.Scene();

  const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 100);
  camera.position.set(8, 6, 12);
  camera.lookAt(0, 0, 0);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setClearColor(0x000000, 0);
  $threeContainer.appendChild(renderer.domElement);

  const isLight = () => document.body.getAttribute('data-theme') === 'light';
  const gridColor = () => isLight() ? 0xc0c8b0 : 0x1e3a0f;
  const icoColor = () => isLight() ? 0xc0c8b0 : 0x1a3a0a;
  const starOp = () => isLight() ? 0.15 : 0.6;

  // Stars
  const starGeo = new THREE.BufferGeometry();
  const starCount = 800;
  const positions = new Float32Array(starCount * 3);
  const colors = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const r = 20 + Math.random() * 30;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    positions[i*3] = r * Math.sin(phi) * Math.cos(theta);
    positions[i*3+1] = r * Math.sin(phi) * Math.sin(theta);
    positions[i*3+2] = r * Math.cos(phi);
    const c = 0.1 + Math.random() * 0.3;
    colors[i*3] = c + 0.1; colors[i*3+1] = c + 0.2; colors[i*3+2] = c;
  }
  starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  starGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({
    size: 0.12, vertexColors: true, transparent: true, opacity: starOp(),
  }));
  scene.add(stars);

  // Grid
  const gridHelper = new THREE.GridHelper(14, 14, gridColor(), gridColor());
  gridHelper.position.y = -2;
  gridHelper.name = 'bg-grid';
  scene.add(gridHelper);

  // Wireframe icosahedron
  const ico = new THREE.Mesh(
    new THREE.IcosahedronGeometry(3, 0),
    new THREE.MeshBasicMaterial({
      wireframe: true, color: icoColor(), transparent: true, opacity: 0.15,
    })
  );
  ico.position.y = 0.5;
  scene.add(ico);

  state.backgroundScene = scene;
  state.bgCamera = camera;
  state.bgRenderer = renderer;

  window.__updateBgTheme = () => {
    const light = document.body.getAttribute('data-theme') === 'light';
    stars.material.opacity = light ? 0.15 : 0.6;
    // Replace grid with new colors
    const oldGrid = scene.getObjectByName('bg-grid');
    if (oldGrid) { scene.remove(oldGrid); oldGrid.dispose?.(); }
    const newGrid = new THREE.GridHelper(14, 14, gridColor(), gridColor());
    newGrid.position.y = -2;
    newGrid.name = 'bg-grid';
    scene.add(newGrid);
    ico.material.color.setHex(icoColor());
  };

  function animate() {
    requestAnimationFrame(animate);
    stars.rotation.y += 0.0003;
    ico.rotation.x += 0.001;
    ico.rotation.y += 0.002;
    renderer.render(scene, camera);
  }
  animate();

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });
}

/* ── Build 3D Vis for a Question ── */
function buildQuestionScene(q) {
  const isLight = () => document.body.getAttribute('data-theme') === 'light';

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, 2, 0.1, 100);
  camera.position.set(5, 4, 6);
  camera.lookAt(0, 0, 0);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setClearColor(0x000000, 0);
  renderer.setSize(1, 1);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.05;
  controls.autoRotate = true;
  controls.autoRotateSpeed = 1.5;
  controls.enableZoom = true;
  controls.target.set(0, 0, 0);

  // Grid
  const grid = new THREE.GridHelper(8, 8, 0x1e3a0f, 0x1a2a0a);
  grid.position.y = -0.01;
  scene.add(grid);

  // Light
  const light = new THREE.DirectionalLight(0xffffff, 1);
  light.position.set(5, 10, 7);
  scene.add(light);
  scene.add(new THREE.AmbientLight(0x2a4a1a, 0.6));

  // Add visual elements based on question type
  const catColor = data.question_types.find(t => t.id === q.type)?.color || '#8aba1a';
  const catColorHex = parseInt(catColor.replace('#', ''), 16);

  switch (q.type) {
    case 'coordinate_math':
    case 'vector_methods': {
      // Arrow helpers showing vectors/coordinates
      const origin = new THREE.Vector3(0, 0, 0);
      const axes = ['x', 'y', 'z'].map((a, i) => {
        const dir = new THREE.Vector3(i===0?1:0, i===1?1:0, i===2?1:0);
        const arrow = new THREE.ArrowHelper(dir, origin, 3, [0xff4444, 0x44ff44, 0x4488ff][i], 0.3, 0.15);
        scene.add(arrow);
      });
      // Add some sample points
      const ptMat = new THREE.MeshBasicMaterial({ color: catColorHex });
      const points = [[1.5,1,0], [-1,2,1], [2,-1,0.5], [-1.5,-1,-1], [0,2.5,-1]];
      points.forEach(p => {
        const sphere = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), ptMat);
        sphere.position.set(p[0], p[1], p[2]);
        scene.add(sphere);
      });
      break;
    }
    case 'transformations': {
      // Show rotation gizmo
      const origin = new THREE.Vector3(0, 0, 0);
      new THREE.ArrowHelper(new THREE.Vector3(1,0,0), origin, 2.5, 0xff4444, 0.25, 0.12);
      new THREE.ArrowHelper(new THREE.Vector3(0,1,0), origin, 2.5, 0x44ff44, 0.25, 0.12);
      new THREE.ArrowHelper(new THREE.Vector3(0,0,1), origin, 2.5, 0x4488ff, 0.25, 0.12);
      // Rotated coordinate frame
      const group = new THREE.Group();
      group.rotation.x = 0.5;
      group.rotation.y = 0.8;
      const rLen = 1.5;
      [[1,0,0,0xff4444],[0,1,0,0x44ff44],[0,0,1,0x4488ff]].forEach(([x,y,z,c]) => {
        const arrow = new THREE.ArrowHelper(new THREE.Vector3(x,y,z), new THREE.Vector3(0,0,0), rLen, c, 0.2, 0.1);
        group.add(arrow);
      });
      scene.add(group);
      break;
    }
    case 'constraint_satisfaction': {
      // Bounding box with objects
      const boxSize = 5;
      const boxGeo = new THREE.BoxGeometry(boxSize, boxSize, boxSize);
      const boxEdges = new THREE.EdgesGeometry(boxGeo);
      const boxLine = new THREE.LineSegments(boxEdges, new THREE.LineBasicMaterial({ color: 0x1e3a0f, transparent: true, opacity: 0.5 }));
      scene.add(boxLine);
      // Random packed spheres
      const cols = [0x2ecc71, 0x3498db, 0xf1c40f, 0xe74c3c];
      for (let i = 0; i < 5; i++) {
        const sphere = new THREE.Mesh(
          new THREE.SphereGeometry(0.4, 12, 12),
          new THREE.MeshStandardMaterial({ color: cols[i % cols.length], transparent: true, opacity: 0.7, wireframe: false })
        );
        sphere.position.set(
          (Math.random() - 0.5) * 3,
          (Math.random() - 0.5) * 3,
          (Math.random() - 0.5) * 3
        );
        scene.add(sphere);
      }
      break;
    }
    case 'spatial_arrangement': {
      // Show a grid layout with items
      const gridHelper2 = new THREE.GridHelper(6, 6, 0x2a4a1a, 0x1a2a0a);
      scene.add(gridHelper2);
      // Place items
      const positions = [[-2,0,-2], [0,0,-2], [2,0,-2], [-2,0,0], [0,0,0], [2,0,0]];
      positions.forEach((p, i) => {
        const box = new THREE.Mesh(
          new THREE.BoxGeometry(0.6, 0.3, 0.6),
          new THREE.MeshStandardMaterial({ color: catColorHex, transparent: true, opacity: 0.5 + i * 0.07 })
        );
        box.position.set(p[0], p[1] + 0.15, p[2]);
        scene.add(box);
      });
      break;
    }
    case 'relational_topological': {
      // Graph with nodes and edges
      const nodes = [[-2,0,0], [0,0,2], [2,0,0], [0,0,-2]];
      nodes.forEach(p => {
        const sphere = new THREE.Mesh(
          new THREE.SphereGeometry(0.2, 10, 10),
          new THREE.MeshStandardMaterial({ color: catColorHex })
        );
        sphere.position.set(p[0], p[1], p[2]);
        scene.add(sphere);
      });
      // Edges
      const pairs = [[0,1],[1,2],[2,3],[3,0],[0,2]];
      pairs.forEach(([a,b]) => {
        const points = [
          new THREE.Vector3(nodes[a][0], nodes[a][1], nodes[a][2]),
          new THREE.Vector3(nodes[b][0], nodes[b][1], nodes[b][2])
        ];
        const geo = new THREE.BufferGeometry().setFromPoints(points);
        const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: 0x1e3a0f, transparent: true, opacity: 0.4 }));
        scene.add(line);
      });
      break;
    }
    case 'hierarchical_structuring': {
      // Tree structure
      const root = new THREE.Vector3(0, 0, 0);
      const children = [[-1.5,0,-1], [0,0,1.5], [1.5,0,-1]];
      const sphere = new THREE.Mesh(
        new THREE.SphereGeometry(0.25, 10, 10),
        new THREE.MeshStandardMaterial({ color: 0x8aba1a })
      );
      sphere.position.copy(root);
      scene.add(sphere);
      children.forEach(c => {
        const pt = new THREE.Mesh(
          new THREE.SphereGeometry(0.15, 8, 8),
          new THREE.MeshStandardMaterial({ color: catColorHex, transparent: true, opacity: 0.6 })
        );
        pt.position.set(c[0], c[1], c[2]);
        scene.add(pt);
        const points = [root, new THREE.Vector3(c[0], c[1], c[2])];
        const geo = new THREE.BufferGeometry().setFromPoints(points);
        const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: 0x1e3a0f, transparent: true, opacity: 0.4 }));
        scene.add(line);
      });
      break;
    }
    default: {
      // Default: show axis + sample points
      new THREE.ArrowHelper(new THREE.Vector3(1,0,0), new THREE.Vector3(0,0,0), 2, 0xff4444, 0.2, 0.1);
      new THREE.ArrowHelper(new THREE.Vector3(0,1,0), new THREE.Vector3(0,0,0), 2, 0x44ff44, 0.2, 0.1);
      new THREE.ArrowHelper(new THREE.Vector3(0,0,1), new THREE.Vector3(0,0,0), 2, 0x4488ff, 0.2, 0.1);
      break;
    }
  }

  function animate() {
    requestAnimationFrame(animate);
    controls.update();
    renderer.render(scene, camera);
  }
  animate();

  // Return an object we can mount into a placeholder
  return {
    renderer,
    camera,
    controls,
    scene,
    mount(el) {
      el.classList.remove('q-3d-placeholder');
      el.classList.add('q-3d-container');
      el.innerHTML = '';
      el.appendChild(renderer.domElement);
      const w = el.clientWidth || 560;
      const h = el.clientHeight || 280;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      // Observe for future resizes
      const ro = new ResizeObserver(() => {
        const cw = el.clientWidth;
        const ch = el.clientHeight;
        if (cw > 0 && ch > 0) {
          camera.aspect = cw / ch;
          camera.updateProjectionMatrix();
          renderer.setSize(cw, ch);
        }
      });
      ro.observe(el);
    },
  };
}

/* ── Render App ── */
function renderApp() {
  const catColors = {};
  data.question_types.forEach(t => { catColors[t.id] = t.color; });

  const html = `
    <!-- HERO -->
    <div class="hero">
      <div class="hero-eyebrow">Benchmark · Snap Specs</div>
      <h1 class="hero-title">Measuring <em>Spatial Intelligence</em> in LLMs</h1>
      <div class="hero-sub">80 questions across 7 categories testing how models reason about 3D space — coordinates, transformations, constraints, layout, topology, hierarchies, and vector math.</div>
      <div class="hero-meta">
        <span>${data.models.length} models evaluated</span>
        <span>${data.categories.reduce((s, c) => s + c.questions.length, 0)} questions</span>
        <span>${data.categories.length} categories</span>
        <span><a href="${data.paper}" target="_blank">Paper ↗</a></span>
        <span><a href="${data.repository}" target="_blank">Source ↗</a></span>
      </div>
    </div>

    <!-- KEY INSIGHT -->
    <div class="insight-banner">
      <blockquote>
        "Spatial failures often come from committing to the wrong frame, not from failing to think for long enough. If a workload is dominated by compact, deterministic spatial transformations, more internal deliberation may be less valuable than tighter scene representations, stronger convention grounding, and better output discipline."
        <cite>— Snap Specs, Measuring Spatial Intelligence in LLMs</cite>
      </blockquote>
    </div>

    <!-- LEADERBOARD SECTION -->
    <div class="section" id="leaderboard">
      <div class="section-label">01 · Overall Leaderboard</div>
      <table class="leaderboard-table">
        <thead><tr>
          <th></th><th>Model</th><th></th><th class="num">Correct</th><th class="num">Accuracy</th>
        </tr></thead>
        <tbody>
          ${data.models.map((m, i) => {
            const pct = m.overall;
            return `<tr>
              <td class="rank">${i + 1}</td>
              <td class="model-name">${m.name}</td>
              <td>
                <span class="score-bar-wrap">
                  <div class="score-bar bg"><div class="score-bar" style="width:${pct}%"></div></div>
                </span>
              </td>
              <td class="score">${m.overall_raw}</td>
              <td class="score">${pct}%</td>
            </tr>`;
          }).join('')}
        </tbody>
      </table>
    </div>

    <!-- CATEGORY ACCURACY MATRIX -->
    <div class="section" id="matrix">
      <div class="section-label">02 · Category Accuracy Matrix</div>
      <div class="matrix-wrap">
        <table class="matrix-table">
          <thead><tr>
            <th class="cat-name">Category</th>
            ${data.models.map(m => `<th><div class="model-header">${m.name}</div></th>`).join('')}
          </tr></thead>
          <tbody>
            ${data.categories.map(cat => {
              const catType = data.question_types.find(t => t.id === cat.id);
              const qs = cat.questions;
              return `<tr>
                <th class="cat-name" style="color:${catType?.color || '#8aba1a'}">${cat.name}<br><span style="font-size:8px;color:var(--text-muted)">${qs.length} questions</span></th>
                ${data.models.map(m => {
                  const correct = qs.filter(q => {
                    const r = q.results?.[m.id];
                    if (r === undefined) return true; // default: assumed correct
                    return r.correct !== false;
                  }).length;
                  const pct = Math.round((correct / qs.length) * 100);
                  let cls = 'cell-zero';
                  if (pct >= 90) cls = 'cell-high';
                  else if (pct >= 60) cls = 'cell-mid';
                  else if (pct > 0) cls = 'cell-low';
                  return `<td class="${cls}">${pct}%</td>`;
                }).join('')}
              </tr>`;
            }).join('')}
          </tbody>
        </table>
      </div>
    </div>

    <!-- PER-CATEGORY DIVE -->
    <div class="section" id="categories">
      <div class="section-label">03 · Per-Category Deep Dive</div>
      <div class="cat-nav">
        ${data.categories.map(cat => {
          const catType = data.question_types.find(t => t.id === cat.id);
          return `<button class="cat-btn" data-cat="${cat.id}" style="border-color:${catType?.color}33">
            <span style="color:${catType?.color}">${cat.name}</span>
            <span class="cat-count">${cat.questions.length}</span>
          </button>`;
        }).join('')}
      </div>
      <div id="category-content"></div>
    </div>

    <!-- FOOTER -->
    <div class="footer">
      <p><strong>Spatial Benchmark</strong> · An interactive visualization of <a href="${data.paper}" target="_blank">${data.paper_title}</a> by ${data.author}.</p>
      <p style="margin-top:8px">Built for <a href="https://spatial-index.xyz" target="_blank">Spatial Index</a> · <a href="${data.repository}" target="_blank">Fork this template</a> to visualize your own benchmark.</p>
    </div>
  `;

  $app.innerHTML = html;
  bindEvents();
}

/* ── Event Binding ── */
function bindEvents() {
  // Category buttons
  document.querySelectorAll('.cat-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.cat-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const catId = btn.dataset.cat;
      state.activeCategory = catId;
      state.openQuestion = null;
      renderCategory(catId);
    });
  });

  // Open first if none selected
  const firstBtn = document.querySelector('.cat-btn');
  if (firstBtn) {
    firstBtn.classList.add('active');
    state.activeCategory = firstBtn.dataset.cat;
    renderCategory(firstBtn.dataset.cat);
  }
}

/* ── Render Category ── */
function renderCategory(catId) {
  const cat = data.categories.find(c => c.id === catId);
  if (!cat) return;

  const catType = data.question_types.find(t => t.id === cat.id);

  const container = document.getElementById('category-content');
  if (!container) return;

  // Overall stat for this category
  const avgPct = data.models.map(m => {
    const correct = cat.questions.filter(q => {
      const r = q.results?.[m.id];
      if (r === undefined) return true;
      return r.correct !== false;
    }).length;
    return correct / cat.questions.length;
  });
  const avgScore = Math.round((avgPct.reduce((a,b) => a+b, 0) / avgPct.length) * 100);

  let html = `
    <div style="margin-bottom:24px;font-family:var(--font-mono);font-size:9px;color:var(--text-dim)">
      Category average across all models: <strong style="color:${avgScore > 80 ? '#2ecc71' : avgScore > 50 ? '#f1c40f' : '#e74c3c'}">${avgScore}%</strong>
    </div>
    <div class="question-list">
  `;

  cat.questions.forEach((q, idx) => {
    const correctCount = data.models.filter(m => {
      const r = q.results?.[m.id];
      if (r === undefined) return true;
      return r.correct !== false;
    }).length;
    const failCount = data.models.length - correctCount;
    const openClass = state.openQuestion === q.id ? 'open' : '';

    html += `
      <div class="q-item ${openClass}" data-qid="${q.id}">
        <div class="q-item-header" style="cursor:crosshair">
          <div>
            <div class="q-num">Q${q.index} · ${correctCount}/${data.models.length} correct</div>
            <div class="q-text">${q.question}</div>
          </div>
          <div style="text-align:right;flex-shrink:0">
            <div class="q-diff ${q.difficulty}">${q.difficulty}</div>
            ${failCount > 0 ? `<div style="font-family:var(--font-mono);font-size:8px;color:#e74c3c;margin-top:4px">${failCount} failed</div>` : ''}
          </div>
        </div>
        <div class="q-detail">
          <div class="q-detail-grid">
            <div class="q-3d-placeholder" data-qid3d="${q.id}"></div>
            <div class="q-info">
              <div><strong>Format:</strong> ${q.answer_format || 'Text'}</div>
              ${q.description ? `<div style="margin-top:8px"><strong>About:</strong> ${q.description}</div>` : ''}
              <div style="margin-top:12px"><strong>Correct Answer:</strong></div>
              <div class="q-answer">${typeof q.answer === 'string' ? q.answer : JSON.stringify(q.answer, null, 2)}</div>
              ${q.results && Object.keys(q.results).length > 0 ? `
                <div style="margin-top:12px"><strong>Models that failed this question:</strong></div>
                <div class="q-models">
                  ${Object.entries(q.results).map(([mid, r]) =>
                    `<span class="q-model-tag fail">${data.models.find(m => m.id === mid)?.name || mid}${r.notes ? `: ${r.notes}` : ''}</span>`
                  ).join('')}
                </div>
              ` : `<div style="margin-top:12px;font-family:var(--font-mono);font-size:8px;color:var(--text-muted)">No failures recorded for this question</div>`}
            </div>
          </div>
        </div>
      </div>
    `;
  });

  html += '</div>';
  container.innerHTML = html;

  // Bind question click
  container.querySelectorAll('.q-item-header').forEach(el => {
    el.addEventListener('click', () => {
      const qid = el.closest('.q-item').dataset.qid;
      state.openQuestion = state.openQuestion === qid ? null : qid;
      renderCategory(catId);
    });
  });

  // Build 3D scenes for open questions
  container.querySelectorAll('.q-item.open .q-3d-placeholder').forEach(el => {
    const qid = el.getAttribute('data-qid3d');
    const q = cat.questions.find(x => x.id === qid);
    window.__dbg = window.__dbg || {};
    window.__dbg.lastQid = qid;
    window.__dbg.qFound = !!q;
    window.__dbg.catId = catId;
    window.__dbg.qCount = cat.questions.length;
    if (q) {
      const vis = buildQuestionScene(q);
      const parent = el;
      parent.classList.remove('q-3d-placeholder');
      parent.classList.add('q-3d-container');
      parent.innerHTML = '';
      const w = parent.clientWidth || 560;
      const h = parent.clientHeight || 280;
      vis.camera.aspect = w / h;
      vis.camera.updateProjectionMatrix();
      vis.renderer.setSize(w, h);
      parent.appendChild(vis.renderer.domElement);
      const ro = new ResizeObserver(() => {
        const cw = parent.clientWidth, ch = parent.clientHeight;
        if (cw > 0 && ch > 0) {
          vis.camera.aspect = cw / ch;
          vis.camera.updateProjectionMatrix();
          vis.renderer.setSize(cw, ch);
        }
      });
      ro.observe(parent);
    }
  });
}

/* ── Init ── */
initBackground();
renderApp();
