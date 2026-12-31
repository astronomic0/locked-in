import * as THREE from 'three';
import { CONFIG } from '../core/config.js';

const DEG = Math.PI / 180;
const HALF = 12;
const HEIGHT = 8;
const EYE = CONFIG.eye.y;
// Still practice spheres for stage 1: [x, y, z].
const SPHERES = [[0, 2, -10], [-3.5, 3.2, -10], [4, 1.4, -10], [-7, 2.4, -7], [8, 3.5, -5]];

export function createRoom(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(70, 1, 0.1, 100);
  camera.position.copy(CONFIG.eye);
  camera.rotation.order = 'YXZ';

  const wall = new THREE.MeshLambertMaterial({ side: THREE.BackSide });
  const box = new THREE.BoxGeometry(HALF * 2, HEIGHT, HALF * 2);
  const shell = new THREE.Mesh(box, wall);
  shell.position.y = HEIGHT / 2;
  const line = new THREE.LineBasicMaterial();
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(box), line);
  edges.position.copy(shell.position);
  const grid = new THREE.GridHelper(HALF * 2, 12);
  grid.material = line;
  grid.position.y = 0.01;
  scene.add(shell, edges, grid, new THREE.HemisphereLight(0xffffff, 0xbbbbbb, 3));

  const accent = new THREE.MeshLambertMaterial();
  const sphere = new THREE.SphereGeometry(0.35, 32, 16);
  const targets = new THREE.Group();
  for (const position of SPHERES) {
    const mesh = new THREE.Mesh(sphere, accent);
    mesh.position.set(...position);
    targets.add(mesh);
  }
  // The point to turn back to in the 360 check: straight ahead at yaw 0.
  const marker = new THREE.Mesh(new THREE.BoxGeometry(0.08, 4, 0.08), accent);
  marker.position.set(0, EYE, -HALF + 0.1);
  const flick = new THREE.Group();
  // Shared by every mode: unit spheres, scaled to the mode's target size.
  const unit = new THREE.SphereGeometry(1, 32, 16);
  const idle = new THREE.MeshLambertMaterial();
  const most = Math.max(CONFIG.flick.targets, CONFIG.switching.targets);
  for (let i = 0; i < most; i++) flick.add(new THREE.Mesh(unit, accent));
  scene.add(targets, marker, flick);

  return {
    applyTheme() {
      const css = getComputedStyle(document.documentElement);
      const color = (name) => css.getPropertyValue(name).trim();
      renderer.setClearColor(color('--bg'));
      wall.color.set(color('--wall'));
      line.color.set(color('--line'));
      accent.color.set(color('--accent'));
      idle.color.set(color('--muted'));
    },
    resize() {
      renderer.setPixelRatio(window.devicePixelRatio);
      renderer.setSize(window.innerWidth, window.innerHeight, false);
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
    },
    setFov(fov) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    },
    /** 'practice', 'check' or 'run'. */
    show(what) {
      targets.visible = what === 'practice';
      marker.visible = what === 'check';
      flick.visible = what === 'run';
    },
    /** waiting draws the targets in the neutral color (Reaction). */
    placeTargets(positions, radius, waiting = false) {
      for (let i = 0; i < flick.children.length; i++) {
        const mesh = flick.children[i];
        mesh.visible = i < positions.length;
        if (!mesh.visible) continue;
        mesh.position.copy(positions[i]);
        mesh.scale.setScalar(radius);
        mesh.material = waiting ? idle : accent;
      }
    },
    render(view) {
      camera.rotation.set(view.pitch * DEG, -view.yaw * DEG, 0);
      renderer.render(scene, camera);
    },
  };
}
