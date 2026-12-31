import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { MONTHS } from "./air";
import { RAMP } from "./scale";
import { angleOf, dayAt, FIRST, HEIGHT_PER_UNIT, INNER, place, radiusOf, SPACING, YEAR } from "./spiral";

export type View = "side" | "above";
export type Label = { text: string; kind: "month" | "year"; x: number; y: number; hidden: boolean };
export type Hooks = {
  onHover: (index: number | null) => void;
  onLabels: (labels: Label[]) => void;
  onPlay: (index: number) => void;
};

const BACKGROUND = "#150f26";
const DUST = 1400;
const PLAY_SECONDS = 9;

// Colours a height by the PM2.5 it stands for, so the top of a column has that day's colour.
const RAMP_GLSL = `
  vec3 ramp(float v) {
    vec3 c = vec3(${glsl(RAMP[0][1])});
    ${RAMP.slice(1).map(([to, colour], i) =>
      `c = mix(c, vec3(${glsl(colour)}), smoothstep(${RAMP[i][0].toFixed(1)}, ${to.toFixed(1)}, v));`).join("\n    ")}
    return c;
  }`;

function glsl(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  return [n >> 16, (n >> 8) & 255, n & 255].map((c) => (c / 255).toFixed(4)).join(", ");
}

/** The spiral of days. `values` has one number per day from FIRST, or NaN when nothing was usable. */
export function createScene(canvas: HTMLCanvasElement, values: Float32Array, calm: boolean, hooks: Hooks) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // the shaders already write screen colours
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setClearColor(new THREE.Color().setStyle(BACKGROUND, THREE.LinearSRGBColorSpace));

  const count = values.length;
  const outer = radiusOf(FIRST + count) + 0.6;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 200);
  const controls = new OrbitControls(camera, canvas);
  Object.assign(controls, { enablePan: false, enableZoom: false, enableDamping: !calm, dampingFactor: 0.06, minPolarAngle: 0.02, maxPolarAngle: 1.42 });
  canvas.style.touchAction = "pan-y"; // a vertical swipe still scrolls the page

  // Columns
  const box = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  const columns = new THREE.InstancedBufferGeometry();
  columns.index = box.index;
  columns.setAttribute("position", box.attributes.position);
  columns.setAttribute("normal", box.attributes.normal);
  columns.instanceCount = count;
  const spot = new Float32Array(count * 2);
  const order = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    spot.set([angleOf(FIRST + i), radiusOf(FIRST + i)], i * 2);
    order[i] = i;
  }
  const clean = (v: Float32Array) => v.map((n) => (Number.isNaN(n) ? 0 : n));
  const from = new THREE.InstancedBufferAttribute(new Float32Array(count), 1);
  const to = new THREE.InstancedBufferAttribute(clean(values), 1);
  columns.setAttribute("spot", new THREE.InstancedBufferAttribute(spot, 2));
  columns.setAttribute("order", new THREE.InstancedBufferAttribute(order, 1));
  columns.setAttribute("valueFrom", from);
  columns.setAttribute("valueTo", to);
  const uniforms = { morph: { value: 1 }, front: { value: calm ? count + 99 : 0 }, picked: { value: -1 }, reach: { value: 40 } };
  const columnMaterial = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: `
      attribute vec2 spot; attribute float order, valueFrom, valueTo;
      uniform float morph, front;
      varying float level, lit, depth, index;
      void main() {
        float value = mix(valueFrom, valueTo, morph);
        float rise = clamp((front - order) / 40.0, 0.0, 1.0);
        value *= 1.0 - pow(1.0 - rise, 3.0);
        float wide = spot.y * ${((2 * Math.PI) / YEAR).toFixed(6)} * 0.86;
        vec3 p = vec3(position.x * wide, position.y * max(value * ${HEIGHT_PER_UNIT}, 0.012), position.z * ${(SPACING * 0.36).toFixed(3)});
        float s = sin(spot.x), c = cos(spot.x);
        vec3 world = vec3(p.x * c - (p.z - spot.y) * s, p.y, p.x * s + (p.z - spot.y) * c);
        vec3 n = vec3(normal.x * c - normal.z * s, normal.y, normal.x * s + normal.z * c);
        level = position.y * value;
        index = order;
        lit = 0.74 + 0.34 * max(n.y, 0.0) + 0.16 * dot(n, vec3(0.55, 0.0, 0.83));
        vec4 view = viewMatrix * vec4(world, 1.0);
        depth = -view.z;
        gl_Position = value < 0.5 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * view;
      }`,
    fragmentShader: `
      uniform float picked, reach;
      varying float level, lit, depth, index;
      ${RAMP_GLSL}
      void main() {
        vec3 c = ramp(level) * lit;
        if (abs(index - picked) < 0.5) c = vec3(1.0);
        float haze = smoothstep(reach, reach * 1.9, depth) * 0.45;
        gl_FragColor = vec4(mix(c, vec3(${glsl(BACKGROUND)}), haze), 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(columns, columnMaterial);
  mesh.frustumCulled = false;
  scene.add(mesh);

  // Floor: the spiral itself stays visible through every gap, with a spoke for each month
  const path: number[] = [];
  for (let i = 0; i < count; i += 2) {
    const p = place(FIRST + i);
    path.push(p.x, 0, p.z);
  }
  const spokes: number[] = [];
  const labels: { text: string; kind: Label["kind"]; at: THREE.Vector3 }[] = [];
  for (let m = 0; m < 12; m++) {
    const start = Date.UTC(2020, m, 1) / 864e5;
    const a = place(start, INNER - 0.7), b = place(start, outer);
    spokes.push(a.x, 0, a.z, b.x, 0, b.z);
    const middle = place(start + 15, outer + 1.1);
    labels.push({ text: MONTHS[m], kind: "month", at: new THREE.Vector3(middle.x, 0, middle.z) });
  }
  for (let year = 2020; year <= 2026; year++) {
    const p = place(Date.UTC(year, 6, 1) / 864e5);
    labels.push({ text: String(year), kind: "year", at: new THREE.Vector3(p.x, 0.9, p.z) });
  }
  const lines = (points: number[], colour: string, Kind: typeof THREE.Line) => {
    const geometry = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
    const material = new THREE.LineBasicMaterial({ color: new THREE.Color().setStyle(colour, THREE.LinearSRGBColorSpace) });
    scene.add(new Kind(geometry, material));
    return () => { geometry.dispose(); material.dispose(); };
  };
  const cleanUp = [lines(path, "#5b4d80", THREE.Line), lines(spokes, "#33294d", THREE.LineSegments)];

  // Dust: each speck rises from a real day, and smoggier days are chosen more often
  const dust = new THREE.BufferGeometry();
  const dustPosition = new THREE.BufferAttribute(new Float32Array(DUST * 3), 3);
  const dustLevel = new THREE.BufferAttribute(new Float32Array(DUST), 1);
  const dustSeed = new THREE.BufferAttribute(Float32Array.from({ length: DUST }, () => Math.random()), 1);
  dust.setAttribute("position", dustPosition);
  dust.setAttribute("level", dustLevel);
  dust.setAttribute("seed", dustSeed);
  const dustUniforms = { time: { value: 0 }, size: { value: 60 }, shown: { value: calm ? 1 : 0 } };
  const dustMaterial = new THREE.ShaderMaterial({
    uniforms: dustUniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `
      attribute float level, seed; uniform float time, size;
      varying float value, fade;
      void main() {
        float life = fract(seed * 7.0 + time * (0.025 + seed * 0.03));
        vec3 p = position + vec3(sin(time * 0.3 + seed * 40.0) * 0.4 * life, life * 2.6, cos(time * 0.25 + seed * 60.0) * 0.4 * life);
        value = level; fade = sin(life * 3.1416);
        vec4 view = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = size * (0.5 + seed) / -view.z;
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: `
      uniform float shown; varying float value, fade;
      ${RAMP_GLSL}
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        gl_FragColor = vec4(ramp(value), pow(max(1.0 - d, 0.0), 2.0) * fade * 0.85 * shown);
      }`,
  });
  const specks = new THREE.Points(dust, dustMaterial);
  specks.frustumCulled = false;
  scene.add(specks);

  let current = values;
  function scatter() {
    const running = new Float64Array(count);
    let total = 0;
    current.forEach((v, i) => { running[i] = total += Number.isNaN(v) ? 0 : v; });
    for (let i = 0; i < DUST; i++) {
      const pick = Math.random() * total;
      let low = 0, high = count - 1;
      while (low < high) { const mid = (low + high) >> 1; if (running[mid] < pick) low = mid + 1; else high = mid; }
      const p = place(FIRST + low);
      dustPosition.setXYZ(i, p.x, current[low] * HEIGHT_PER_UNIT, p.z);
      dustLevel.setX(i, current[low]);
    }
    dustPosition.needsUpdate = dustLevel.needsUpdate = true;
  }
  scatter();

  // Camera
  let distance = 40, overhead = 40;
  let flight: { from: THREE.Vector3; to: THREE.Vector3; at: number } | null = null;
  const target = new THREE.Vector3(0, 0.6, 0);
  controls.target.copy(target);
  const seat = (view: View) => (view === "above"
    ? new THREE.Vector3(0, overhead, overhead * 0.02)
    : new THREE.Vector3(-distance * 0.2, distance * 0.47, distance * 0.84)).add(target);
  let view: View = "side";

  function resize() {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    const half = Math.tan((camera.fov * Math.PI) / 360);
    // Far enough back that the whole disc fits, whichever way the screen is shaped.
    distance = Math.max((outer + (w < 700 ? 3 : 2)) / (half * camera.aspect), (outer * 0.8) / half);
    overhead = (outer + 2) / (half * Math.min(camera.aspect, 1)) + 2;
    uniforms.reach.value = distance;
    dustUniforms.size.value = h * 0.42;
    camera.position.copy(seat(view));
    flight = null;
    dirty = true;
  }

  // Drawing
  let frame = 0, last = 0, dirty = true, visible = true, touched = false, wander = 0;
  let playing = !calm;
  let morphing = false;
  const point = new THREE.Vector3();
  function drawLabels() {
    const { clientWidth: w, clientHeight: h } = canvas;
    const above = controls.getPolarAngle() < 0.5;
    hooks.onLabels(labels.map(({ text, kind, at }) => {
      point.copy(at).project(camera);
      return { text, kind, x: ((point.x + 1) / 2) * w, y: ((1 - point.y) / 2) * h, hidden: kind === "year" && ((w < 700 && Number(text) % 2 === 1) || (!above && Math.abs(controls.getAzimuthalAngle()) > 1.2)) };
    }));
  }
  function tick(now: number) {
    frame = requestAnimationFrame(tick);
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    if (!visible || document.hidden) return;
    if (playing) {
      uniforms.front.value += (dt * (count + 40)) / PLAY_SECONDS;
      const done = uniforms.front.value >= count + 40;
      hooks.onPlay(Math.min(Math.floor(uniforms.front.value), count - 1));
      if (done) playing = false;
      dirty = true;
    }
    if (morphing) {
      uniforms.morph.value = Math.min(uniforms.morph.value + dt / 1.1, 1);
      if (uniforms.morph.value === 1) morphing = false;
      dirty = true;
    }
    if (flight) {
      flight.at = Math.min(flight.at + dt / 1.2, 1);
      const t = calm ? 1 : flight.at * flight.at * (3 - 2 * flight.at);
      camera.position.lerpVectors(flight.from, flight.to, t);
      if (t === 1) flight = null;
      dirty = true;
    } else if (!calm && !touched && view === "side") {
      // Sway around the summer side, so winter always stands behind.
      wander += dt * 0.13;
      const angle = -0.23 - Math.sin(wander) * 0.5, flat = distance * 0.864;
      camera.position.set(Math.sin(angle) * flat, camera.position.y, Math.cos(angle) * flat);
    }
    if (!calm) {
      dustUniforms.time.value += dt;
      dustUniforms.shown.value = Math.min(uniforms.front.value / count, 1);
    }
    if (controls.update()) dirty = true;
    if (calm && !dirty) return;
    renderer.render(scene, camera);
    drawLabels();
    dirty = false;
  }

  // Pointing: walk along the line of sight until it enters a column or reaches the floor
  const ray = new THREE.Raycaster();
  function pick(event: PointerEvent) {
    if (event.buttons || playing) return;
    const box = canvas.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2(((event.clientX - box.left) / box.width) * 2 - 1, 1 - ((event.clientY - box.top) / box.height) * 2), camera);
    const { origin, direction } = ray.ray;
    const top = 630 * HEIGHT_PER_UNIT;
    let found: number | null = null;
    if (direction.y < 0) {
      const start = Math.max((top - origin.y) / direction.y, 0), end = -origin.y / direction.y;
      for (let t = start; t <= end + 0.03; t += 0.03) {
        const height = Math.max(origin.y + direction.y * t, 0);
        const i = dayAt(origin.x + direction.x * t, origin.z + direction.z * t, count);
        const tall = i === null || Number.isNaN(current[i]) ? 0 : current[i] * HEIGHT_PER_UNIT;
        if (i !== null && height <= tall) { found = i; break; }
      }
    }
    hooks.onHover(found);
  }
  const leave = () => hooks.onHover(null);
  const grab = () => { touched = true; flight = null; };
  canvas.addEventListener("pointermove", pick);
  canvas.addEventListener("pointerdown", pick);
  canvas.addEventListener("pointerleave", leave);
  controls.addEventListener("start", grab);

  const sizes = new ResizeObserver(resize);
  sizes.observe(canvas);
  const sight = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; });
  sight.observe(canvas);
  resize();
  frame = requestAnimationFrame((now) => { last = now; tick(now); });

  return {
    setValues(next: Float32Array) {
      if (next === current) return;
      // Start from what is on screen now, even halfway through an earlier change.
      const m = uniforms.morph.value;
      for (let i = 0; i < count; i++) from.setX(i, from.getX(i) * (1 - m) + to.getX(i) * m);
      to.set(clean(next));
      from.needsUpdate = to.needsUpdate = true;
      current = next;
      uniforms.morph.value = calm ? 1 : 0;
      morphing = !calm;
      scatter();
      dirty = true;
    },
    setPicked(index: number | null) { uniforms.picked.value = index ?? -1; dirty = true; },
    setView(next: View) {
      view = next;
      touched = false;
      wander = 0;
      flight = { from: camera.position.clone(), to: seat(next), at: 0 };
    },
    play() {
      if (calm) return;
      uniforms.front.value = 0;
      playing = true;
    },
    stop() {
      playing = false;
      uniforms.front.value = count + 99;
      dirty = true;
    },
    dispose() {
      cancelAnimationFrame(frame);
      sizes.disconnect();
      sight.disconnect();
      canvas.removeEventListener("pointermove", pick);
      canvas.removeEventListener("pointerdown", pick);
      canvas.removeEventListener("pointerleave", leave);
      controls.dispose();
      cleanUp.forEach((f) => f());
      [box, columns, dust, columnMaterial, dustMaterial].forEach((o) => o.dispose());
      renderer.dispose();
    },
  };
}
