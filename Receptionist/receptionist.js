// ================================================================
//  BOOKNOOK — Receptionist Portal (Login + Dashboard)
//  receptionist/receptionist.js
// ================================================================

let allRooms        = [];
let allReservations = [];
let miscCharges     = [];
let billCtx         = {};

// ── Init ─────────────────────────────────────────────────────
document.addEventListener("DOMContentLoaded", () => {
  initLoginBackground();

  // Wait for Firebase Auth to confirm the session before deciding which
  // screen to show. restoreSession() alone only reads sessionStorage but
  // does not prove Firebase Auth is live, so authenticated DB reads would
  // be denied on page refresh without this check.
  auth.onAuthStateChanged(async (firebaseUser) => {
    if (firebaseUser && Auth.restoreSession() && Auth.role === "receptionist") {
      await showDashboard();
    } else {
      Auth.role        = null;
      Auth.currentUser = null;
      showLoginScreen();
    }
  });

  document.addEventListener("keydown", e => {
    if (e.key === "Enter" && !document.getElementById("loginScreen").classList.contains("hidden")) {
      doLogin();
    }
  });
  document.addEventListener("click", e => {
    if (e.target.classList.contains("modal-overlay")) {
      e.target.classList.add("hidden");
      document.body.style.overflow = "";
    }
  });
});

// ── Screen switching ─────────────────────────────────────────
function showLoginScreen() {
  document.getElementById("loginScreen").classList.remove("hidden");
  document.getElementById("dashboardScreen").classList.add("hidden");
  document.body.classList.add("login-page");
}

async function showDashboard() {
  document.getElementById("loginScreen").classList.add("hidden");
  document.getElementById("dashboardScreen").classList.remove("hidden");
  document.body.classList.remove("login-page");
  const user = Auth.currentUser;
  document.getElementById("staffName").textContent =
    user ? `${user.firstName || ""} ${user.lastName || ""}`.trim() : "Receptionist";
  await refreshData();
  showSection("bookings", document.querySelector('[data-section="bookings"]'));
}

// ── Login ────────────────────────────────────────────────────
async function doLogin() {
  const email = document.getElementById("recEmail").value.trim();
  const pass  = document.getElementById("recPass").value;
  const errEl = document.getElementById("loginError");
  const btn   = document.getElementById("loginBtn");
  errEl.classList.add("hidden");
  btn.textContent = "Signing in…";
  btn.disabled = true;
  try {
    await Auth.loginReceptionist(email, pass);
    showDashboard();
  } catch (e) {
    errEl.textContent = e.message;
    errEl.classList.remove("hidden");
    btn.textContent = "Sign In";
    btn.disabled = false;
  }
}

function doLogout() {
  Utils.openModal("signOutModal");
}

// ── Data ─────────────────────────────────────────────────────
async function refreshData() {
  [allRooms, allReservations] = await Promise.all([
    BookNookDB.getRooms(),
    BookNookDB.getReservations()
  ]);
}

// ── Section Router ───────────────────────────────────────────
function showSection(name, el) {
  document.querySelectorAll(".sidebar-item").forEach(i => i.classList.remove("active"));
  if (el) el.classList.add("active");
  const map = { bookings: renderBookings, walkin: renderWalkIn, billing: renderBillingList };
  map[name] && map[name]();
}

