// CopyFront Studio. Original printer geometry, CC0. Uses Three.js r128.
function mount() {
  const host = document.querySelector(".model");
  const T = window.THREE;
  let renderer;
  try {
    renderer = new T.WebGLRenderer({
      alpha: true,
      antialias: true,
      preserveDrawingBuffer: true,
    });
  } catch {
    return;
  }
  const view = renderer.domElement;
  const width = window.innerWidth <= 780 ? 1050 : 1650;
  renderer.setSize(width, width * 0.8, false);
  renderer.outputEncoding = T.sRGBEncoding;
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-3.65, 3.65, 2.92, -2.92, 0.1, 80);
  camera.position.set(0, 7.4, 14);
  camera.lookAt(0, 1.94, 0);
  const root = new T.Group();
  scene.add(root, new T.HemisphereLight(0xe3f7ff, 0x5c82b1, 0.62));
  function softbox(x, y, z, color, power) {
    const l = new T.DirectionalLight(color, power);
    l.position.set(x, y, z);
    scene.add(l);
  }
  softbox(-5, 7, 4, 0xfff7f1, 1.07);
  softbox(3, 2, -4, 0x73fdf7, 1.16);
  softbox(5, 4, 3, 0xcbdeff, 0.23);
  const ice = 0xe8f2ff,
    side = 0xcbd9e8,
    navy = 0x152d4e,
    dark = 0x071429,
    blue = 0x244365,
    mint = 0x21ddc5;
  function mat(c, roughness = 0.49) {
    return new T.MeshStandardMaterial({
      color: new T.Color(c).convertSRGBToLinear(),
      roughness,
      metalness: 0.075,
    });
  }
  function mesh(geometry, material, x, y, z, g = root) {
    const obj = new T.Mesh(geometry, material);
    obj.position.set(x, y, z);
    g.add(obj);
    return obj;
  }
  const smooth = new Map();
  function box(x, y, z, w, h, d, c, b = 0.05, g = root) {
    const key = [w, h, d, b].join();
    if (!smooth.has(key))
      smooth.set(key, new T.RoundedBoxGeometry(w, h, d, 4, b));
    return mesh(smooth.get(key), mat(c), x, y, z, g);
  }
  function dot(x, y, z, r, c, g = root) {
    const o = mesh(new T.CylinderGeometry(r, r, 0.034, 36), mat(c), x, y, z, g);
    o.rotation.x = Math.PI / 2;
    return o;
  }
  function texture(w, h, paint) {
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    paint(canvas.getContext("2d"), w, h);
    const map = new T.CanvasTexture(canvas);
    map.encoding = T.sRGBEncoding;
    map.anisotropy = 8;
    return map;
  }
  function label(x, y, z, w, h, map, g = root) {
    return mesh(
      new T.PlaneGeometry(w, h),
      new T.MeshBasicMaterial({ map, transparent: true }),
      x,
      y,
      z,
      g,
    );
  }
  function shadow(x, y, z, w, d, color, strength) {
    const shade = texture(256, 256, (ctx) => {
      const fill = ctx.createRadialGradient(128, 128, 0, 128, 128, 126);
      fill.addColorStop(0, color);
      fill.addColorStop(0.53, color + "9b");
      fill.addColorStop(1, color + "00");
      ctx.fillStyle = fill;
      ctx.fillRect(0, 0, 256, 256);
    });
    const plane = label(x, y, z, w, d, shade);
    plane.material.depthWrite = false;
    plane.material.opacity = strength;
    plane.rotation.x = -Math.PI / 2;
  }
  shadow(0, 0.01, 0.3, 7.5, 5.7, "#010a18", 0.92);
  shadow(0, 0.02, 0.2, 6.1, 4.3, "#010817", 0.96);
  shadow(0, 0.012, 2.45, 4.1, 2.3, "#010817", 0.8);
  // Lower paper cassette and cover
  box(0, 0.2, 0, 4.18, 0.29, 2.85, dark, 0.14);
  box(0, 0.48, 0, 4.64, 0.54, 3.13, side, 0.185);
  box(0, 0.742, 0, 4.56, 0.075, 3.02, 0x405a77, 0.037);
  box(0, 1.29, 0, 4.66, 1.1, 3.16, ice, 0.2);
  box(0, 0.5, 1.546, 3.36, 0.386, 0.065, 0x9caec3, 0.018);
  box(0, 0.49, 1.576, 3.3, 0.34, 0.066, ice, 0.03);
  box(0, 0.585, 1.61, 0.82, 0.105, 0.04, 0x91a6ba, 0.018);
  box(0, 0.606, 1.631, 0.74, 0.057, 0.02, 0x526881, 0.01);
  // Output slot with recessed rollers
  box(0, 1.32, 1.548, 3.62, 1, 0.16, 0x8ba5c0, 0.08);
  box(0, 1.33, 1.594, 3.53, 0.94, 0.17, navy, 0.08);
  box(0, 1.27, 1.668, 3.31, 0.67, 0.045, dark, 0.022);
  for (let i = 0; i < 6; i++)
    box(-1.27 + i * 0.51, 1.46, 1.695, 0.25, 0.12, 0.04, navy, 0.02);
  box(0, 0.96, 2.01, 3.26, 0.14, 1.06, navy, 0.065);
  box(0, 0.9, 2.66, 2.88, 0.095, 0.73, blue, 0.04);
  box(0, 0.85, 3.02, 2.3, 0.07, 0.37, navy, 0.034);
  for (let i = 0; i < 12; i++)
    box(2.329, 1.25, -0.89 + i * 0.115, 0.018, 0.49, 0.047, 0x546c89, 0.009);
  // Wrap-around control deck
  box(0, 1.865, 0, 4.69, 0.36, 3.18, navy, 0.16);
  box(0, 2.1, 0, 4.8, 0.49, 3.37, ice, 0.215);
  box(0, 2.36, 0, 4.6, 0.14, 3.21, navy, 0.067);
  box(0, 2.45, 0, 4.47, 0.17, 3.08, blue, 0.083);
  box(0, 2.528, -0.12, 3.94, 0.03, 2.37, navy, 0.014);
  box(0, 2.55, -0.15, 3.85, 0.026, 2.29, 0x1e385a, 0.012);
  const cover = texture(800, 480, (ctx, w, h) => {
    const c = ctx.createLinearGradient(0, 0, 0, h);
    c.addColorStop(0, "#102743");
    c.addColorStop(0.25, "#10243a");
    c.addColorStop(0.62, "#294763");
    c.addColorStop(1, "#1d3854");
    ctx.fillStyle = c;
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = "#0a203b";
      ctx.fillRect(307 + i * 39, 385, 29, 7);
    }
  });
  const deck = label(0, 2.566, -0.15, 3.84, 2.28, cover);
  deck.rotation.x = -Math.PI / 2;

  box(0, 2.577, -0.74, 3.49, 0.09, 0.34, dark, 0.044);
  for (let side of [-1, 1])
    box(side * 1.57, 2.64, -0.67, 0.18, 0.28, 0.25, blue, 0.045);
  const panel = new T.Group();
  root.add(panel);
  panel.position.set(0, 2.04, 1.68);
  panel.rotation.x = -0.25;
  box(0, 0, 0, 3.21, 0.69, 0.25, navy, 0.12, panel);
  box(0, 0, 0.081, 3.12, 0.61, 0.135, 0x0d1f37, 0.065, panel);
  box(-0.18, 0, 0.144, 1.48, 0.47, 0.054, 0x426385, 0.026, panel);
  box(-0.18, 0, 0.173, 1.42, 0.415, 0.022, dark, 0.01, panel);
  const screen = texture(560, 140, (c) => {
    const fill = c.createLinearGradient(0, 0, 560, 140);
    fill.addColorStop(0, "#5ef5df");
    fill.addColorStop(1, "#18b4bc");
    c.fillStyle = fill;
    c.fillRect(0, 0, 560, 140);
    c.fillStyle = "#0a384e";
    c.font = "bold 53px Arial";
    c.fillText("Siap", 30, 73);
    for (let i = 0; i < 4; i++)
      c.fillRect(426 + i * 25, 92 - 17 * i, 14, 18 + 17 * i);
    c.fillRect(32, 98, 260, 9);
  });
  label(-0.18, 0, 0.188, 1.36, 0.36, screen, panel);
  for (const [i, color] of [0x8ba2bc, 0xffb838, mint].entries()) {
    dot(0.726 + i * 0.296, 0, 0.153, 0.137, dark, panel);
    dot(0.726 + i * 0.296, 0, 0.177, 0.098, color, panel);
  }
  dot(-1.23, 0, 0.153, 0.153, blue, panel);
  dot(-1.23, 0, 0.175, 0.122, navy, panel);
  const power = texture(128, 128, (c) => {
    c.strokeStyle = "#59ffdc";
    c.lineWidth = 11;
    c.lineCap = "round";
    c.beginPath();
    c.arc(64, 68, 40, -1, Math.PI + 1);
    c.stroke();
    c.beginPath();
    c.moveTo(64, 12);
    c.lineTo(64, 65);
    c.stroke();
  });
  label(-1.23, 0, 0.195, 0.2, 0.2, power, panel);
  // Rear feeder and a printed stationery sample
  const feeder = new T.Group();
  root.add(feeder);
  feeder.position.set(0, 2.55, -0.74);
  feeder.rotation.x = -0.245;
  box(0, 0.48, -0.084, 2.69, 1.14, 0.14, blue, 0.066, feeder);
  for (let i = 0; i < 4; i++)
    box(
      i * 0.016,
      0.86 + i * 0.033,
      -0.014 * i,
      2.79,
      1.87,
      0.014,
      side,
      0.005,
      feeder,
    );
  box(0, 0.91, 0.021, 2.79, 1.87, 0.018, ice, 0.007, feeder);
  function logo(ctx, x, y, s) {
    const rr = (rx, ry, rw, rh, r) => {
      ctx.beginPath();
      ctx.moveTo(rx + r, ry);
      ctx.arcTo(rx + rw, ry, rx + rw, ry + rh, r);
      ctx.arcTo(rx + rw, ry + rh, rx, ry + rh, r);
      ctx.arcTo(rx, ry + rh, rx, ry, r);
      ctx.arcTo(rx, ry, rx + rw, ry, r);
      ctx.closePath();
    };
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    rr(0, 0, 40, 40, 11);
    ctx.fillStyle = "#59ecd1";
    ctx.fill();
    rr(13, 8, 14, 7, 1.6);
    ctx.fillStyle = "rgba(8,30,56,0.45)";
    ctx.fill();
    rr(8, 13.5, 24, 12, 3);
    ctx.fillStyle = "#081e38";
    ctx.fill();
    ctx.beginPath();
    ctx.arc(27.5, 18, 1.4, 0, Math.PI * 2);
    ctx.fillStyle = "#59ecd1";
    ctx.fill();
    rr(12.5, 21, 15, 11, 1.6);
    ctx.fillStyle = "#f2fffc";
    ctx.fill();
    ctx.strokeStyle = "#081e38";
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.lineCap = "round";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(16, 25.2);
    ctx.lineTo(24, 25.2);
    ctx.moveTo(16, 28.4);
    ctx.lineTo(21.2, 28.4);
    ctx.stroke();
    ctx.restore();
  }
  const paper = texture(840, 560, (c, w, h) => {
    c.fillStyle = "#f9fcff";
    c.fillRect(0, 0, w, h);
    logo(c, 88, 92, 1.9);
    c.font = "bold 76px Arial";
    c.fillStyle = "#0b2644";
    c.fillText("Copy", 184, 157);
    c.fillStyle = "#078c87";
    c.fillText("Front", 184 + c.measureText("Copy").width, 157);
    for (let j = 0; j < 4; j++) {
      c.fillStyle = ["#0f2848", "#00b6af", "#65e5c2", "#f7b844"][j];
      c.fillRect(88 + j * 168, 352, 168, 72);
    }
    c.fillStyle = "#b6c8d7";
    c.fillRect(89, 230, 660, 16);
    c.fillRect(89, 275, 447, 16);
    const fade = c.createLinearGradient(0, 374, 0, 560);
    fade.addColorStop(0, "#092b5400");
    fade.addColorStop(1, "#092b54b8");
    c.fillStyle = fade;
    c.fillRect(0, 370, w, 190);
  });
  label(0, 0.91, 0.032, 2.785, 1.866, paper, feeder);
  // The sheet is bent in world space; moving the edge feeds the print through the slot.
  const pageMap = texture(900, 680, (c, w, h) => {
    c.fillStyle = "#f8fbff";
    c.fillRect(0, 0, w, h);
    c.fillStyle = "#092746";
    c.fillRect(65, 65, 764, 548);
    c.save();
    c.beginPath();
    c.rect(65, 65, 764, 548);
    c.clip();
    c.fillStyle = "#ffba36";
    c.beginPath();
    c.arc(627, 231, 107, 0, 2 * Math.PI);
    c.fill();
    for (const [j, shade] of ["#125aa2", "#0aacae", "#53eed1"].entries()) {
      c.fillStyle = shade;
      c.beginPath();
      c.moveTo(0, 120 + j * 130);
      c.bezierCurveTo(280, 30 + j * 130, 478, 712 + j * 95, 915, 206 + j * 80);
      c.lineTo(920, 730);
      c.lineTo(0, 730);
      c.fill();
    }
    c.restore();
    const fade = c.createLinearGradient(0, 0, 0, 250);
    fade.addColorStop(0, "#061428e3");
    fade.addColorStop(1, "#0b243900");
    c.fillStyle = fade;
    c.fillRect(0, 0, w, 250);
  });
  const geo = new T.PlaneGeometry(2.74, 1, 1, 48);
  const page = mesh(
    geo,
    new T.MeshBasicMaterial({ map: pageMap, side: T.DoubleSide }),
    0,
    0,
    0,
  );
  page.frustumCulled = false;
  function paperFeed(f) {
    const a = geo.attributes.position;
    for (let j = 0; j <= 48; j++) {
      const t = (j / 48) * f,
        z = 1.694 + 1.94 * t,
        y =
          1.09 +
          0.055 * Math.sin(t * Math.PI) -
          0.4 * Math.pow(Math.max(0, (t - 0.65) / 0.35), 2);
      for (let k = 2 * j; k < 2 * j + 2; k++) {
        a.setY(k, y);
        a.setZ(k, z);
        geo.attributes.uv.setY(k, f - t);
      }
    }
    a.needsUpdate = true;
    geo.attributes.uv.needsUpdate = true;
  }
  paperFeed(1);
  const initial = -0.52;
  root.rotation.y = initial;
  window.modelRoot = root;
  const draw = () => renderer.render(scene, camera);
  host.replaceChildren(view);
  view.tabIndex = 0;
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  let last = 0,
    turning = false;
  function rotate(angle) {
    root.rotation.y = angle;
    draw();
  }
  view.onpointerdown = (e) => {
    turning = false;
    last = e.clientX;
    view.setPointerCapture(e.pointerId);
  };
  view.onpointermove = (e) => {
    if (view.hasPointerCapture(e.pointerId)) {
      rotate(root.rotation.y + (e.clientX - last) * 0.012);
      last = e.clientX;
    }
  };
  view.ondblclick = () => {
    turning = false;
    rotate(initial);
  };
  view.onkeydown = (e) => {
    if (["ArrowLeft", "ArrowRight"].includes(e.key)) {
      e.preventDefault();
      turning = false;
      rotate(root.rotation.y + (e.key === "ArrowLeft" ? -0.29 : 0.29));
    }
  };
  const print = document.querySelector("#print");
  print.onclick = () => {
    if (print.disabled) return;
    const start = performance.now();
    turning = false;
    rotate(initial);
    print.disabled = true;
    print.lastElementChild.textContent = "Mencetak…";
    function feed(now) {
      const t = Math.min(1, (now - start) / 1900);
      const f = t < 0.26 ? 1 - t / 0.26 : Math.pow((t - 0.26) / 0.74, 0.83);
      paperFeed(0.025 + 0.975 * f);
      draw();
      if (t < 1) requestAnimationFrame(feed);
      else {
        print.disabled = false;
        print.lastElementChild.textContent = "Coba cetak";
      }
    }
    requestAnimationFrame(feed);
  };
  draw();
  if (!motion.matches) {
    turning = true;
    const start = performance.now();
    function intro(time) {
      if (!turning) return;
      const t = Math.min(1, Math.max(0, (time - start) / 1450));
      rotate(initial + 0.43 * (1 - t) ** 3);
      if (t < 1) requestAnimationFrame(intro);
    }
    requestAnimationFrame(intro);
  }
}
