const $ = (s) => document.querySelector(s),
  main = $("main"),
  side = $("aside"),
  modal = $("dialog");
const icon = (n) => '<i data-lucide="' + n + '"></i>',
  rp = (n) => "Rp" + n.toLocaleString("id-ID"),
  esc = (s) =>
    String(s)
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
    "Pesanan",
    "Transaksi",
    "Produk & Harga",
    "Stok Barang",
    "Pengeluaran",
    "Laporan",
    "Pengaturan",
  ],
  icons = [
    "layout-dashboard",
    "shopping-cart",
    "clipboard-list",
    "receipt-text",
    "package",
    "boxes",
    "wallet",
    "chart-column",
    "settings-2",
  ];
const states = ["Menunggu", "Diproses", "Siap diambil", "Selesai"],
  colors = ["#bd7000", "#2063a7", "#098565", "#6b7280"];
const sum = (a) => a.reduce((x, y) => x + y, 0);
let db,
  page = 0,
  cart = [],
  period = 7;
function pop(title, html, fn, label = "Simpan", onDelete) {
  modal.innerHTML =
    "<form><div class=row><h3>" +
    title +
    '</h3><button type=button class="icon push" onclick="modal.close()">' +
    icon("x") +
    "</button></div>" +
    html +
    (fn ? "<button class=primary>" + label + "</button>" : "") +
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
  if (onDelete) modal.querySelector("#delBtn").onclick = () => onDelete();
  lucide.createIcons();
  modal.showModal();
}
const field = (title, key, v = "", type = "text") =>
  `<label>${title}<input required name="${key}" type="${type}" min="0" max="999999999" maxlength="120" value="${esc(v)}"></label>`;
function go(i) {
  page = i;
  side.className = "";
  side.innerHTML =
    "<div class=brand>" +
    icon("layers") +
    "Copy<b>Front</b></div>" +
    titles
      .map(
        (n, j) =>
          (({ 0: "MENU UTAMA", 4: "MANAJEMEN", 6: "KEUANGAN", 8: "SISTEM" })[j]
            ? "<small>" +
              { 0: "MENU UTAMA", 4: "MANAJEMEN", 6: "KEUANGAN", 8: "SISTEM" }[
                j
              ] +
              "</small>"
            : "") +
          `<button class="${i === j ? "active" : ""}" onclick="go(${j})">${icon(icons[j])}${n}</button>`,
      )
      .join("") +
    `<button onclick="logout()">${icon("log-out")}Keluar</button>`;
  $("header").innerHTML =
    `<button id=menu class=icon onclick="side.className='open'">${icon("menu")}</button><h2>${titles[i]}</h2><span class="date push">${icon("calendar-days")}${date(Date.now(), { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</span><button class=icon style="margin-left:10px" title="Pesanan aktif" onclick="go(2)">${icon("bell")}</button><button class=avatar onclick="go(8)">AD</button><div><b>Admin</b><small>${esc(db.shop)}</small></div>`;
  main.innerHTML = [
    home,
    pos,
    () => list(true),
    () => list(false),
    catalog,
    stock,
    expenses,
    report,
    settings,
  ][i]();
  mount();
  lucide.createIcons();
  window.scrollTo(0, 0);
}
document.addEventListener("click", (e) => {
  if (!e.target.closest("aside,#menu")) side.className = "";
});
const active = () => db.sales.filter((x) => x.state !== 3),
  income = (a) => sum(a.map((x) => x.total));