// ================================================================
//  ALL BOOKINGS
// ================================================================
async function renderBookings() {
  await refreshData();
  document.getElementById("mainContent").innerHTML = `
    <div class="page-header"><h1 class="page-title">All Bookings</h1></div>
    <p class="page-sub">View, modify, cancel, and generate bills for guests</p>
    <div class="filter-bar">
      <button class="chip active" onclick="filterBk(this,'')">All</button>
      <button class="chip" onclick="filterBk(this,'confirmed')">Confirmed</button>
      <button class="chip" onclick="filterBk(this,'cancelled')">Cancelled</button>
      <button class="chip" onclick="filterBk(this,'checked-out')">Checked Out</button>
    </div>
    <div class="card">
      <div class="table-wrap">
        <table>
          <thead><tr><th>ID</th><th>Guest</th><th>Room</th><th>Check-in</th><th>Check-out</th><th>Nights</th><th>Pay</th><th>Mods</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody id="bkTbody">
            ${allReservations.map(r => {
              const rm = allRooms.find(x => x.id === r.roomId);
              return `<tr data-status="${r.status}">
                <td style="font-family:monospace;font-size:12px;">${r.id.slice(-8).toUpperCase()}</td>
                <td><strong>${r.guest?.firstName||""} ${r.guest?.lastName||""}</strong><small>${r.guest?.email||""}</small></td>
                <td>Rm ${rm?.number||"?"}<small>${rm?.name||""}</small></td>
                <td>${Utils.formatDate(r.checkIn)}</td>
                <td>${Utils.formatDate(r.checkOut)}</td>
                <td>${r.nights || Utils.getNights(r.checkIn, r.checkOut)}</td>
                <td>${r.paymentMethod==="card"?"💳":"💵"}</td>
                <td style="text-align:center;">${r.modifications||0}</td>
                <td><span class="badge badge-${r.status}">${r.status}</span></td>
                <td>
                  <div style="display:flex;gap:4px;flex-wrap:wrap;">
                    ${r.status==="confirmed" ? `
                      <button class="btn btn-secondary btn-sm" onclick="openModify('${r.id}')">✏️</button>
                      <button class="btn btn-danger btn-sm"    onclick="cancelBooking('${r.id}')">✕</button>
                      <button class="btn btn-amber btn-sm"     onclick="openBill('${r.id}')">🧾</button>
                    ` : r.status!=="cancelled" ? `
                      <button class="btn btn-amber btn-sm" onclick="openBill('${r.id}')">🧾 Bill</button>
                    ` : `<span style="font-size:12px;color:var(--gray-dark);">—</span>`}
                  </div>
                </td>
              </tr>`;
            }).join("") || `<tr><td colspan="10" style="text-align:center;padding:48px;color:var(--gray-dark);">No bookings found.</td></tr>`}
          </tbody>
        </table>
      </div>
    </div>`;
}

function filterBk(btn, status) {
  document.querySelectorAll(".chip").forEach(c => c.classList.remove("active"));
  btn.classList.add("active");
  document.querySelectorAll("#bkTbody tr[data-status]").forEach(row => {
    row.style.display = (!status || row.dataset.status === status) ? "" : "none";
  });
}

// ================================================================
//  MODIFY RESERVATION
// ================================================================
async function openModify(reservationId) {
  const res  = await BookNookDB.getReservation(reservationId);
  const room = allRooms.find(r => r.id === res?.roomId);
  if (!res || !room) return;
  document.getElementById("modifyBody").innerHTML = `
    <div class="alert alert-warning" style="margin-bottom:16px;">
      ⚠️ Each modification adds a fee of <strong>${Utils.formatCurrency(MODIFICATION_FEE)}</strong>.
      Current modifications: <strong>${res.modifications || 0}</strong>
    </div>
    <div style="font-size:14px;margin-bottom:16px;">
      <strong>Guest:</strong> ${res.guest?.firstName} ${res.guest?.lastName} &nbsp;|&nbsp;
      <strong>Room:</strong> ${room.number} — ${room.name}
    </div>
    <div class="form-row">
      <div class="form-group"><label class="form-label">New Check-in Date</label>
        <input type="date" id="mod_ci" class="form-input" value="${res.checkIn}" min="${Utils.getToday()}" /></div>
      <div class="form-group"><label class="form-label">New Check-out Date</label>
        <input type="date" id="mod_co" class="form-input" value="${res.checkOut}" /></div>
    </div>
    <div style="display:flex;justify-content:flex-end;gap:12px;padding-top:16px;border-top:1px solid var(--gray-light);margin-top:4px;">
      <button class="btn btn-secondary" onclick="Utils.closeModal('modifyModal')">Cancel</button>
      <button class="btn btn-amber" onclick="submitModify('${reservationId}',${room.price})">Save Changes</button>
    </div>`;
  Utils.openModal("modifyModal");
}

