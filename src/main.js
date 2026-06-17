import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

/* ── Auto-discover benchmarks from src/benchmarks/*.json ── */
const benchFiles = import.meta.glob('./benchmarks/*.json', { eager: true, import: 'default' });

const COLORS = ['#8aba1a','#3498db','#e74c3c','#9b59b6','#f1c40f','#1abc9c','#e67e22','#2ecc71'];

const BENCHMARKS = Object.entries(benchFiles).map(([path, data], i) => ({
  id: path.match(/([^/]+)\.json$/)[1],
  label: data.short_label || data.name,
  data,
  color: data.color || COLORS[i % COLORS.length],
}));

/* ── App State ── */
const state = {
  activeBenchmark: BENCHMARKS[0].id,
  activeCategory: null,
  openQuestion: null,
  backgroundScene: null,
  bgCamera: null,
  bgRenderer: null,
};

/* ── DOM refs ── */
const $app = document.getElementById('app');
const $threeContainer = document.getElementById('three-canvas');

const dataOf = () => BENCHMARKS.find(b => b.id === state.activeBenchmark)?.data;

/* ── Init Background Scene ── (unchanged) ── */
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

  const gridHelper = new THREE.GridHelper(14, 14, gridColor(), gridColor());
  gridHelper.position.y = -2;
  gridHelper.name = 'bg-grid';
  scene.add(gridHelper);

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

  function sceneColor(dark, light) { return isLight() ? light : dark; }

  const grid = new THREE.GridHelper(8, 8, sceneColor(0x1e3a0f, 0xb0b8a0), sceneColor(0x1a2a0a, 0xd0d8c8));
  grid.position.y = -0.01;
  scene.add(grid);
  const light = new THREE.DirectionalLight(0xffffff, 1);
  light.position.set(5, 10, 7);
  scene.add(light);
  scene.add(new THREE.AmbientLight(sceneColor(0x2a4a1a, 0xd0d0c0), 0.6));

  const data = dataOf();
  const catColor = data?.question_types?.find(t => t.id === q.type)?.color || '#8aba1a';
  const catColorHex = parseInt(catColor.replace('#', ''), 16);

  // If question has a scene definition, render it instead of generic type vis
  if (q.scene?.objects?.length) {
    const sc = q.scene;
    // Position camera to see the scene
    if (sc.camera) {
      camera.position.set(sc.camera[0], sc.camera[1], sc.camera[2]);
      controls.target.set(sc.target?.[0]||0, sc.target?.[1]||0, sc.target?.[2]||0);
    }
    // Render ground plane
    const groundMat = new THREE.MeshStandardMaterial({
      color: sceneColor(0x1e3a0f, 0xd0d8c8),
      transparent: true, opacity: 0.3, side: THREE.DoubleSide,
    });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.01;
    scene.add(ground);
    // Render each object
    sc.objects.forEach(obj => {
      const p = obj.position || [0,0,0];
      const r = obj.rotation || [0,0,0];
      const color = parseInt((obj.color || '#8aba1a').replace('#',''), 16);
      let mesh;
      switch (obj.type) {
        case 'box': {
          const s = obj.size || [0.5,0.5,0.5];
          mesh = new THREE.Mesh(new THREE.BoxGeometry(s[0], s[1], s[2]),
            new THREE.MeshStandardMaterial({ color, transparent: obj.opacity ?? true, opacity: obj.opacity ?? 0.85 }));
          break;
        }
        case 'sphere': {
          const radius = obj.size || 0.3;
          mesh = new THREE.Mesh(new THREE.SphereGeometry(typeof radius === 'number' ? radius : 0.3, 16, 16),
            new THREE.MeshStandardMaterial({ color, transparent: true, opacity: obj.opacity ?? 0.85 }));
          break;
        }
        case 'cylinder': {
          const s = obj.size || [0.3, 0.5];
          const radiusTop = typeof s === 'number' ? s : (s[0] || 0.3);
          const radiusBot = typeof s === 'number' ? s : (s[1] || radiusTop);
          const height = typeof s === 'number' ? 0.5 : (s[2] || 0.5);
          mesh = new THREE.Mesh(new THREE.CylinderGeometry(radiusTop, radiusBot, height, 16),
            new THREE.MeshStandardMaterial({ color, transparent: true, opacity: obj.opacity ?? 0.85 }));
          break;
        }
        case 'plane': {
          const s = obj.size || [1,1];
          mesh = new THREE.Mesh(new THREE.PlaneGeometry(s[0], s[1]),
            new THREE.MeshStandardMaterial({ color, transparent: true, opacity: obj.opacity ?? 0.4, side: THREE.DoubleSide }));
          break;
        }
        case 'cone': {
          const s = obj.size || [0.3, 0.5];
          const rad = typeof s === 'number' ? s : s[0];
          const ht = typeof s === 'number' ? 0.5 : (s[1] || 0.5);
          mesh = new THREE.Mesh(new THREE.ConeGeometry(rad, ht, 16),
            new THREE.MeshStandardMaterial({ color, transparent: true, opacity: obj.opacity ?? 0.85 }));
          break;
        }
        case 'arrow': {
          const dir = new THREE.Vector3(obj.direction?.[0]||0, obj.direction?.[1]||1, obj.direction?.[2]||0).normalize();
          const len = obj.size || 1;
          new THREE.ArrowHelper(dir, new THREE.Vector3(p[0],p[1],p[2]), len, color, 0.2, 0.1);
          return; // ArrowHelper already adds to scene
        }
        default: return;
      }
      if (mesh) {
        mesh.position.set(p[0], p[1], p[2]);
        mesh.rotation.set(r[0] * Math.PI/180, r[1] * Math.PI/180, r[2] * Math.PI/180);
        scene.add(mesh);
        // Add label line
        if (obj.label) {
          const labelDiv = document.createElement('div');
          labelDiv.textContent = obj.label;
          labelDiv.style.cssText = `position:absolute;font-family:var(--font-mono);font-size:8px;color:var(--text-dim);pointer-events:none;white-space:nowrap`;
          // Canvas text would be better but this is a start - skip for now
        }
      }
    });
    // Axis helper
    new THREE.ArrowHelper(new THREE.Vector3(1,0,0), new THREE.Vector3(0,0,0), 1.5, 0xff4444, 0.15, 0.08);
    new THREE.ArrowHelper(new THREE.Vector3(0,1,0), new THREE.Vector3(0,0,0), 1.5, 0x44ff44, 0.15, 0.08);
    new THREE.ArrowHelper(new THREE.Vector3(0,0,1), new THREE.Vector3(0,0,0), 1.5, 0x4488ff, 0.15, 0.08);

    function animScene() {
      requestAnimationFrame(animScene);
      controls.update();
      renderer.render(scene, camera);
    }
    animScene();
    return {
      renderer, camera, controls, scene,
      mount(el) {
        el.classList.remove('q-3d-placeholder');
        el.classList.add('q-3d-container');
        el.innerHTML = '';
        el.appendChild(renderer.domElement);
        const w = el.clientWidth || 560, h = el.clientHeight || 280;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        new ResizeObserver(() => {
          const cw = el.clientWidth, ch = el.clientHeight;
          if (cw > 0 && ch > 0) { camera.aspect = cw/ch; camera.updateProjectionMatrix(); renderer.setSize(cw, ch); }
        }).observe(el);
      },
    };
  }

  switch (q.type) {
    case 'coordinate_math':
    case 'vector_methods':
    case 'absolute_location':
    case 'tile_query':
    case 'absolute_orientation':
    case 'relative': {
      new THREE.ArrowHelper(new THREE.Vector3(1,0,0), new THREE.Vector3(0,0,0), 3, 0xff4444, 0.3, 0.15);
      new THREE.ArrowHelper(new THREE.Vector3(0,1,0), new THREE.Vector3(0,0,0), 3, 0x44ff44, 0.3, 0.15);
      new THREE.ArrowHelper(new THREE.Vector3(0,0,1), new THREE.Vector3(0,0,0), 3, 0x4488ff, 0.3, 0.15);
      const ptMat = new THREE.MeshBasicMaterial({ color: catColorHex });
      [[1.5,1,0],[-1,2,1],[2,-1,0.5],[-1.5,-1,-1],[0,2.5,-1]].forEach(p => {
        const sphere = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), ptMat);
        sphere.position.set(p[0], p[1], p[2]);
        scene.add(sphere);
      });
      break;
    }
    case 'transformations':
    case 'orientation': {
      new THREE.ArrowHelper(new THREE.Vector3(1,0,0), new THREE.Vector3(0,0,0), 2.5, 0xff4444, 0.25, 0.12);
      new THREE.ArrowHelper(new THREE.Vector3(0,1,0), new THREE.Vector3(0,0,0), 2.5, 0x44ff44, 0.25, 0.12);
      new THREE.ArrowHelper(new THREE.Vector3(0,0,1), new THREE.Vector3(0,0,0), 2.5, 0x4488ff, 0.25, 0.12);
      const group = new THREE.Group();
      group.rotation.x = 0.5;
      group.rotation.y = 0.8;
      [[1,0,0,0xff4444],[0,1,0,0x44ff44],[0,0,1,0x4488ff]].forEach(([x,y,z,c]) => {
        const arrow = new THREE.ArrowHelper(new THREE.Vector3(x,y,z), new THREE.Vector3(0,0,0), 1.5, c, 0.2, 0.1);
        group.add(arrow);
      });
      scene.add(group);
      break;
    }
    case 'constraint_satisfaction':
    case 'height':
    case 'location': {
      const boxSize = 5;
      const boxGeo = new THREE.BoxGeometry(boxSize, boxSize, boxSize);
      const boxLine = new THREE.LineSegments(new THREE.EdgesGeometry(boxGeo), new THREE.LineBasicMaterial({ color: 0x1e3a0f, transparent: true, opacity: 0.5 }));
      scene.add(boxLine);
      const cols = [0x2ecc71, 0x3498db, 0xf1c40f, 0xe74c3c];
      for (let i = 0; i < 5; i++) {
        const sphere = new THREE.Mesh(new THREE.SphereGeometry(0.4, 12, 12), new THREE.MeshStandardMaterial({ color: cols[i % cols.length], transparent: true, opacity: 0.7 }));
        sphere.position.set((Math.random() - 0.5) * 3, (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 3);
        scene.add(sphere);
      }
      break;
    }
    case 'spatial_arrangement':
    case 'multi_object': {
      const gridHelper2 = new THREE.GridHelper(6, 6, 0x2a4a1a, 0x1a2a0a);
      scene.add(gridHelper2);
      [[-2,0,-2],[0,0,-2],[2,0,-2],[-2,0,0],[0,0,0],[2,0,0]].forEach((p, i) => {
        const box = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.3, 0.6), new THREE.MeshStandardMaterial({ color: catColorHex, transparent: true, opacity: 0.5 + i * 0.07 }));
        box.position.set(p[0], p[1] + 0.15, p[2]);
        scene.add(box);
      });
      break;
    }
    case 'relational_topological': {
      const nodes = [[-2,0,0],[0,0,2],[2,0,0],[0,0,-2]];
      nodes.forEach(p => {
        const sphere = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 10), new THREE.MeshStandardMaterial({ color: catColorHex }));
        sphere.position.set(p[0], p[1], p[2]);
        scene.add(sphere);
      });
      [[0,1],[1,2],[2,3],[3,0],[0,2]].forEach(([a,b]) => {
        const pts = [new THREE.Vector3(nodes[a][0],nodes[a][1],nodes[a][2]), new THREE.Vector3(nodes[b][0],nodes[b][1],nodes[b][2])];
        scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0x1e3a0f, transparent: true, opacity: 0.4 })));
      });
      break;
    }
    case 'hierarchical_structuring': {
      const children = [[-1.5,0,-1],[0,0,1.5],[1.5,0,-1]];
      const root = new THREE.Mesh(new THREE.SphereGeometry(0.25, 10, 10), new THREE.MeshStandardMaterial({ color: 0x8aba1a }));
      scene.add(root);
      children.forEach(c => {
        const pt = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 8), new THREE.MeshStandardMaterial({ color: catColorHex, transparent: true, opacity: 0.6 }));
        pt.position.set(c[0], c[1], c[2]);
        scene.add(pt);
        scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0,0,0), new THREE.Vector3(c[0],c[1],c[2])]), new THREE.LineBasicMaterial({ color: 0x1e3a0f, transparent: true, opacity: 0.4 })));
      });
      break;
    }
    case 'instruction_following':
    case 'commonsense': {
      // Film strip / timeline visual
      const positions = [[-2.5,0,0],[-1.2,0,0],[0,0,0],[1.2,0,0],[2.5,0,0]];
      positions.forEach((p, i) => {
        const box = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.6, 0.05), new THREE.MeshStandardMaterial({ color: catColorHex, transparent: true, opacity: 0.4 + i * 0.12 }));
        box.position.set(p[0], p[1], p[2]);
        scene.add(box);
      });
      break;
    }
    case 'physics_adherence': {
      // Physics simulation visual
      const arrow1 = new THREE.ArrowHelper(new THREE.Vector3(1, -0.5, 0), new THREE.Vector3(-2, 0, 0), 2, 0xff4444, 0.3, 0.15);
      scene.add(arrow1);
      const sphere = new THREE.Mesh(new THREE.SphereGeometry(0.4, 12, 12), new THREE.MeshStandardMaterial({ color: 0xe74c3c, transparent: true, opacity: 0.8 }));
      sphere.position.set(1.5, -0.5, 0);
      scene.add(sphere);
      break;
    }
    default: {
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

  return {
    renderer, camera, controls, scene,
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
      new ResizeObserver(() => {
        const cw = el.clientWidth, ch = el.clientHeight;
        if (cw > 0 && ch > 0) {
          camera.aspect = cw / ch;
          camera.updateProjectionMatrix();
          renderer.setSize(cw, ch);
        }
      }).observe(el);
    },
  };
}

