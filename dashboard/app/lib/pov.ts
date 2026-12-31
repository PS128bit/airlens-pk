import * as THREE from "three";
import { type City, hazePerMetre } from "./air";
import { buildRoof, buildTown, EYE, random, ROOF } from "./town";

const SUN = new THREE.Vector3(0.42, 0.25, -0.87).normalize(); // low, and ahead of the viewer
const HAZE_DEPTH = 320; // metres: how thick the smog layer is overhead

// One haze for the sky and for every surface, so the town fades into the same air it stands in.
const HAZE = `
  uniform float haze, clock;
  uniform vec3 sunWay;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }
  float drift(vec2 p) { return noise(p) * 0.6 + noise(p * 2.3 + 7.0) * 0.3 + noise(p * 5.1) * 0.1; }
  vec3 airColour(vec3 way) {
    float thick = 1.0 - exp(-haze * 620.0);
    float toSun = max(dot(way, sunWay), 0.0);
    vec3 clean = vec3(0.36, 0.45, 0.54), smog = mix(vec3(0.335, 0.258, 0.158), vec3(0.235, 0.163, 0.085), smoothstep(0.0018, 0.0034, haze));
    vec3 glow = mix(vec3(0.60, 0.42, 0.22), vec3(0.62, 0.30, 0.08), thick);
    return mix(clean, smog, thick) + glow * (pow(toSun, 5.0) * 0.42 + pow(toSun, 40.0) * 0.4 * (1.0 - thick * 0.5));
  }`;

type Uniforms = Record<"haze" | "clock" | "sunWay", THREE.IUniform>;

/** A normal lit material, plus windows or bricks drawn by the shader, plus the haze. */
function painter(shared: Uniforms) {
  const all: THREE.Material[] = [];
  const paint = (kind: "house" | "brick" | "plain" | "leaf", options: THREE.MeshStandardMaterialParameters = {}) => {
    const material = new THREE.MeshStandardMaterial({ roughness: 0.92, ...options });
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, shared);
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", `#include <common>
          varying vec3 seen, body, facing; flat varying vec3 size;`)
        .replace("#include <project_vertex>", `#include <project_vertex>
          mat4 place = modelMatrix;
          size = vec3(1.0);
          #ifdef USE_INSTANCING
            place = place * instanceMatrix;
            size = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
          #endif
          seen = (place * vec4(transformed, 1.0)).xyz;
          body = position * size;
          facing = normal;`);
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", `#include <common>
          varying vec3 seen, body, facing; flat varying vec3 size;
          ${HAZE}`)
        .replace("#include <color_fragment>", `#include <color_fragment>
          ${SURFACE[kind]}`)
        .replace("#include <tonemapping_fragment>", `
          vec3 path = seen - cameraPosition;
          float far = length(path);
          vec3 way = path / far;
          float bank = drift(seen.xz / 90.0 + vec2(clock * 0.012, clock * 0.02));
          float low = mix(1.6, 0.8, smoothstep(0.0, 45.0, seen.y)); // smoke lies thickest near the ground;
          float seenThrough = exp(-haze * far * low * (0.72 + 0.56 * bank));
          gl_FragColor.rgb = mix(airColour(way), gl_FragColor.rgb, seenThrough);
          #include <tonemapping_fragment>`);
    };
    material.customProgramCacheKey = () => kind;
    all.push(material);
    return material;
  };
  return { paint, all };
}