async function submitModify(reservationId, roomPrice) {
  const ci = document.getElementById("mod_ci")?.value;
  const co = document.getElementById("mod_co")?.value;
  if (!ci || !co || co <= ci) { Utils.showToast("Invalid dates.", "error"); return; }
  const res    = await BookNookDB.getReservation(reservationId);
  const mods   = (res.modifications || 0) + 1;
  const nights = Utils.getNights(ci, co);
  await BookNookDB.updateReservation(reservationId, {
    checkIn: ci, checkOut: co, nights,
    totalAmount: roomPrice * nights + mods * MODIFICATION_FEE,
    modifications: mods
  });
  Utils.closeModal("modifyModal");
  Utils.showToast("Reservation updated successfully!", "success");
  await renderBookings();
}

async function cancelBooking(id) {
  if (!confirm("Cancel this reservation? This cannot be undone.")) return;
  await BookNookDB.cancelReservation(id);
  Utils.showToast("Reservation cancelled.", "success");
  await renderBookings();
}

// ================================================================
//  WALK-IN CHECK-IN
// ================================================================
async function renderWalkIn() {
  await refreshData();
  const availRooms = allRooms.filter(r => r.status === "available");
  document.getElementById("mainContent").innerHTML = `
    <div class="page-header"><h1 class="page-title">Walk-in Check-in</h1></div>
    <p class="page-sub">Create an immediate booking for a walk-in guest</p>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:24px;">
      <div class="card">
        <div class="card-header"><h4>Guest Information</h4></div>
        <div class="card-body">
          <div class="form-row">
            <div class="form-group"><label class="form-label">First Name *</label><input id="wi_fn" class="form-input" /></div>
            <div class="form-group"><label class="form-label">Last Name *</label><input id="wi_ln" class="form-input" /></div>
          </div>
          <div class="form-row">
            <div class="form-group"><label class="form-label">Middle Initial</label><input id="wi_mi" class="form-input" maxlength="3" /></div>
            <div class="form-group"><label class="form-label">Second Name</label><input id="wi_sn" class="form-input" /></div>
          </div>
          <div class="form-row">
            <div class="form-group"><label class="form-label">Email *</label><input id="wi_em" class="form-input" type="email" /></div>
            <div class="form-group"><label class="form-label">Phone *</label>${phoneInputHTML("wi_ph")}</div>
          </div>
        </div>
      </div>
      <div class="card">
        <div class="card-header"><h4>Booking Details</h4></div>
        <div class="card-body">
          <div class="form-group">
            <label class="form-label">Select Room *</label>
            <select id="wi_room" class="form-select" onchange="updateWiTotal()">
              <option value="">— Select available room —</option>
              ${availRooms.map(r => `<option value="${r.id}" data-price="${r.price}">Room ${r.number} — ${r.name} (₱${r.price.toLocaleString()}/night)</option>`).join("")}
            </select>
          </div>
          <div class="form-row">
            <div class="form-group"><label class="form-label">Check-in *</label>
              <input type="date" id="wi_ci" class="form-input" value="${Utils.getToday()}" onchange="updateWiTotal()" /></div>
            <div class="form-group"><label class="form-label">Check-out *</label>
              <input type="date" id="wi_co" class="form-input" value="${Utils.getTomorrow()}" onchange="updateWiTotal()" /></div>
          </div>
          <div class="form-group">
            <label class="form-label">Payment Method</label>
            <select id="wi_pay" class="form-select">
              <option value="cash">💵 Cash</option>
              <option value="card">💳 Card</option>
            </select>
          </div>
          <div id="wiTotal" class="alert alert-info" style="display:none;"></div>
        </div>
      </div>
    </div>
    <div style="margin-top:20px;display:flex;justify-content:flex-end;">
      <button class="btn btn-primary btn-lg" onclick="submitWalkIn()">✅ Check In Guest</button>
    </div>`;
}

function updateWiTotal() {
  const roomSel = document.getElementById("wi_room");
  const ci = document.getElementById("wi_ci")?.value;
  const co = document.getElementById("wi_co")?.value;
  const el = document.getElementById("wiTotal");
  if (!el) return;
  const price = parseFloat(roomSel?.options[roomSel.selectedIndex]?.dataset?.price || 0);
  if (!price || !ci || !co || co <= ci) { el.style.display = "none"; return; }
  const nights = Utils.getNights(ci, co);
  el.style.display = "block";
  el.innerHTML = `<strong>${nights} night${nights>1?"s":""}</strong> × ₱${price.toLocaleString()} = <strong>₱${(price*nights).toLocaleString()}</strong>`;
}

