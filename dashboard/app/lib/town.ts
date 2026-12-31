import * as THREE from "three";
import { mergeGeometries, mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { City } from "./air";

// The town seen from the roof. Everything is in metres and the viewer looks along -z.
export const ROOF = 10.6;
export const EYE = ROOF + 1.68;

/** The same numbers every time, so the town never changes between visits. */
export function random(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Paint = (kind: "house" | "brick" | "plain" | "leaf", options?: THREE.MeshStandardMaterialParameters) => THREE.MeshStandardMaterial;
type Piece = { x: number; y: number; z: number; w: number; h: number; d: number; turn: number; colour: THREE.Color };

const LAHORE = ["#b5764f", "#a8623f", "#c08a62", "#cbb08c", "#d9c9ac", "#9c5a3c", "#c79f78", "#b9a58a", "#8f6a52"];
const ISLAMABAD = ["#e4ddd0", "#d8cdb9", "#efe9dd", "#c9bda6", "#dcd6cc", "#c4a98a", "#e9e2d2"];

export const LANDMARK = {
  Lahore: { x: -150, z: -520 },
  Islamabad: { x: 70, z: -760 },
};

const street = (z: number) => -16 - Math.sin(z / 170) * 22 + z * 0.12;

export function buildTown(city: City, paint: Paint, light: boolean) {
  const group = new THREE.Group();
  const rng = random(city === "Lahore" ? 7 : 23);
  const between = (a: number, b: number) => a + rng() * (b - a);
  const palette = (city === "Lahore" ? LAHORE : ISLAMABAD).map((c) => new THREE.Color(c));
  const green = city === "Islamabad";
  const spot = LANDMARK[city];

  const houses: Piece[] = [], trims: Piece[] = [], tanks: Piece[] = [], crowns: Piece[] = [], trunks: Piece[] = [], cloths: Piece[] = [];
  const cell = green ? 17 : 12.5;
  const deep = light ? 900 : 1500;

  for (let z = -15; z > -deep; z -= cell) {
    const reach = Math.min(70 - z * 1.75, 1100);
    for (let x = -reach; x < reach; x += cell) {
      const px = x + between(-1.4, 1.4), pz = z + between(-1.4, 1.4);
      const away = Math.hypot(px, pz);
      if (Math.abs(px - street(pz)) < 9 || Math.abs((pz + 5000) % 132) < 7) continue;
      const clear = city === "Lahore" ? 110 : 150;
      if (Math.hypot(px - spot.x, (pz - spot.z) * (pz > spot.z ? 0.62 : 1)) < clear) continue;
      if (city === "Lahore" && Math.hypot(px - 190, pz + 900) < 100) continue;
      if (away > 700 && rng() < 0.35) continue;
      if (rng() < (green ? 0.3 : 0.07)) {
        const h = between(5, green ? 11 : 9);
        const colour = new THREE.Color().setHSL(between(0.2, 0.29), between(0.2, 0.36), between(0.13, 0.21));
        trunks.push({ x: px, y: 0, z: pz, w: 0.35, h: h * 0.6, d: 0.35, turn: 0, colour: new THREE.Color("#4a3a2b") });
        for (let i = 0; i < (away < 260 ? 5 : 2); i++) {
          const s = between(2.4, 4.4);
          crowns.push({ x: px + between(-1.8, 1.8), y: h * 0.62 + between(0, h * 0.35), z: pz + between(-1.8, 1.8), w: s, h: s * between(0.7, 0.95), d: s, turn: rng() * 6, colour });
        }
        continue;
      }
      const floors = rng() < 0.05 && away > 170 ? Math.round(between(4, 7)) : rng() < 0.35 ? 1 : rng() < 0.82 ? 2 : 3;
      // Houses right below the roof stay low, so the view opens over them.
      const h = Math.min(floors * 3.25 + between(0.3, 1.1), away < 45 ? 6.6 : 99);
      const w = cell * between(0.78, 1.02), d = cell * between(0.78, 1.02);
      const turn = green ? between(-0.05, 0.05) : between(-0.13, 0.13);
      const colour = palette[Math.floor(rng() * palette.length)].clone().offsetHSL(between(-0.012, 0.012), between(-0.05, 0.05), between(-0.07, 0.05));
      houses.push({ x: px, y: 0, z: pz, w, h, d, turn, colour });

      const cos = Math.cos(turn), sin = Math.sin(turn);
      const onRoof = (list: Piece[], ox: number, oz: number, y: number, pw: number, ph: number, pd: number, tint: THREE.Color) =>
        list.push({ x: px + ox * cos + oz * sin, y, z: pz - ox * sin + oz * cos, w: pw, h: ph, d: pd, turn, colour: tint });
      if (away < 340) {
        const wall = colour.clone().offsetHSL(0, -0.03, 0.04);
        onRoof(trims, 0, d / 2 - 0.11, h, w, 0.95, 0.22, wall);
        onRoof(trims, 0, -d / 2 + 0.11, h, w, 0.95, 0.22, wall);
        onRoof(trims, w / 2 - 0.11, 0, h, 0.22, 0.95, d, wall);
        onRoof(trims, -w / 2 + 0.11, 0, h, 0.22, 0.95, d, wall);
      }
      if (away < 700 && rng() < 0.62) onRoof(houses, w * between(-0.28, 0.28), d * between(-0.28, 0.1), h, between(2.6, 4), 2.7, between(2.6, 3.6), colour);
      if (away < 520 && rng() < 0.75) {
        const tint = new THREE.Color(["#2f5f8c", "#1f2326", "#d8d5cb", "#3a6f9e"][Math.floor(rng() * 4)]);
        const y = h + between(0.4, 1.1), ox = w * between(-0.33, 0.33), oz = d * between(-0.3, 0.3);
        onRoof(tanks, ox, oz, y, 1.35, 1.6, 1.35, tint);
        onRoof(trims, ox, oz, h, 1.2, y - h, 1.2, new THREE.Color("#8d8579"));
      }
      if (away > 22 && away < 150 && rng() < 0.42) {
        const tints = ["#a8564a", "#e8e4da", "#6f8f98", "#c9a566", "#80667a", "#e6d9c0", "#d3cdc0", "#7f8a6a"];
        const oz = d * between(0.05, 0.35);
        for (let i = 0; i < 8; i++) {
          if (rng() < 0.3) continue;
          const drop = between(0.5, 1.15);
          onRoof(cloths, -w * 0.38 + i * w * 0.1, oz, h + 2.05 - drop, between(0.45, 0.85), drop, 1, new THREE.Color(tints[Math.floor(rng() * tints.length)]));
        }
        onRoof(trims, -w * 0.46, oz, h, 0.08, 2.2, 0.08, new THREE.Color("#5a5148"));
        onRoof(trims, w * 0.4, oz, h, 0.08, 2.2, 0.08, new THREE.Color("#5a5148"));
      }
    }
  }

  const cube = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  const add = (list: Piece[], geometry: THREE.BufferGeometry, material: THREE.Material, near = false) => {
    const mesh = new THREE.InstancedMesh(geometry, material, list.length);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
    list.forEach((p, i) => {
      m.compose(new THREE.Vector3(p.x, p.y, p.z), q.setFromAxisAngle(up, p.turn), new THREE.Vector3(p.w, p.h, p.d));
      mesh.setMatrixAt(i, m);
      mesh.setColorAt(i, p.colour);
    });
    mesh.frustumCulled = false;
    mesh.castShadow = mesh.receiveShadow = near;
    group.add(mesh);
  };
  add(houses, cube, paint("house"), true);
  add(trims, cube, paint("plain"), true);
  const tank = mergeGeometries([
    new THREE.CylinderGeometry(0.5, 0.5, 0.86, 14).translate(0, 0.43, 0),
    new THREE.CylinderGeometry(0.16, 0.48, 0.14, 14).translate(0, 0.93, 0),
  ]);
  add(tanks, tank, paint("plain", { roughness: 0.55 }), true);
  add(trunks, new THREE.CylinderGeometry(0.5, 0.8, 1, 5).translate(0, 0.5, 0), paint("plain"));
  add(crowns, crown(rng), paint("leaf"), true);
  add(cloths, new THREE.PlaneGeometry(1, 1, 4, 4).translate(0, 0.5, 0), paint("plain", { side: THREE.DoubleSide }));

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000).rotateX(-Math.PI / 2), paint("plain", { color: green ? "#5f6142" : "#7a6a55" }));
  ground.receiveShadow = true;
  group.add(ground, poles(paint));
  group.add(city === "Lahore" ? lahoreLandmarks(paint) : islamabadLandmarks(paint));
  return group;
}

