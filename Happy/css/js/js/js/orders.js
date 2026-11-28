/* ============================================================
  orders.js — หน้าจัดการออเดอร์สำหรับเจ้าของร้าน (orders.html)
  อ่านรายการออเดอร์จาก localStorage ที่ลูกค้ากดสั่งหน้าแรก
  - เปลี่ยนสถานะออเดอร์
  - ลบออเดอร์
  - สรุปยอดขายคร่าว ๆ
  หมายเหตุ: ข้อมูลยังอยู่ในเบราว์เซอร์เครื่องเจ้าของร้านเครื่องเดียว
  ถ้าขายจริงข้ามอุปกรณ์ต้องต่อฐานข้อมูล (ดูคู่มือบทพัฒนาต่อ)
============================================================ */

const $ = (sel) => document.querySelector(sel);
const fmt = (n) => SHOP_CONFIG.currency + n.toLocaleString("th-TH");

function loadOrders(){
  try { return JSON.parse(localStorage.getItem(STORE_KEYS.orders)) || []; }
  catch (e) { return []; }
}
function saveOrders(list){ localStorage.setItem(STORE_KEYS.orders, JSON.stringify(list)); }

/* ---------- แปลงวันที่เป็นภาษาไทย ---------- */
function formatDate(iso){
  const d = new Date(iso);
  return d.toLocaleString("th-TH", {
    day: "numeric", month: "short", year: "numeric",
    hour: "2-digit", minute: "2-digit"
  });
}

/* ---------- การ์ดสรุปด้านบน ---------- */
function renderStats(){
  const orders = loadOrders();
  const waiting = orders.filter(o => o.status === "รอชำระเงิน").length;
  const shipped = orders.filter(o => o.status === "จัดส่งแล้ว").length;
  const validTotal = orders.filter(o => o.status !== "ยกเลิก")
    .reduce((s, o) => s + o.total, 0);

  $("#statTotal").textContent = orders.length;
  $("#statWaiting").textContent = waiting;
  $("#statShipped").textContent = shipped;
  $("#statRevenue").textContent = fmt(validTotal);
}

/* ---------- ตารางออเดอร์ ---------- */
function renderTable(){
  const orders = loadOrders().sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  const body = $("#orderBody");

  if (!orders.length){
    body.innerHTML = `<tr><td colspan="5" class="table-empty">ยังไม่มีออเดอร์ในระบบ<br><small>เมื่อลูกค้ากด “สั่งซื้อผ่าน LINE” บนหน้าแรก ออเดอร์จะมาที่นี่</small></td></tr>`;
    return;
  }

  body.innerHTML = orders.map(o => `
    <tr>
      <td>
        <strong>${o.no}</strong><br>
        <small class="muted">${formatDate(o.createdAt)}</small>
      </td>
      <td>
        <ul class="items">
          ${o.items.map(it => `<li>${it.name} · ไซซ์${it.size} × ${it.qty}</li>`).join("")}
        </ul>
      </td>
      <td><strong>${fmt(o.total)}</strong></td>
      <td>
        <select class="status-select" data-order="${o.no}">
          ${ORDER_STATUSES.map(s =>
            `<option value="${s}" ${o.status === s ? "selected" : ""}>${s}</option>`
          ).join("")}
        </select>
      </td>
      <td>
        <div class="row-actions">
          <button class="del-btn" data-del="${o.no}">ลบ</button>
        </div>
      </td>
    </tr>`).join("");
}

/* ---------- เปลี่ยนสถานะ ---------- */
$("#orderBody").addEventListener("change", (e) => {
  const sel = e.target.closest(".status-select");
  if (!sel) return;
  const orders = loadOrders();
  const order = orders.find(o => o.no === sel.dataset.order);
  if (order){
    order.status = sel.value;
    saveOrders(orders);
    renderStats();
    showOrderToast(`ออเดอร์ ${order.no} เป็น “${sel.value}”`);
  }
});

/* ---------- ลบออเดอร์ ---------- */
$("#orderBody").addEventListener("click", (e) => {
  const btn = e.target.closest("[data-del]");
  if (!btn) return;
  if (!confirm(`ลบออเดอร์ ${btn.dataset.del} ออกจากระบบ?`)) return;
  const orders = loadOrders().filter(o => o.no !== btn.dataset.del);
  saveOrders(orders);
  renderStats(); renderTable();
  showOrderToast("ลบออเดอร์แล้ว");
});

/* ---------- toast สั้น ๆ ของหน้านี้ ---------- */
let t;
function showOrderToast(msg){
  const el = $("#toast");
  el.textContent = msg; el.classList.add("show");
  clearTimeout(t);
  t = setTimeout(() => el.classList.remove("show"), 2200);
}

/* ---------- เริ่มทำงาน ---------- */
renderStats();
renderTable();