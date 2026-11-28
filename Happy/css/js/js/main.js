/* ============================================================
  main.js — ตรรกะหน้าหลัก (หน้าลูกค้า)
  - แสดงสินค้า กรองหมวดหมู่ ค้นหา เรียงราคา
  - ตะกร้าสินค้า (เก็บใน localStorage)
  - บันทึกออเดอร์ลง localStorage + คัดลอกรายการส่ง LINE
  ขึ้นอยู่กับข้อมูลใน data.js (ต้องโหลด data.js ก่อนไฟล์นี้)
============================================================ */

/* ---------- ตัวแปรช่วยอ่านค่า ---------- */
const $ = (sel) => document.querySelector(sel);
const fmt = (n) => SHOP_CONFIG.currency + n.toLocaleString("th-TH");

/* ---------- สถานะตะกร้า: คีย์ = รหัสสินค้า + "||" + ไซซ์ ---------- */
let cart = {};
try { cart = JSON.parse(localStorage.getItem(STORE_KEYS.cart)) || {}; } catch (e) { cart = {}; }

/* ---------- สถานะการกรอง/ค้นหา ---------- */
let filterState = { cat: "all", q: "", sort: "popular" };

/* ============================================================
  1) การแสดงสินค้า
============================================================ */
function getProduct(id){ return PRODUCTS.find(p => p.id === id); }

function filteredProducts(){
  let list = PRODUCTS.slice();
  if (filterState.cat !== "all") list = list.filter(p => p.cat === filterState.cat);
  if (filterState.q.trim()){
    const kw = filterState.q.trim().toLowerCase();
    list = list.filter(p =>
      p.name.toLowerCase().includes(kw) ||
      p.desc.toLowerCase().includes(kw) ||
      p.catLabel.includes(kw)
    );
  }
  if (filterState.sort === "price-asc")  list.sort((a, b) => a.price - b.price);
  if (filterState.sort === "price-desc") list.sort((a, b) => b.price - a.price);
  if (filterState.sort === "name-asc")   list.sort((a, b) => a.name.localeCompare(b.name, "th"));
  return list;
}

function renderChips(){
  const box = $("#filterChips");
  box.innerHTML = CATEGORIES.map(c =>
    `<button class="chip ${filterState.cat === c.key ? "active" : ""}" data-cat="${c.key}">${c.label}</button>`
  ).join("");
}

function renderProducts(){
  const list = filteredProducts();
  const grid = $("#productGrid");
  if (!list.length){
    grid.innerHTML = `<p class="empty-result">ไม่พบสินค้าที่ค้นหา ลองพิมพ์คำอื่นหรือเลือกหมวดทั้งหมดครับ</p>`;
    return;
  }
  grid.innerHTML = list.map(p => `
    <article class="card">
      <div class="card-img"><img src="${p.img}" alt="${p.name}" loading="lazy"></div>
      <div class="card-body">
        <div class="card-tags">
          <span class="tag">${p.catLabel}</span>
          <span class="tag age">${p.age}</span>
        </div>
        <h3 class="card-name">${p.name}</h3>
        <p class="card-desc">${p.desc}</p>
        <div class="size-row">
          <label for="size-${p.id}">เลือกไซซ์</label>
          <select class="select" id="size-${p.id}" data-size-for="${p.id}">
            ${p.sizes.map(s => `<option value="${s}">${s}</option>`).join("")}
          </select>
        </div>
        <div class="card-foot">
          <span class="price">${fmt(p.price)}</span>
          <button class="add-btn" data-add="${p.id}">หยิบลงตะกร้า</button>
        </div>
      </div>
    </article>`).join("");
}

/* ============================================================
  2) ตะกร้าสินค้า
============================================================ */
function saveCart(){ localStorage.setItem(STORE_KEYS.cart, JSON.stringify(cart)); }
function cartCount(){ return Object.values(cart).reduce((a, b) => a + b.qty, 0); }
function cartLines(){
  return Object.entries(cart).map(([key, item]) => {
    const p = getProduct(item.id);
    return p ? { ...item, name: p.name, price: p.price, img: p.img } : null;
  }).filter(Boolean);
}
function cartSubtotal(){ return cartLines().reduce((s, l) => s + l.price * l.qty, 0); }

function addToCart(id){
  const select = $(`#size-${id}`);
  const size = select ? select.value : getProduct(id).sizes[0];
  const key = `${id}||${size}`;
  if (!cart[key]) cart[key] = { id, size, qty: 0 };
  cart[key].qty += 1;
  saveCart(); renderCart();
  showToast(`เพิ่ม “${getProduct(id).name}” ไซซ์ ${size} ลงตะกร้าแล้ว`);
}