/** A lumpy ball, so that several together look like leaves and not like balloons. */
function crown(rng: () => number) {
  const ball = new THREE.IcosahedronGeometry(1, 3);
  const at = ball.attributes.position;
  const moved = new Map<string, number>();
  for (let i = 0; i < at.count; i++) {
    const key = [at.getX(i), at.getY(i), at.getZ(i)].map((v) => v.toFixed(3)).join();
    if (!moved.has(key)) moved.set(key, 0.78 + rng() * 0.4);
    const s = moved.get(key)!;
    at.setXYZ(i, at.getX(i) * s, at.getY(i) * s, at.getZ(i) * s);
  }
  ball.deleteAttribute("uv");
  ball.deleteAttribute("normal"); // so that neighbouring faces join up and shade smoothly
  const joined = mergeVertices(ball);
  joined.computeVertexNormals();
  return joined;
}

/** Electric poles along the street, with sagging wires between them. */
function poles(paint: Paint) {
  const group = new THREE.Group();
  const parts: THREE.BufferGeometry[] = [], wires: number[] = [];
  const spots = Array.from({ length: 6 }, (_, i) => new THREE.Vector3(street(-10 - i * 34) + 7.5, 0, -10 - i * 34));
  for (const p of spots) {
    parts.push(new THREE.CylinderGeometry(0.11, 0.17, 10.4, 8).translate(p.x, 5.2, p.z));
    parts.push(new THREE.BoxGeometry(2.3, 0.12, 0.12).translate(p.x, 9.9, p.z), new THREE.BoxGeometry(1.7, 0.1, 0.1).translate(p.x, 9.1, p.z));
    parts.push(new THREE.BoxGeometry(0.7, 0.9, 0.6).translate(p.x + 0.45, 7.6, p.z));
  }
  const hang = (a: THREE.Vector3, b: THREE.Vector3, sag: number) => {
    for (let s = 0; s < 14; s++) {
      for (const t of [s / 14, (s + 1) / 14]) wires.push(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t - sag * 4 * t * (1 - t), a.z + (b.z - a.z) * t);
    }
  };
  for (let i = 1; i < spots.length; i++) {
    for (const [ox, y] of [[-1.05, 9.95], [-0.35, 9.95], [0.35, 9.95], [1.05, 9.95], [-0.7, 9.15], [0.7, 9.15]]) {
      hang(new THREE.Vector3(spots[i - 1].x + ox, y, spots[i - 1].z), new THREE.Vector3(spots[i].x + ox, y, spots[i].z), 0.8 + (i % 3) * 0.2);
    }
  }
  const mesh = new THREE.Mesh(mergeGeometries(parts), paint("plain", { color: "#6f675c" }));
  mesh.castShadow = true;
  const line = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(wires, 3)),
    new THREE.LineBasicMaterial({ color: "#1b1815" }));
  group.add(mesh, line);
  return group;
}