/* ── Render App ── */
function renderApp() {
  const data = dataOf();
  if (!data) return;

  const scoreLabel = data.scoring || 'Accuracy';

  const html = `
    <!-- BENCHMARK TABS -->
    <div class="benchmark-tabs">
      ${BENCHMARKS.map(b => `
        <button class="bm-btn ${state.activeBenchmark === b.id ? 'active' : ''}"
                data-bm="${b.id}"
                style="${state.activeBenchmark === b.id ? `border-color:${b.color};color:${b.color}` : ''}">
          <span class="bm-label">${b.label}</span>
          ${b.data.logo ? `<span class="bm-source">${b.data.logo}</span>` : ''}
        </button>
      `).join('')}
      <span class="bm-fork" style="margin-left:auto;font-family:var(--font-mono);font-size:8px;letter-spacing:.15em;color:var(--text-muted);white-space:nowrap">
        <a href="${data.repository}" target="_blank" style="color:var(--text-muted)">Source ↗</a>
      </span>
    </div>

    <!-- HERO -->
    <div class="hero">
      <div class="hero-eyebrow">Benchmark · ${data.author}</div>
      <h1 class="hero-title">${data.name}</h1>
      <div class="hero-sub">${data.description}</div>
      <div class="hero-meta">
        <span>${data.models.length} models evaluated</span>
        <span>${data.categories.reduce((s, c) => s + c.questions.length, 0)} questions</span>
        <span>${data.categories.length} categories</span>
        <span><a href="${data.paper}" target="_blank">Paper ↗</a></span>
        <span><a href="${data.results_url}" target="_blank">Results ↗</a></span>
      </div>
      ${data.note ? `<div class="hero-note">${data.note}</div>` : ''}
    </div>

    <!-- LEADERBOARD -->
    <div class="section" id="leaderboard">
      <div class="section-label">01 · Overall Leaderboard</div>
      <table class="leaderboard-table">
        <thead><tr><th></th><th>Model</th><th></th><th class="num">Score</th><th class="num">${scoreLabel}</th></tr></thead>
        <tbody>
          ${data.models.sort((a,b) => b.overall - a.overall).map((m, i) => {
            const pct = typeof m.overall === 'number' && m.overall <= 1 ? m.overall * 100 : m.overall;
            return `<tr>
              <td class="rank">${i + 1}</td>
              <td class="model-name">${m.name}</td>
              <td><span class="score-bar-wrap"><div class="score-bar bg"><div class="score-bar" style="width:${pct}%"></div></div></span></td>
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
            ${data.models.sort((a,b) => b.overall - a.overall).map(m => `<th><div class="model-header">${m.name}</div></th>`).join('')}
          </tr></thead>
          <tbody>
            ${data.categories.map(cat => {
              const qs = cat.questions;
              return `<tr>
                <th class="cat-name" style="color:${data.question_types?.find(t => t.id === cat.id)?.color || '#8aba1a'}">${cat.name}<br><span style="font-size:8px;color:var(--text-muted)">${qs.length} questions</span></th>
                ${data.models.sort((a,b) => b.overall - a.overall).map(m => {
                  const correct = qs.filter(q => { const r = q.results?.[m.id]; if (r === undefined) return true; return r.correct !== false; }).length;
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
          const ct = data.question_types?.find(t => t.id === cat.id);
          return `<button class="cat-btn" data-cat="${cat.id}" style="border-color:${(ct?.color || '#8aba1a')}33">
            <span style="color:${ct?.color || '#8aba1a'}">${cat.name}</span>
            <span class="cat-count">${cat.questions.length}</span>
          </button>`;
        }).join('')}
      </div>
      <div id="category-content"></div>
    </div>

    <!-- SUBSCRIBE / TEMPLATE CTA -->
    <div class="section subscribe-section" id="subscribe">
      <div class="section-label">04 · Add Your Own Benchmark</div>
      <div class="subscribe-inner">
        <h2 class="subscribe-title">Adding a new benchmark is one file</h2>
        <div class="subscribe-steps">
          <div class="sub-step">
            <span class="sub-step-num">1</span>
            <span class="sub-step-text">Fork the <a href="https://github.com/projectmehari/spatial-benchmark" target="_blank">GitHub repo</a></span>
          </div>
          <div class="sub-step">
            <span class="sub-step-num">2</span>
            <span class="sub-step-text">Drop a <code>.json</code> file into <code>src/benchmarks/</code></span>
          </div>
          <div class="sub-step">
            <span class="sub-step-num">3</span>
            <span class="sub-step-text">Deploy on Vercel — the tab appears automatically</span>
          </div>
        </div>
        <p class="subscribe-text">No JavaScript edits needed. Just match the schema: <code>models</code>, <code>question_types</code>, <code>categories</code> with <code>questions</code>. See <code>src/benchmarks/snap-spatial.json</code> for the format.</p>
        <div class="subscribe-actions">
          <a class="sub-btn sub-btn-primary" href="https://github.com/projectmehari/spatial-benchmark" target="_blank">Fork on GitHub →</a>
          <a class="sub-btn sub-btn-secondary" href="https://github.com/projectmehari/spatial-benchmark/tree/main/src/benchmarks" target="_blank">View benchmark files ↗</a>
        </div>
        <p class="subscribe-footnote">New benchmarks added regularly. Have one to contribute? <a href="https://github.com/projectmehari/spatial-benchmark/issues/new" target="_blank">Open an issue</a>.</p>
      </div>
    </div>

    <!-- FOOTER -->
    <div class="footer">
      <p><strong>Spatial Benchmark</strong> · An interactive visualization platform for spatial intelligence benchmarks.</p>
      <p style="margin-top:8px">Built for <a href="https://spatial-index.xyz" target="_blank">Spatial Index</a> · <a href="https://github.com/projectmehari/spatial-benchmark" target="_blank">Fork this template</a> to visualize your own benchmark.</p>
    </div>
  `;

  $app.innerHTML = html;
  bindEvents();
}

/* ── Event Binding ── */
function bindEvents() {
  // Benchmark tabs
  document.querySelectorAll('.bm-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const bmId = btn.dataset.bm;
      if (bmId === state.activeBenchmark) return;
      state.activeBenchmark = bmId;
      state.activeCategory = null;
      state.openQuestion = null;
      renderApp();
    });
  });

  // Category buttons
  document.querySelectorAll('.cat-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.cat-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      state.activeCategory = btn.dataset.cat;
      state.openQuestion = null;
      renderCategory(btn.dataset.cat);
    });
  });

  const firstBtn = document.querySelector('.cat-btn');
  if (firstBtn) {
    firstBtn.classList.add('active');
    state.activeCategory = firstBtn.dataset.cat;
    renderCategory(firstBtn.dataset.cat);
  }
}