async function submitWalkIn() {
  const fn     = document.getElementById("wi_fn")?.value.trim();
  const ln     = document.getElementById("wi_ln")?.value.trim();
  const em     = document.getElementById("wi_em")?.value.trim();
  const ph     = getPhoneValue("wi_ph");
  const roomId = document.getElementById("wi_room")?.value;
  const ci     = document.getElementById("wi_ci")?.value;
  const co     = document.getElementById("wi_co")?.value;
  const pay    = document.getElementById("wi_pay")?.value;
  if (!fn || !ln || !em || !ph || !roomId || !ci || !co) {
    Utils.showToast("Please fill all required fields.", "error"); return;
  }
  if (co <= ci) { Utils.showToast("Check-out must be after check-in.", "error"); return; }
  const room   = allRooms.find(r => r.id === roomId);
  const nights = Utils.getNights(ci, co);
  try {
    await BookNookDB.createReservation({
      roomId, type: "book", checkIn: ci, checkOut: co, paymentMethod: pay,
      guest: {
        firstName: fn, lastName: ln,
        middleInitial: document.getElementById("wi_mi")?.value.trim() || "",
        secondName:    document.getElementById("wi_sn")?.value.trim() || "",
        email: em, phone: ph
      },
      nights, totalAmount: room.price * nights, modifications: 0
    });
    Utils.showToast(`${fn} ${ln} checked in to Room ${room.number}!`, "success");
    await refreshData();
    showSection("bookings", document.querySelector('[data-section="bookings"]'));
  } catch (e) { Utils.showToast("Error: " + e.message, "error"); }
}

// ================================================================
//  BILLING LIST
// ================================================================
async function renderBillingList() {
  await refreshData();
  const billable = allReservations.filter(r => r.status === "confirmed");
  document.getElementById("mainContent").innerHTML = `
    <div class="page-header"><h1 class="page-title">Generate Bill</h1></div>
    <p class="page-sub">Select a confirmed booking to generate and finalize the bill</p>
    <div class="card">
      <div class="table-wrap">
        <table>
          <thead><tr><th>Guest</th><th>Room</th><th>Check-in</th><th>Check-out</th><th>Nights</th><th>Mods</th><th>Total</th><th>Action</th></tr></thead>
          <tbody>
            ${billable.map(r => {
              const rm = allRooms.find(x => x.id === r.roomId);
              return `<tr>
                <td><strong>${r.guest?.firstName||""} ${r.guest?.lastName||""}</strong><small>${r.guest?.email||""}</small></td>
                <td>Rm ${rm?.number||"?"}<small>${rm?.name||""}</small></td>
                <td>${Utils.formatDate(r.checkIn)}</td>
                <td>${Utils.formatDate(r.checkOut)}</td>
                <td>${r.nights || Utils.getNights(r.checkIn, r.checkOut)}</td>
                <td>${r.modifications||0}</td>
                <td>${Utils.formatCurrency(r.totalAmount)}</td>
                <td><button class="btn btn-amber btn-sm" onclick="openBill('${r.id}')">🧾 Generate</button></td>
              </tr>`;
            }).join("") || `<tr><td colspan="8" style="text-align:center;padding:48px;color:var(--gray-dark);">No confirmed bookings to bill.</td></tr>`}
          </tbody>
        </table>
      </div>
    </div>`;
}