const SURFACE = {
  plain: "diffuseColor.rgb *= 0.86 + 0.28 * noise(seen.xz * 1.7 + seen.y * 2.1);",
  leaf: "diffuseColor.rgb *= (0.45 + 0.7 * noise(seen.xz * 2.1 + seen.y * 2.7)) * (0.55 + 0.9 * noise(seen.xy * 9.0 + seen.z * 7.0));",
  brick: `
    vec2 wall = vec2(abs(facing.z) > 0.5 ? body.x : body.z, body.y) / vec2(0.235, 0.078);
    float course = floor(wall.y);
    wall.x += mod(course, 2.0) * 0.5;
    vec2 inBrick = fract(wall);
    float joint = min(smoothstep(0.0, 0.05, inBrick.x) * smoothstep(1.0, 0.95, inBrick.x), smoothstep(0.0, 0.13, inBrick.y) * smoothstep(1.0, 0.87, inBrick.y));
    vec3 one = diffuseColor.rgb * (0.7 + 0.55 * hash(vec2(floor(wall.x), course))) * (0.85 + 0.3 * noise(seen.xy * 60.0));
    diffuseColor.rgb = mix(vec3(0.36, 0.31, 0.26), one, joint);`,
  house: `
    float stain = noise(vec2(body.x + body.z, body.y * 0.35) * 1.3 + size.xy * 9.0);
    diffuseColor.rgb *= 0.74 + 0.4 * stain;
    if (facing.y > 0.5) {
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.37, 0.31), 0.65);
    } else if (size.y > 3.4) {
      bool front = abs(facing.z) > 0.5;
      float across = front ? body.x + size.x * 0.5 : body.z + size.z * 0.5;
      float wide = front ? size.x : size.z;
      float bays = max(floor(wide / 2.9), 1.0), storeys = max(floor(size.y / 3.1), 1.0);
      vec2 grid = vec2(across / wide * bays, body.y / size.y * storeys);
      vec2 cell = fract(grid), id = floor(grid) + floor(size.xz * 97.0);
      float pick = hash(id);
      float w = pick < 0.2 ? 0.30 : 0.19, h0 = pick < 0.2 ? 0.05 : 0.32;
      float open = step(abs(cell.x - 0.5), w) * step(h0, cell.y) * step(cell.y, 0.76) * step(0.13, pick);
      float frame = step(abs(cell.x - 0.5), w + 0.035) * step(h0 - 0.03, cell.y) * step(cell.y, 0.79) * step(0.13, pick);
      vec3 inside = mix(vec3(0.05, 0.05, 0.055), vec3(0.13, 0.10, 0.07), hash(id + 3.0));
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.22, frame);
      diffuseColor.rgb = mix(diffuseColor.rgb, inside, open);
      float ledge = smoothstep(0.04, 0.0, abs(cell.y - 0.02));
      diffuseColor.rgb *= 1.0 - 0.35 * ledge;
    }`,
};