function metrics() {
  let today = db.sales.filter((x) => same(x.t, 0));
  return (
    "<div class=stats>" +
    ["Pendapatan", "Transaksi", "Pesanan Aktif", "Pengeluaran"]
      .map((n, i) => {
        let c = ["#155584", "#0ba77e", "#f49a29", "#4086ef"][i],
          v = [
            rp(income(today)),
            today.length,
            active().length,
            rp(income(db.costs.filter((x) => same(x.t, 0)))),
          ][i];
        return `<article><div class=row><span style="color:${c}"><i class=tile style="background:${c}16;color:${c}" data-lucide="${["wallet", "receipt-text", "package", "banknote"][i]}"></i></span>${n}</div><h2>${v}</h2><small>${i === 2 ? "Belum selesai" : "Hari ini"}</small></article>`;
      })
      .join("") +
    "</div>"
  );
}
function chart() {
  let a = Array.from({ length: period }, (_, j) =>
      income(db.sales.filter((x) => same(x.t, period - j - 1))),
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
  return `<article><div class=row><h3>Grafik Pendapatan</h3><select class=push onchange="period=+this.value;go(page)"><option value=7>7 hari terakhir</option><option value=14 ${period === 14 ? "selected" : ""}>14 hari terakhir</option></select></div><svg class=chart viewBox="0 0 540 230" font-size="14" fill="#526a80"><defs><linearGradient id=g x2="0" y2="1"><stop stop-color="#2084bd" stop-opacity=".27"/><stop offset="100%" stop-color="#2084bd" stop-opacity=".01"/></linearGradient></defs>${[0, 1, 2, 3, 4].map((i) => `<text y="${y((max * i) / 4) + 4}">${(max * i) / 4000}rb</text><path d="M60 ${y((max * i) / 4)}H525" stroke="#e1eaf1" stroke-dasharray="4 4"/>`).join("")}<path d="${path} V190 H65 Z" fill="url(#g)"/><path d="${path}" stroke="#145884" stroke-width="3.5" fill="none"/>${a.map((v, i) => `<circle cx="${x(i)}" cy="${y(v)}" r="5" fill="#155584" stroke="white" stroke-width="2"><title>${rp(v)}</title></circle><text text-anchor="middle" x="${x(i)}" y="218">${date(day(period - i - 1), period === 7 ? { weekday: "short" } : { day: "numeric" })}</text>`).join("")}</svg></article>`;
}
function home() {
  return `<section class=hero><h1>Selamat datang, Admin!</h1><p>Berikut ringkasan usaha fotokopi Anda hari ini.</p><button class=primary onclick="go(1)">${icon("plus")}Transaksi Baru</button><div class=model title="Geser untuk memutar · Klik dua kali untuk reset"><img src="/assets/images/printer.png" alt="Printer"></div></section>${metrics()}<div class=grid>${chart()}${list(true, 4)}</div><br>${list(false, 5)}`;
}
const pic = (i) =>
  typeof i === "string"
    ? `<img class=pic style="object-fit:contain" src="${esc(i)}">`
    : `<span class=pic style="background-position:${[0, 50, 100, 0, 49, 100, 0, 46, 100][i]}% ${Math.floor(i / 3) * 50}%;clip-path:inset(0 ${i === 6 ? 7 : i === 4 ? 2 : 0}% 0 0)"></span>`;
function list(order, limit) {
  let a = order ? active() : db.sales;
  return `<article><div class=row><h3>${order ? "Antrean Pesanan" : "Riwayat Transaksi"}</h3>${limit ? `<button class="push link" onclick="go(${order ? 2 : 3})">Lihat semua →</button>` : '<button class="primary push" onclick="go(1)">+ Transaksi</button>'}</div>${
    a
      .slice(0, limit || a.length)
      .map(
        (s) =>
          `<button class=line onclick="detail(${db.sales.indexOf(s)})">${pic(db.products.find((p) => p.id === s.items[0]?.id)?.pic ?? 0)}<div><b>${esc(s.name)}</b><small>${order ? esc(s.items[0]?.name || "") : date(s.t) + " · " + s.method}</small></div>${order ? `<span class="tag push" style="color:${colors[s.state]};background:${colors[s.state]}14">${states[s.state]}</span>` : "<b class=push>" + rp(s.total) + "</b>"}</button>`,
      )
      .join("") || "<p>Belum ada data.</p>"
  }</article>`;
}
function detail(i) {
  let s = db.sales[i];
  pop(
    "Nota #" + s.id,
    `<b>${esc(db.shop)}</b>${esc(s.name)} · ${date(s.t)} · ${s.method}${s.items.map((p) => `<div class=row>${p.q} × ${esc(p.name)} <b class=push>${rp(p.q * p.price)}</b></div>`).join("")}<h3>Lunas · ${rp(s.total)}</h3><button type=button onclick="print()">Cetak nota</button>` +
      (s.state < 3
        ? `<select name=state>${states.map((n, j) => `<option value=${j} ${j === s.state ? "selected" : ""}>${n}</option>`).join("")}</select>`
        : ""),
    s.state === 3
      ? null
      : (f) =>
          mutate(`/api/sales/${s.id}`, {
            method: "PATCH",
            body: { state: +f.state, version: s.state },
          }),
    "Perbarui status",
    () => {
      if (confirm(`Hapus transaksi #${s.id}?`))
        mutate(`/api/sales/${s.id}`, { method: "DELETE" });
    },
  );
}
function products() {
  return (
    "<div class=products>" +
    db.products
      .map(
        (p, i) =>
          `<button onclick="add(${i})">${pic(p.pic)}${esc(p.name)}<small>${rp(p.price)}</small></button>`,
      )
      .join("") +
    "</div>"
  );
}
function add(i) {
  let p = cart.find((x) => x.id === db.products[i].id);
  if (p) p.q++;
  else cart.push({ ...db.products[i], q: 1 });
  redrawCart();
}
function redrawCart() {
  const y = window.scrollY;
  go(1);
  window.scrollTo(0, y);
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
      "<select name=state><option value=3>Langsung selesai</option><option value=0>Masukkan ke antrean</option></select><select name=method onchange=\"this.form.cash.disabled=this.value!=='Tunai';this.form.cash.value=" +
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
            state: +f.state,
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
  return `<article><div class=row><h3>Daftar harga</h3><button class="primary push" onclick="edit()">+ Produk</button></div>${db.products.map((p, i) => `<button class=line onclick="edit(${i})">${pic(p.pic)}${esc(p.name)}<b class=push>${rp(p.price)}</b>${icon("pencil")}</button>`).join("")}</article>`;
}
function edit(i = db.products.length) {
  let p = db.products[i] || { name: "", price: 0, pic: 0 };
  pop(
    "Produk & Harga",
    field("Nama", "name", p.name) +
      field("Harga satuan", "price", p.price, "number") +
      `<label>Gambar katalog</label><select name=pic>${typeof p.pic === "string" ? "<option value=keep>Foto saat ini</option>" : ""}` +
      [
        "Fotokopi",
        "Printer",
        "Grafik",
        "Scanner",
        "Buku",
        "Laminator",
        "Pulpen",
        "Kertas",
        "Foto",
      ]
        .map(
          (n, j) =>
            `<option value=${j} ${j === p.pic ? "selected" : ""}>${n}</option>`,
        )
        .join("") +
      '</select><label>Atau unggah foto sendiri<input name=photo type=file accept="image/png,image/jpeg,image/webp"></label>',
    async (f) => {
      let image = f.pic === "keep" ? p.pic : +f.pic;
      if (f.photo.size) {
        try {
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
        } catch {
          return alert("Foto tidak dapat dibaca");
        }
      }
      await mutate(p.id ? `/api/products/${p.id}` : "/api/products", {
        method: p.id ? "PUT" : "POST",
        body: {
          name: f.name,
          price: +f.price,
          pic: image,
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
  return `<article><div class=row><h3>Stok manual</h3><button class="primary push" onclick="adjust()">+ Barang</button></div><p>Perbarui jumlah setelah pemakaian atau pembelian.</p>${db.stock.map(({ name: n, qty: q }, i) => `<button class=line onclick="adjust(${i})">${esc(n)}<b class=push>${q}</b>${icon("pencil")}</button>`).join("")}</article>`;
}
function adjust(i = db.stock.length) {
  let { name: n, qty: q, id, version } = db.stock[i] || { name: "", qty: 0 };
  pop(
    "Data stok",
    field("Barang", "name", n) + field("Jumlah", "q", q, "number"),
    (f) =>
      mutate(id ? `/api/stock/${id}` : "/api/stock", {
        method: id ? "PUT" : "POST",
        body: {
          name: f.name,
          qty: +f.q,
          ...(id ? { version } : {}),
        },
      }),
    "Simpan",
    id
      ? () => {
          if (confirm(`Hapus barang "${n}"?`))
            mutate(`/api/stock/${id}?version=${version}`, { method: "DELETE" });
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
  let a = income(db.sales),
    b = income(db.costs);
  return (
    '<div class=grid style="margin:0">' +
    chart() +
    "<article><h3>Arus kas · Semua waktu</h3>" +
    ["Pemasukan", "Pengeluaran", "Selisih"]
      .map(
        (n, i) =>
          `<div class=line>${n}<b class=push>${rp([a, b, a - b][i])}</b></div>`,
      )
      .join("") +
    '<button onclick="backup()">Unduh data JSON</button></article></div>'
  );
}
function backup() {
  let a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(db)], { type: "application/json" }),
  );
  a.download = "CopyFront-" + Date.now() + ".json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
}
function settings() {
  return `<article><h3>${esc(db.shop)}</h3><p>Data tersimpan di Neon PostgreSQL. Muat ulang untuk melihat perubahan dari perangkat lain.</p><div class=row style="flex-wrap:wrap"><button onclick="renameShop()">Ubah nama toko</button><button onclick="backup()">Unduh data JSON</button><button onclick="logout()">Keluar</button></div></article>`;
}
function renameShop() {
  pop("Pengaturan", field("Nama toko", "name", db.shop), (f) =>
    mutate("/api/shop", {
      method: "PUT",
      body: { name: f.name, version: db.version },
    }),
  );
}
boot();