// ================================================================
//  BILL MODAL
// ================================================================
async function openBill(reservationId) {
  const res  = await BookNookDB.getReservation(reservationId);
  const room = allRooms.find(r => r.id === res?.roomId);
  if (!res || !room) return;
  miscCharges = [];
  billCtx     = { reservationId, res, room };
  const now      = new Date();
  const checkOut = new Date(res.checkOut);
  let lateHours = 0, lateCharge = 0;
  if (now > checkOut) {
    lateHours = Math.ceil((now - checkOut) / 3600000);
    if (lateHours > LATE_CHECKOUT_FREE_HOURS)
      lateCharge = (lateHours - LATE_CHECKOUT_FREE_HOURS) * (room.price * LATE_CHECKOUT_RATE / 24);
  }
  billCtx.lateHours  = lateHours;
  billCtx.lateCharge = lateCharge;

  document.getElementById("billBody").innerHTML = `
    <div class="bill-layout">
      <div>
        <h4 style="margin-bottom:16px;">Miscellaneous Charges</h4>
        <div id="miscList"></div>
        <button class="btn btn-secondary btn-sm no-print" onclick="addMisc()" style="margin-bottom:20px;">+ Add Charge</button>
        <div class="form-group">
          <label class="form-label">Tax / VAT Rate (%)</label>
          <input type="number" id="taxRate" class="form-input" value="${(TAX_RATE*100).toFixed(0)}" min="0" max="100" oninput="refreshBill()" />
        </div>
        ${lateHours > 0 ? `<div class="bill-late-box">
          ⏰ <strong>Late Checkout Detected</strong><br>
          ${lateHours} hour${lateHours>1?"s":""} past 12:00 PM.<br>
          ${lateHours <= LATE_CHECKOUT_FREE_HOURS
            ? `Within ${LATE_CHECKOUT_FREE_HOURS}-hour grace period — no charge.`
            : `Extra charge: <strong>${Utils.formatCurrency(lateCharge)}</strong>`}
        </div>` : ""}
        <div style="margin-top:16px;padding-top:16px;border-top:1px solid var(--gray-light);display:flex;flex-direction:column;gap:10px;">
          <button class="btn btn-secondary no-print" onclick="printBill()">🖨️ Print Bill</button>
          <button class="btn btn-primary" onclick="finalizeBill('${reservationId}')">✅ Finalize & Check Out</button>
        </div>
      </div>
      <div class="bill-preview" id="billPreview"></div>
    </div>`;
  refreshBill();
  Utils.openModal("billModal");
}

function addMisc() {
  const idx  = miscCharges.length;
  miscCharges.push({ label: "", amount: 0 });
  const row  = document.createElement("div");
  row.className = "misc-row";
  row.innerHTML = `
    <input class="form-input" placeholder="Description (e.g. Room Service)" oninput="miscCharges[${idx}].label=this.value;refreshBill()" />
    <input class="form-input" type="number" placeholder="Amount" style="max-width:110px;" oninput="miscCharges[${idx}].amount=parseFloat(this.value)||0;refreshBill()" />
    <button class="btn btn-sm btn-danger no-print" onclick="this.closest('.misc-row').remove();miscCharges.splice(${idx},1);refreshBill()">✕</button>`;
  document.getElementById("miscList").appendChild(row);
}

function printBill() {
  // Open a dedicated popup containing only the bill preview HTML.
  // This guarantees exactly one sheet prints with no page chrome,
  // regardless of browser print settings.
  const billHTML = document.getElementById("billPreview")?.innerHTML;
  if (!billHTML) return;

  const win = window.open("", "_blank", "width=700,height=900");
  win.document.write(`<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8" />
  <title>BookNook — Bill</title>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,400;0,600;1,400&family=Inter:wght@300;400;500;600&display=swap');
    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: 'Inter', sans-serif; font-size: 14px; color: #1a1a1a; background: #fff; padding: 40px; max-width: 600px; margin: 0 auto; }
    .bill-preview-header { text-align: center; margin-bottom: 24px; }
    .bill-logo { font-family: 'Playfair Display', serif; font-size: 28px; color: #8B6914; }
    .bill-subtitle { font-size: 12px; color: #666; margin-top: 4px; letter-spacing: 1px; text-transform: uppercase; }
    .bill-datetime { font-size: 12px; color: #999; margin-top: 4px; }
    .bill-guest { margin: 20px 0 8px; border-top: 1px solid #eee; padding-top: 16px; }
    .bill-guest-name { font-weight: 600; font-size: 16px; }
    .bill-guest-sub { font-size: 12px; color: #666; margin-top: 2px; }
    .bill-room { font-size: 13px; color: #555; margin: 12px 0 16px; padding-bottom: 16px; border-bottom: 1px solid #eee; }
    .bill-row { display: flex; justify-content: space-between; padding: 5px 0; font-size: 13px; }
    .bill-divider { border: none; border-top: 1px solid #ddd; margin: 10px 0; }
    .bill-total-row { display: flex; justify-content: space-between; font-weight: 700; font-size: 16px; padding: 8px 0; }
    .bill-total-amount { color: #8B6914; }
    .bill-pay-method { font-size: 12px; color: #666; margin-top: 8px; }
    .bill-preview-footer { text-align: center; margin-top: 32px; font-size: 12px; color: #999; border-top: 1px solid #eee; padding-top: 16px; }
  </style>
</head>
<body>${billHTML}</body>
</html>`);
  win.document.close();
  win.focus();
  win.print();
  win.close();
}