/* ── Render Category ── */
function renderCategory(catId) {
  const data = dataOf();
  const cat = data.categories.find(c => c.id === catId);
  if (!cat) return;

  const container = document.getElementById('category-content');
  if (!container) return;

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
      ${cat.description ? `<span style="display:block;margin-bottom:8px;font-size:10px;color:var(--text-muted)">${cat.description}</span>` : ''}
      Category average across all models: <strong style="color:${avgScore > 80 ? '#2ecc71' : avgScore > 50 ? '#f1c40f' : '#e74c3c'}">${avgScore}%</strong>
    </div>
    <div class="question-list">
  `;

  cat.questions.forEach((q) => {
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
              <div><strong>Format:</strong> ${q.answer_format || 'Free text'}</div>
              ${q.description ? `<div style="margin-top:8px"><strong>About:</strong> ${q.description}</div>` : ''}
              <div style="margin-top:12px"><strong>Expected Answer:</strong></div>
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

  container.querySelectorAll('.q-item-header').forEach(el => {
    el.addEventListener('click', () => {
      const qid = el.closest('.q-item').dataset.qid;
      state.openQuestion = state.openQuestion === qid ? null : qid;
      renderCategory(catId);
      window.__clickDebug = { catId, stateOpen: state.openQuestion };
      if (state.openQuestion) {
        const ph = document.querySelector(`#category-content .q-item.open .q-3d-placeholder[data-qid3d="${state.openQuestion}"]`);
        window.__clickDebug.phFound = !!ph;
        window.__clickDebug.qid = state.openQuestion;
        if (ph) {
          const q = cat.questions.find(x => x.id === state.openQuestion);
          if (q) {
            const vis = buildQuestionScene(q);
            ph.classList.remove('q-3d-placeholder');
            ph.classList.add('q-3d-container');
            ph.innerHTML = '';
            const w = ph.clientWidth || 560, h = ph.clientHeight || 280;
            vis.camera.aspect = w / h;
            vis.camera.updateProjectionMatrix();
            vis.renderer.setSize(w, h);
            ph.appendChild(vis.renderer.domElement);
            new ResizeObserver(() => {
              const cw = ph.clientWidth, ch = ph.clientHeight;
              if (cw > 0 && ch > 0) { vis.camera.aspect = cw/ch; vis.camera.updateProjectionMatrix(); vis.renderer.setSize(cw, ch); }
            }).observe(ph);
          }
        }
      }
    });
  });
}

/* ── Init ── */
initBackground();
renderApp();
