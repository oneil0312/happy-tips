// 開頭的 3D 杯架帽 + 彩虹 LED 吸管。讀不到 WebGL 時什麼都不做，網站會用平面吸管。
// three.js 比較大（約 300KB），等網頁其他東西都載完、瀏覽器有空的時候才下載；
// 在那之前開頭先放平面吸管。

const stage = document.querySelector(".hero__stage");
const hero = document.querySelector(".hero");
const reduceMotion = window.MOTION ? window.MOTION.off : window.matchMedia("(prefers-reduced-motion: reduce)").matches;
let THREE;

// 畫不了 3D：把開頭換回平面吸管的版面
function giveUp() { document.documentElement.classList.remove("webgl"); }

function start() {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
  } catch (e) {
    giveUp();
    return;
  }
  if (!renderer.getContext()) { giveUp(); return; }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.domElement.className = "hero__canvas";
  renderer.domElement.setAttribute("aria-hidden", "true");
  stage.append(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
  camera.position.set(0, 0.2, 11.5);

  scene.add(new THREE.HemisphereLight(0xfff4ea, 0x5a2a12, 1.5));
  const sun = new THREE.DirectionalLight(0xffffff, 2.4);
  sun.position.set(3, 5, 6);
  scene.add(sun);
  const rim = new THREE.DirectionalLight(0xffc48a, 1.2);
  rim.position.set(-4, 1, -3);
  scene.add(rim);

  const clay = (color, roughness = 0.72) => new THREE.MeshStandardMaterial({ color, roughness, metalness: 0 });
  const rig = new THREE.Group();
  scene.add(rig);

  // 帽子
  const capRed = clay(0x9e1a16);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1.15, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2), capRed);
  dome.scale.set(1, 0.72, 1);
  dome.position.y = -0.75;
  const band = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.14, 16, 64), capRed);
  band.rotation.x = Math.PI / 2;
  band.position.y = -0.75;
  // 帽簷（朝前），讓它看得出是一頂帽子
  const visor = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.07, 40, 1, false, -Math.PI / 2, Math.PI), capRed);
  visor.scale.set(1.15, 1, 1.05);
  visor.position.set(0, -0.8, 0.55);
  visor.rotation.x = 0.12;
  const button = new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 12), capRed);
  button.position.y = 0.07;
  rig.add(dome, band, visor, button);

  // 杯架
  const holderGeo = new THREE.TorusGeometry(0.44, 0.08, 12, 40);
  [-1.5, 1.5].forEach((x) => {
    const h = new THREE.Mesh(holderGeo, capRed);
    h.rotation.x = Math.PI / 2;
    h.position.set(x, -0.35, 0);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.5, 12), capRed);
    arm.rotation.z = Math.PI / 2;
    arm.position.set(x * 0.8, -0.5, 0);
    rig.add(h, arm);
  });

  // 左：啤酒罐（不畫任何品牌）
  const can = new THREE.Group();
  can.add(new THREE.Mesh(new THREE.CylinderGeometry(0.37, 0.37, 1.05, 40), clay(0xf6f4f0, 0.45)));
  const label = new THREE.Mesh(new THREE.CylinderGeometry(0.375, 0.375, 0.34, 40), clay(0x2f8a4e, 0.55));
  const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.378, 0.378, 0.07, 40), clay(0xc0261f, 0.55));
  stripe.position.y = 0.24;
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.37, 0.06, 40), clay(0xbfc2c4, 0.35));
  lid.position.y = 0.55;
  can.add(label, stripe, lid);
  can.position.set(-1.5, 0.05, 0);
  rig.add(can);

  // 右：外帶咖啡杯
  const cup = new THREE.Group();
  const profile = [new THREE.Vector2(0.001, -0.55), new THREE.Vector2(0.3, -0.55), new THREE.Vector2(0.4, 0.5), new THREE.Vector2(0.001, 0.5)];
  cup.add(new THREE.Mesh(new THREE.LatheGeometry(profile, 40), clay(0xfaf9f7, 0.6)));
  const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.385, 0.345, 0.38, 40, 1, true), clay(0xc08a5a, 0.8));
  sleeve.material.side = THREE.DoubleSide;
  sleeve.position.y = 0.02;
  const cupLid = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.43, 0.14, 40), clay(0xf0eeea, 0.5));
  cupLid.position.y = 0.57;
  cup.add(sleeve, cupLid);
  cup.position.set(1.5, 0.05, 0);
  rig.add(cup);

  // 吸管：兩根從杯子往上，在頭頂會合，再繞一圈往右下方出去（接到 tips 那張紙）
  const v = (x, y, z) => new THREE.Vector3(x, y, z);
  const paths = [
    { pts: [v(-1.5, 0.6, 0), v(-1.55, 1.4, 0.1), v(-0.9, 2.15, 0.25), v(0, 2.2, 0.35)], from: 0, to: 0.32 },
    { pts: [v(1.5, 0.6, 0), v(1.55, 1.4, 0.1), v(0.9, 2.15, 0.25), v(0, 2.2, 0.35)], from: 0, to: 0.32 },
    { pts: [v(0, 2.2, 0.35), v(0.9, 2.75, 0.6), v(2.15, 2.35, 0.7), v(2.55, 1.2, 0.5), v(1.85, 0.55, 0.9),
            v(1.55, 1.35, 1.1), v(2.4, 1.55, 0.9), v(2.9, 0.2, 0.5), v(2.8, -1.6, 0.3), v(3.4, -3.2, 0.2)], from: 0.32, to: 1 },
  ];

  const led = {
    uHead: { value: -0.2 },
    uFlow: { value: 0 },
    uLit: { value: 0.4 },
  };
  const ledMaterial = (from, to) => new THREE.ShaderMaterial({
    uniforms: { ...led, uFrom: { value: from }, uTo: { value: to } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vViewDir = -mv.xyz;
        vNormal = normalMatrix * normal;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uHead, uFlow, uLit, uFrom, uTo;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        float s = mix(uFrom, uTo, vUv.x);                 // 0 = 杯子，1 = 吸管出口
        vec3 rainbow = 0.55 + 0.45 * cos(6.2831 * (s * 2.2 + vec3(0.0, 0.33, 0.67)));
        float dots = smoothstep(0.5, 0.15, abs(fract(s * 46.0) - 0.5));
        float head = uFlow * exp(-pow((s - uHead) * 9.0, 2.0));
        float trail = uFlow * smoothstep(uHead, uHead - 0.35, s) * step(s, uHead);
        float glow = pow(1.0 - max(dot(normalize(vViewDir), normalize(vNormal)), 0.0), 1.5);
        float bright = uLit * (0.35 + dots * 0.9) + trail * 0.6;
        vec3 col = rainbow * bright + vec3(1.0, 0.95, 0.85) * head * 1.6 + rainbow * glow * 0.25 * uLit;
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const sheath = new THREE.MeshStandardMaterial({
    color: 0xffffff, roughness: 0.15, metalness: 0, transparent: true, opacity: 0.22, depthWrite: false,
  });

  paths.forEach(({ pts, from, to }) => {
    const curve = new THREE.CatmullRomCurve3(pts, false, "centripetal");
    const segs = Math.round(80 + (to - from) * 260);
    rig.add(new THREE.Mesh(new THREE.TubeGeometry(curve, segs, 0.075, 10), ledMaterial(from, to)));
    rig.add(new THREE.Mesh(new THREE.TubeGeometry(curve, segs, 0.13, 14), sheath));
  });

  rig.scale.setScalar(1.25);
  rig.position.set(-0.75, -0.1, 0);
  rig.rotation.set(0.12, -0.28, 0);
  const base = { x: 0.12, y: -0.28 };
  const target = { x: base.x, y: base.y };

  // ---------- 只在需要的時候畫 ----------
  let raf = 0, visible = true, flowAnim = null;
  function frame(now) {
    raf = 0;
    let busy = false;
    const k = 0.08;
    rig.rotation.x += (target.x - rig.rotation.x) * k;
    rig.rotation.y += (target.y - rig.rotation.y) * k;
    if (Math.abs(target.x - rig.rotation.x) + Math.abs(target.y - rig.rotation.y) > 0.0005) busy = true;

    if (flowAnim) {
      const t = Math.min(1, (now - flowAnim.start) / flowAnim.ms);
      const e = 1 - Math.pow(1 - t, 2.2);
      led.uHead.value = -0.1 + e * 1.3;
      led.uLit.value = Math.max(led.uLit.value, 0.4 + e * 0.6);
      led.uFlow.value = t < 1 ? 1 : 0;
      if (t < 1) busy = true; else { const done = flowAnim.done; flowAnim = null; done(); }
    }
    renderer.render(scene, camera);
    if (busy && visible) raf = requestAnimationFrame(frame);
  }
  const kick = () => { if (!raf && visible) raf = requestAnimationFrame(frame); };

  function resize() {
    const w = stage.clientWidth, h = stage.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // 窄的畫面把鏡頭拉遠，讓整頂帽子都放得下
    camera.position.z = w / h < 0.8 ? 16 : w / h > 1.4 ? 12 : 13;
    camera.updateProjectionMatrix();
    kick();
  }
  new ResizeObserver(resize).observe(stage);

  if (!reduceMotion) {
    // 滑鼠：帽子轉向滑鼠的位置（左右最多約 60 度）
    hero.addEventListener("pointermove", (e) => {
      if (e.pointerType === "touch" || dragging) return;
      const r = hero.getBoundingClientRect();
      const nx = (e.clientX - r.left) / r.width - 0.5;
      const ny = (e.clientY - r.top) / r.height - 0.5;
      target.y = base.y + nx * 2.1;
      target.x = base.x + ny * 0.8;
      kick();
    });
    hero.addEventListener("pointerleave", () => { if (!dragging) { target.x = base.x; target.y = base.y; kick(); } });

    // 手指（或按住滑鼠）在帽子上左右拖：跟著轉，放開後慢慢回正
    let dragging = false, startX = 0, startY = 0, fromY = 0, fromX = 0;
    const canvas = renderer.domElement;
    canvas.style.touchAction = "pan-y";
    canvas.addEventListener("pointerdown", (e) => {
      dragging = true; startX = e.clientX; startY = e.clientY; fromY = target.y; fromX = target.x;
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      target.y = Math.max(-2.2, Math.min(1.6, fromY + (e.clientX - startX) * 0.012));
      target.x = Math.max(-0.4, Math.min(0.7, fromX + (e.clientY - startY) * 0.004));
      kick();
    });
    const release = () => { if (!dragging) return; dragging = false; target.x = base.x; target.y = base.y; kick(); };
    canvas.addEventListener("pointerup", release);
    canvas.addEventListener("pointercancel", release);
  }

  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; if (visible) kick(); }).observe(stage);

  window.Hero3D = {
    sip(ms) {
      if (reduceMotion) { led.uLit.value = 1; kick(); return Promise.resolve(); }
      return new Promise((done) => {
        flowAnim = { start: performance.now(), ms, done };
        kick();
      });
    },
  };

  hero.classList.add("has-3d");
  resize();
}

function load() {
  import("three")
    .then((mod) => { THREE = mod; start(); })
    .catch(giveUp);
}
const whenIdle = (fn) => ("requestIdleCallback" in window ? requestIdleCallback(fn, { timeout: 2000 }) : setTimeout(fn, 300));
if (!document.documentElement.classList.contains("webgl")) {
  // 瀏覽器本來就畫不了 3D，不用下載
} else if (document.readyState === "complete") whenIdle(load);
else window.addEventListener("load", () => whenIdle(load), { once: true });