const lathe = (points: [number, number][], turns = 24) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), turns);
/** An onion dome, 1 wide and about 1.3 tall. */
const DOME: [number, number][] = [[0.4, 0], [0.42, 0.12], [0.49, 0.3], [0.5, 0.45], [0.46, 0.62], [0.36, 0.8], [0.2, 0.96], [0.08, 1.06], [0.03, 1.16], [0.03, 1.32], [0, 1.34]];

function solid(parts: THREE.BufferGeometry[], material: THREE.Material) {
  const mesh = new THREE.Mesh(mergeGeometries(parts.map((p) => {
    const flat = p.index ? p.toNonIndexed() : p;
    flat.deleteAttribute("uv");
    return flat;
  })), material);
  return mesh;
}

function lahoreLandmarks(paint: Paint) {
  const stone: THREE.BufferGeometry[] = [], marble: THREE.BufferGeometry[] = [], dark: THREE.BufferGeometry[] = [];
  const box = (list: THREE.BufferGeometry[], w: number, h: number, d: number, x: number, y: number, z: number) => list.push(new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z));
  const arch = (w: number, h: number, x: number, y: number, z: number) => {
    const s = new THREE.Shape().moveTo(-w / 2, 0).lineTo(-w / 2, h * 0.55).quadraticCurveTo(-w / 2, h * 0.86, 0, h).quadraticCurveTo(w / 2, h * 0.86, w / 2, h * 0.55).lineTo(w / 2, 0);
    dark.push(new THREE.ShapeGeometry(s, 8).translate(x, y, z));
  };
  const dome = (size: number, x: number, y: number, z: number) => marble.push(lathe(DOME).scale(size, size, size).translate(x, y, z));
  // Badshahi Mosque: courtyard wall with four tall minarets, and the prayer hall behind
  box(stone, 170, 4, 170, 0, 0, 0);
  box(stone, 164, 8, 3, 0, 4, 82);
  box(stone, 3, 8, 164, -82, 4, 0);
  box(stone, 3, 8, 164, 82, 4, 0);
  box(stone, 22, 19, 16, 0, 4, 82);
  arch(9, 13, 0, 5, 90.3);
  for (let i = 0; i < 9; i++) for (const side of [-1, 1]) arch(5, 5.6, side * (17 + i * 7.2), 5, 83.7);
  box(stone, 84, 19, 26, 0, 4, -62);
  box(stone, 24, 27, 6, 0, 4, -48);
  arch(14, 21, 0, 5, -44.8);
  for (const side of [-1, 1]) for (let i = 0; i < 5; i++) arch(4.6, 9, side * (16 + i * 6), 5, -48.8);
  dome(24, 0, 23, -62);
  dome(17, -27, 23, -62);
  dome(17, 27, 23, -62);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const x = sx * 82, z = sz * 82;
      stone.push(lathe([[5.2, 0], [4.9, 6], [4.3, 18], [5, 18.5], [5, 19.5], [4, 20], [3.6, 33], [4.6, 33.6], [4.6, 34.6], [3.3, 35], [3, 45], [4.3, 45.6], [4.3, 46.4], [0, 46.5]], 8).translate(x, 0, z));
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        stone.push(new THREE.CylinderGeometry(0.28, 0.28, 4.6, 5).translate(x + Math.cos(a) * 2.7, 48.7, z + Math.sin(a) * 2.7));
      }
      stone.push(new THREE.CylinderGeometry(3.5, 3.5, 0.5, 8).translate(x, 51.2, z));
      dome(6, x, 51.4, z);
    }
    for (const sz of [-75, -49]) {
      stone.push(lathe([[2, 0], [1.8, 24], [2.3, 24.5], [0, 25]], 8).translate(sx * 42, 4, sz));
      dome(4, sx * 42, 28.6, sz);
    }
  }
  const mosque = new THREE.Group();
  mosque.add(solid(stone, paint("plain", { color: "#a3492f" })), solid(marble, paint("plain", { color: "#ece6da", roughness: 0.5 })), solid(dark, paint("plain", { color: "#3a1c14" })));
  mosque.position.set(LANDMARK.Lahore.x, 0, LANDMARK.Lahore.z);
  mosque.rotation.y = 0.22;

  // Minar-e-Pakistan, about 62 m
  const minar = solid([
    lathe([[22, 0], [22, 2], [17, 2], [17, 4], [13, 4], [13, 7]], 10),
    lathe([[9, 6], [4.6, 13], [3.9, 24], [3.5, 40], [3.2, 52], [5.4, 53], [5.4, 54.4], [3, 55], [3, 57.5], [0, 62]], 12),
    ...Array.from({ length: 10 }, (_, i) => new THREE.ConeGeometry(3.4, 13, 4).rotateX(0.32).translate(0, 12, 9).rotateY((i / 10) * Math.PI * 2)),
  ], paint("plain", { color: "#d2c8b6" }));
  minar.position.set(190, 0, -900);
  const group = new THREE.Group();
  group.add(mosque, minar);
  return group;
}