function refreshBill() {
  const { res, room, lateHours, lateCharge } = billCtx;
  const taxRate   = (parseFloat(document.getElementById("taxRate")?.value) || 12) / 100;
  const nights    = Utils.getNights(res.checkIn, res.checkOut);
  const roomTotal = room.price * nights;
  const modFee    = (res.modifications || 0) * MODIFICATION_FEE;
  const miscTotal = miscCharges.reduce((s, c) => s + (c.amount || 0), 0);
  const subtotal  = roomTotal + modFee + (lateCharge || 0) + miscTotal;
  const taxAmount = subtotal * taxRate;
  const grandTotal = subtotal + taxAmount;
  const preview = document.getElementById("billPreview");
  if (!preview) return;
  preview.innerHTML = `
    <div class="bill-preview-header">
      <div class="bill-logo">BookNook</div>
      <div class="bill-subtitle">Official Receipt</div>
      <div class="bill-datetime">${new Date().toLocaleString("en-PH")}</div>
    </div>
    <div class="bill-preview-body">
      <div class="bill-guest">
        <div class="bill-guest-name">${res.guest?.firstName||""} ${res.guest?.lastName||""}</div>
        <div class="bill-guest-sub">${res.guest?.email||""} · ${res.guest?.phone||""}</div>
      </div>
      <div class="bill-room">
        Room ${room.number} — ${room.name}<br>
        ${Utils.formatDate(res.checkIn)} → ${Utils.formatDate(res.checkOut)} · ${nights} night${nights>1?"s":""}
      </div>
      <div class="bill-row"><span>Room Rate (${nights} nights)</span><span>${Utils.formatCurrency(roomTotal)}</span></div>
      ${(res.modifications||0)>0 ? `<div class="bill-row"><span>Modification Fee (×${res.modifications})</span><span>${Utils.formatCurrency(modFee)}</span></div>` : ""}
      ${(lateCharge||0)>0 ? `<div class="bill-row bill-row-late"><span>⏰ Late Checkout (${lateHours-LATE_CHECKOUT_FREE_HOURS}hr extra)</span><span>${Utils.formatCurrency(lateCharge)}</span></div>` : ""}
      ${miscCharges.filter(c=>c.amount>0).map(c=>`<div class="bill-row"><span>${c.label||"Misc. Charge"}</span><span>${Utils.formatCurrency(c.amount)}</span></div>`).join("")}
      <hr class="bill-divider" />
      <div class="bill-row"><span>Subtotal</span><span>${Utils.formatCurrency(subtotal)}</span></div>
      <div class="bill-row"><span>VAT / Tax (${(taxRate*100).toFixed(0)}%)</span><span>${Utils.formatCurrency(taxAmount)}</span></div>
      <hr class="bill-divider" />
      <div class="bill-total-row">
        <span>TOTAL DUE</span>
        <span class="bill-total-amount">${Utils.formatCurrency(grandTotal)}</span>
      </div>
      <div class="bill-pay-method">Payment: ${res.paymentMethod==="card"?"💳 Card":"💵 Cash"}</div>
    </div>
    <div class="bill-preview-footer">Thank you for staying at BookNook!</div>`;
}

