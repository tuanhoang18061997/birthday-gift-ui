const stage = document.getElementById("heart-scene");

// Keep the CSS illustration visible if the browser cannot load or render Three.js.
import("https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.js")
  .then(setupHeartScene)
  .catch(() => stage.classList.remove("is-rendered"));

function createHeartGeometry(THREE) {
  const outline = new THREE.Shape();
  outline.moveTo(0, .67);
  outline.bezierCurveTo(.43, 1.22, 1.17, 1.12, 1.26, .54);
  outline.bezierCurveTo(1.37, -.02, .66, -.75, 0, -1.09);
  outline.bezierCurveTo(-.66, -.75, -1.37, -.02, -1.26, .54);
  outline.bezierCurveTo(-1.17, 1.12, -.43, 1.22, 0, .67);

  // Loft the heart outline between the two poles to give both faces a domed surface.
  const rings = 24;
  const points = outline.getSpacedPoints(96).slice(0, -1).reverse();
  const segments = points.length;
  const vertices = [0, 0, -.47];
  const indices = [];

  for (let ring = 1; ring < rings; ring++) {
    const angle = Math.PI * ring / rings;
    const radius = Math.sin(angle);
    const depth = -.47 * Math.cos(angle);
    points.forEach(({ x, y }) => vertices.push(x * radius, y * radius, depth));
  }

  const frontPole = vertices.length / 3;
  vertices.push(0, 0, .47);

  for (let i = 0; i < segments; i++) {
    const next = (i + 1) % segments;
    indices.push(0, 1 + next, 1 + i);

    for (let ring = 0; ring < rings - 2; ring++) {
      const start = 1 + ring * segments;
      const a = start + i;
      const b = start + next;
      indices.push(a, b, a + segments, b, b + segments, a + segments);
    }

    const end = frontPole - segments;
    indices.push(end + i, end + next, frontPole);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function setupHeartScene(THREE) {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-3, 3, 1.8, -1.8, .1, 25);
  camera.position.z = 8;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));

  scene.add(new THREE.HemisphereLight("#fff1e5", "#a85280", 2.1));
  const keyLight = new THREE.DirectionalLight("#fff4ec", 2.85);
  keyLight.position.set(-3, 4, 5);
  scene.add(keyLight);
  const rimLight = new THREE.DirectionalLight("#ffdfaf", 2.2);
  rimLight.position.set(3, 1, -4);
  scene.add(rimLight);

  const heart = new THREE.Mesh(createHeartGeometry(THREE), new THREE.MeshPhysicalMaterial({
    color: "#dc6a8d",
    roughness: .32,
    clearcoat: .75,
    clearcoatRoughness: .3
  }));
  scene.add(heart);

  const orbit = new THREE.Group();
  orbit.rotation.z = .29;
  orbit.position.y = -.1;
  scene.add(orbit);

  const orbitPoints = Array.from({ length: 96 }, (_, i) => {
    const angle = i * Math.PI * 2 / 96;
    return new THREE.Vector3(Math.cos(angle) * 1.96, Math.sin(angle) * .52, Math.sin(angle) * 1.28);
  });
  orbit.add(new THREE.LineLoop(
    new THREE.BufferGeometry().setFromPoints(orbitPoints),
    new THREE.LineBasicMaterial({ color: "#b9784c", transparent: true, opacity: .63 })
  ));

  const gold = new THREE.MeshStandardMaterial({ color: "#dc9a57", roughness: .5 });
  const bead = new THREE.Mesh(new THREE.SphereGeometry(.073, 16, 12), gold);
  orbit.add(bead);

  const sparkleShape = new THREE.OctahedronGeometry(.12);
  const sparkles = [
    [-1.60, .74, .2], [1.62, .72, .2], [1.23, 1.19, -.1], [-1.32, -.85, .3]
  ].map(([x, y, z], i) => {
    const sparkle = new THREE.Mesh(sparkleShape, gold);
    sparkle.position.set(x, y, z);
    sparkle.scale.y = i % 2 === 0 ? .65 : 1.5;
    scene.add(sparkle);
    return sparkle;
  });

  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const pointer = new THREE.Vector2();
  const tilt = new THREE.Vector2();
  let visible = false;
  let contextLost = false;
  let time = 0;
  let lastFrame = null;

  function draw(timestamp) {
    if (!motion.matches && lastFrame !== null) time += Math.min((timestamp - lastFrame) / 1000, .06);
    lastFrame = timestamp;

    if (motion.matches) tilt.set(0, 0);
    else tilt.lerp(pointer, .06);
    heart.position.y = .12 + Math.sin(time * 1.65) * .10;
    heart.rotation.set(-.14 + tilt.y * .21, -.22 + Math.sin(time * 1.2) * .28 + tilt.x * .36, -.15);

    const angle = .6 + time * .82;
    bead.position.set(Math.cos(angle) * 1.96, Math.sin(angle) * .52, Math.sin(angle) * 1.28);
    sparkles.forEach((sparkle, i) => {
      const size = .73 + Math.sin(time * 2.1 + i * 1.34) * .24;
      sparkle.scale.x = size;
      sparkle.scale.z = size;
      sparkle.rotation.y = time * .8 + i;
    });

    renderer.render(scene, camera);
    stage.classList.add("is-rendered");
  }

  function resize() {
    if (!stage.clientWidth || !stage.clientHeight || contextLost) return;
    const aspect = stage.clientWidth / stage.clientHeight;
    const halfHeight = Math.max(1.62, 2.22 / aspect);
    camera.left = -halfHeight * aspect;
    camera.right = halfHeight * aspect;
    camera.top = halfHeight;
    camera.bottom = -halfHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(stage.clientWidth, stage.clientHeight, false);
    draw(performance.now());
  }

  function updateLoop() {
    lastFrame = null;
    if (motion.matches) time = 0;
    if (visible && !contextLost && !document.hidden && motion.matches) draw(performance.now());
    renderer.setAnimationLoop(visible && !contextLost && !document.hidden && !motion.matches ? draw : null);
  }

  const hero = stage.closest(".hero-card");
  hero.addEventListener("pointermove", (event) => {
    if (event.pointerType !== "mouse" || motion.matches) return;
    const bounds = hero.getBoundingClientRect();
    pointer.set(2 * (event.clientX - bounds.left) / bounds.width - 1, 2 * (event.clientY - bounds.top) / bounds.height - 1);
  });
  hero.addEventListener("pointerleave", () => pointer.set(0, 0));

  renderer.domElement.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    contextLost = true;
    stage.classList.remove("is-rendered");
    updateLoop();
  });
  renderer.domElement.addEventListener("webglcontextrestored", () => {
    contextLost = false;
    resize();
    updateLoop();
  });

  stage.appendChild(renderer.domElement);
  resize();
  new ResizeObserver(resize).observe(stage);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    updateLoop();
  }).observe(stage);
  document.addEventListener("visibilitychange", updateLoop);
  motion.addEventListener("change", updateLoop);
}