function changeQty(key, delta){
  if (!cart[key]) return;
  cart[key].qty += delta;
  if (cart[key].qty <= 0) delete cart[key];
  saveCart(); renderCart();
}
function removeItem(key){ delete cart[key]; saveCart(); renderCart(); }

function renderCart(){
  const lines = cartLines();
  $("#cartBadge").textContent = cartCount();
  const box = $("#cartItems");
  if (!lines.length){
    box.innerHTML = `<div class="cart-empty">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M6 7h12l-1.2 11a2 2 0 0 1-2 1.8H9.2a2 2 0 0 1-2-1.8L6 7z"/><path d="M9 10V6a3 3 0 0 1 6 0v4"/></svg>
      <p>ตะกร้ายังว่างอยู่<br>เลือกสินค้าและไซซ์แล้วกดหยิบลงตะกร้าได้เลย</p></div>`;
  } else {
    box.innerHTML = lines.map(l => `
      <div class="cart-item">
        <img src="${l.img}" alt="${l.name}">
        <div>
          <div class="cart-item-name">${l.name}</div>
          <div class="cart-item-meta">ไซซ์ ${l.size}</div>
          <div class="cart-item-price">${fmt(l.price)} · รวม ${fmt(l.price * l.qty)}</div>
          <div class="qty">
            <button data-dec="${l.key || keyOf(l)}" aria-label="ลดจำนวน">−</button>
            <span>${l.qty}</span>
            <button data-inc="${l.key || keyOf(l)}" aria-label="เพิ่มจำนวน">+</button>
          </div>
          <button class="cart-remove" data-remove="${l.key || keyOf(l)}">ลบออกจากตะกร้า</button>
        </div>
      </div>`).join("");
  }
  const sub = cartSubtotal();
  $("#cartTotal").textContent = fmt(sub);
  const remain = SHOP_CONFIG.freeShipAt - sub;
  const pct = Math.min(100, Math.round(sub / SHOP_CONFIG.freeShipAt * 100));
  $("#shipProgress").innerHTML = remain > 0
    ? `สั่งเพิ่มอีก ${fmt(remain)} เพื่อรับส่งฟรี<div class="bar"><i style="width:${pct}%"></i></div>`
    : `ส่งฟรีแล้ว! ขอบคุณที่สั่งครบยอด<div class="bar"><i style="width:100%"></i></div>`;
}

/* หาคีย์ของบรรทัดสินค้าจาก id + size */
function keyOf(line){ return `${line.id}||${line.size}`; }

/* ---------- เปิด/ปิดแผงตะกร้า ---------- */
function openCart(){ $("#cartDrawer").classList.add("open"); $("#overlay").classList.add("open"); }
function closeCart(){ $("#cartDrawer").classList.remove("open"); $("#overlay").classList.remove("open"); }

/* ============================================================
  3) สร้างข้อความออเดอร์และบันทึกออเดอร์
============================================================ */
function buildOrderText(){
  const lines = cartLines();
  if (!lines.length) return "";
  let text = `【${SHOP_CONFIG.nameTh}】รายการสั่งซื้อ\n`;
  lines.forEach((l, i) => {
    text += `${i + 1}. ${l.name} ไซซ์${l.size} จำนวน ${l.qty} ชิ้น = ${fmt(l.price * l.qty)}\n`;
  });
  text += `รวม ${fmt(cartSubtotal())} (ยังไม่รวมค่าจัดส่ง)\n`;
  text += "ที่อยู่จัดส่ง: [ลูกค้าพิมพ์ที่อยู่ เบอร์โทรติดต่อเอง]";
  return text;
}

function loadOrders(){
  try { return JSON.parse(localStorage.getItem(STORE_KEYS.orders)) || []; }
  catch (e) { return []; }
}
function saveOrders(list){ localStorage.setItem(STORE_KEYS.orders, JSON.stringify(list)); }