function islamabadLandmarks(paint: Paint) {
  const group = new THREE.Group();
  // Faisal Mosque: a folded concrete tent, 40 m tall, between four 79 m minarets
  const tent = new THREE.BufferGeometry();
  const faces: number[] = [];
  const top: [number, number, number] = [0, 40, 0], R = 48;
  for (let i = 0; i < 4; i++) {
    const at = (k: number, r: number, y: number): [number, number, number] => [Math.cos(((i + k) * Math.PI) / 2 + Math.PI / 4) * r, y, Math.sin(((i + k) * Math.PI) / 2 + Math.PI / 4) * r];
    const a = at(0, R, 1), b = at(1, R, 1), fold = at(0.5, R * 0.5, 15), low = at(0.5, R * 0.62, 2);
    faces.push(...top, ...fold, ...a, ...top, ...b, ...fold, ...a, ...fold, ...low, ...low, ...fold, ...b);
  }
  tent.setAttribute("position", new THREE.Float32BufferAttribute(faces, 3));
  tent.computeVertexNormals();
  const white = paint("plain", { color: "#ece9e1", side: THREE.DoubleSide, roughness: 0.6 });
  const mosque = new THREE.Group();
  mosque.add(new THREE.Mesh(tent, white));
  const parts: THREE.BufferGeometry[] = [new THREE.BoxGeometry(150, 18, 130).translate(0, -7, 25)];
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      parts.push(new THREE.CylinderGeometry(1.7, 2.6, 62, 4).translate(sx * 41, 31, sz * 41), new THREE.ConeGeometry(1.7, 17, 4).translate(sx * 41, 70.5, sz * 41));
      parts.push(new THREE.CylinderGeometry(2.6, 2.6, 1.2, 4).translate(sx * 41, 48, sz * 41));
    }
  }
  mosque.add(solid(parts, white));
  mosque.position.set(LANDMARK.Islamabad.x, 15, LANDMARK.Islamabad.z);
  mosque.rotation.y = 0.3;
  group.add(mosque);

  // The Margalla Hills, in three ridges
  const wave = (x: number, seed: number) => {
    let sum = 0;
    for (let o = 0; o < 6; o++) sum += Math.abs(Math.sin((x * 2 ** o) / 1100 + seed * (o + 1) * 1.7)) / 1.75 ** o;
    return sum / 2.2;
  };
  [[1700, 190, 1.3], [2700, 400, 4.1], [4200, 720, 8.8]].forEach(([far, high, seed]) => {
    const across = 260, rows = 14, wide = far * 4.4;
    const hill = new THREE.PlaneGeometry(wide, 1, across, rows);
    const at = hill.attributes.position;
    for (let i = 0; i < at.count; i++) {
      const x = at.getX(i), t = at.getY(i) + 0.5; // t runs from the foot to the ridge
      const gully = Math.sin(x / 47 + seed) * Math.sin(x / 113 + t * 3) * 26 * Math.sin(t * Math.PI);
      at.setXYZ(i, x, wave(x + t * 60, seed) * high * t ** 1.25 + gully * 0.6, -far - t * high * 1.5 + gully);
    }
    hill.computeVertexNormals();
    const mesh = new THREE.Mesh(hill, paint("plain", { color: "#4c5a38", side: THREE.DoubleSide }));
    mesh.frustumCulled = false;
    group.add(mesh);
  });
  return group;
}

