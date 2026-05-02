// ================================================================
//  BOOKNOOK — Admin Portal (Login + Dashboard)
//  admin/admin.js
// ================================================================

let allRooms        = [];
let allReservations = [];
let allStaff        = [];

// ── Init: check session on page load ────────────────────────
document.addEventListener("DOMContentLoaded", () => {
  initLoginBackground();
  if (Auth.restoreSession() && Auth.role === "admin") {
    showDashboard();
  } else {
    showLoginScreen();
  }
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
  await refreshData();
  showSection("dashboard", document.querySelector('[data-section="dashboard"]'));
}

// ── Login ────────────────────────────────────────────────────
function doLogin() {
  const user  = document.getElementById("adminUser").value.trim();
  const pass  = document.getElementById("adminPass").value;
  const errEl = document.getElementById("loginError");
  errEl.classList.add("hidden");
  try {
    Auth.adminLogin(user, pass);
    showDashboard();
  } catch (e) {
    errEl.textContent = e.message;
    errEl.classList.remove("hidden");
  }
}

function doLogout() {
  Utils.openModal("signOutModal");
}

// ── Data ─────────────────────────────────────────────────────
async function refreshData() {
  [allRooms, allReservations, allStaff] = await Promise.all([
    BookNookDB.getRooms(),
    BookNookDB.getReservations(),
    BookNookDB.getReceptionists()
  ]);
}

// ── Section Router ───────────────────────────────────────────
function showSection(name, el) {
  document.querySelectorAll(".sidebar-item").forEach(i => i.classList.remove("active"));
  if (el) el.classList.add("active");
  const map = { dashboard: renderDashboard, rooms: renderRooms, reservations: renderReservations, staff: renderStaff, reports: renderReports };
  map[name] && map[name]();
}

// ================================================================
//  DASHBOARD
// ================================================================
async function renderDashboard() {
  await refreshData();
  const avail       = allRooms.filter(r => r.status === "available").length;
  const occupied    = allRooms.filter(r => r.status === "booked" || r.status === "reserved").length;
  const maintenance = allRooms.filter(r => r.status === "maintenance").length;
  const active      = allReservations.filter(r => r.status === "confirmed").length;
  const revenue     = allReservations.filter(r => r.status !== "cancelled").reduce((s, r) => s + (r.totalAmount || 0), 0);

  document.getElementById("mainContent").innerHTML = `
    <div class="page-header"><h1 class="page-title">Dashboard</h1></div>
    <p class="page-sub">Live overview of BookNook operations</p>
    <div class="stats-grid">
      <div class="stat-card"><div class="stat-num">${avail}</div><div class="stat-label">Available Rooms</div></div>
      <div class="stat-card"><div class="stat-num">${occupied}</div><div class="stat-label">Occupied Rooms</div></div>
      <div class="stat-card"><div class="stat-num">${maintenance}</div><div class="stat-label">Under Maintenance</div></div>
      <div class="stat-card"><div class="stat-num">${active}</div><div class="stat-label">Active Reservations</div></div>
    </div>
    <div class="two-col" style="margin-bottom:24px;">
      <div class="card">
        <div class="card-header"><h4>Room Status</h4></div>
        <div class="card-body" style="padding:0;">
          ${allRooms.map(r => `
            <div class="recent-row" style="padding:12px 24px;">
              <div class="recent-row-top">
                <div><strong>Room ${r.number}</strong> <span style="font-size:12px;color:var(--gray-dark);margin-left:6px;">${r.name}</span></div>
                <span class="badge badge-${r.status === 'reserved' ? 'booked' : r.status}">${(r.status === 'booked' || r.status === 'reserved') ? 'Occupied' : r.status.charAt(0).toUpperCase() + r.status.slice(1)}</span>
              </div>
              <div class="recent-row-sub">Floor ${r.floor} · ${ROOM_TYPES[r.type]?.label || r.type} · ₱${r.price.toLocaleString()}/night</div>
            </div>`).join("")}
        </div>
      </div>
      <div class="card">
        <div class="card-header"><h4>Recent Reservations</h4></div>
        <div class="card-body" style="padding:0;">
          ${allReservations.slice(0,8).map(r => {
            const rm = allRooms.find(x => x.id === r.roomId);
            return `<div class="recent-row" style="padding:12px 24px;">
              <div class="recent-row-top">
                <strong>${r.guest?.firstName || ""} ${r.guest?.lastName || ""}</strong>
                <span class="badge badge-${r.status}">${r.status}</span>
              </div>
              <div class="recent-row-sub">Room ${rm?.number || "?"} · ${Utils.formatDate(r.checkIn)} → ${Utils.formatDate(r.checkOut)}</div>
            </div>`;
          }).join("") || `<div style="padding:24px;color:var(--gray-dark);font-size:14px;">No reservations yet.</div>`}
        </div>
      </div>
    </div>
    <div class="card">
      <div class="card-body">
        <div style="font-size:13px;color:var(--gray-dark);margin-bottom:4px;">Total Estimated Revenue</div>
        <div style="font-size:40px;font-family:'Playfair Display',serif;color:var(--forest);">${Utils.formatCurrency(revenue)}</div>
      </div>
    </div>`;
}

// ================================================================
//  ROOMS
// ================================================================
async function renderRooms() {
  await refreshData();
  document.getElementById("mainContent").innerHTML = `
    <div class="page-header">
      <h1 class="page-title">Manage Rooms</h1>
      <button class="btn btn-primary" onclick="openRoomForm()">+ Add Room</button>
    </div>
    <p class="page-sub">Create, edit, and update room availability</p>
    <div class="card">
      <div class="table-wrap">
        <table>
          <thead><tr><th>Room</th><th>Name</th><th>Type</th><th>Beds</th><th>Rate/Night</th><th>Floor</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody>
            ${allRooms.map(r => `<tr>
              <td><strong>${r.number}</strong></td>
              <td>${r.name}</td>
              <td><span class="badge" style="background:var(--gray-light);color:var(--gray-dark);">${ROOM_TYPES[r.type]?.label || r.type}</span></td>
              <td>${r.beds} bed${r.beds>1?"s":""}<small>${Array.isArray(r.bedTypes) ? r.bedTypes.join(", ") : (r.bedType||"")}</small></td>
              <td>${Utils.formatCurrency(r.price)}</td>
              <td>Floor ${r.floor}</td>
              <td><span class="badge badge-${r.status}">${r.status}</span></td>
              <td>
                <div style="display:flex;gap:6px;align-items:center;">
                  <button class="btn btn-secondary btn-sm" onclick="openRoomForm('${r.id}')">Edit</button>
                  <select class="form-select" style="padding:6px 10px;font-size:12px;width:auto;" onchange="changeRoomStatus('${r.id}',this.value)">
                    <option value="">Status…</option>
                    <option value="available">Set Available</option>
                    <option value="maintenance">Maintenance</option>
                  </select>
                </div>
              </td>
            </tr>`).join("")}
          </tbody>
        </table>
      </div>
    </div>`;
}

// ── Bed type options ─────────────────────────────────────────
const BED_OPTIONS = ["Single","Twin","Double","Queen","King","Bunk Bed","Sofa Bed","Super King"];

function renderBedTypeFields(count, existingTypes = []) {
  const container = document.getElementById("rf_bedtypes");
  if (!container) return;
  container.innerHTML = "";
  for (let i = 0; i < count; i++) {
    const val = existingTypes[i] || "";
    container.innerHTML += `
      <div style="display:flex;align-items:center;gap:10px;margin-bottom:10px;">
        <span style="font-size:13px;color:var(--gray-dark);min-width:56px;font-weight:500;">Bed ${i+1}</span>
        <select class="form-select bed-type-select" style="flex:1;">
          <option value="">— Select type —</option>
          ${BED_OPTIONS.map(b => `<option value="${b}" ${val===b?"selected":""}>${b}</option>`).join("")}
        </select>
      </div>`;
  }
}

function openRoomForm(roomId) {
  const room = roomId ? allRooms.find(r => r.id === roomId) : null;

  // Parse existing bedTypes — stored as array or legacy string
  let existingBedTypes = [];
  if (room?.bedTypes && Array.isArray(room.bedTypes)) {
    existingBedTypes = room.bedTypes;
  } else if (room?.bedType) {
    existingBedTypes = room.bedType.split(",").map(s => s.trim());
  }

  const bedCount = room?.beds || 1;

  document.getElementById("roomFormTitle").textContent = room ? `Edit Room ${room.number}` : "Add New Room";
  document.getElementById("roomFormBody").innerHTML = `
    <div class="form-row">
      <div class="form-group"><label class="form-label">Room Number *</label><input id="rf_num" class="form-input" value="${room?.number || ""}" /></div>
      <div class="form-group"><label class="form-label">Floor</label><input id="rf_floor" class="form-input" type="number" value="${room?.floor || 1}" min="1" /></div>
    </div>
    <div class="form-group"><label class="form-label">Room Name *</label><input id="rf_name" class="form-input" value="${room?.name || ""}" placeholder="e.g. Deluxe King" /></div>
    <div class="form-row">
      <div class="form-group"><label class="form-label">Type</label>
        <select id="rf_type" class="form-select">
          ${Object.entries(ROOM_TYPES).map(([k,v]) => `<option value="${k}" ${room?.type===k?"selected":""}>${v.label}</option>`).join("")}
        </select>
      </div>
      <div class="form-group"><label class="form-label">Price per Night (₱) *</label><input id="rf_price" class="form-input" type="number" value="${room?.price || ""}" /></div>
    </div>

    <div class="form-row" style="align-items:flex-end;">
      <div class="form-group" style="margin:0;">
        <label class="form-label">Number of Beds</label>
        <input id="rf_beds" class="form-input" type="number" value="${bedCount}" min="1" max="10"
          oninput="renderBedTypeFields(parseInt(this.value)||1, [])" />
      </div>
      <div class="form-group" style="margin:0;">
        <label class="form-label">Max Guests</label>
        <input id="rf_guests" class="form-input" type="number" value="${room?.maxGuests || 2}" min="1" />
      </div>
    </div>

    <div class="form-group" style="margin-top:16px;">
      <label class="form-label">Bed Types <span style="font-weight:400;text-transform:none;font-size:11px;">(select a type for each bed)</span></label>
      <div id="rf_bedtypes" style="background:var(--gray-light);border-radius:var(--radius-sm);padding:14px 16px;margin-top:6px;"></div>
    </div>

    <div class="form-group">
      <label class="form-label">Amenities <span style="font-weight:400;text-transform:none;font-size:11px;">(comma-separated)</span></label>
      <input id="rf_amenities" class="form-input" value="${(room?.amenities||[]).join(", ")}" placeholder="WiFi, TV, AC…" />
    </div>
    <div class="form-group"><label class="form-label">Description</label><textarea id="rf_desc" class="form-textarea">${room?.description || ""}</textarea></div>
    <div style="display:flex;justify-content:flex-end;gap:12px;padding-top:16px;border-top:1px solid var(--gray-light);margin-top:4px;">
      <button class="btn btn-secondary" onclick="Utils.closeModal('roomFormModal')">Cancel</button>
      <button class="btn btn-primary" onclick="saveRoom('${roomId||""}')">Save Room</button>
    </div>`;

  // Render bed type dropdowns after HTML is injected
  renderBedTypeFields(bedCount, existingBedTypes);
  Utils.openModal("roomFormModal");
}

async function saveRoom(roomId) {
  const bedCount   = parseInt(document.getElementById("rf_beds").value) || 1;
  const bedSelects = document.querySelectorAll(".bed-type-select");
  const bedTypes   = Array.from(bedSelects).map(s => s.value || "—");
  const bedType    = bedTypes.join(", "); // e.g. "Queen, King, Bunk Bed, Bunk Bed"

  const data = {
    number:      document.getElementById("rf_num").value.trim(),
    name:        document.getElementById("rf_name").value.trim(),
    floor:       parseInt(document.getElementById("rf_floor").value) || 1,
    type:        document.getElementById("rf_type").value,
    price:       parseFloat(document.getElementById("rf_price").value) || 0,
    beds:        bedCount,
    bedTypes:    bedTypes,   // array — e.g. ["Queen","King","Bunk Bed","Bunk Bed"]
    bedType:     bedType,    // string summary — for display
    maxGuests:   parseInt(document.getElementById("rf_guests").value) || 2,
    amenities:   document.getElementById("rf_amenities").value.split(",").map(s => s.trim()).filter(Boolean),
    description: document.getElementById("rf_desc").value.trim(),
    status:      "available"
  };
  if (!data.number || !data.name || !data.price) { Utils.showToast("Please fill all required fields.", "error"); return; }
  try {
    if (roomId) await BookNookDB.updateRoom(roomId, data);
    else        await BookNookDB.addRoom(data);
    Utils.closeModal("roomFormModal");
    Utils.showToast("Room saved successfully!", "success");
    await renderRooms();
  } catch (e) { Utils.showToast("Error: " + e.message, "error"); }
}

async function changeRoomStatus(roomId, status) {
  if (!status) return;
  await BookNookDB.updateRoom(roomId, { status });
  Utils.showToast("Room status updated.", "success");
  await renderRooms();
}

// ================================================================
//  RESERVATIONS
// ================================================================
async function renderReservations() {
  await refreshData();
  document.getElementById("mainContent").innerHTML = `
    <div class="page-header"><h1 class="page-title">All Reservations</h1></div>
    <p class="page-sub">View and manage every reservation</p>
    <div class="filter-bar">
      <button class="chip active" onclick="filterTable(this,'')">All</button>
      <button class="chip" onclick="filterTable(this,'confirmed')">Confirmed</button>
      <button class="chip" onclick="filterTable(this,'cancelled')">Cancelled</button>
      <button class="chip" onclick="filterTable(this,'checked-out')">Checked Out</button>
    </div>
    <div class="card">
      <div class="table-wrap">
        <table>
          <thead><tr><th>ID</th><th>Guest</th><th>Room</th><th>Check-in</th><th>Check-out</th><th>Amount</th><th>Payment</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody id="resTbody">
            ${allReservations.map(r => {
              const rm = allRooms.find(x => x.id === r.roomId);
              return `<tr data-status="${r.status}">
                <td style="font-family:monospace;font-size:12px;">${r.id.slice(-8).toUpperCase()}</td>
                <td><strong>${r.guest?.firstName||""} ${r.guest?.lastName||""}</strong><small>${r.guest?.email||""}</small></td>
                <td>Rm ${rm?.number||"?"}<small>${rm?.name||""}</small></td>
                <td>${Utils.formatDate(r.checkIn)}</td>
                <td>${Utils.formatDate(r.checkOut)}</td>
                <td>${Utils.formatCurrency(r.totalAmount)}</td>
                <td>${r.paymentMethod==="card"?"💳":"💵"} ${r.paymentMethod}</td>
                <td><span class="badge badge-${r.status}">${r.status}</span></td>
                <td>${r.status==="confirmed"
                  ? `<button class="btn btn-danger btn-sm" onclick="adminCancel('${r.id}')">Cancel</button>`
                  : "—"}</td>
              </tr>`;
            }).join("") || `<tr><td colspan="9" style="text-align:center;padding:48px;color:var(--gray-dark);">No reservations found.</td></tr>`}
          </tbody>
        </table>
      </div>
    </div>`;
}

function filterTable(btn, status) {
  document.querySelectorAll(".chip").forEach(c => c.classList.remove("active"));
  btn.classList.add("active");
  document.querySelectorAll("#resTbody tr[data-status]").forEach(row => {
    row.style.display = (!status || row.dataset.status === status) ? "" : "none";
  });
}

async function adminCancel(id) {
  if (!confirm("Cancel this reservation? This cannot be undone.")) return;
  await BookNookDB.cancelReservation(id);
  Utils.showToast("Reservation cancelled.", "success");
  await renderReservations();
}

// ================================================================
//  STAFF
// ================================================================
async function renderStaff() {
  await refreshData();
  document.getElementById("mainContent").innerHTML = `
    <div class="page-header">
      <h1 class="page-title">Receptionist Accounts</h1>
      <button class="btn btn-primary" onclick="Utils.openModal('staffModal')">+ Add Receptionist</button>
    </div>
    <p class="page-sub">Create and manage front-desk staff logins</p>
    <div class="card">
      <div class="table-wrap">
        <table>
          <thead><tr><th>Name</th><th>Email</th><th>Status</th><th>Created</th><th>Actions</th></tr></thead>
          <tbody>
            ${allStaff.map(s => `<tr>
              <td><strong>${s.firstName} ${s.lastName}</strong></td>
              <td>${s.email}</td>
              <td><span class="badge ${s.active?"badge-confirmed":"badge-cancelled"}">${s.active?"Active":"Inactive"}</span></td>
              <td style="font-size:12px;">${s.createdAt ? Utils.formatDate(new Date(s.createdAt)) : "—"}</td>
              <td style="display:flex;gap:6px;">
                <button class="btn btn-sm ${s.active?"btn-danger":"btn-primary"}" onclick="toggleStaff('${s.id}',${!s.active})">${s.active?"Deactivate":"Activate"}</button>
                <button class="btn btn-sm btn-secondary" onclick="openChangePassword('${s.id}','${s.firstName} ${s.lastName}')">🔑 Password</button>
              </td>
            </tr>`).join("") || `<tr><td colspan="5" style="text-align:center;padding:48px;color:var(--gray-dark);">No receptionist accounts yet.</td></tr>`}
          </tbody>
        </table>
      </div>
    </div>`;
}

async function createReceptionist() {
  const fn = document.getElementById("st_fn").value.trim();
  const ln = document.getElementById("st_ln").value.trim();
  const em = document.getElementById("st_em").value.trim();
  const pw = document.getElementById("st_pw").value;
  const errEl = document.getElementById("staffErr");
  errEl.classList.add("hidden");
  if (!fn || !ln || !em || !pw) { errEl.textContent = "All fields are required."; errEl.classList.remove("hidden"); return; }
  if (pw.length < 6)            { errEl.textContent = "Password must be at least 6 characters."; errEl.classList.remove("hidden"); return; }
  try {
    await BookNookDB.addReceptionist({ firstName: fn, lastName: ln, email: em, password: pw });
    Utils.closeModal("staffModal");
    Utils.showToast("Receptionist account created!", "success");
    await renderStaff();
  } catch (e) { errEl.textContent = e.message; errEl.classList.remove("hidden"); }
}

async function toggleStaff(id, active) {
  await BookNookDB.toggleReceptionistStatus(id, active);
  Utils.showToast(`Account ${active ? "activated" : "deactivated"}.`, "success");
  await renderStaff();
}

let _changePassUid = null;

function openChangePassword(uid, name) {
  _changePassUid = uid;
  document.getElementById("changePassName").textContent = name;
  document.getElementById("cp_pw").value  = "";
  document.getElementById("cp_pw2").value = "";
  document.getElementById("changePassErr").classList.add("hidden");
  document.getElementById("changePassBtn").textContent = "Save Password";
  document.getElementById("changePassBtn").disabled    = false;
  Utils.openModal("changePassModal");
}

async function changePassword() {
  const pw    = document.getElementById("cp_pw").value;
  const pw2   = document.getElementById("cp_pw2").value;
  const errEl = document.getElementById("changePassErr");
  const btn   = document.getElementById("changePassBtn");
  errEl.classList.add("hidden");
  if (!pw)           { errEl.textContent = "Please enter a new password."; errEl.classList.remove("hidden"); return; }
  if (pw.length < 6) { errEl.textContent = "Password must be at least 6 characters."; errEl.classList.remove("hidden"); return; }
  if (pw !== pw2)    { errEl.textContent = "Passwords do not match."; errEl.classList.remove("hidden"); return; }
  btn.textContent = "Saving…";
  btn.disabled = true;
  try {
    await BookNookDB.changeReceptionistPassword(_changePassUid, pw);
    Utils.closeModal("changePassModal");
    Utils.showToast("Password changed successfully!", "success");
  } catch (e) {
    errEl.textContent = e.message;
    errEl.classList.remove("hidden");
    btn.textContent = "Save Password";
    btn.disabled = false;
  }
}

// ================================================================
//  REPORTS
// ================================================================
async function renderReports() {
  await refreshData();
  const cancelled  = allReservations.filter(r => r.status === "cancelled").length;
  const confirmed  = allReservations.filter(r => r.status === "confirmed").length;
  const checkedOut = allReservations.filter(r => r.status === "checked-out").length;
  const revenue    = allReservations.filter(r => r.status !== "cancelled").reduce((s,r) => s+(r.totalAmount||0),0);
  const byType     = {};
  allRooms.forEach(r => { byType[r.type] = (byType[r.type]||0)+1; });

  document.getElementById("mainContent").innerHTML = `
    <div class="page-header"><h1 class="page-title">Reports</h1></div>
    <p class="page-sub">Hotel performance and revenue overview</p>
    <div class="stats-grid">
      <div class="stat-card"><div class="stat-num">${allReservations.length}</div><div class="stat-label">Total Bookings</div></div>
      <div class="stat-card"><div class="stat-num">${confirmed}</div><div class="stat-label">Active</div></div>
      <div class="stat-card"><div class="stat-num">${checkedOut}</div><div class="stat-label">Checked Out</div></div>
      <div class="stat-card"><div class="stat-num">${cancelled}</div><div class="stat-label">Cancelled</div></div>
    </div>
    <div class="two-col">
      <div class="card">
        <div class="card-header"><h4>Rooms by Type</h4></div>
        <div class="card-body" style="padding:0;">
          ${Object.entries(byType).map(([type,count]) => `
            <div class="recent-row" style="padding:12px 24px;">
              <div class="recent-row-top">
                <span>${ROOM_TYPES[type]?.emoji||""} ${ROOM_TYPES[type]?.label||type}</span>
                <strong>${count} room${count>1?"s":""}</strong>
              </div>
            </div>`).join("")}
        </div>
      </div>
      <div class="card">
        <div class="card-header"><h4>Revenue by Booking</h4></div>
        <div class="card-body" style="padding:0;">
          ${allReservations.filter(r=>r.status!=="cancelled").slice(0,10).map(r => {
            const rm = allRooms.find(x=>x.id===r.roomId);
            return `<div class="recent-row" style="padding:12px 24px;">
              <div class="recent-row-top">
                <span>${r.guest?.firstName||""} ${r.guest?.lastName||""} · Rm ${rm?.number||"?"}</span>
                <strong>${Utils.formatCurrency(r.totalAmount)}</strong>
              </div>
              <div class="recent-row-sub">${Utils.formatDate(r.checkIn)} → ${Utils.formatDate(r.checkOut)}</div>
            </div>`;
          }).join("") || `<div style="padding:24px;color:var(--gray-dark);font-size:14px;">No revenue data yet.</div>`}
        </div>
      </div>
    </div>
    <div class="card" style="margin-top:24px;">
      <div class="card-body">
        <div style="font-size:13px;color:var(--gray-dark);margin-bottom:4px;">Total Estimated Revenue</div>
        <div style="font-size:42px;font-family:'Playfair Display',serif;color:var(--forest);">${Utils.formatCurrency(revenue)}</div>
      </div>
    </div>`;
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