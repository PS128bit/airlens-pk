import * as THREE from "three";
import { speckPlaces, STAGES } from "./journey";
import { glsl, RAMP_GLSL } from "./ramp";

const BACKGROUND = "#150f26";
// Where the camera stands for each stage: [x, y, z]
const SEATS: [number, number, number][] = [[-3, 9, 21], [0, 5.6, 22], [-7, 8.5, 19], [-6, 15, 27]];

/** Specks of dust that move from stage to stage. Each one stands for the same number of readings. */
export function createFlow(canvas: HTMLCanvasElement, count: number, calm: boolean) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setClearColor(new THREE.Color().setStyle(BACKGROUND, THREE.LinearSRGBColorSpace));
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 200);

  const places = speckPlaces(count);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(places.stages[0], 3));
  places.stages.slice(1).forEach((p, i) => geometry.setAttribute(`stage${i + 1}`, new THREE.BufferAttribute(p, 3)));
  geometry.setAttribute("level", new THREE.BufferAttribute(places.level, 1));
  geometry.setAttribute("bad", new THREE.BufferAttribute(places.bad, 1));
  geometry.setAttribute("seed", new THREE.BufferAttribute(places.seed, 1));
  const uniforms = { stage: { value: 0 }, clock: { value: 0 }, size: { value: 90 } };
  const material = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: `
      attribute vec3 stage1, stage2, stage3; attribute float level, bad, seed;
      uniform float stage, clock, size;
      varying vec3 tint; varying float solid;
      ${RAMP_GLSL}
      // Specks leave one after another, so a change reads as a flow and not a jump.
      float leg(float n) { float t = clamp((stage - n) * 1.6 - seed * 0.6, 0.0, 1.0); return t * t * (3.0 - 2.0 * t); }
      void main() {
        float a = leg(0.0), b = leg(1.0), c = leg(2.0);
        vec3 first = position;
        first.y = mod(position.y + clock * (0.25 + seed * 0.3), 5.2);
        vec3 p = mix(mix(mix(first, stage1, a), stage2, b), stage3, c);
        // An arc on the way, so paths do not cross in a flat line.
        p.y += (1.0 - bad) * 1.6 * (sin(a * 3.1416) * 0.6 + sin(b * 3.1416) + sin(c * 3.1416) * 1.5) * (0.4 + seed);
        p.x += sin(clock * 0.6 + seed * 40.0) * 0.03;
        vec3 raw = vec3(0.60, 0.55, 0.70), kept = vec3(${glsl("#5fb9cf")}), hour = vec3(${glsl("#8d84e0")});
        vec3 good = mix(mix(mix(raw, kept, a), hour, b), ramp(level), c);
        tint = mix(good, vec3(${glsl("#fb7f68")}), bad * smoothstep(0.0, 0.35, stage));
        solid = mix(mix(sin(first.y / 5.2 * 3.1416), 1.0, a), mix(1.0, 0.45, c), bad * b);
        vec4 view = viewMatrix * vec4(p, 1.0);
        gl_PointSize = size * (0.8 + seed * 0.5 + bad * a * 0.9 + c * (1.0 - bad) * 0.5) / -view.z;
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: `
      varying vec3 tint; varying float solid;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        if (d > 1.0) discard;
        gl_FragColor = vec4(tint, solid * smoothstep(1.0, 0.35, d) * 0.92);
      }`,
  });
  const specks = new THREE.Points(geometry, material);
  specks.frustumCulled = false;
  scene.add(specks);

  let want = 0, frame = 0, last = 0, visible = false, dirty = true, back = 1;
  const seat = new THREE.Vector3(), next = new THREE.Vector3();
  function aim() {
    const s = Math.min(Math.max(uniforms.stage.value, 0), STAGES - 1), i = Math.min(Math.floor(s), STAGES - 2), t = s - i;
    seat.fromArray(SEATS[i]).lerp(next.fromArray(SEATS[i + 1]), t * t * (3 - 2 * t)).multiplyScalar(back);
    const sway = calm ? 0 : Math.sin(uniforms.clock.value * 0.12) * 0.12;
    camera.position.set(seat.x * Math.cos(sway) + seat.z * Math.sin(sway), seat.y, seat.z * Math.cos(sway) - seat.x * Math.sin(sway));
    camera.lookAt(0, 0.6, 0);
  }
  function resize() {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const wide = w > 900;
    back = wide ? Math.max(1.42, 2.4 / camera.aspect) : Math.max(1, 1.55 / camera.aspect);
    // Leave room for the words: on the left on a wide screen, at the bottom on a phone.
    if (wide) camera.setViewOffset(w, h, -w * 0.2, 0, w, h);
    else camera.setViewOffset(w, h, 0, h * 0.2, w, h);
    camera.updateProjectionMatrix();
    uniforms.size.value = h * 0.21 * Math.min(window.devicePixelRatio, 2) * (wide ? 1 : 1.25);
    dirty = true;
  }
  function tick(now: number) {
    frame = requestAnimationFrame(tick);
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    if (!visible || document.hidden) return;
    const gap = want - uniforms.stage.value;
    if (Math.abs(gap) > 0.0005) {
      uniforms.stage.value = calm ? want : uniforms.stage.value + gap * Math.min(dt * 5, 1);
      dirty = true;
    }
    if (calm && !dirty) return;
    if (!calm) uniforms.clock.value += dt;
    aim();
    renderer.render(scene, camera);
    dirty = false;
  }
  const sizes = new ResizeObserver(resize);
  sizes.observe(canvas);
  const sight = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; dirty = true; });
  sight.observe(canvas);
  resize();
  frame = requestAnimationFrame((now) => { last = now; tick(now); });

  return {
    /** 0 to 3. With less motion asked for, only whole stages are shown. */
    setStage(stage: number) { want = calm ? Math.round(stage) : stage; },
    dispose() {
      cancelAnimationFrame(frame);
      sizes.disconnect();
      sight.disconnect();
      geometry.dispose();
      material.dispose();
      renderer.dispose();
    },
  };
}