/** The view from the roof. `pm25` sets how thick the air is; everything else follows from it. */
export function createView(canvas: HTMLCanvasElement, city: City, pm25: number, calm: boolean) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const small = canvas.clientWidth < 700;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, small ? 1.5 : 1.75));

  const shared: Uniforms = { haze: { value: hazePerMetre(pm25) }, clock: { value: 0 }, sunWay: { value: SUN } };
  const { paint } = painter(shared);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(58, 1, 0.05, 12000);
  camera.rotation.order = "YXZ";

  const sky = new THREE.Mesh(new THREE.SphereGeometry(9000, 48, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: shared,
    vertexShader: "varying vec3 way; void main() { way = normalize(position); gl_Position = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0); }",
    fragmentShader: `
      varying vec3 way;
      ${HAZE}
      void main() {
        vec3 w = normalize(way);
        float up = max(w.y, 0.0), toSun = max(dot(w, sunWay), 0.0);
        vec3 c = mix(vec3(0.46, 0.57, 0.66), vec3(0.10, 0.22, 0.44), pow(up, 0.55));
        vec2 flat_ = w.xz / (up + 0.12);
        float cloud = smoothstep(0.52, 0.85, drift(flat_ * 0.9 + clock * 0.004)) * smoothstep(0.04, 0.3, up);
        c = mix(c, vec3(0.86, 0.80, 0.74), cloud * 0.45);
        float layer = haze * ${HAZE_DEPTH.toFixed(1)} / (up + 0.035);
        layer *= 0.85 + 0.3 * drift(w.xz * 3.0 + clock * 0.006);
        c = mix(airColour(w), c, exp(-layer));
        // Smog lets red light through more easily than blue, so the sun turns orange and then disappears.
        float sunPath = haze * ${HAZE_DEPTH.toFixed(1)} / (sunWay.y + 0.035);
        vec3 disc = vec3(30.0, 23.0, 14.0) * exp(-sunPath * vec3(1.0, 1.55, 2.3));
        c += disc * smoothstep(0.99992, 0.99996, dot(w, sunWay));
        c += disc * 0.012 * pow(toSun, 420.0);
        c += (hash(gl_FragCoord.xy) - 0.5) * 0.007; // breaks up colour bands in a smooth sky
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  sky.renderOrder = -1;
  sky.frustumCulled = false;
  scene.add(sky);

  const sun = new THREE.DirectionalLight("#ffd9a8", 3);
  sun.position.copy(SUN).multiplyScalar(300).add(new THREE.Vector3(0, 0, -90));
  sun.target.position.set(0, 0, -90);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(small ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -130, right: 130, top: 110, bottom: -110, near: 10, far: 700 });
  sun.shadow.bias = -0.0008;
  sun.shadow.normalBias = 0.05;
  const ambient = new THREE.HemisphereLight("#cfd8e2", "#6d5a45", 1.5);
  scene.add(sun, sun.target, ambient);

  const roof = buildRoof(paint);
  scene.add(roof);
  const towns = new Map<City, THREE.Group>();
  let shown = city;
  function show(next: City) {
    if (!towns.has(next)) {
      const town = buildTown(next, paint, small);
      towns.set(next, town);
      scene.add(town);
    }
    towns.forEach((town, name) => { town.visible = name === next; });
    shown = next;
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;
  }
  show(city);

  // Drifting smoke: big soft puffs between the houses, thicker when the air is worse
  const rng = random(11), PUFFS = small ? 26 : 46;
  const puffs = new THREE.InstancedBufferGeometry();
  const card = new THREE.PlaneGeometry(1, 1);
  puffs.index = card.index;
  puffs.setAttribute("position", card.attributes.position);
  puffs.instanceCount = PUFFS;
  const seats = Array.from({ length: PUFFS }, () => { const z = -45 - rng() ** 1.6 * 420; return [(rng() - 0.5) * (120 - z * 1.7), 5 + rng() * 9, z, rng()]; }).sort((a, b) => a[2] - b[2]);
  puffs.setAttribute("seat", new THREE.InstancedBufferAttribute(new Float32Array(seats.flat()), 4));
  const smoke = new THREE.Mesh(puffs, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: shared,
    vertexShader: `
      attribute vec4 seat; uniform float clock; varying vec2 at; varying vec3 seen; varying float seed;
      void main() {
        float wide = 40.0 + seat.w * 60.0;
        vec3 centre = seat.xyz;
        centre.x += mod(clock * (0.7 + seat.w) + seat.w * 400.0, 320.0) - 160.0;
        vec3 right = normalize(vec3(viewMatrix[0][0], 0.0, viewMatrix[2][0]));
        seen = centre + right * position.x * wide + vec3(0, 1, 0) * position.y * wide * 0.32;
        at = position.xy * 2.0; seed = seat.w * 40.0 + (centre.x - seat.x) / 320.0;
        gl_Position = projectionMatrix * viewMatrix * vec4(seen, 1.0);
      }`,
    fragmentShader: `
      varying vec2 at; varying vec3 seen; varying float seed;
      ${HAZE}
      void main() {
        float edge = smoothstep(1.0, 0.1, length(at));
        float body = smoothstep(0.32, 0.8, drift(at * vec2(2.2, 1.3) + seed + clock * 0.02));
        float amount = edge * body * clamp((haze - 0.0003) * 520.0, 0.0, 0.8);
        gl_FragColor = vec4(airColour(normalize(seen - cameraPosition)) * 1.06, amount);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  smoke.frustumCulled = false;
  scene.add(smoke);

  // Steam from the chai
  const steam = new THREE.Mesh(new THREE.PlaneGeometry(0.09, 0.2).translate(0, 0.1, 0), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { clock: shared.clock },
    vertexShader: "varying vec2 at; void main() { at = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `
      uniform float clock; varying vec2 at;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
      void main() {
        float bend = (noise(vec2(at.y * 3.0 - clock * 0.7, 1.0)) - 0.5) * 0.7 * at.y;
        float strand = smoothstep(0.22, 0.0, abs(at.x - 0.5 + bend)) * smoothstep(0.0, 0.12, at.y) * smoothstep(1.0, 0.25, at.y);
        gl_FragColor = vec4(vec3(0.95, 0.9, 0.84), strand * noise(vec2(at.x * 5.0, at.y * 6.0 - clock * 1.3)) * 0.4);
      }`,
  }));
  steam.position.set(0.16, ROOF + 1.09, -2.27);
  scene.add(steam);

  // Kites (the birds) circling
  const wing = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute([0, 0, -0.22, 0.85, 0.02, 0.1, 0, 0, 0.2, 0, 0, -0.22, 0, 0, 0.2, -0.85, 0.02, 0.1], 3));
  wing.computeVertexNormals();
  const feather = paint("plain", { color: "#2c241d", side: THREE.DoubleSide });
  const birds = Array.from({ length: 9 }, (_, i) => {
    const bird = new THREE.Mesh(wing, feather);
    scene.add(bird);
    return { bird, radius: 14 + rng() * 30, speed: 0.12 + rng() * 0.12, phase: rng() * 6.3, x: -40 + i * 13, y: 30 + rng() * 22, z: -90 - rng() * 110 };
  });

  // Looking around
  const look = { yaw: 0, pitch: 0, wantYaw: 0, wantPitch: 0 };
  const aim = (e: PointerEvent) => {
    if (e.pointerType !== "mouse" || calm) return;
    look.wantYaw = -((e.clientX / window.innerWidth) * 2 - 1) * 0.3;
    look.wantPitch = -((e.clientY / window.innerHeight) * 2 - 1) * 0.07;
  };
  window.addEventListener("pointermove", aim);

  let from = Math.log(pm25), to = from, at = 1;
  let frame = 0, last = 0, visible = true, dirty = true, tilt = -0.045;

  function air(level: number) {
    const haze = hazePerMetre(level);
    shared.haze.value = haze;
    const sunPath = (haze * HAZE_DEPTH) / (SUN.y + 0.035);
    sun.intensity = 4.2 * Math.exp(-sunPath * 1.3);
    sun.color.setRGB(1, 0.86 * Math.exp(-sunPath * 0.35), 0.66 * Math.exp(-sunPath * 0.8));
    ambient.intensity = 1.25 + 0.55 * (1 - Math.exp(-haze * 600));
    ambient.color.setRGB(0.80, 0.80 - 0.06 * Math.min(haze * 500, 1), 0.84 - 0.24 * Math.min(haze * 500, 1));
  }
  air(pm25);

  function resize() {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = w < h ? 60 : 52;
    tilt = w < h ? -0.07 : -0.045; // on a phone the wheel covers the bottom, so look further down
    camera.updateProjectionMatrix();
    dirty = true;
  }

  function tick(now: number) {
    frame = requestAnimationFrame(tick);
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    if (!visible || document.hidden) return;
    if (at < 1) {
      at = calm ? 1 : Math.min(at + dt / 1.1, 1);
      air(Math.exp(from + (to - from) * at * at * (3 - 2 * at)));
      dirty = true;
    }
    if (calm && !dirty) return;
    if (!calm) shared.clock.value += dt;
    const t = shared.clock.value;
    look.yaw += (look.wantYaw - look.yaw) * Math.min(dt * 2.5, 1);
    look.pitch += (look.wantPitch - look.pitch) * Math.min(dt * 2.5, 1);
    // Standing still is never quite still: breathing, and weight moving from foot to foot.
    camera.position.set(Math.sin(t * 0.43) * 0.022, EYE + Math.sin(t * 1.25) * 0.007, 0);
    camera.rotation.set(look.pitch + tilt + Math.sin(t * 0.61) * 0.0022, look.yaw + Math.sin(t * 0.37) * 0.004, Math.sin(t * 0.29) * 0.0025);
    for (const b of birds) {
      const a = b.phase + t * b.speed;
      b.bird.position.set(b.x + Math.cos(a) * b.radius, b.y + Math.sin(t * 0.3 + b.phase) * 2, b.z + Math.sin(a) * b.radius);
      b.bird.rotation.set(0, -a, 0.3);
    }
    renderer.render(scene, camera);
    dirty = false;
  }

  const sizes = new ResizeObserver(resize);
  sizes.observe(canvas);
  const sight = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; });
  sight.observe(canvas);
  resize();
  frame = requestAnimationFrame((now) => { last = now; tick(now); });

  return {
    setLevel(next: number) {
      from = Math.log(shared.haze.value / hazePerMetre(1)); // from what is on screen now;
      to = Math.log(next);
      at = 0;
      dirty = true;
    },
    setCity(next: City) { if (next !== shown) { show(next); dirty = true; } },
    dispose() {
      cancelAnimationFrame(frame);
      sizes.disconnect();
      sight.disconnect();
      window.removeEventListener("pointermove", aim);
      scene.traverse((o) => {
        const mesh = o as THREE.Mesh;
        mesh.geometry?.dispose();
        for (const m of [mesh.material].flat()) m?.dispose();
      });
      renderer.dispose();
    },
  };
}
