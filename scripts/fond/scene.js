// Scène 3D (three.js) dont sont tirées les images src/app/fond-*.webp. Non utilisée par l'application.
import * as T from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
window.draw = async (mode, W, H) => {
  const r = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(W, H); document.body.append(r.domElement);
  r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap; r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.0;
  const s = new T.Scene(); s.background = new T.Color("#08080a"); s.fog = new T.Fog("#08080a", 4.5, 9);
  s.environment = new T.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture; s.environmentIntensity = 0.16;
  const steel = new T.MeshStandardMaterial({ color: "#c9ccd2", metalness: 1, roughness: 0.28 }), black = new T.MeshStandardMaterial({ color: "#1a1a1e", metalness: 0.6, roughness: 0.45 });
  const add = (g, m, p = [0, 0, 0], q = [0, 0, 0], to = s) => { const o = new T.Mesh(g, m); o.position.set(...p); o.rotation.set(...q); o.castShadow = o.receiveShadow = true; to.add(o); return o; };
  // sol en caoutchouc moucheté
  const c = document.createElement("canvas"); c.width = c.height = 1024; const x = c.getContext("2d"); x.fillStyle = "#141416"; x.fillRect(0, 0, 1024, 1024);
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 5000; i++) { x.fillStyle = `rgba(200,205,215,${rnd() * 0.22})`; x.fillRect(rnd() * 1024, rnd() * 1024, 1 + rnd() * 2, 1 + rnd() * 2); }
  const tex = new T.CanvasTexture(c); tex.wrapS = tex.wrapT = T.RepeatWrapping; tex.repeat.set(8, 8); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 16;
  add(new T.PlaneGeometry(16, 16), new T.MeshStandardMaterial({ map: tex, roughness: 0.75 }), [0, 0, 0], [-Math.PI / 2, 0, 0]);
  add(new T.PlaneGeometry(16, 8), new T.MeshStandardMaterial({ color: "#17171b", roughness: 0.95 }), [0, 4, -3.2]);

  const plate = (kg, color, R, th, ink = "#fff") => {
    const g = new T.Group(), h = th / 2, m = new T.MeshPhysicalMaterial({ color, roughness: 0.42, metalness: 0.1, clearcoat: 0.5, clearcoatRoughness: 0.35 });
    const p = [[0.0255, -h], [0.055, -h], [0.06, -h + 0.006], [R - 0.03, -h + 0.006], [R - 0.024, -h], [R - 0.003, -h], [R, -h + 0.003], [R, h - 0.003], [R - 0.003, h], [R - 0.024, h], [R - 0.03, h - 0.006], [0.06, h - 0.006], [0.055, h], [0.0255, h], [0.0255, -h]].map((a) => new T.Vector2(...a));
    const geo = new T.LatheGeometry(p, 160).toNonIndexed(); geo.computeVertexNormals();
    // normales lisses autour, arêtes nettes sur le profil
    const pos = geo.attributes.position, n = geo.attributes.normal; for (let i = 0; i < pos.count; i++) { const ny = n.getY(i), k = Math.hypot(n.getX(i), n.getZ(i)); const a = Math.atan2(pos.getZ(i), pos.getX(i)), d = Math.sign(n.getX(i) * pos.getX(i) + n.getZ(i) * pos.getZ(i)); n.setXYZ(i, d * k * Math.cos(a), ny, d * k * Math.sin(a)); }
    m.side = T.DoubleSide; add(geo, m, [0, 0, 0], [Math.PI / 2, 0, 0], g);
    const k = document.createElement("canvas"); k.width = k.height = 1024; const z = k.getContext("2d"); z.translate(512, 512); z.fillStyle = ink; z.textAlign = "center"; z.textBaseline = "middle";
    const mid = ((0.06 + R - 0.03) / 2 / R) * 512;
    for (const a of [0, Math.PI]) { z.save(); z.rotate(a); z.font = "900 150px 'Liberation Sans', Arial"; z.fillText(kg, 0, -mid); z.restore(); z.save(); z.rotate(a + Math.PI / 2); z.font = "900 84px 'Liberation Sans', Arial"; z.fillText("KG", 0, -mid); z.restore(); }
    const kt = new T.CanvasTexture(k); kt.colorSpace = T.SRGBColorSpace; kt.anisotropy = 16;
    const lab = add(new T.CircleGeometry(R, 96), new T.MeshStandardMaterial({ map: kt, transparent: true, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2 }), [0, 0, h - 0.0055], [0, 0, 0], g); lab.castShadow = false;
    const ring = add(new T.TorusGeometry(0.029, 0.0045, 16, 64), steel, [0, 0, h], [0, 0, 0], g); ring.castShadow = false;
    return g;
  };
  const RED = "#b3141c", BLUE = "#123f9e", YEL = "#d79a06", GRN = "#0f7038";
  const put = (g, p, q, roll = 0) => { const w = new T.Group(); g.rotation.z = roll; w.add(g); w.position.set(...p); w.rotation.order = "YXZ"; w.rotation.set(...q); s.add(w); };
  const post = (px, pz, hgt) => { add(new RoundedBoxGeometry(0.08, hgt, 0.08, 4, 0.008), black, [px, hgt / 2, pz]); add(new RoundedBoxGeometry(0.2, 0.012, 0.2, 2, 0.004), black, [px, 0.006, pz]); for (let y = 0.3; y < hgt - 0.15; y += 0.1) add(new T.CylinderGeometry(0.011, 0.011, 0.002, 20), new T.MeshBasicMaterial({ color: "#050506" }), [px, y, pz + 0.0405], [Math.PI / 2, 0, 0]); };
  const rig = (cx, z, w, hgt) => { post(cx - w / 2, z, hgt); post(cx + w / 2, z, hgt); add(new T.CylinderGeometry(0.0165, 0.0165, w, 32), steel, [cx, hgt - 0.1, z], [0, 0, Math.PI / 2]); for (const e of [-1, 1]) add(new T.CylinderGeometry(0.03, 0.03, 0.012, 32), steel, [cx + e * (w / 2 - 0.046), hgt - 0.1, z], [0, 0, Math.PI / 2]); };
  const dips = (cx, cz, ry) => { const g = new T.Group(); g.position.set(cx, 0, cz); g.rotation.y = ry; s.add(g); for (const e of [-0.27, 0.27]) { add(new T.CylinderGeometry(0.021, 0.021, 1.05, 32), steel, [e, 1.2, 0], [Math.PI / 2, 0, 0], g); for (const f of [0.525, -0.525]) add(new T.SphereGeometry(0.021, 24, 16), steel, [e, 1.2, f], [0, 0, 0], g); for (const f of [-0.38, 0.38]) add(new RoundedBoxGeometry(0.05, 1.18, 0.05, 3, 0.006), black, [e, 0.59, f], [0, 0, 0], g); add(new RoundedBoxGeometry(0.06, 0.05, 1.1, 3, 0.006), black, [e, 0.025, 0], [0, 0, 0], g); } add(new RoundedBoxGeometry(0.54, 0.05, 0.05, 3, 0.006), black, [0, 0.25, -0.38], [0, 0, 0], g); };
  const cam = new T.PerspectiveCamera(mode === "portrait" ? 54 : 38, W / H, 0.1, 30);
  const lean = -0.16;
  if (mode === "portrait") {
    cam.position.set(0.12, 1.15, 4.15); cam.lookAt(0, 1.02, 0);
    rig(0, -1.0, 1.62, 2.62); dips(0.24, -0.3, -0.42);
    put(plate("25", RED, 0.225, 0.027), [-0.47, 0.222, 0.95], [lean, 0.3, 0], 0.25);
    put(plate("20", BLUE, 0.225, 0.0225), [-0.04, 0.222, 0.8], [lean, 0.08, 0], -0.3);
    put(plate("15", YEL, 0.2, 0.021, "#111"), [0.38, 0.198, 0.95], [lean, -0.25, 0], 0.15);
    put(plate("10", GRN, 0.1625, 0.021), [0.12, 0.0105, 1.35], [-Math.PI / 2, 0, 0], 0.5);
  } else {
    cam.position.set(0, 1.25, 5.0); cam.lookAt(0, 1.2, 0);
    rig(0, -1.0, 3.5, 2.62); dips(1.62, 0.3, -0.62);
    put(plate("25", RED, 0.225, 0.027), [-1.98, 0.222, 0.75], [lean, 0.45, 0], 0.25);
    put(plate("20", BLUE, 0.225, 0.0225), [-1.57, 0.222, 0.6], [lean, 0.35, 0], -0.3);
    put(plate("15", YEL, 0.2, 0.021, "#111"), [-1.18, 0.198, 0.78], [lean, 0.2, 0], 0.15);
    put(plate("10", GRN, 0.1625, 0.021), [-1.6, 0.0105, 1.2], [-Math.PI / 2, 0, 0], 0.5);
  }
  const spot = (p, t, i, col, a = 0.6) => { const l = new T.SpotLight(col, i, 0, a, 0.9, 2); l.position.set(...p); l.target.position.set(...t); l.castShadow = true; l.shadow.mapSize.set(2048, 2048); l.shadow.bias = -0.0004; l.shadow.radius = 6; s.add(l, l.target); };
  const L = mode === "portrait" ? 0 : -1.7;
  spot([L - 1.4, 3.6, 3.2], [L, 0.3, 0.9], 60, "#fff4e8", 0.42);
  spot([1.6, 4.2, 1.6], [mode === "portrait" ? 0.1 : 1.6, 1.1, -0.3], 60, "#dfe8ff", 0.6);
  spot([0, 4.4, 0.8], [0, 2.4, -1.3], mode === "portrait" ? 45 : 95, "#ffffff", 1.05);
  r.render(s, cam);
};
