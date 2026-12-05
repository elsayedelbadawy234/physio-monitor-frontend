import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { useI18n } from "../../i18n";

/** Real-time 3D anatomical heart (WebGL, three.js). Drag to rotate; it beats on its own. */
export default function Heart3D({ className = "", bpm = 75 }: { className?: string; bpm?: number }) {
  const bpmRef = useRef(bpm);
  bpmRef.current = bpm;
  const { t } = useI18n();
  const host = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
    } catch {
      setFailed(true);
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    el.appendChild(renderer.domElement);
    renderer.domElement.style.cssText = "width:100%;height:100%;display:block;touch-action:pan-y;cursor:grab";

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
    camera.position.set(0, 0.1, 13.5);

    // ---------- procedural anatomical heart ----------
    const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
    const bumps = (x: number, y: number, z: number) =>
      Math.sin(x * 5.1 + y * 3.3 + z * 2.1) * 0.5 + Math.sin(x * 9.7 - y * 7.3 + z * 6.1) * 0.3 + Math.sin(x * 17 + y * 13 - z * 11) * 0.15;
    const smooth = (a: number, b: number, x: number) => {
      const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
      return t * t * (3 - 2 * t);
    };

    const finish = (g: THREE.BufferGeometry) => {
      g.deleteAttribute("normal");
      g.deleteAttribute("uv");
      const m = mergeVertices(g, 1e-4);
      m.computeVertexNormals();
      return m;
    };

    // ventricular mass: a rounded cone with an apex, interventricular groove and muscle relief
    const ventGeo = (() => {
      const g = new THREE.SphereGeometry(1, 160, 120);
      const pos = g.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) {
        const ux = pos.getX(i), uy = pos.getY(i), uz = pos.getZ(i);
        const t = Math.pow(smooth(-0.15, 1, -uy), 1.25);
        const taper = 1 - 0.82 * t;
        let x = ux * 1.5 * taper, y = uy * 1.7, z = uz * 1.2 * taper;
        // flatten the back (diaphragmatic face)
        if (uz < 0) z *= 0.78;
        // right ventricle bulges forward on the viewer's left, left ventricle is rounder on the right
        const side = smooth(-0.9, 0.3, -ux);
        if (uz > 0) z += 0.1 * side * (1 - t);
        // anterior interventricular groove
        const gx = -0.28 + 0.28 * smooth(0.6, -1.9, y);
        const gr = Math.exp(-Math.pow((x - gx) / 0.13, 2)) * smooth(-0.1, 0.5, uz) * smooth(-2.0, 1.2, y);
        const k = 1 - 0.1 * gr;
        x *= k; z *= k;
        // muscle relief
        const r = 1 + 0.012 * bumps(x * 1.4, y * 1.4, z * 1.4);
        pos.setXYZ(i, x * r, y * r, z * r);
      }
      return finish(g);
    })();

    const blob = (rx: number, ry: number, rz: number, seed = 0, amp = 0.03) => {
      const g = new THREE.SphereGeometry(1, 64, 48);
      const pos = g.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
        const r = 1 + amp * bumps(x * 2 + seed, y * 2, z * 2);
        pos.setXYZ(i, x * rx * r, y * ry * r, z * rz * r);
      }
      return finish(g);
    };
    const tubeGeo = (pts: THREE.Vector3[], r0: number, r1 = r0, seg = 80) => {
      const curve = new THREE.CatmullRomCurve3(pts, false, "centripetal");
      const g = new THREE.TubeGeometry(curve, seg, 1, 28, false);
      const pos = g.attributes.position as THREE.BufferAttribute;
      const ring = 29;
      for (let i = 0; i < pos.count; i++) {
        const si = Math.floor(i / ring);
        const u = si / seg;
        const c = curve.getPointAt(Math.min(1, u));
        const rad = (r0 + (r1 - r0) * u) * (1 + 0.02 * Math.sin(u * 40));
        const dx = pos.getX(i) - c.x, dy = pos.getY(i) - c.y, dz = pos.getZ(i) - c.z;
        pos.setXYZ(i, c.x + dx * rad, c.y + dy * rad, c.z + dz * rad);
      }
      g.computeVertexNormals();
      return g;
    };

    // procedural muscle / vessel relief texture
    const tex = (() => {
      const c = document.createElement("canvas");
      c.width = c.height = 512;
      const x = c.getContext("2d")!;
      x.fillStyle = "#808080";
      x.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 2600; i++) {
        const px = Math.random() * 512, py = Math.random() * 512;
        const l = 20 + Math.random() * 60, a = 0.9 + (Math.random() - 0.5) * 0.7;
        x.strokeStyle = `rgba(${Math.random() > 0.5 ? 255 : 0},${Math.random() > 0.5 ? 255 : 0},${Math.random() > 0.5 ? 255 : 0},0.045)`;
        x.lineWidth = 1 + Math.random() * 2.2;
        x.beginPath();
        x.moveTo(px, py);
        x.quadraticCurveTo(px + Math.cos(a) * l * 0.5 + 6, py + Math.sin(a) * l * 0.5, px + Math.cos(a) * l, py + Math.sin(a) * l);
        x.stroke();
      }
      const t = new THREE.CanvasTexture(c);
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(3, 3);
      return t;
    })();

    const muscleMat = new THREE.MeshPhysicalMaterial({
      color: 0xb3142b,
      roughness: 0.38,
      metalness: 0,
      clearcoat: 0.9,
      clearcoatRoughness: 0.28,
      emissive: 0x6a0614,
      emissiveIntensity: 0.45,
      bumpMap: tex,
      bumpScale: 1.4,
      sheen: 0.7,
      sheenColor: new THREE.Color(0xff7a6a),
      sheenRoughness: 0.5,
    });
    const arteryMat = muscleMat.clone();
    arteryMat.color.setHex(0xd2283a);
    arteryMat.roughness = 0.34;
    const veinMat = muscleMat.clone();
    veinMat.color.setHex(0x6a3a8a);
    veinMat.emissive.setHex(0x1a0a3a);
    const fatMat = new THREE.MeshPhysicalMaterial({ color: 0xe8b25a, roughness: 0.55, clearcoat: 0.3, emissive: 0x3a1a00, emissiveIntensity: 0.4 });
    const coronMat = new THREE.MeshPhysicalMaterial({ color: 0xff3a3a, roughness: 0.3, clearcoat: 0.6, emissive: 0x5a0000, emissiveIntensity: 0.8 });
    const coronVeinMat = new THREE.MeshPhysicalMaterial({ color: 0x5a3aa0, roughness: 0.35, clearcoat: 0.5, emissive: 0x150a40, emissiveIntensity: 0.7 });

    const group = new THREE.Group(); // whole heart, in anatomical pose
    const pulse = new THREE.Group(); // scales with the beat
    group.add(pulse);

    const vent = new THREE.Mesh(ventGeo, muscleMat);
    pulse.add(vent);

    const mesh = (g: THREE.BufferGeometry, m: THREE.Material, pos?: [number, number, number], rot?: [number, number, number]) => {
      const o = new THREE.Mesh(g, m);
      if (pos) o.position.set(...pos);
      if (rot) o.rotation.set(...rot);
      pulse.add(o);
      return o;
    };

    // atria (viewer's left = patient's right) and auricles
    const atria = [
      mesh(blob(0.78, 1.0, 0.8, 1), muscleMat, [-0.95, 1.05, -0.05], [0, 0, 0.25]),
      mesh(blob(0.62, 0.78, 0.62, 2), muscleMat, [0.7, 1.3, -0.65]), // left atrium (back)
    ];
    // right auricle wraps the aortic root
    mesh(tubeGeo([V(-1.05, 1.55, 0.35), V(-0.7, 2.0, 0.65), V(-0.1, 2.15, 0.7), V(0.05, 1.95, 0.55)], 0.26, 0.15, 40), muscleMat);
    // left auricle sits beside the pulmonary trunk
    mesh(tubeGeo([V(1.0, 1.35, 0.1), V(1.45, 1.55, 0.35), V(1.55, 1.15, 0.5), V(1.3, 0.8, 0.62)], 0.24, 0.12, 40), muscleMat);

    // great vessels
    mesh(tubeGeo([V(-0.05, 1.1, 0.0), V(-0.1, 1.7, -0.05), V(-0.2, 2.35, -0.1), V(0.0, 2.95, -0.2), V(0.6, 3.2, -0.3), V(1.2, 2.95, -0.4), V(1.4, 2.35, -0.55), V(1.35, 1.6, -0.8)], 0.38, 0.32, 120), arteryMat); // aortic arch
    mesh(tubeGeo([V(-0.1, 2.85, -0.15), V(-0.25, 3.3, -0.2), V(-0.3, 3.6, -0.2)], 0.13, 0.11, 20), arteryMat); // brachiocephalic
    mesh(tubeGeo([V(0.3, 3.15, -0.3), V(0.35, 3.5, -0.3), V(0.35, 3.8, -0.3)], 0.1, 0.09, 20), arteryMat); // carotid
    mesh(tubeGeo([V(0.85, 3.1, -0.3), V(1.0, 3.45, -0.35), V(1.05, 3.7, -0.35)], 0.09, 0.08, 20), arteryMat); // subclavian
    mesh(tubeGeo([V(0.35, 1.3, 0.75), V(0.5, 1.9, 0.5), V(0.7, 2.4, 0.15), V(0.9, 2.6, -0.4)], 0.33, 0.3, 80), arteryMat); // pulmonary trunk
    mesh(tubeGeo([V(0.9, 2.6, -0.4), V(1.6, 2.5, -0.7), V(2.3, 2.3, -0.8)], 0.2, 0.15, 40), veinMat); // left pulmonary artery
    mesh(tubeGeo([V(0.9, 2.55, -0.45), V(0.2, 2.45, -0.6), V(-0.8, 2.35, -0.65), V(-1.6, 2.2, -0.6)], 0.18, 0.15, 40), veinMat); // right pulmonary artery
    mesh(tubeGeo([V(-1.15, 1.4, -0.1), V(-1.2, 2.1, -0.15), V(-1.2, 2.8, -0.2), V(-1.15, 3.4, -0.2)], 0.24, 0.21, 60), veinMat); // superior vena cava
    mesh(tubeGeo([V(-1.0, 0.3, -0.2), V(-1.1, -0.7, -0.25), V(-1.0, -1.3, -0.3)], 0.24, 0.24, 40), veinMat); // inferior vena cava
    mesh(tubeGeo([V(0.9, 0.9, -0.9), V(1.7, 1.1, -1.0), V(2.4, 1.3, -1.0)], 0.2, 0.17, 30), veinMat); // left pulmonary vein
    mesh(tubeGeo([V(-0.1, 1.0, -0.95), V(-1.0, 1.0, -1.05), V(-1.9, 0.9, -1.0)], 0.2, 0.17, 30), veinMat); // right pulmonary vein
    mesh(tubeGeo([V(0.05, 2.6, -0.5), V(0.4, 2.55, -0.5), V(0.8, 2.5, -0.45)], 0.07, 0.07, 12), fatMat); // ligamentum

    // coronary vessels, draped on the ventricle surface with a raycast
    const ray = new THREE.Raycaster();
    const drape = (pts: [number, number][], r: number, mat: THREE.Material, off = 0.02) => {
      const out: THREE.Vector3[] = [];
      for (const [x, y] of pts) {
        ray.set(V(x, y, 6), V(0, 0, -1));
        const hit = ray.intersectObject(vent, false)[0];
        if (hit) out.push(hit.point.clone().add(hit.face!.normal.clone().multiplyScalar(off + r * 0.4)));
      }
      if (out.length > 3) mesh(tubeGeo(out, r, r * 0.55, 90), mat);
    };
    vent.updateMatrixWorld(true);
    // left anterior descending artery (along the groove) and diagonal branches
    drape([[-0.22, 1.1], [-0.2, 0.6], [-0.15, 0], [-0.08, -0.7], [0.05, -1.4], [0.2, -1.9]], 0.055, coronMat);
    drape([[-0.2, 0.7], [0.4, 0.55], [0.85, 0.2], [1.1, -0.3]], 0.04, coronMat);
    drape([[-0.15, 0.1], [0.4, -0.15], [0.75, -0.6], [0.85, -1.1]], 0.035, coronMat);
    drape([[-0.1, -0.5], [0.3, -0.8], [0.45, -1.3]], 0.03, coronMat);
    // right coronary artery along the atrioventricular groove
    drape([[-0.85, 1.55], [-1.2, 1.05], [-1.3, 0.4], [-1.2, -0.3], [-0.9, -1.0], [-0.55, -1.5]], 0.05, coronMat);
    drape([[-1.25, 0.2], [-0.8, 0.0], [-0.55, -0.4]], 0.03, coronMat);
    drape([[-1.2, -0.5], [-0.8, -0.7], [-0.4, -1.0]], 0.028, coronMat);
    // great cardiac vein
    drape([[0.15, 1.0], [0.5, 0.5], [0.7, -0.1], [0.55, -0.9], [0.3, -1.6]], 0.045, coronVeinMat);
    drape([[-0.45, 0.9], [-0.55, 0.2], [-0.5, -0.6], [-0.3, -1.4]], 0.032, coronVeinMat);
    // epicardial fat along the grooves
    drape([[-0.95, 1.5], [-1.3, 1.0], [-1.35, 0.3], [-1.2, -0.4]], 0.11, fatMat, 0.0);
    drape([[-0.3, 1.2], [-0.25, 0.4], [-0.15, -0.4], [-0.05, -1.0]], 0.075, fatMat, 0.0);

    // anatomical pose: apex down and to the viewer's right, slight forward tilt
    pulse.rotation.set(0.05, 0, 0.0);
    group.rotation.z = 0.62;
    group.scale.setScalar(0.9);
    group.position.y = -0.3;
    const root = new THREE.Group();
    root.add(group);
    scene.add(root);

    // Realistic CC0 heart model (public/models/HEART-LICENSE.txt). The code-built heart above stays as the fallback.
    let modelLoaded = false;
    const fresnelMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.FrontSide,
      uniforms: { glow: { value: 1 } },
      vertexShader: "varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix*vec4(position,1.0); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }",
      fragmentShader: "varying vec3 vN; varying vec3 vV; uniform float glow; void main(){ float f = pow(1.0-abs(dot(normalize(vN),normalize(vV))),2.6); gl_FragColor = vec4(vec3(0.25,0.7,1.0)*f*0.9*glow, f*0.8); }",
    });
    new GLTFLoader().load(
      `${import.meta.env.BASE_URL}models/heart.glb`,
      (gltf) => {
        if (disposed) return;
        const model = gltf.scene;
        const box = new THREE.Box3().setFromObject(model);
        const size = box.getSize(new THREE.Vector3());
        const k = 5.4 / Math.max(size.x, size.y, size.z);
        const holder = new THREE.Group();
        model.position.copy(box.getCenter(new THREE.Vector3()).multiplyScalar(-1));
        holder.add(model);
        holder.scale.setScalar(k);
        const meshes: THREE.Mesh[] = [];
        model.traverse((o) => {
          if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh);
        });
        meshes.forEach((m) => {
          const old = m.material as THREE.MeshStandardMaterial;
          m.material = new THREE.MeshPhysicalMaterial({
            map: old.map,
            color: 0xffffff,
            roughness: 0.42,
            metalness: 0,
            clearcoat: 0.8,
            clearcoatRoughness: 0.3,
            emissive: 0xff2a2a,
            emissiveMap: old.map,
            emissiveIntensity: 0.45,
            side: THREE.FrontSide,
          });
          const shell = new THREE.Mesh(m.geometry, fresnelMat);
          shell.scale.setScalar(1.012);
          m.add(shell);
        });
        pulse.children.forEach((c) => (c.visible = false));
        pulse.add(holder);
        group.rotation.set(0, 0, 0);
        group.scale.setScalar(1);
        group.position.y = 0;
        modelLoaded = true;
        modelMat = (model.children[0] as THREE.Mesh | undefined)?.material as THREE.MeshPhysicalMaterial | undefined;
      },
      undefined,
      (err) => {
        console.error("heart model failed", String((err as Error)?.message ?? err));
      },
    );

    // soft backdrop glow
    const glowTex = (() => {
      const c = document.createElement("canvas");
      c.width = c.height = 256;
      const x = c.getContext("2d")!;
      const gr = x.createRadialGradient(128, 128, 0, 128, 128, 128);
      gr.addColorStop(0, "rgba(255,70,90,0.40)");
      gr.addColorStop(0.45, "rgba(60,120,255,0.16)");
      gr.addColorStop(1, "rgba(0,0,0,0)");
      x.fillStyle = gr;
      x.fillRect(0, 0, 256, 256);
      return new THREE.CanvasTexture(c);
    })();
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    glow.scale.set(11, 11, 1);
    glow.position.z = -3;
    scene.add(glow);

    scene.add(new THREE.AmbientLight(0xffffff, 0.5));
    scene.add(new THREE.HemisphereLight(0xaac8ff, 0x3a0a14, 0.7));
    const key = new THREE.DirectionalLight(0xfff0e6, 2.6);
    key.position.set(3, 5, 7);
    const rim = new THREE.PointLight(0x2fb8ff, 60, 25);
    rim.position.set(-5, 2, -3);
    const fill = new THREE.PointLight(0xff5a6a, 22, 25);
    fill.position.set(4, -3, 4);
    scene.add(key, rim, fill);
    const heart = pulse;
    const mat = muscleMat;
    const grp = root;

    // drag to rotate
    let dragging = false;
    let lastX = 0;
    let lastY = 0;
    let tiltX = 0;
    let rotY = 0.6;
    const down = (e: PointerEvent) => {
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
      renderer.domElement.setPointerCapture(e.pointerId);
      renderer.domElement.style.cursor = "grabbing";
    };
    const move = (e: PointerEvent) => {
      if (!dragging) return;
      rotY += (e.clientX - lastX) * 0.012;
      tiltX = Math.max(-1.6, Math.min(1.6, tiltX + (e.clientY - lastY) * 0.008));
      lastX = e.clientX;
      lastY = e.clientY;
    };
    const up = () => {
      dragging = false;
      renderer.domElement.style.cursor = "grab";
    };
    renderer.domElement.addEventListener("pointerdown", down);
    renderer.domElement.addEventListener("pointermove", move);
    renderer.domElement.addEventListener("pointerup", up);
    renderer.domElement.addEventListener("pointercancel", up);

    const resize = () => {
      const w = el.clientWidth || 300;
      const h = el.clientHeight || 300;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(el);
    resize();

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let disposed = false;
    let modelMat: THREE.MeshPhysicalMaterial | undefined;
    let raf = 0;
    let visible = true;
    const io = new IntersectionObserver(([en]) => (visible = en.isIntersecting));
    io.observe(el);
    const clock = new THREE.Clock();
    let tt = 0;
    let phase = 0;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      if (!visible) return;
      const dt = Math.min(clock.getDelta(), 0.1);
      tt += dt;
      // cardiac cycle phase 0..1 follows the heart rate: atrial kick, ventricular systole, then diastolic refill
      phase = (phase + (dt * Math.max(30, Math.min(200, bpmRef.current))) / 60) % 1;
      const bump = (c: number, w: number) => Math.exp(-Math.pow((phase - c) / w, 2));
      const atrial = reduce ? 0 : bump(0.08, 0.05);
      const systole = reduce ? 0 : bump(0.24, 0.07); // squeeze
      const recoil = reduce ? 0 : bump(0.46, 0.06); // valve closure rebound
      // ventricles squeeze in (narrower, shorter), then the whole heart rebounds
      const sx = 1 - 0.075 * systole + 0.03 * recoil;
      const sy = 1 - 0.04 * systole + 0.015 * recoil;
      heart.scale.set(sx, sy, sx);
      const as = 1 + 0.06 * atrial - 0.04 * systole;
      atria.forEach((a) => a.scale.setScalar(as));
      mat.emissiveIntensity = 0.45 + systole * 0.9 + recoil * 0.4;
      glow.scale.setScalar(11 + systole * 0.9);
      // real vibration: a short tremor that rides on each beat
      const shake = systole * 0.028 + recoil * 0.012;
      if (!dragging && !reduce) rotY += dt * 0.4; // slow continuous turn; drag to spin it any way
      if (modelMat) modelMat.emissiveIntensity = 0.3 + systole * 0.7 + recoil * 0.3;
      fresnelMat.uniforms.glow.value = 1 + systole * 0.9;
      grp.rotation.y = rotY + (modelLoaded ? 0 : -1.4) + Math.sin(tt * 90) * shake * 0.6;
      grp.rotation.x += (tiltX - grp.rotation.x) * 0.08;
      grp.position.set(Math.sin(tt * 83) * shake, (reduce ? 0 : Math.sin(tt * 1.1) * 0.05) - systole * 0.05 + Math.cos(tt * 97) * shake, 0);
      renderer.render(scene, camera);
    };
    loop();

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      renderer.domElement.removeEventListener("pointerdown", down);
      renderer.domElement.removeEventListener("pointermove", move);
      renderer.domElement.removeEventListener("pointerup", up);
      renderer.domElement.removeEventListener("pointercancel", up);
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose?.();
        const mm = m.material as THREE.Material | THREE.Material[] | undefined;
        if (Array.isArray(mm)) mm.forEach((x) => x.dispose());
        else mm?.dispose?.();
      });
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  return (
    <div
      ref={host}
      role="img"
      aria-label={t("Interactive 3D heart model")}
      className={className}
      data-testid="heart-3d"
    >
      {failed && (
        <p className="flex h-full items-center justify-center px-6 text-center text-[13px] text-muted">
          {t("3D view needs WebGL, which this browser has turned off.")}
        </p>
      )}
    </div>
  );
}