async function finalizeBill(reservationId) {
  const { res, room, lateHours, lateCharge } = billCtx;
  const taxRate    = (parseFloat(document.getElementById("taxRate")?.value) || 12) / 100;
  const nights     = Utils.getNights(res.checkIn, res.checkOut);
  const roomTotal  = room.price * nights;
  const modFee     = (res.modifications || 0) * MODIFICATION_FEE;
  const miscTotal  = miscCharges.reduce((s, c) => s + (c.amount || 0), 0);
  const subtotal   = roomTotal + modFee + (lateCharge || 0) + miscTotal;
  const taxAmount  = subtotal * taxRate;
  const grandTotal = subtotal + taxAmount;
  try {
    await BookNookDB.saveBill({
      reservationId,
      guestName:  `${res.guest?.firstName||""} ${res.guest?.lastName||""}`,
      guestEmail: res.guest?.email || "",
      room: { number: room.number, name: room.name },
      nights, checkIn: res.checkIn, checkOut: res.checkOut,
      roomRate: room.price, roomTotal,
      modifications: res.modifications || 0, modFee,
      lateHours: lateHours || 0, lateCharge: lateCharge || 0,
      miscCharges: [...miscCharges], miscTotal,
      subtotal, taxRate, taxAmount, grandTotal,
      paymentMethod: res.paymentMethod
    });
    await BookNookDB.updateReservation(reservationId, { status: "checked-out" });
    await BookNookDB.updateRoom(room.id, { status: "available" });
    Utils.closeModal("billModal");
    Utils.showToast("Bill saved and guest checked out!", "success");
    await refreshData();
    showSection("bookings", document.querySelector('[data-section="bookings"]'));
  } catch (e) { Utils.showToast("Error: " + e.message, "error"); }
}

// ── Login Background Animation ────────────────────────────────
function initLoginBackground() {
  const screen = document.getElementById("loginScreen");
  if (!screen) return;

  // Add orbs
  ["login-orb-1","login-orb-2","login-orb-3"].forEach(cls => {
    const orb = document.createElement("div");
    orb.className = `login-orb ${cls}`;
    screen.appendChild(orb);
  });

  // Add floating particles
  for (let i = 0; i < 16; i++) {
    const p = document.createElement("div");
    p.className = "login-particle";
    const size = Math.random() * 4 + 2;
    const duration = Math.random() * 12 + 8;
    const delay   = Math.random() * 10;
    const drift   = (Math.random() - 0.5) * 120;
    p.style.cssText = `
      width:${size}px; height:${size}px;
      left:${Math.random() * 100}%;
      bottom:${Math.random() * 20}%;
      --duration:${duration}s;
      --delay:${delay}s;
      --drift:${drift}px;
      opacity:${Math.random() * 0.5 + 0.2};
    `;
    screen.appendChild(p);
  }
}

