// Devadmin — hero 3D team network (three.js, loaded from a CDN via the import map in index.html).
// Agents are green rounded cubes, people are lilac spheres, work travels along the links.
// "Hire an agent" drops a new agent into the network. Click a node to make it boing.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-hero-3d]');
const hireBtn = document.querySelector('[data-hire]');
const countEl = document.querySelector('[data-team-count]');

function webglOK() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); }
  catch (e) { return false; }
}

if (hero && canvas && webglOK()) init();

function init() {
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const COLORS = { agent: 0xb7ec9a, agentDeep: 0x2f6b17, human: 0xd9cfff, humanDeep: 0x5634c9, ink: 0x141b2d };

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
  camera.position.set(0, 0, 16);

  scene.add(new THREE.HemisphereLight(0xffffff, 0xc9cdd8, 1.6));
  const sun = new THREE.DirectionalLight(0xffffff, 1.4);
  sun.position.set(5, 8, 10);
  scene.add(sun);

  const world = new THREE.Group();   // follows the mouse
  const net = new THREE.Group();     // slowly turns
  world.add(net);
  scene.add(world);

  const agentGeo = new RoundedBoxGeometry(0.72, 0.72, 0.72, 4, 0.18);
  const humanGeo = new THREE.SphereGeometry(0.4, 32, 24);
  const agentMat = new THREE.MeshStandardMaterial({ color: COLORS.agent, roughness: 0.35, metalness: 0.05 });
  const humanMat = new THREE.MeshStandardMaterial({ color: COLORS.human, roughness: 0.45 });

  const nodes = [];
  let agents = 0, people = 0;

  function addNode(kind, pos) {
    const mesh = new THREE.Mesh(kind === 'agent' ? agentGeo : humanGeo, kind === 'agent' ? agentMat : humanMat);
    mesh.position.copy(pos);
    mesh.rotation.set(Math.random() * 3, Math.random() * 3, 0);
    const node = {
      kind, mesh, home: pos.clone(),
      phase: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 0.6,
      scale: 1, scaleTarget: 1, scaleVel: 0,
      boing: 0
    };
    mesh.userData.node = node;
    net.add(mesh);
    nodes.push(node);
    if (kind === 'agent') agents++; else people++;
    return node;
  }

  function randomPos(spread = 1) {
    // a loose ellipsoid, wider than tall
    const u = Math.random() * Math.PI * 2, v = Math.acos(2 * Math.random() - 1), r = Math.cbrt(Math.random());
    return new THREE.Vector3(Math.sin(v) * Math.cos(u) * 7.5 * r * spread, Math.cos(v) * 5.2 * r * spread, Math.sin(v) * Math.sin(u) * 4 * r * spread);
  }

  for (let i = 0; i < 9; i++) addNode('human', randomPos());
  for (let i = 0; i < 16; i++) addNode('agent', randomPos());

  // ---- links: each node to its two nearest neighbours ----
  let links = [];
  const lineMat = new THREE.LineBasicMaterial({ color: COLORS.ink, transparent: true, opacity: 0.18 });
  let lineGeo = new THREE.BufferGeometry();
  const lines = new THREE.LineSegments(lineGeo, lineMat);
  net.add(lines);

  function rebuildLinks() {
    const set = new Set();
    links = [];
    nodes.forEach((a, i) => {
      nodes.map((b, j) => [j, a.home.distanceTo(b.home)])
        .filter(([j]) => j !== i)
        .sort((x, y) => x[1] - y[1])
        .slice(0, 2)
        .forEach(([j]) => {
          const key = i < j ? i + '-' + j : j + '-' + i;
          if (!set.has(key)) { set.add(key); links.push([i, j]); }
        });
    });
    lineGeo.dispose();
    lineGeo = new THREE.BufferGeometry();
    lineGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(links.length * 6), 3));
    lines.geometry = lineGeo;
  }
  rebuildLinks();

  // ---- pulses: work travelling between team members ----
  const pulseGeo = new THREE.SphereGeometry(0.11, 12, 8);
  const pulseMats = [
    new THREE.MeshBasicMaterial({ color: COLORS.agentDeep }),
    new THREE.MeshBasicMaterial({ color: COLORS.humanDeep })
  ];
  const pulses = [];
  for (let i = 0; i < 14; i++) {
    const m = new THREE.Mesh(pulseGeo, pulseMats[i % 2]);
    net.add(m);
    pulses.push({ mesh: m, link: Math.floor(Math.random() * links.length), t: Math.random(), speed: 0.25 + Math.random() * 0.35 });
  }

  // ---- confetti for new hires ----
  const confettiGeo = new THREE.BoxGeometry(0.14, 0.14, 0.03);
  const confettiMats = [COLORS.agent, COLORS.human, COLORS.agentDeep, COLORS.humanDeep, 0xffffff]
    .map(c => new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide }));
  const confetti = [];

  function burst(at) {
    for (let i = 0; i < 60; i++) {
      const m = new THREE.Mesh(confettiGeo, confettiMats[i % confettiMats.length]);
      m.position.copy(at);
      net.add(m);
      const dir = new THREE.Vector3(Math.random() - 0.5, Math.random() * 0.9 + 0.1, Math.random() - 0.5).normalize();
      confetti.push({ mesh: m, vel: dir.multiplyScalar(4 + Math.random() * 5), spin: new THREE.Vector3(Math.random() * 8, Math.random() * 8, Math.random() * 8), life: 1.6 + Math.random() * 0.8 });
    }
  }

  function hire() {
    const node = addNode('agent', randomPos(0.95));
    node.scale = 0.01; node.scaleTarget = 1; node.scaleVel = 0;
    node.mesh.scale.setScalar(0.01);
    node.spin = 6;           // arrives spinning, settles down
    rebuildLinks();
    burst(node.home);
    updateCount();
    if (reduceMotion) render(0);
  }

  function updateCount() {
    if (countEl) countEl.textContent = people + ' people, ' + agents + ' agents';
  }
  updateCount();
  if (hireBtn) { hireBtn.hidden = false; hireBtn.addEventListener('click', hire); }

  // ---- pointer: parallax + click a node to boing it ----
  const pointer = new THREE.Vector2(0, 0);
  const tilt = { x: 0, y: 0 };
  const ray = new THREE.Raycaster();
  let hovering = null;

  function toNDC(e) {
    const r = canvas.getBoundingClientRect();
    return new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  }
  function pick(ndc) {
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObjects(nodes.map(n => n.mesh), false)[0];
    return hit ? hit.object.userData.node : null;
  }
  hero.addEventListener('pointermove', e => {
    const ndc = toNDC(e);
    pointer.copy(ndc);
    hovering = e.target === canvas ? pick(ndc) : null;
    canvas.style.cursor = hovering ? 'pointer' : '';
  });
  hero.addEventListener('pointerleave', () => { pointer.set(0, 0); hovering = null; });
  canvas.addEventListener('click', e => {
    const n = pick(toNDC(e));
    if (n) { n.boing = 1; n.scaleVel += 0.5; n.spin += n.kind === 'agent' ? 4 : 0; }
  });

  // ---- layout ----
  function resize() {
    const w = hero.clientWidth, h = hero.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    // keep the crowd to the right of the headline on wide screens
    const visibleW = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.position.z * camera.aspect;
    world.position.x = camera.aspect > 1.15 ? visibleW * 0.25 : 0;
    world.position.y = camera.aspect > 1.15 ? 0 : -1.5;
    world.scale.setScalar(camera.aspect > 1.15 ? 1 : 0.8);
    if (reduceMotion) render(0);
  }
  new ResizeObserver(resize).observe(hero);
  resize();

  // ---- loop ----
  const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3();
  let last = performance.now(), time = 0;

  function render(dt) {
    time += dt;
    if (!reduceMotion) {
      net.rotation.y += dt * 0.06;
      tilt.x += ((pointer.y * 0.25) - tilt.x) * Math.min(1, dt * 3);
      tilt.y += ((pointer.x * 0.4) - tilt.y) * Math.min(1, dt * 3);
      world.rotation.x = -tilt.x;
      world.rotation.y = tilt.y;
    }

    nodes.forEach(n => {
      const bob = reduceMotion ? 0 : Math.sin(time * 1.1 + n.phase) * 0.18;
      n.mesh.position.set(n.home.x, n.home.y + bob + n.boing * 0.6 * Math.sin(n.boing * Math.PI), n.home.z);
      n.boing = Math.max(0, n.boing - dt * 1.6);
      // springy scale (new hires pop in, clicks wobble)
      const target = n.scaleTarget * (n === hovering ? 1.18 : 1);
      n.scaleVel += (target - n.scale) * dt * 60;
      n.scaleVel *= Math.pow(0.0009, dt);
      n.scale += n.scaleVel * dt * 4;
      if (reduceMotion) n.scale = target;
      n.mesh.scale.setScalar(Math.max(0.01, n.scale));
      if (!reduceMotion) {
        n.mesh.rotation.x += n.spin * dt * 0.5;
        n.mesh.rotation.y += n.spin * dt;
        const rest = n.kind === 'agent' ? 0.35 : 0.1;
        n.spin += (Math.sign(n.spin || 1) * rest - n.spin) * Math.min(1, dt * 1.2);
      }
    });

    const pos = lines.geometry.attributes.position.array;
    links.forEach(([a, b], k) => {
      const pa = nodes[a].mesh.position, pb = nodes[b].mesh.position;
      pos.set([pa.x, pa.y, pa.z, pb.x, pb.y, pb.z], k * 6);
    });
    lines.geometry.attributes.position.needsUpdate = true;

    pulses.forEach(p => {
      p.mesh.visible = !reduceMotion && links.length > 0;
      if (!p.mesh.visible) return;
      p.t += dt * p.speed;
      if (p.t >= 1 || !links[p.link]) { p.t = 0; p.link = Math.floor(Math.random() * links.length); }
      const [a, b] = links[p.link];
      tmpA.copy(nodes[a].mesh.position); tmpB.copy(nodes[b].mesh.position);
      p.mesh.position.lerpVectors(tmpA, tmpB, p.t);
    });

    for (let i = confetti.length - 1; i >= 0; i--) {
      const c = confetti[i];
      c.life -= dt;
      c.vel.y -= 9 * dt;
      c.vel.multiplyScalar(Math.pow(0.4, dt));
      c.mesh.position.addScaledVector(c.vel, dt);
      c.mesh.rotation.x += c.spin.x * dt; c.mesh.rotation.y += c.spin.y * dt; c.mesh.rotation.z += c.spin.z * dt;
      if (c.life <= 0 || reduceMotion) { net.remove(c.mesh); confetti.splice(i, 1); }
    }

    renderer.render(scene, camera);
  }

  if (reduceMotion) { render(0); return; }

  // only animate while the hero is on screen and the tab is visible
  let visible = true, raf = 0;
  function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    render(dt);
    raf = requestAnimationFrame(loop);
  }
  function start() { if (!raf && visible && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(loop); } }
  function stop() { cancelAnimationFrame(raf); raf = 0; }
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; visible ? start() : stop(); }).observe(hero);
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
  start();
  hero.classList.add('has-3d');
}
