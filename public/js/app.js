const $ = (s) => document.querySelector(s),
  main = $("main"),
  side = $("aside"),
  modal = $("dialog");
const icon = (n) => '<i data-lucide="' + n + '"></i>',
  rp = (n) => "Rp" + n.toLocaleString("id-ID"),
  esc = (s) =>
    String(s ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll('"', "&quot;");
const date = (t, opts) => new Date(t).toLocaleDateString("id-ID", opts),
  day = (i) => {
    let d = new Date();
    d.setDate(d.getDate() - i);
    return d;
  },
  same = (t, i) => date(t) == date(day(i));
const titles = [
    "Dashboard",
    "Kasir",
    "Riwayat Transaksi",
    "Produk & Harga",
    "Stok Barang",
    "Riwayat Restock",
    "Pengeluaran",
    "Laporan",
    "Pengaturan",
  ],
  icons = [
    "layout-dashboard",
    "shopping-cart",
    "receipt-text",
    "package",
    "boxes",
    "package-plus",
    "wallet",
    "chart-column",
    "settings-2",
  ];
const sum = (a) => a.reduce((x, y) => x + y, 0);
function toast(message, kind = "ok") {
  let wrap = $("#toast-wrap");
  if (!wrap) {
    wrap = document.createElement("div");
    wrap.id = "toast-wrap";
    wrap.setAttribute("aria-live", "polite");
    document.body.append(wrap);
  }
  const el = document.createElement("div");
  el.className = "toast " + kind;
  el.textContent = message;
  wrap.append(el);
  setTimeout(() => {
    el.classList.add("leaving");
    setTimeout(() => el.remove(), 240);
  }, 2600);
}
function animateStats() {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  for (const el of main.querySelectorAll(".stats h2[data-num]")) {
    const target = Number(el.dataset.num);
    if (!Number.isFinite(target) || target <= 0) continue;
    const isRp = el.dataset.rp === "1";
    const start = performance.now();
    const dur = 420;
    const tick = (now) => {
      const t = Math.min(1, (now - start) / dur);
      const val = Math.round(target * (1 - (1 - t) ** 3));
      el.textContent = isRp ? rp(val) : val.toLocaleString("id-ID");
      if (t < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
}
let db,
  page = 0,
  cart = [],
  period = 7,
  lastSync = Date.now(),
  dbHealth = { ok: true, label: "Memeriksa…" };
const filter = {
  posQ: "",
  posCat: "",
  catQ: "",
  catCat: "",
  stockQ: "",
  stockStatus: "",
  saleQ: "",
  saleState: "",
  restockStatus: "",
};

function pop(title, html, fn, label = "Simpan", onDelete, extraBtn) {
  modal.innerHTML =
    "<form><div class=row><h3>" +
    title +
    '</h3><button type=button class="icon push" onclick="modal.close()">' +
    icon("x") +
    "</button></div>" +
    html +
    (fn ? "<button class=primary>" + label + "</button>" : "") +
    (extraBtn
      ? '<button type=button class="' +
        (extraBtn.cls || "warn") +
        '" id=extraBtn>' +
        icon(extraBtn.icon || "ban") +
        extraBtn.label +
        "</button>"
      : "") +
    (onDelete
      ? '<button type=button class=danger id=delBtn>' +
        icon("trash-2") +
        "Hapus</button>"
      : "") +
    "</form>";
  modal.querySelector("form").onsubmit = (e) => {
    e.preventDefault();
    fn?.(Object.fromEntries(new FormData(e.target)));
  };
  if (extraBtn) modal.querySelector("#extraBtn").onclick = () => extraBtn.fn();
  if (onDelete) modal.querySelector("#delBtn").onclick = () => onDelete();
  lucide.createIcons();
  modal.showModal();
}

const field = (title, key, v = "", type = "text", req = true) =>
  `<label>${title}<input ${req ? "required" : ""} name="${key}" type="${type}" min="0" max="999999999" maxlength="120" value="${esc(v)}"></label>`;

const stockById = (id) => db.stock.find((s) => s.id === id);
const stockState = (s) =>
  s.qty === 0
    ? { label: "Habis", color: "#b42318", code: "out" }
    : s.qty <= (s.min_qty ?? 10)
      ? { label: "Menipis", color: "#bd7000", code: "low" }
      : { label: "Aman", color: "#098565", code: "ok" };
const categories = () => [
  ...new Set(db.products.map((p) => p.category || "Layanan")),
];

function go(i, keepScroll = false) {
  const y = keepScroll ? window.scrollY : 0;
  page = i;
  side.className = "";
  const sections = {
    0: "MENU UTAMA",
    3: "INVENTARIS",
    6: "KEUANGAN",
    8: "SISTEM",
  };
  const lowAlerts = db.stock.filter((s) => s.qty <= (s.min_qty ?? 10)).length;
  const badges = {
    4: lowAlerts ? `<span class="navbadge warn">${lowAlerts}</span>` : "",
  };
  side.innerHTML =
    '<div class=brand><img class=mark src="/assets/images/logo.svg" alt="" width="37" height="37">Copy<b>Front</b></div>' +
    titles
      .map(
        (n, j) =>
          (sections[j] ? "<small>" + sections[j] + "</small>" : "") +
          `<button class="${i === j ? "active" : ""}" onclick="go(${j})">${icon(icons[j])}<span>${n}</span>${badges[j] || ""}</button>`,
      )
      .join("") +
    `<button onclick="logout()">${icon("log-out")}<span>Keluar</span></button>`;
  $("header").innerHTML =
    `<button id=menu class=icon onclick="side.className='open'">${icon("menu")}</button><h2>${titles[i]}</h2><span class="date push">${icon("calendar-days")}${date(Date.now(), { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</span><button class=avatar onclick="go(8)">AD</button><div><b>Admin</b><small>${esc(db.shop)}</small></div>`;
  main.classList.remove("view-enter");
  main.innerHTML = [
    home,
    pos,
    () => list(),
    catalog,
    stock,
    restocks,
    expenses,
    report,
    settings,
  ][i]();
  if (!keepScroll) {
    void main.offsetWidth;
    main.classList.add("view-enter");
  }
  mount();
  lucide.createIcons();
  if (!keepScroll && i === 0) animateStats();
  if (i === 8) checkHealth();
  window.scrollTo(0, y);
}

function setFilter(key, value) {
  filter[key] = value;
  const activeId = document.activeElement?.id;
  const posCursor = document.activeElement?.selectionStart;
  go(page, true);
  if (activeId) {
    const el = document.getElementById(activeId);
    if (el) {
      el.focus();
      if (typeof posCursor === "number" && el.setSelectionRange)
        el.setSelectionRange(posCursor, posCursor);
    }
  }
}

document.addEventListener("click", (e) => {
  if (!e.target.closest("aside,#menu")) side.className = "";
});

const validSales = () => db.sales.filter((x) => x.state !== 4);
const income = (a) => sum(a.map((x) => x.total));

function metrics() {
  let today = validSales().filter((x) => same(x.t, 0));
  let todayUnits = sum(
    today.flatMap((s) => (s.items || []).map((it) => it.q || 0)),
  );
  return (
    "<div class=stats>" +
    ["Pendapatan", "Transaksi", "Unit Terjual", "Pengeluaran"]
      .map((n, i) => {
        let c = ["#155584", "#0ba77e", "#f49a29", "#4086ef"][i],
          raw = [
            income(today),
            today.length,
            todayUnits,
            income(db.costs.filter((x) => same(x.t, 0))),
          ][i],
          isRp = i === 0 || i === 3,
          v = isRp ? rp(raw) : raw.toLocaleString("id-ID");
        return `<article><div class=row><span style="color:${c}"><i class=tile style="background:${c}16;color:${c}" data-lucide="${["wallet", "receipt-text", "package", "banknote"][i]}"></i></span>${n}</div><h2 data-num="${raw}" data-rp="${isRp ? 1 : 0}">${v}</h2><small>Hari ini</small></article>`;
      })
      .join("") +
    "</div>"
  );
}

function lowStockCard() {
  const alerts = db.stock
    .filter((s) => s.qty <= (s.min_qty ?? 10))
    .sort((a, b) => a.qty - b.qty);
  const goStock = alerts.length
    ? "filter.stockStatus='alert';go(4)"
    : "filter.stockStatus='';go(4)";
  return `<article><div class=row><h3>Stok Perlu Perhatian</h3><button class="push link" onclick="${goStock}">Lihat semua →</button></div>${
    alerts
      .slice(0, 5)
      .map((s) => {
        const st = stockState(s);
        return `<button class=line onclick="addRestock(${s.id})">${pic(s.pic || "/assets/images/items/kertas-a4.jpg")}<div><b>${esc(s.name)}</b><small>Sisa ${s.qty} · Min ${s.min_qty ?? 10}</small></div><span class="tag push" style="color:${st.color};background:${st.color}14">${st.label}</span></button>`;
      })
      .join("") || "<p>Semua stok dalam kondisi aman.</p>"
  }</article>`;
}

function chart() {
  let a = Array.from({ length: period }, (_, j) =>
      income(validSales().filter((x) => same(x.t, period - j - 1))),
    ),
    max = Math.ceil(Math.max(4000, ...a) / 4000) * 4000;
  let y = (v) => 190 - (v / max) * 170,
    x = (i) => 65 + (i * 450) / (period - 1);
  let path =
    "M65 " +
    y(a[0]) +
    a
      .slice(1)
      .map(
        (v, i) =>
          ` C${x(i + 0.5)} ${y(a[i])} ${x(i + 0.5)} ${y(v)} ${x(i + 1)} ${y(v)}`,
      )
      .join("");
  return `<article><div class=row><h3>Grafik Pendapatan</h3><select class=push onchange="period=+this.value;go(page)"><option value=7>7 hari terakhir</option><option value=14 ${period === 14 ? "selected" : ""}>14 hari terakhir</option></select></div><svg class=chart viewBox="0 0 540 230" font-size="14" fill="#526a80"><defs><linearGradient id=g x2="0" y2="1"><stop stop-color="#2084bd" stop-opacity=".27"/><stop offset="100%" stop-color="#2084bd" stop-opacity=".01"/></linearGradient></defs>${[0, 1, 2, 3, 4].map((i) => `<text y="${y((max * i) / 4) + 4}">${(max * i) / 4000}rb</text><path d="M60 ${y((max * i) / 4)}H525" stroke="#e1eaf1" stroke-dasharray="4 4"/>`).join("")}<path class="chart-area" d="${path} V190 H65 Z" fill="url(#g)"/><path class="chart-line" pathLength="100" d="${path}" stroke="#145884" stroke-width="3.5" fill="none"/>${a.map((v, i) => `<circle class="chart-dot" cx="${x(i)}" cy="${y(v)}" r="5" fill="#155584" stroke="white" stroke-width="2"><title>${rp(v)}</title></circle><text text-anchor="middle" x="${x(i)}" y="218">${date(day(period - i - 1), period === 7 ? { weekday: "short" } : { day: "numeric" })}</text>`).join("")}</svg></article>`;
}

function home() {
  return `<section class=hero><h1>Selamat datang, Admin!</h1><p>Berikut ringkasan usaha fotokopi Anda hari ini.</p><button class=primary onclick="go(1)">${icon("plus")}Transaksi Baru</button><div class=model title="Geser untuk memutar · Klik dua kali untuk reset"><img src="/assets/images/printer.png" alt="Printer"></div></section>${metrics()}<div class=grid>${chart()}${lowStockCard()}</div>${list(5)}`;
}

const defaultPic = "/assets/images/items/fotokopi-a4.jpg";
const pic = (i) =>
  `<img class=pic style="object-fit:contain" src="${esc(typeof i === "string" && i ? i : defaultPic)}">`;

function list(limit) {
  let a = db.sales;
  let toolbar = "";
  if (!limit) {
    toolbar = `<div class=toolbar><input id=saleSearch type=search placeholder="Cari nama pelanggan…" value="${esc(filter.saleQ)}" oninput="setFilter('saleQ',this.value)"><select onchange="setFilter('saleState',this.value)"><option value="">Semua status</option><option value="selesai" ${filter.saleState === "selesai" ? "selected" : ""}>Selesai</option><option value="dibatalkan" ${filter.saleState === "dibatalkan" ? "selected" : ""}>Dibatalkan</option></select></div>`;
    if (filter.saleQ.trim()) {
      const q = filter.saleQ.trim().toLowerCase();
      a = a.filter((s) => s.name.toLowerCase().includes(q));
    }
    if (filter.saleState === "selesai") a = a.filter((s) => s.state !== 4);
    else if (filter.saleState === "dibatalkan")
      a = a.filter((s) => s.state === 4);
  }
  return `<article${limit ? " class=dash-card" : ""}><div class=row><h3>Riwayat Transaksi</h3>${limit ? '<button class="push link" onclick="go(2)">Lihat semua →</button>' : '<button class="primary push" onclick="go(1)">+ Transaksi</button>'}</div>${toolbar}${
    a
      .slice(0, limit || a.length)
      .map((s) => {
        const canceled = s.state === 4;
        return `<button class=line onclick="detail(${db.sales.indexOf(s)})">${pic(db.products.find((p) => p.id === s.items[0]?.id)?.pic || defaultPic)}<div><b class="${canceled ? "muted" : ""}">${esc(s.name)}</b><small>${date(s.t)} · ${s.method}${canceled ? " · Dibatalkan" : ""}</small></div>${canceled ? '<span class="tag push" style="color:#b42318;background:#b4231814">Dibatalkan</span>' : "<b class=push>" + rp(s.total) + "</b>"}</button>`;
      })
      .join("") || "<p>Belum ada data.</p>"
  }</article>`;
}

function detail(i) {
  let s = db.sales[i];
  const canceled = s.state === 4;
  pop(
    "Nota #" + s.id,
    `<b>${esc(db.shop)}</b>${esc(s.name)} · ${date(s.t)} · ${s.method}${s.items.map((p) => `<div class=row>${p.q} × ${esc(p.name)} <b class=push>${rp(p.q * p.price)}</b></div>`).join("")}<h3>${canceled ? "Dibatalkan" : "Lunas"} · ${rp(s.total)}</h3>${canceled && s.cancel_reason ? `<small>Alasan batal: ${esc(s.cancel_reason)}</small>` : ""}<button type=button onclick="print()">Cetak nota</button>`,
    null,
    "Simpan",
    () => {
      if (confirm(`Hapus transaksi #${s.id}?`))
        mutate(`/api/sales/${s.id}`, { method: "DELETE" });
    },
    !canceled
      ? {
          label: "Batalkan transaksi",
          icon: "ban",
          cls: "warn",
          fn: () => {
            const reason = prompt(
              `Alasan pembatalan transaksi #${s.id} (opsional):`,
              "",
            );
            if (reason === null) return;
            mutate(`/api/sales/${s.id}/cancel`, {
              method: "PATCH",
              body: { reason },
            });
          },
        }
      : null,
  );
}

function products() {
  let items = db.products.map((p, idx) => ({ p, idx }));
  if (filter.posQ.trim()) {
    const q = filter.posQ.trim().toLowerCase();
    items = items.filter(({ p }) => p.name.toLowerCase().includes(q));
  }
  if (filter.posCat) {
    items = items.filter(({ p }) => (p.category || "Layanan") === filter.posCat);
  }
  return (
    `<div class=toolbar><input id=posSearch type=search placeholder="Cari produk atau layanan…" value="${esc(filter.posQ)}" oninput="setFilter('posQ',this.value)"><select onchange="setFilter('posCat',this.value)"><option value="">Semua kategori</option>${categories().map((c) => `<option value="${esc(c)}" ${filter.posCat === c ? "selected" : ""}>${esc(c)}</option>`).join("")}</select></div>` +
    "<div class=products>" +
    (items
      .map(({ p, idx }) => {
        const linked = p.stock_id ? stockById(p.stock_id) : null;
        const out = linked && linked.qty === 0;
        const inCart = cart.find((x) => x.id === p.id);
        const badge = linked
          ? `<small style="color:${out ? "#b42318" : "#526a80"}">${out ? "Stok habis" : "Stok: " + linked.qty}</small>`
          : "";
        return `<button class="${inCart ? "in-cart" : ""}" ${out ? "disabled" : ""} onclick="add(${idx})">${inCart ? `<span class="cart-badge">×${inCart.q}</span>` : ""}${pic(p.pic)}${esc(p.name)}<small>${rp(p.price)}</small>${badge}</button>`;
      })
      .join("") || "<p>Produk tidak ditemukan.</p>") +
    "</div>"
  );
}

function add(i) {
  let prod = db.products[i];
  let linked = prod.stock_id ? stockById(prod.stock_id) : null;
  let p = cart.find((x) => x.id === prod.id);
  const nextQty = (p ? p.q : 0) + 1;
  if (linked && nextQty > linked.qty) {
    return toast(`Stok ${linked.name} hanya tersisa ${linked.qty}.`, "warn");
  }
  if (p) p.q++;
  else cart.push({ ...prod, q: 1 });
  redrawCart();
  const tot = $("#total");
  if (tot) {
    tot.classList.add("bump");
    setTimeout(() => tot.classList.remove("bump"), 280);
  }
}

function redrawCart() {
  go(1, true);
}

const total = () => sum(cart.map((p) => p.q * p.price));

function pos() {
  return `<div class=grid style="margin:0"><article><h3>Produk & Layanan</h3>${products()}</article><article id=basket><h3>Keranjang</h3>${cart.map((p, i) => `<div class=line><div>${esc(p.name)}<small>${rp(p.price * p.q)}</small></div><input style="width:85px" class=push type=number min=1 value=${p.q} oninput="cart[${i}].q=Math.min(999999,Math.max(1,Math.floor(+this.value)));this.previousElementSibling.lastChild.textContent=rp(cart[${i}].q*cart[${i}].price);$('#total').textContent=$('#quickSum').textContent=rp(total())" onchange="this.value=cart[${i}].q"><button class=icon onclick="cart.splice(${i},1);redrawCart()">${icon("trash-2")}</button></div>`).join("") || "<p>Pilih produk untuk memulai transaksi.</p>"}<div class=row style="margin:26px 0">Total<h2 class=push id=total>${rp(total())}</h2></div><button class=primary style="width:100%" ${cart.length ? "" : "disabled"} onclick="checkout()">Bayar</button></article></div>${cart.length ? `<div class=quick><button class=primary onclick="$('#basket').scrollIntoView({behavior:'smooth'})">${icon("shopping-cart")}Keranjang · ${cart.length} jenis <b id=quickSum class=push>${rp(total())}</b></button></div>` : ""}`;
}

function checkout() {
  let amount = total(),
    ref = crypto.randomUUID();
  pop(
    "Pembayaran · " + rp(amount),
    field("Nama pelanggan", "name", "Umum") +
      "<select name=method onchange=\"this.form.cash.disabled=this.value!=='Tunai';this.form.cash.value=" +
      amount +
      ';this.form.cash.oninput()"><option>Tunai</option><option>QRIS</option><option>Transfer</option></select><label>Uang diterima<input required name=cash type=number min=' +
      amount +
      " value=" +
      amount +
      " oninput=\"this.parentNode.nextSibling.textContent='Kembalian '+rp(+this.value-" +
      amount +
      ')"></label><b>Kembalian Rp0</b>',
    (f) =>
      mutate(
        "/api/sales",
        {
          method: "POST",
          body: {
            ref,
            name: f.name,
            method: f.method,
            state: 3,
            total: amount,
            items: cart.map(({ id, q, version }) => ({ id, q, version })),
          },
        },
        { isSale: true },
      ),
    "Konfirmasi lunas",
  );
}

function catalog() {
  let items = db.products.map((p, idx) => ({ p, idx }));
  if (filter.catQ.trim()) {
    const q = filter.catQ.trim().toLowerCase();
    items = items.filter(({ p }) => p.name.toLowerCase().includes(q));
  }
  if (filter.catCat) {
    items = items.filter(({ p }) => (p.category || "Layanan") === filter.catCat);
  }
  return `<article><div class=row><h3>Daftar harga</h3><button class="primary push" onclick="edit()">+ Produk</button></div><div class=toolbar><input id=catSearch type=search placeholder="Cari nama produk…" value="${esc(filter.catQ)}" oninput="setFilter('catQ',this.value)"><select onchange="setFilter('catCat',this.value)"><option value="">Semua kategori</option>${categories().map((c) => `<option value="${esc(c)}" ${filter.catCat === c ? "selected" : ""}>${esc(c)}</option>`).join("")}</select></div>${
    items
      .map(({ p, idx }) => {
        const linked = p.stock_id ? stockById(p.stock_id) : null;
        return `<button class=line onclick="edit(${idx})">${pic(p.pic)}<div><b>${esc(p.name)}</b><small>${esc(p.category || "Layanan")}${linked ? " · Stok: " + esc(linked.name) + " (" + linked.qty + ")" : ""}</small></div><b class=push>${rp(p.price)}</b>${icon("pencil")}</button>`;
      })
      .join("") || "<p>Produk tidak ditemukan.</p>"
  }</article>`;
}

const picOptions = [
  ["Fotokopi A4", "/assets/images/items/fotokopi-a4.jpg"],
  ["Print Hitam Putih", "/assets/images/items/print-hitam-putih.jpg"],
  ["Print Warna", "/assets/images/items/print-warna.jpg"],
  ["Scan Dokumen", "/assets/images/items/scan-dokumen.jpg"],
  ["Jilid Spiral", "/assets/images/items/jilid-spiral.jpg"],
  ["Laminating", "/assets/images/items/laminating.jpg"],
  ["Cetak Foto", "/assets/images/items/cetak-foto.jpg"],
  ["Pulpen", "/assets/images/items/pulpen-hitam.jpg"],
  ["Pensil 2B", "/assets/images/items/pensil-2b.jpg"],
  ["Rautan Putar", "/assets/images/items/rautan-putar.jpg"],
  ["Penghapus", "/assets/images/items/penghapus-putih.jpg"],
  ["Buku Tulis", "/assets/images/items/buku-tulis.jpg"],
  ["Gunting Kertas", "/assets/images/items/gunting-kertas.jpg"],
  ["Stabilo", "/assets/images/items/stabilo-kuning.jpg"],
  ["Spidol", "/assets/images/items/spidol-biru.jpg"],
  ["Kertas A4", "/assets/images/items/kertas-a4.jpg"],
  ["Kertas F4", "/assets/images/items/kertas-f4.jpg"],
  ["Map Plastik", "/assets/images/items/map-plastik.jpg"],
  ["Stapler", "/assets/images/items/stapler.jpg"],
  ["Isi Staples", "/assets/images/items/isi-staples.jpg"],
  ["Lem Stick", "/assets/images/items/lem-stick.jpg"],
  ["Amplop Putih", "/assets/images/items/amplop-putih.jpg"],
  ["Toner Printer", "/assets/images/items/toner-printer.jpg"],
];

function picPicker(current) {
  const known = picOptions.some(([, src]) => src === current);
  return (
    `<label>Gambar katalog</label><select name=pic>${typeof current === "string" && !known ? "<option value=keep>Foto saat ini</option>" : ""}` +
    picOptions
      .map(
        ([label, src]) =>
          `<option value="${src}" ${src === current ? "selected" : ""}>${label}</option>`,
      )
      .join("") +
    '</select><label>Atau unggah foto sendiri<input name=photo type=file accept="image/png,image/jpeg,image/webp"></label>'
  );
}

async function resolvePic(f, current) {
  let image = f.pic === "keep" ? current : f.pic || defaultPic;
  if (f.photo?.size) {
    let b = await createImageBitmap(f.photo),
      c = document.createElement("canvas");
    c.width = c.height = 320;
    let ctx = c.getContext("2d"),
      k = 320 / Math.max(b.width, b.height);
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, 320, 320);
    ctx.drawImage(
      b,
      (320 - b.width * k) / 2,
      (320 - b.height * k) / 2,
      b.width * k,
      b.height * k,
    );
    image = c.toDataURL("image/jpeg", 0.82);
  }
  return image;
}

function edit(i = db.products.length) {
  let p = db.products[i] || {
    name: "",
    category: "Layanan",
    price: 0,
    pic: defaultPic,
    stock_id: null,
  };
  const catOpts = [
    ...new Set([
      "Layanan",
      "Penjilidan",
      "Alat Tulis",
      "Kertas & Buku",
      "Peralatan",
      "Aksesoris",
      ...categories(),
    ]),
  ];
  pop(
    "Produk & Harga",
    field("Nama", "name", p.name) +
      `<label>Kategori<input required name=category list=catList maxlength=60 value="${esc(p.category || "Layanan")}"><datalist id=catList>${catOpts.map((c) => `<option value="${esc(c)}">`).join("")}</datalist></label>` +
      field("Harga satuan", "price", p.price, "number") +
      `<label>Tautkan stok otomatis (opsional)<select name=stock_id><option value="">Tanpa tautan stok</option>${db.stock.map((s) => `<option value=${s.id} ${s.id === p.stock_id ? "selected" : ""}>${esc(s.name)} (stok: ${s.qty})</option>`).join("")}</select></label>` +
      picPicker(p.pic),
    async (f) => {
      let image;
      try {
        image = await resolvePic(f, p.pic);
      } catch {
        return alert("Foto tidak dapat dibaca");
      }
      await mutate(p.id ? `/api/products/${p.id}` : "/api/products", {
        method: p.id ? "PUT" : "POST",
        body: {
          name: f.name,
          category: f.category,
          price: +f.price,
          pic: image,
          stock_id: f.stock_id ? +f.stock_id : null,
          ...(p.id ? { version: p.version } : {}),
        },
      });
    },
    "Simpan",
    p.id
      ? () => {
          if (confirm(`Hapus produk "${p.name}"?`))
            mutate(
              `/api/products/${p.id}?version=${p.version}`,
              { method: "DELETE" },
              {
                onSuccess: () => {
                  cart = cart.filter((x) => x.id !== p.id);
                },
              },
            );
        }
      : null,
  );
}

function stock() {
  let items = db.stock.map((s, idx) => ({ s, idx, st: stockState(s) }));
  const totalUnits = sum(db.stock.map((s) => s.qty));
  const outCount = items.filter((x) => x.st.code === "out").length;
  const lowCount = items.filter((x) => x.st.code === "low").length;
  if (filter.stockQ.trim()) {
    const q = filter.stockQ.trim().toLowerCase();
    items = items.filter(({ s }) => s.name.toLowerCase().includes(q));
  }
  if (filter.stockStatus === "alert")
    items = items.filter(({ st }) => st.code !== "ok");
  else if (filter.stockStatus)
    items = items.filter(({ st }) => st.code === filter.stockStatus);

  return `<div class=stats style="margin:0 0 18px"><article><div class=row>Jenis Barang</div><h2>${db.stock.length}</h2><small>Tercatat</small></article><article><div class=row>Total Unit</div><h2>${totalUnits.toLocaleString("id-ID")}</h2><small>Seluruh stok</small></article><article><div class=row>Stok Menipis</div><h2 style="color:#bd7000">${lowCount}</h2><small>Perlu restock</small></article><article><div class=row>Stok Habis</div><h2 style="color:#b42318">${outCount}</h2><small>Jumlah 0</small></article></div><article><div class=row><h3>Stok barang</h3><button class="push" onclick="addRestock()">${icon("package-plus")}Restock</button><button class=primary onclick="adjust()">+ Barang</button></div><p>Stok berkurang otomatis untuk produk yang ditautkan, dan bertambah otomatis lewat menu Riwayat Restock.</p><div class=toolbar><input id=stockSearch type=search placeholder="Cari barang stok…" value="${esc(filter.stockQ)}" oninput="setFilter('stockQ',this.value)"><select onchange="setFilter('stockStatus',this.value)"><option value="">Semua kondisi</option><option value="alert" ${filter.stockStatus === "alert" ? "selected" : ""}>Menipis & Habis</option><option value="out" ${filter.stockStatus === "out" ? "selected" : ""}>Habis</option><option value="low" ${filter.stockStatus === "low" ? "selected" : ""}>Menipis</option><option value="ok" ${filter.stockStatus === "ok" ? "selected" : ""}>Aman</option></select></div>${
    items
      .map(
        ({ s, idx, st }) =>
          `<button class=line onclick="adjust(${idx})">${pic(s.pic || "/assets/images/items/kertas-a4.jpg")}<div><b>${esc(s.name)}</b><small>Batas minimum: ${s.min_qty ?? 10}</small></div><span class="tag push" style="color:${st.color};background:${st.color}14">${st.label}</span><b>${s.qty}</b>${icon("pencil")}</button>`,
      )
      .join("") || "<p>Tidak ada barang stok yang cocok.</p>"
  }</article>`;
}

function adjust(i = db.stock.length) {
  let { name: n, qty: q, min_qty: m, pic: curPic, id, version } = db.stock[i] || {
    name: "",
    qty: 0,
    min_qty: 10,
    pic: "/assets/images/items/kertas-a4.jpg",
  };
  pop(
    "Data stok",
    field("Barang", "name", n) +
      field("Jumlah saat ini", "q", q, "number") +
      field("Batas stok minimum", "min_qty", m ?? 10, "number") +
      picPicker(curPic || "/assets/images/items/kertas-a4.jpg"),
    async (f) => {
      let image;
      try {
        image = await resolvePic(f, curPic || "/assets/images/items/kertas-a4.jpg");
      } catch {
        return alert("Foto tidak dapat dibaca");
      }
      await mutate(id ? `/api/stock/${id}` : "/api/stock", {
        method: id ? "PUT" : "POST",
        body: {
          name: f.name,
          qty: +f.q,
          min_qty: +f.min_qty,
          pic: image,
          ...(id ? { version } : {}),
        },
      });
    },
    "Simpan",
    id
      ? () => {
          if (confirm(`Hapus barang "${n}"?`))
            mutate(`/api/stock/${id}?version=${version}`, { method: "DELETE" });
        }
      : null,
    id
      ? {
          label: "Tambah restock",
          icon: "package-plus",
          cls: "warn",
          fn: () => addRestock(id),
        }
      : null,
  );
}

function restocks() {
  let items = db.restocks.map((r, idx) => ({ r, idx }));
  if (filter.restockStatus) {
    items = items.filter(({ r }) => r.status === filter.restockStatus);
  }
  return `<article><div class=row><h3>Riwayat Restock</h3><button class="primary push" onclick="addRestock()" ${db.stock.length ? "" : "disabled"}>+ Catat Restock</button></div><p>Penambahan stok tercatat terpisah dan otomatis menambah jumlah di Stok Barang. Pembatalan mengembalikan stok secara otomatis.</p><div class=toolbar><select onchange="setFilter('restockStatus',this.value)"><option value="">Semua status</option><option value="selesai" ${filter.restockStatus === "selesai" ? "selected" : ""}>Selesai</option><option value="dibatalkan" ${filter.restockStatus === "dibatalkan" ? "selected" : ""}>Dibatalkan</option></select></div>${
    items
      .map(({ r, idx }) => {
        const canceled = r.status === "dibatalkan";
        const c = canceled ? "#b42318" : "#098565";
        return `<button class=line onclick="detailRestock(${idx})"><div><b class="${canceled ? "muted" : ""}">${esc(r.stock_name)} (+${r.qty})</b><small>${date(r.t)}${r.note ? " · " + esc(r.note) : ""}</small></div><span class="tag push" style="color:${c};background:${c}14">${canceled ? "Dibatalkan" : "Selesai"}</span></button>`;
      })
      .join("") || "<p>Belum ada riwayat restock.</p>"
  }</article>`;
}

function addRestock(preselectId) {
  if (!db.stock.length)
    return alert("Tambahkan barang di menu Stok Barang terlebih dahulu.");
  const ref = crypto.randomUUID();
  pop(
    "Catat Restock",
    `<label>Barang stok<select name=stock_id required>${db.stock.map((s) => `<option value=${s.id} ${s.id === preselectId ? "selected" : ""}>${esc(s.name)} (saat ini: ${s.qty})</option>`).join("")}</select></label>` +
      `<label>Jumlah tambah<input required name=qty type=number min=1 max=999999 value=10></label>` +
      field("Catatan (opsional)", "note", "", "text", false),
    (f) =>
      mutate("/api/restocks", {
        method: "POST",
        body: { stock_id: +f.stock_id, qty: +f.qty, note: f.note, ref },
      }),
    "Simpan Restock",
  );
}

function detailRestock(i) {
  const r = db.restocks[i];
  const canceled = r.status === "dibatalkan";
  pop(
    "Restock #" + r.id,
    `<div class=row>Barang <b class=push>${esc(r.stock_name)}</b></div>` +
      `<div class=row>Jumlah tambah <b class=push>+${r.qty}</b></div>` +
      `<div class=row>Tanggal <b class=push>${date(r.t)}</b></div>` +
      `<div class=row>Status <b class=push>${canceled ? "Dibatalkan" : "Selesai"}</b></div>` +
      (r.note ? `<small>Catatan: ${esc(r.note)}</small>` : "") +
      (canceled && r.cancel_reason
        ? `<small>Alasan batal: ${esc(r.cancel_reason)}</small>`
        : ""),
    null,
    "Simpan",
    () => {
      if (confirm(`Hapus riwayat restock #${r.id}?`))
        mutate(`/api/restocks/${r.id}`, { method: "DELETE" });
    },
    !canceled
      ? {
          label: "Batalkan restock",
          icon: "ban",
          cls: "warn",
          fn: () => {
            const reason = prompt(
              `Alasan pembatalan restock #${r.id} (opsional):`,
              "",
            );
            if (reason === null) return;
            mutate(`/api/restocks/${r.id}/cancel`, {
              method: "PATCH",
              body: { reason },
            });
          },
        }
      : null,
  );
}

function expenses() {
  return `<article><div class=row><h3>Pengeluaran toko</h3><button class="primary push" onclick="cost()">+ Catat</button></div>${db.costs.map((c, i) => `<button class=line onclick="cost(${i})">${date(c.t)} · ${esc(c.name)}<b class=push>${rp(c.total)}</b>${icon("pencil")}</button>`).join("") || "<p>Belum ada pengeluaran.</p>"}</article>`;
}

function cost(i = db.costs.length) {
  const item = db.costs[i];
  const ref = crypto.randomUUID();
  pop(
    item ? "Ubah pengeluaran" : "Catat pengeluaran",
    field("Keterangan", "name", item?.name || "") +
      field("Jumlah (Rp)", "total", item?.total ?? "", "number"),
    (f) =>
      mutate(item ? `/api/expenses/${item.id}` : "/api/expenses", {
        method: item ? "PUT" : "POST",
        body: {
          name: f.name,
          total: +f.total,
          ...(item ? {} : { ref }),
        },
      }),
    "Simpan",
    item
      ? () => {
          if (confirm(`Hapus pengeluaran "${item.name}"?`))
            mutate(`/api/expenses/${item.id}`, { method: "DELETE" });
        }
      : null,
  );
}

function report() {
  const valid = validSales();
  const canceledCount = db.sales.length - valid.length;
  const unitsSold = sum(
    valid.flatMap((s) => (s.items || []).map((it) => it.q || 0)),
  );
  const a = income(valid);
  const b = income(db.costs);
  const totalUnits = sum(db.stock.map((s) => s.qty));
  const outCount = db.stock.filter((s) => s.qty === 0).length;
  const lowCount = db.stock.filter(
    (s) => s.qty > 0 && s.qty <= (s.min_qty ?? 10),
  ).length;
  const daily = Array.from({ length: period }, (_, j) => {
    const d = day(j);
    const ds = valid.filter((x) => same(x.t, j));
    return {
      label: date(d, { weekday: "short", day: "numeric", month: "short" }),
      count: ds.length,
      total: income(ds),
    };
  });
  return (
    `<div class=stats style="margin:0 0 18px"><article><div class=row>Transaksi Aktif</div><h2>${valid.length}</h2><small>${canceledCount} dibatalkan</small></article><article><div class=row>Unit Terjual</div><h2>${unitsSold.toLocaleString("id-ID")}</h2><small>Semua waktu</small></article><article><div class=row>Total Unit Stok</div><h2>${totalUnits.toLocaleString("id-ID")}</h2><small>${db.stock.length} jenis · ${db.products.length} produk</small></article><article><div class=row>Perhatian Stok</div><h2 style="color:${outCount || lowCount ? "#bd7000" : "#098565"}">${outCount + lowCount}</h2><small>${outCount} habis · ${lowCount} menipis</small></article></div>` +
    '<div class=grid style="margin:0">' +
    chart() +
    "<article><h3>Arus kas · Semua waktu</h3>" +
    ["Pemasukan", "Pengeluaran", "Selisih bersih"]
      .map(
        (n, i) =>
          `<div class=line>${n}<b class=push>${rp([a, b, a - b][i])}</b></div>`,
      )
      .join("") +
    "</article></div>" +
    `<br><article><h3>Rekap Penjualan Harian (${period} hari terakhir)</h3>${daily.map((d) => `<div class=line><span>${d.label} · <small>${d.count} transaksi</small></span><b class=push>${rp(d.total)}</b></div>`).join("")}</article>`
  );
}

function settings() {
  const syncTime = new Date(lastSync).toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
  });
  const healthColor = dbHealth.ok ? "#098565" : "#b42318";
  return (
    `<article class="profile-card"><div class="profile-main"><div class="profile-avatar">AD</div><div><h2>Admin</h2><p class="profile-sub">Pengelola Toko · ${esc(db.shop)}</p><span id="dbHealth" class="tag" style="color:${healthColor};background:${healthColor}14">${esc(dbHealth.label)}</span></div></div><div class="profile-actions"><button type="button" id="syncBtn" onclick="syncData()">${icon("refresh-cw")}Sinkronkan</button><button type="button" class="danger" onclick="logout()">${icon("log-out")}Keluar</button></div></article>` +
    '<div class="grid profile-grid">' +
    `<article class="set-card"><div class="set-head"><h3>Info Akun & Toko</h3><p>Detail profil admin yang sedang aktif.</p></div><div class="profile-info"><div class="line"><span>Nama Toko</span><b class="push">${esc(db.shop)}</b></div><div class="line"><span>Peran Akses</span><b class="push">Admin</b></div><div class="line"><span>Penyimpanan</span><b class="push">PostgreSQL (Neon)</b></div><div class="line"><span>Sinkron terakhir</span><b class="push">Pukul ${syncTime}</b></div></div></article>` +
    `<article class="set-card"><div class="set-head"><h3>Ringkasan Data</h3><p>Jumlah catatan yang tersimpan di database.</p></div><div class="set-counts"><div><b>${db.products.length}</b><small>Produk & Layanan</small></div><div><b>${db.stock.length}</b><small>Jenis Stok</small></div><div><b>${db.sales.length}</b><small>Transaksi</small></div><div><b>${db.restocks.length}</b><small>Riwayat Restock</small></div></div></article>` +
    "</div>"
  );
}

async function checkHealth() {
  try {
    const r = await fetch("/api/health", { cache: "no-store" });
    const data = await r.json().catch(() => ({}));
    dbHealth = {
      ok: r.ok && data.ok !== false,
      label: r.ok && data.ok !== false ? "PostgreSQL Terhubung" : "Terputus",
    };
  } catch {
    dbHealth = { ok: false, label: "Terputus" };
  }
  const el = $("#dbHealth");
  if (el) {
    const c = dbHealth.ok ? "#098565" : "#b42318";
    el.textContent = dbHealth.label;
    el.style.color = c;
    el.style.background = c + "14";
  }
}

async function syncData() {
  const btn = $("#syncBtn");
  if (btn) btn.disabled = true;
  try {
    await refresh();
    lastSync = Date.now();
    await checkHealth();
    go(8, true);
    toast("Data berhasil disinkronkan.");
  } catch (e) {
    if (e.status === 401) location.reload();
    else toast(e.message || "Gagal menyinkronkan data.", "err");
  }
}

boot();