// ================================================================
//  PHONE INPUT COMPONENT
//  Usage: phoneInputHTML(id) — renders country selector + number input
//         getPhoneValue(id)  — returns full phone string e.g. "+63 9171234567"
// ================================================================
const COUNTRIES = [
  { code:"PH", flag:"🇵🇭", name:"Philippines",    dial:"+63",  max:10, placeholder:"9XX XXX XXXX" },
  { code:"US", flag:"🇺🇸", name:"United States",  dial:"+1",   max:10, placeholder:"XXX XXX XXXX" },
  { code:"GB", flag:"🇬🇧", name:"United Kingdom", dial:"+44",  max:10, placeholder:"XXXX XXXXXX" },
  { code:"AU", flag:"🇦🇺", name:"Australia",      dial:"+61",  max:9,  placeholder:"XXX XXX XXX" },
  { code:"JP", flag:"🇯🇵", name:"Japan",          dial:"+81",  max:10, placeholder:"XX XXXX XXXX" },
  { code:"KR", flag:"🇰🇷", name:"South Korea",    dial:"+82",  max:10, placeholder:"XX XXXX XXXX" },
  { code:"CN", flag:"🇨🇳", name:"China",          dial:"+86",  max:11, placeholder:"XXX XXXX XXXX" },
  { code:"IN", flag:"🇮🇳", name:"India",          dial:"+91",  max:10, placeholder:"XXXXX XXXXX" },
  { code:"SG", flag:"🇸🇬", name:"Singapore",      dial:"+65",  max:8,  placeholder:"XXXX XXXX" },
  { code:"MY", flag:"🇲🇾", name:"Malaysia",       dial:"+60",  max:9,  placeholder:"XX XXXX XXXX" },
  { code:"ID", flag:"🇮🇩", name:"Indonesia",      dial:"+62",  max:12, placeholder:"XXX XXXX XXXX" },
  { code:"TH", flag:"🇹🇭", name:"Thailand",       dial:"+66",  max:9,  placeholder:"XX XXX XXXX" },
  { code:"VN", flag:"🇻🇳", name:"Vietnam",        dial:"+84",  max:10, placeholder:"XXX XXX XXXX" },
  { code:"HK", flag:"🇭🇰", name:"Hong Kong",      dial:"+852", max:8,  placeholder:"XXXX XXXX" },
  { code:"AE", flag:"🇦🇪", name:"UAE",            dial:"+971", max:9,  placeholder:"XX XXX XXXX" },
  { code:"SA", flag:"🇸🇦", name:"Saudi Arabia",   dial:"+966", max:9,  placeholder:"XX XXX XXXX" },
  { code:"DE", flag:"🇩🇪", name:"Germany",        dial:"+49",  max:11, placeholder:"XXXX XXXXXXX" },
  { code:"FR", flag:"🇫🇷", name:"France",         dial:"+33",  max:9,  placeholder:"X XX XX XX XX" },
  { code:"IT", flag:"🇮🇹", name:"Italy",          dial:"+39",  max:10, placeholder:"XXX XXX XXXX" },
  { code:"ES", flag:"🇪🇸", name:"Spain",          dial:"+34",  max:9,  placeholder:"XXX XXX XXX" },
  { code:"BR", flag:"🇧🇷", name:"Brazil",         dial:"+55",  max:11, placeholder:"XX XXXXX XXXX" },
  { code:"CA", flag:"🇨🇦", name:"Canada",         dial:"+1",   max:10, placeholder:"XXX XXX XXXX" },
  { code:"MX", flag:"🇲🇽", name:"Mexico",         dial:"+52",  max:10, placeholder:"XXX XXX XXXX" },
  { code:"ZA", flag:"🇿🇦", name:"South Africa",   dial:"+27",  max:9,  placeholder:"XX XXX XXXX" },
  { code:"NG", flag:"🇳🇬", name:"Nigeria",        dial:"+234", max:10, placeholder:"XXX XXX XXXX" },
];

function phoneInputHTML(id, defaultCode = "PH") {
  const country = COUNTRIES.find(c => c.code === defaultCode) || COUNTRIES[0];
  const options = COUNTRIES.map(c =>
    `<option value="${c.code}" ${c.code === defaultCode ? "selected" : ""}>${c.flag} ${c.name} (${c.dial})</option>`
  ).join("");

  return `
    <div class="phone-input-wrap" id="${id}_wrap">
      <select class="phone-country-select" id="${id}_country" onchange="onPhoneCountryChange('${id}')">
        ${options}
      </select>
      <div class="phone-input-inner">
        <span class="phone-dial-badge" id="${id}_dial">${country.dial}</span>
        <input
          type="tel"
          id="${id}"
          class="form-input phone-number-input"
          placeholder="${country.placeholder}"
          maxlength="${country.max}"
          oninput="this.value=this.value.replace(/[^0-9]/g,'')"
        />
      </div>
      <small class="phone-hint" id="${id}_hint">Max ${country.max} digits for ${country.name}</small>
    </div>`;
}

function onPhoneCountryChange(id) {
  const select  = document.getElementById(`${id}_country`);
  const country = COUNTRIES.find(c => c.code === select.value);
  if (!country) return;
  const input = document.getElementById(id);
  const dial  = document.getElementById(`${id}_dial`);
  const hint  = document.getElementById(`${id}_hint`);
  input.maxLength   = country.max;
  input.placeholder = country.placeholder;
  input.value       = "";
  dial.textContent  = country.dial;
  hint.textContent  = `Max ${country.max} digits for ${country.name}`;
}

function getPhoneValue(id) {
  const select  = document.getElementById(`${id}_country`);
  const country = COUNTRIES.find(c => c.code === select?.value) || COUNTRIES[0];
  const number  = document.getElementById(id)?.value.trim() || "";
  return number ? `${country.dial} ${number}` : "";
}