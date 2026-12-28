async function api(url, { method = "GET", body } = {}) {
  const opts = { method, cache: "no-store" };
  if (method !== "GET") {
    opts.headers = { "X-CopyFront": "1" };
    if (body !== undefined) {
      opts.headers["Content-Type"] = "application/json";
      opts.body = JSON.stringify(body);
    }
  }
  const r = await fetch(url, opts);
  const info = await r
    .json()
    .catch(() => ({ error: "Server belum siap. Periksa konfigurasi server." }));
  if (!r.ok) throw Object.assign(new Error(info.error), { status: r.status });
  return info;
}
async function rows(resource, limit) {
  let all = [],
    part;
  do {
    part = await api(`/api/${resource}?after=${all.at(-1)?.id || 0}`);
    all.push(...part);
  } while (part.length === limit);
  return all;
}
async function refresh() {
  const shop = await api("/api/shop");
  const [stock, products, sales, costs, restocks] = await Promise.all([
    api("/api/stock"),
    rows("products", 10),
    rows("sales", 50),
    rows("expenses", 500),
    rows("restocks", 200),
  ]);
  db = {
    ...shop,
    stock,
    products,
    sales: sales.reverse(),
    costs: costs.reverse(),
    restocks: restocks.reverse(),
  };
}
async function mutate(url, opts, { isSale = false, onSuccess } = {}) {
  const form = modal.querySelector("form");
  if (form?.inert) return;
  const submitBtn = form?.querySelector("button.primary");
  const prevLabel = submitBtn?.textContent;
  if (submitBtn) submitBtn.textContent = "Menyimpan…";
  if (form) form.inert = true;
  modal.oncancel = (e) => e.preventDefault();
  let result;
  try {
    result = await api(url, opts);
    if (isSale) cart = [];
    if (onSuccess) onSuccess(result);
    await refresh();
    modal.close();
    go(page);
    const msg = isSale
      ? "Transaksi berhasil dicatat."
      : opts?.method === "DELETE"
        ? "Data berhasil dihapus."
        : url.endsWith("/cancel")
          ? "Dibatalkan dan stok dikembalikan."
          : "Perubahan berhasil disimpan.";
    if (typeof toast === "function") toast(msg, "ok");
    if (isSale) detail(db.sales.findIndex((s) => s.id === result.id));
  } catch (e) {
    if (result) {
      if (typeof toast === "function")
        toast("Tersimpan di server. Memuat ulang…", "warn");
      location.reload();
    } else if (e.status === 401) {
      location.reload();
    } else {
      const errMsg = e.status
        ? e.message
        : "Koneksi terputus. Periksa riwayat sebelum mencatat ulang.";
      if (typeof toast === "function") toast(errMsg, "err");
      else alert(errMsg);
    }
  } finally {
    modal.oncancel = null;
    if (submitBtn && prevLabel) submitBtn.textContent = prevLabel;
    if (form) form.inert = false;
  }
}
function login(message = "") {
  modal.close();
  document.body.className = "locked";
  side.innerHTML = $("header").innerHTML = "";
  main.innerHTML = `<article class=login><a href="/" style="color:#185679;text-decoration:none;display:block;margin-bottom:20px">← Beranda</a><div class=brand><img class=mark src="/assets/images/logo.svg" alt="" width="37" height="37">Copy<b>Front</b></div><img src="/assets/images/printer.png" alt=""><h2>Masuk ke toko</h2><p>Catat transaksi kasir, stok barang, dan rekap harian.</p><form><label>Kata sandi admin<input type=password name=password autocomplete=current-password required autofocus></label><button class=primary>Masuk</button><small role=alert>${esc(message)}</small></form></article>`;
  lucide.createIcons();
  main.querySelector("form").onsubmit = async (e) => {
    e.preventDefault();
    const form = e.target;
    form.inert = true;
    try {
      await api("/api/auth/login", {
        method: "POST",
        body: { password: form.password.value },
      });
      await boot();
    } catch (err) {
      form.querySelector("small").textContent = err.message;
    } finally {
      form.inert = false;
    }
  };
}
async function boot() {
  try {
    await refresh();
    document.body.className = "";
    go(0);
  } catch (err) {
    login(err.status === 401 ? "" : err.message);
  }
}
async function logout() {
  try {
    await api("/api/auth/logout", { method: "POST" });
    location.replace("/");
  } catch (e) {
    if (e.status === 401) location.replace("/");
    else alert(e.message);
  }
}

// Refresh session state when the browser restores a private page from history.
window.addEventListener("pageshow", (event) => {
  if (event.persisted) location.reload();
});