/** The viewer's own roof: a brick wall to lean on, a glass of chai, pots, and a water tank. */
export function buildRoof(paint: Paint) {
  const group = new THREE.Group();
  const put = (geometry: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };
  const brick = paint("brick", { color: "#a05a3c" }), cap = paint("plain", { color: "#b7a68f" });
  const floor = paint("plain", { color: "#8f8272" });
  put(new THREE.BoxGeometry(16, 0.3, 12), floor, 0, -0.15, 3.6);
  put(new THREE.BoxGeometry(16, 0.92, 0.24), brick, 0, 0.46, -2.3);
  put(new THREE.BoxGeometry(16.1, 0.09, 0.4), cap, 0, 0.965, -2.3);
  for (const side of [-1, 1]) {
    put(new THREE.BoxGeometry(0.24, 0.92, 12), brick, side * 7.9, 0.46, 3.6);
    put(new THREE.BoxGeometry(0.4, 0.09, 12), cap, side * 7.9, 0.965, 3.6);
  }
  // Chai
  const glass = new THREE.MeshPhysicalMaterial({ color: "#ffffff", transparent: true, opacity: 0.32, roughness: 0.05 });
  put(lathe([[0, 0], [0.028, 0], [0.026, 0.03], [0.034, 0.09]], 20), glass, 0.16, 1.018, -2.27);
  put(lathe([[0, 0.004], [0.026, 0.004], [0.0245, 0.03], [0.0315, 0.074], [0, 0.074]], 20), paint("plain", { color: "#a9683a", roughness: 0.3 }), 0.16, 1.018, -2.27);
  put(lathe([[0, 0], [0.04, 0], [0.072, 0.012], [0.07, 0.015], [0.03, 0.006], [0, 0.006]], 24), paint("plain", { color: "#ebe6db", roughness: 0.35 }), 0.16, 1.01, -2.27);
  // Pots
  const rng = random(5), clay = paint("plain", { color: "#a3532f" }), leaf = paint("leaf", { color: "#4d6a2e", side: THREE.DoubleSide });
  for (const [x, size] of [[-2.3, 1], [-2.75, 0.8], [2.5, 1.1]]) {
    put(lathe([[0, 0], [0.09, 0], [0.13, 0.2], [0.15, 0.2], [0.15, 0.24], [0.12, 0.24], [0.11, 0.2], [0, 0.2]], 18).scale(size, size, size), clay, x, 1.01, -2.3);
    const leaves = Array.from({ length: 46 }, () => {
      const long = 0.16 + rng() * 0.2;
      return new THREE.PlaneGeometry(0.05, long, 1, 3).translate(0, long / 2, 0).rotateX(0.15 + rng() * 1.05).rotateY(rng() * 6.3).translate((rng() - 0.5) * 0.08, 0.2 + rng() * 0.12, (rng() - 0.5) * 0.08).scale(size, size, size);
    });
    put(mergeGeometries(leaves), leaf, x, 1.01, -2.3);
  }
  // Tank on a stand
  put(new THREE.CylinderGeometry(0.75, 0.75, 1.5, 24), paint("plain", { color: "#2c5f8f", roughness: 0.5 }), -6.1, 1.9, -0.9);
  put(new THREE.CylinderGeometry(0.25, 0.72, 0.25, 24), paint("plain", { color: "#2c5f8f", roughness: 0.5 }), -6.1, 2.77, -0.9);
  put(new THREE.BoxGeometry(1.6, 1.15, 1.6), brick, -6.1, 0.575, -0.9);
  group.position.y = ROOF;
  return group;
}
