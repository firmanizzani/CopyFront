// Original CopyFront printer and stationery geometry released under CC0.
// Book mesh by Kay Lousberg, KayKit Furniture Bits, CC0.
let display3D;
function mount() {
  const host = document.querySelector(".model");
  if (!host) return;
  if (display3D) {
    host.replaceChildren(display3D);
    return;
  }
  const T = THREE,
    scene = new T.Scene(),
    root = new T.Group(),
    cam = new T.OrthographicCamera(-5, 5, 2.22, -2.22, 0.1, 100);
  let r;
  try {
    r = new T.WebGLRenderer({
      antialias: true,
      preserveDrawingBuffer: true,
      alpha: true,
    });
  } catch {
    return;
  }
  r.setSize(1440, 640, false);
  r.outputEncoding = T.sRGBEncoding;
  host.replaceChildren((display3D = r.domElement));
  cam.position.set(0, 5.5, 14);
  cam.lookAt(0, 1.54, 0);
  scene.add(root, new T.HemisphereLight(0xfffdf9, 0x88acc9, 0.66));
  function light(x, y, z, c, n) {
    let l = new T.DirectionalLight(c, n);
    l.position.set(x, y, z);
    scene.add(l);
  }
  light(-4, 8, 4, 0xfffdf9, 0.89);
  light(3, 4, -5, 0xbbe4fb, 1.15);
  const navy = 0x0b315e,
    blue = 0x2378a3,
    ink = 0x081831,
    white = 0xf4faff,
    gold = 0xffbb24,
    teal = 0x30dfdf;
  function mesh(geometry, color, x, y, z, parent = root) {
    let m = new T.Mesh(
      geometry,
      new T.MeshStandardMaterial({
        color: new T.Color(color).convertSRGBToLinear(),
        roughness: 0.62,
      }),
    );
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  }
  function box(x, y, z, w, h, d, c, b = 0.05, p = root) {
    return mesh(new T.RoundedBoxGeometry(w, h, d, 3, b), c, x, y, z, p);
  }
  function cylinder(x, y, z, a, b, h, c, p = root) {
    return mesh(new T.CylinderGeometry(a, b, h, 32), c, x, y, z, p);
  }
  box(0, 0.23, 0, 3.23, 0.32, 1.92, ink, 0.12);
  box(0, 0.87, 0, 3.74, 1.44, 2.22, white, 0.22);
  box(0, 1, 1.09, 3.45, 0.85, 0.16, 0xc9deeb, 0.1);
  box(0, 0.79, 1.17, 2.85, 0.5, 0.09, ink);
  box(0, 0.55, 1.52, 2.66, 0.11, 1.24, navy);
  box(0, 0.62, 1.92, 2.2, 0.042, 1.62, white);
  for (let j = 0; j < 5; j++)
    box(
      -0.75 + j * 0.36,
      0.647,
      2.34,
      0.27,
      0.014,
      0.36,
      [navy, blue, gold, teal, navy][j],
    );
  for (let j = 0; j < 3; j++)
    box(0, 0.647, 1.55 + 0.18 * j, 1.74, 0.01, 0.063, 0x7798b1);
  box(0, 1.58, 0, 3.82, 0.46, 2.27, navy, 0.16);
  box(0, 1.858, 0, 3.54, 0.14, 1.95, blue, 0.07);
  box(0, 1.94, -0.57, 2.7, 0.07, 0.36, ink);
  box(0, 2.44, -0.69, 2.38, 1.13, 0.1, white).rotation.x = -0.19;
  box(-0.32, 1.56, 1.18, 1.52, 0.42, 0.16, ink);
  box(-0.32, 1.56, 1.27, 1.28, 0.25, 0.05, teal);
  [white, gold, teal].forEach(
    (c, j) =>
      (cylinder(0.72 + j * 0.31, 1.57, 1.15, 0.099, 0.099, 0.09, c).rotation.x =
        Math.PI / 2),
  );
  for (let i = 0; i < 6; i++)
    box(1.87, 0.62, -0.6 + i * 0.16, 0.03, 0.46, 0.07, 0x7e97ac);
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(bookVertices, 3));
  geo.computeVertexNormals();
  for (let i = 0; i < 3; i++) {
    let b = mesh(geo, [navy, gold, blue][i], -3, 0.24 + 0.5 * i, 0.24);
    b.scale.set(3.85, 1.86, 3.8);
    b.rotation.y = [0.1, -0.18, 0.04][i];
    box(0, 0, 0.181, 0.46, 0.158, 0.015, white, 0.01, b);
  }
  cylinder(3, 0.66, 0.3, 0.6, 0.48, 1.32, navy);
  cylinder(3, 1.32, 0.3, 0.61, 0.61, 0.09, blue);
  cylinder(3, 1.37, 0.3, 0.52, 0.52, 0.025, ink);
  for (let i = 0; i < 4; i++) {
    let p = cylinder(
      2.66 + i * 0.23,
      1.68 + Math.sin(i) * 0.18,
      0.29,
      0.103,
      0.103,
      1.66,
      [gold, teal, blue, gold][i],
    );
    p.rotation.z = 0.36 - i * 0.24;
    cylinder(0, 0.94, 0, 0.03, 0.104, 0.23, 0xffc887, p);
    cylinder(0, 1.09, 0, 0, 0.036, 0.1, ink, p);
  }
  for (let [x, y] of [
    [-2.78, 2.48],
    [2, 2.95],
    [-3.84, 1.96],
  ]) {
    let s = mesh(new T.OctahedronGeometry(0.21), gold, x, y, 0);
    s.scale.y = 1.6;
  }
  root.rotation.y = -0.32;
  window.modelRoot = root;
  const draw = () => r.render(scene, cam);
  let x = 0;
  // One short introductory turn on the public page only.
  let turning =
    !!host.closest(".stage") &&
    !matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (turning) {
    const start = performance.now();
    function intro(now) {
      if (!turning) return;
      const t = Math.min(1, Math.max(0, (now - start) / 2200));
      root.rotation.y = -0.32 - 0.44 * (1 - t) ** 3;
      draw();
      if (t < 1) requestAnimationFrame(intro);
    }
    requestAnimationFrame(intro);
  }
  display3D.onpointerdown = (e) => {
    turning = false;
    x = e.clientX;
    display3D.setPointerCapture(e.pointerId);
  };
  display3D.onpointermove = (e) => {
    if (display3D.hasPointerCapture(e.pointerId)) {
      root.rotation.y += (e.clientX - x) * 0.016;
      x = e.clientX;
      draw();
    }
  };
  display3D.ondblclick = () => {
    root.rotation.y = -0.32;
    draw();
  };
  display3D.onkeydown = (e) => {
    if (["ArrowLeft", "ArrowRight"].includes(e.key)) {
      turning = false;
      e.preventDefault();
      root.rotation.y += e.key === "ArrowLeft" ? -0.2 : 0.2;
      draw();
    }
  };
  display3D.tabIndex = 0;
  draw();
}