function submitOrder(){
  const lines = cartLines();
  if (!lines.length){ showToast("ตะกร้ายังไม่มีสินค้า"); return; }

  // สร้างหมายเลขออเดอร์ HB-วันที่-ลำดับสุ่ม 3 หลัก
  const now = new Date();
  const ymd = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(now.getDate()).padStart(2, "0")}`;
  const orderNo = `HB-${ymd}-${String(Math.floor(Math.random() * 900) + 100)}`;

  const order = {
    no: orderNo,
    createdAt: now.toISOString(),
    status: ORDER_STATUSES[0],
    total: cartSubtotal(),
    items: lines.map(l => ({
      id: l.id, name: l.name, size: l.size,
      price: l.price, qty: l.qty, img: l.img
    }))
  };

  const orders = loadOrders();
  orders.push(order);
  saveOrders(orders);

  // คัดลอกข้อความออเดอร์ แล้วเคลียร์ตะกร้า
  const text = buildOrderText();
  if (navigator.clipboard){
    navigator.clipboard.writeText(text).catch(() => {});
  }
  cart = {}; saveCart(); renderCart(); closeCart();
  showToast(`บันทึกออเดอร์ ${orderNo} แล้ว · คัดลอกรายการไว้ในคลิปบอร์ด`);
  window.open(SHOP_CONFIG.lineUrl, "_blank");
}

/* ============================================================
  4) toast และการผูกเหตุการณ์
============================================================ */
let toastTimer;
function showToast(msg){
  const t = $("#toast");
  t.textContent = msg; t.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("show"), 2600);
}

/* ปุ่มเปิด/ปิดตะกร้าและปุ่มส่งออเดอร์ */
$("#openCart").addEventListener("click", openCart);
$("#closeCart").addEventListener("click", closeCart);
$("#overlay").addEventListener("click", closeCart);
$("#lineOrder").addEventListener("click", submitOrder);
$("#copyOrder").addEventListener("click", () => {
  const text = buildOrderText();
  if (!text){ showToast("ตะกร้ายังไม่มีสินค้า"); return; }
  navigator.clipboard.writeText(text)
    .then(() => showToast("คัดลอกรายการแล้ว นำไปวางในแชท LINE ได้เลย"))
    .catch(() => showToast("คัดลอกไม่สำเร็จ กรุณาลองอีกครั้ง"));
});

// คลิกปุ่มในการ์ดและในตะกร้า (ฟังจากจุดกลางเดียว)
document.addEventListener("click", (e) => {
  const add = e.target.closest("[data-add]");
  if (add){ addToCart(add.dataset.add); return; }
  const inc = e.target.closest("[data-inc]");
  if (inc){ changeQty(inc.dataset.inc, 1); return; }
  const dec = e.target.closest("[data-dec]");
  if (dec){ changeQty(dec.dataset.dec, -1); return; }
  const rem = e.target.closest("[data-remove]");
  if (rem){ removeItem(rem.dataset.remove); return; }
});

// ปุ่มกรองหมวดหมู่
$("#filterChips").addEventListener("click", (e) => {
  const chip = e.target.closest("[data-cat]");
  if (!chip) return;
  filterState.cat = chip.dataset.cat;
  renderChips(); renderProducts();
});

// ช่องค้นหาและตัวเลือกเรียงราคา
$("#searchInput").addEventListener("input", (e) => {
  filterState.q = e.target.value; renderProducts();
});
$("#sortSelect").addEventListener("change", (e) => {
  filterState.sort = e.target.value; renderProducts();
});

// เมนูมือถือ
$("#navToggle").addEventListener("click", () => $("#mainNav").classList.toggle("open"));
$("#mainNav").addEventListener("click", (e) => {
  if (e.target.tagName === "A") $("#mainNav").classList.remove("open");
});

/* ---------- แสดงข้อมูลร้านจาก SHOP_CONFIG ลงในหน้า (แก้จุดเดียวที่ data.js) ---------- */
function applyShopInfo(){
  document.querySelectorAll('[data-bind="lineId"]').forEach(el => {
    el.textContent = "LINE: " + SHOP_CONFIG.lineId;
  });
  document.querySelectorAll('[data-bind="phone"]').forEach(el => {
    el.textContent = el.closest(".contact-card") ? ("สอบถามด่วน " + SHOP_CONFIG.phone) : ("โทร: " + SHOP_CONFIG.phone);
  });
  document.querySelectorAll('[data-bind="hours"]').forEach(el => {
    el.textContent = el.closest("footer") ? SHOP_CONFIG.openHours : ("เวลาทำการ: " + SHOP_CONFIG.openHours);
  });
  document.querySelectorAll("[data-bind-href]").forEach(el => {
    const key = el.dataset.bindHref;
    if (SHOP_CONFIG[key]) el.href = SHOP_CONFIG[key];
  });
}

/* ---------- เริ่มทำงาน ---------- */
applyShopInfo();
renderChips();
renderProducts();
renderCart();