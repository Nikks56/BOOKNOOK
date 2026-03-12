// ================================================================
//  BOOKNOOK — Guest Portal Logic
//  guest/js/guest.js
// ================================================================

let allRooms      = [];
let currentRoom   = null;
let bookingStep   = 1;
let bookingData   = {};
let activeType    = "";
let activeStatus  = "";

// ── Init ─────────────────────────────────────────────────────
document.addEventListener("DOMContentLoaded", async () => {
  initDateInputs();
  await BookNookDB.seedRoomsIfEmpty();
  await loadRooms();
  setupModalDismiss();
});

function initDateInputs() {
  const today    = Utils.getToday();
  const tomorrow = Utils.getTomorrow();
  const ci = document.getElementById("searchCheckIn");
  const co = document.getElementById("searchCheckOut");
  if (ci) { ci.value = today;    ci.min = today; }
  if (co) { co.value = tomorrow; co.min = tomorrow; }
  if (ci && co) {
    ci.addEventListener("change", () => {
      co.min = Utils.getDayAfter(ci.value);
      if (co.value <= ci.value) co.value = Utils.getDayAfter(ci.value);
    });
  }
}

// ── Load & Render Rooms ──────────────────────────────────────
async function loadRooms() {
  allRooms = await BookNookDB.getRooms();
  renderRooms(applyFilters(allRooms));
}

function applyFilters(rooms) {
  let list = rooms;
  if (activeType)   list = list.filter(r => r.type   === activeType);
  if (activeStatus) list = list.filter(r => r.status === activeStatus);
  return list;
}

function renderRooms(rooms) {
  const grid = document.getElementById("roomsGrid");
  if (!rooms.length) {
    grid.innerHTML = `<div class="loading-state">
      <div style="font-size:48px;margin-bottom:16px;">🏨</div>
      <h3>No rooms found</h3><p>Try adjusting your filters.</p>
    </div>`;
    return;
  }
  grid.innerHTML = rooms.map(roomCardHTML).join("");
}

function roomCardHTML(room) {
  const t    = ROOM_TYPES[room.type] || ROOM_TYPES.standard;
  const sMap = { available:"#27ae60", booked:"#e74c3c", reserved:"#f39c12", maintenance:"#95a5a6" };
  const dot  = sMap[room.status] || "#95a5a6";
  const canBook = room.status === "available";

  return `<div class="room-card">
    <div class="room-card-img" style="background:${t.bg};">
      <span class="room-card-emoji">${t.emoji}</span>
      <span class="room-floor-badge">Floor ${room.floor}</span>
      <span class="room-status-badge" style="background:${dot};">${room.status.charAt(0).toUpperCase()+room.status.slice(1)}</span>
    </div>
    <div class="room-card-body">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:4px;">
        <div>
          <div class="room-card-name">${room.name}</div>
          <div class="room-card-num">Room ${room.number}</div>
        </div>
      </div>
      <p class="room-card-desc">${room.description || ""}</p>
      <div class="room-card-info">🛏️ ${room.beds} ${room.beds > 1 ? "Beds" : "Bed"} (${room.bedType}) &nbsp;|&nbsp; 👥 Up to ${room.maxGuests} guests</div>
      <div class="amenities-row">
        ${(room.amenities || []).slice(0,4).map(a => `<span class="amenity-tag">${a}</span>`).join("")}
        ${room.amenities?.length > 4 ? `<span class="amenity-tag">+${room.amenities.length - 4} more</span>` : ""}
      </div>
      <div class="room-card-footer">
        <div>
          <div class="room-price">₱${Number(room.price).toLocaleString()}</div>
          <div class="room-price-per">per night</div>
        </div>
        <div class="room-actions">
          <button class="btn btn-secondary btn-sm" onclick="openRoomDetail('${room.id}')">Details</button>
          ${canBook
            ? `<button class="btn btn-primary btn-sm" onclick="startBooking('${room.id}','book')">Book Now</button>`
            : `<button class="btn btn-sm" style="background:var(--gray-light);color:var(--gray-dark);cursor:not-allowed;" disabled>Unavailable</button>`}
        </div>
      </div>
    </div>
  </div>`;
}

// ── Filter ───────────────────────────────────────────────────
function filterRooms(btn, type, status) {
  activeType   = type;
  activeStatus = status;
  document.querySelectorAll(".chip").forEach(c => c.classList.remove("active"));
  btn.classList.add("active");
  renderRooms(applyFilters(allRooms));
}

function applySearch() {
  const ci   = document.getElementById("searchCheckIn")?.value;
  const co   = document.getElementById("searchCheckOut")?.value;
  const type = document.getElementById("searchType")?.value;

  if (ci && co && ci >= co) { Utils.showToast("Check-out must be after check-in.", "error"); return; }

  if (ci) bookingData.checkIn  = ci;
  if (co) bookingData.checkOut = co;
  if (type) {
    activeType = type;
    document.querySelectorAll(".chip").forEach(c => c.classList.toggle("active", c.dataset.filter === type));
  }
  renderRooms(applyFilters(allRooms));
  document.getElementById("rooms").scrollIntoView({ behavior:"smooth" });
}

// ── Room Detail Modal ────────────────────────────────────────
async function openRoomDetail(roomId) {
  currentRoom = allRooms.find(r => r.id === roomId);
  if (!currentRoom) return;
  const t = ROOM_TYPES[currentRoom.type] || ROOM_TYPES.standard;

  document.getElementById("roomDetailTitle").textContent = `${currentRoom.name} — Room ${currentRoom.number}`;
  document.getElementById("roomDetailBody").innerHTML = `
    <div class="room-detail-grid">
      <div>
        <div class="room-detail-img" style="background:${t.bg};">${t.emoji}</div>
        <div style="margin-top:16px;">
          ${[
            ["Type",       t.label],
            ["Floor",      `Floor ${currentRoom.floor}`],
            ["Beds",       `${currentRoom.beds} (${currentRoom.bedType})`],
            ["Capacity",   `Up to ${currentRoom.maxGuests} guests`],
            ["Rate",       `₱${Number(currentRoom.price).toLocaleString()} / night`],
            ["Status",     `<span class="badge badge-${currentRoom.status}">${currentRoom.status}</span>`]
          ].map(([l,v]) => `<div class="detail-meta-row"><span class="detail-meta-label">${l}</span><span>${v}</span></div>`).join("")}
        </div>
      </div>
      <div>
        <p style="font-size:14px;color:var(--gray-dark);margin-bottom:20px;">${currentRoom.description || ""}</p>
        <div style="font-size:13px;font-weight:600;margin-bottom:10px;color:var(--forest);">Amenities</div>
        <ul class="room-features">
          ${(currentRoom.amenities || []).map(a => `<li>${a}</li>`).join("")}
        </ul>
      </div>
    </div>
    <div style="display:flex;gap:12px;justify-content:flex-end;margin-top:20px;padding-top:16px;border-top:1px solid var(--gray-light);">
      ${currentRoom.status === "available"
        ? `<button class="btn btn-secondary" onclick="startBooking('${currentRoom.id}','reservation');Utils.closeModal('roomDetailModal')">📅 Reserve</button>
           <button class="btn btn-primary"   onclick="startBooking('${currentRoom.id}','book');Utils.closeModal('roomDetailModal')">🛎️ Book Now</button>`
        : `<span class="badge badge-${currentRoom.status}" style="font-size:14px;padding:10px 18px;">Currently ${currentRoom.status}</span>`}
    </div>
  `;
  Utils.openModal("roomDetailModal");
}

// ── Booking Flow ─────────────────────────────────────────────
function startBooking(roomId, type) {
  currentRoom = allRooms.find(r => r.id === roomId);
  if (!currentRoom) return;
  bookingData = { roomId, type, modifications: 0 };
  bookingStep = 1;
  document.getElementById("bookingModalTitle").textContent =
    type === "book" ? `🛎️ Book Room ${currentRoom.number}` : `📅 Reserve Room ${currentRoom.number}`;
  renderStep();
  Utils.openModal("bookingModal");
}

function renderStep() {
  const body = document.getElementById("bookingModalBody");
  const stepsBar = `
    <div class="steps">
      <div class="step ${bookingStep >= 1 ? "active" : ""} ${bookingStep > 1 ? "done" : ""}">
        <div class="step-num">${bookingStep > 1 ? "✓" : "1"}</div>
        <div class="step-label">Dates</div>
      </div>
      <div class="step-line"></div>
      <div class="step ${bookingStep >= 2 ? "active" : ""} ${bookingStep > 2 ? "done" : ""}">
        <div class="step-num">${bookingStep > 2 ? "✓" : "2"}</div>
        <div class="step-label">Payment</div>
      </div>
      <div class="step-line"></div>
      <div class="step ${bookingStep >= 3 ? "active" : ""}">
        <div class="step-num">3</div>
        <div class="step-label">Your Info</div>
      </div>
    </div>`;

  if (bookingStep === 1) {
    const today = Utils.getToday();
    const ci = bookingData.checkIn  || today;
    const co = bookingData.checkOut || Utils.getTomorrow();
    body.innerHTML = stepsBar + `
      <div class="form-row" style="margin-bottom:16px;">
        <div class="form-group" style="margin:0"><label class="form-label">Check-in Date</label>
          <input type="date" id="bk_ci" class="form-input" value="${ci}" min="${today}" /></div>
        <div class="form-group" style="margin:0"><label class="form-label">Check-out Date</label>
          <input type="date" id="bk_co" class="form-input" value="${co}" min="${Utils.getTomorrow()}" /></div>
      </div>
      <div id="pricePreview" class="info-box" style="margin-bottom:20px;"></div>
      <div style="display:flex;justify-content:flex-end;gap:12px;">
        <button class="btn btn-secondary" onclick="Utils.closeModal('bookingModal')">Cancel</button>
        <button class="btn btn-primary" onclick="stepOneContinue()">Continue →</button>
      </div>`;
    refreshPricePreview();
    document.getElementById("bk_ci").addEventListener("change", refreshPricePreview);
    document.getElementById("bk_co").addEventListener("change", refreshPricePreview);
  }

  else if (bookingStep === 2) {
    body.innerHTML = stepsBar + `
      <h4 style="margin-bottom:16px;">Select Payment Method</h4>
      <div class="payment-grid">
        <div class="pay-option ${bookingData.paymentMethod === "cash" ? "active" : ""}" onclick="selectPayment('cash')">
          <div class="pay-icon">💵</div>
          <div class="pay-label">Cash</div>
          <div class="pay-note">Pay at front desk</div>
        </div>
        <div class="pay-option ${bookingData.paymentMethod === "card" ? "active" : ""}" onclick="selectPayment('card')">
          <div class="pay-icon">💳</div>
          <div class="pay-label">Card</div>
          <div class="pay-note">Credit / Debit</div>
        </div>
      </div>
      ${bookingData.paymentMethod === "card" ? `
        <div style="background:var(--gray-light);border-radius:var(--radius-sm);padding:16px;">
          <div class="form-row"><div class="form-group" style="margin:0"><label class="form-label">Card Number</label>
            <input class="form-input" placeholder="1234 5678 9012 3456" maxlength="19" /></div>
          <div class="form-group" style="margin:0"><label class="form-label">Cardholder Name</label>
            <input class="form-input" placeholder="Juan dela Cruz" /></div></div>
          <div class="form-row" style="margin-top:12px;"><div class="form-group" style="margin:0">
            <label class="form-label">Expiry</label><input class="form-input" placeholder="MM/YY" maxlength="5" /></div>
          <div class="form-group" style="margin:0"><label class="form-label">CVV</label>
            <input class="form-input" type="password" placeholder="•••" maxlength="3" /></div></div>
        </div>` : ""}
      <div style="display:flex;justify-content:space-between;gap:12px;margin-top:20px;">
        <button class="btn btn-secondary" onclick="bookingStep=1;renderStep()">← Back</button>
        <button class="btn btn-primary" onclick="stepTwoContinue()">Continue →</button>
      </div>`;
  }

  else if (bookingStep === 3) {
    const nights = Utils.getNights(bookingData.checkIn, bookingData.checkOut);
    body.innerHTML = stepsBar + `
      <h4 style="margin-bottom:6px;">Guest Information</h4>
      <p style="font-size:13px;color:var(--gray-dark);margin-bottom:20px;">Please complete all required fields to confirm your booking.</p>
      <div class="form-row">
        <div class="form-group"><label class="form-label">First Name *</label><input id="g_fn" class="form-input" placeholder="Juan" /></div>
        <div class="form-group"><label class="form-label">Last Name *</label><input id="g_ln" class="form-input" placeholder="dela Cruz" /></div>
      </div>
      <div class="form-row">
        <div class="form-group"><label class="form-label">Middle Initial</label><input id="g_mi" class="form-input" placeholder="D." maxlength="3" /></div>
        <div class="form-group"><label class="form-label">Second Name <em style="font-style:normal;font-size:11px;color:var(--gray-dark);">(optional)</em></label><input id="g_sn" class="form-input" /></div>
      </div>
      <div class="form-row">
        <div class="form-group"><label class="form-label">Email *</label><input id="g_em" class="form-input" type="email" placeholder="you@email.com" /></div>
        <div class="form-group"><label class="form-label">Phone *</label><input id="g_ph" class="form-input" type="tel" placeholder="09XXXXXXXXX" /></div>
      </div>
      <div class="booking-summary">
        <div class="summary-row"><span>Room ${currentRoom.number} — ${currentRoom.name}</span><span></span></div>
        <div class="summary-row"><span>Check-in</span><span>${Utils.formatDate(bookingData.checkIn)}</span></div>
        <div class="summary-row"><span>Check-out</span><span>${Utils.formatDate(bookingData.checkOut)}</span></div>
        <div class="summary-row"><span>Nights</span><span>${nights}</span></div>
        <div class="summary-row"><span>Payment</span><span>${bookingData.paymentMethod === "cash" ? "💵 Cash" : "💳 Card"}</span></div>
        <div class="summary-row total"><span>Estimated Total</span><span>₱${(currentRoom.price * nights).toLocaleString()}</span></div>
      </div>
      <div style="display:flex;justify-content:space-between;gap:12px;margin-top:4px;">
        <button class="btn btn-secondary" onclick="bookingStep=2;renderStep()">← Back</button>
        <button class="btn btn-primary btn-lg" onclick="confirmBooking()">✅ Confirm Booking</button>
      </div>`;
  }
}

function refreshPricePreview() {
  const ci = document.getElementById("bk_ci")?.value;
  const co = document.getElementById("bk_co")?.value;
  const el = document.getElementById("pricePreview");
  if (!el || !ci || !co) return;
  if (co <= ci) { el.innerHTML = `<span style="color:var(--danger);">Check-out must be after check-in.</span>`; return; }
  const nights = Utils.getNights(ci, co);
  el.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;">
    <span>Room ${currentRoom.number} — <strong>${currentRoom.name}</strong></span>
    <span>${nights} night${nights>1?"s":""} × ₱${currentRoom.price.toLocaleString()} = <strong>₱${(currentRoom.price*nights).toLocaleString()}</strong></span>
  </div>`;
}

function stepOneContinue() {
  const ci = document.getElementById("bk_ci")?.value;
  const co = document.getElementById("bk_co")?.value;
  if (!ci || !co)   { Utils.showToast("Please select both dates.", "error"); return; }
  if (co <= ci)     { Utils.showToast("Check-out must be after check-in.", "error"); return; }
  bookingData.checkIn = ci; bookingData.checkOut = co;
  bookingStep = 2; renderStep();
}

function selectPayment(method) {
  bookingData.paymentMethod = method;
  renderStep();
}

function stepTwoContinue() {
  if (!bookingData.paymentMethod) { Utils.showToast("Please select a payment method.", "error"); return; }
  bookingStep = 3; renderStep();
}

async function confirmBooking() {
  const fn = document.getElementById("g_fn")?.value.trim();
  const ln = document.getElementById("g_ln")?.value.trim();
  const em = document.getElementById("g_em")?.value.trim();
  const ph = document.getElementById("g_ph")?.value.trim();
  if (!fn || !ln || !em || !ph) { Utils.showToast("Please fill in all required fields.", "error"); return; }
  if (!/\S+@\S+\.\S+/.test(em)) { Utils.showToast("Please enter a valid email address.", "error"); return; }

  const nights  = Utils.getNights(bookingData.checkIn, bookingData.checkOut);
  const payload = {
    roomId: bookingData.roomId,
    type:   bookingData.type,
    checkIn:  bookingData.checkIn,
    checkOut: bookingData.checkOut,
    paymentMethod: bookingData.paymentMethod,
    guest: {
      firstName:     fn,
      secondName:    document.getElementById("g_sn")?.value.trim() || "",
      middleInitial: document.getElementById("g_mi")?.value.trim() || "",
      lastName: ln, email: em, phone: ph
    },
    nights,
    totalAmount: currentRoom.price * nights,
    modifications: 0
  };

  try {
    const id = await BookNookDB.createReservation(payload);
    showConfirmation(id, payload);
    await loadRooms();
  } catch (e) { Utils.showToast("Booking failed: " + e.message, "error"); }
}

function showConfirmation(id, data) {
  const shortId = id.slice(-8).toUpperCase();
  document.getElementById("bookingModalTitle").textContent = "🎉 Booking Confirmed!";
  document.getElementById("bookingModalBody").innerHTML = `
    <div style="text-align:center;padding:20px 0;">
      <div style="font-size:64px;margin-bottom:16px;">🏨</div>
      <h3 style="color:var(--forest);margin-bottom:8px;">Thank you, ${data.guest.firstName}!</h3>
      <p style="color:var(--gray-dark);margin-bottom:24px;">Your booking is confirmed. Please save your Booking ID.</p>
      <div style="background:var(--forest);color:var(--cream);border-radius:var(--radius-sm);padding:16px 24px;margin-bottom:24px;display:inline-block;min-width:220px;">
        <div style="font-size:11px;opacity:.6;letter-spacing:1px;margin-bottom:4px;">BOOKING ID</div>
        <div style="font-size:28px;font-family:'Playfair Display',serif;color:var(--amber);letter-spacing:3px;">${shortId}</div>
      </div>
      <div class="booking-summary" style="text-align:left;max-width:400px;margin:0 auto 20px;">
        <div class="summary-row"><span>Room</span><span>${currentRoom.number} — ${currentRoom.name}</span></div>
        <div class="summary-row"><span>Check-in</span><span>${Utils.formatDate(data.checkIn)}</span></div>
        <div class="summary-row"><span>Check-out</span><span>${Utils.formatDate(data.checkOut)}</span></div>
        <div class="summary-row total"><span>Total</span><span>₱${Number(data.totalAmount).toLocaleString()}</span></div>
      </div>
      <div class="info-box" style="text-align:left;max-width:400px;margin:0 auto 24px;font-size:13px;">
        📧 Registered under <strong>${data.guest.email}</strong>. Bring your Booking ID at check-in. Standard checkout is 12:00 PM — late fees may apply.
      </div>
      <button class="btn btn-primary" onclick="Utils.closeModal('bookingModal')">Done</button>
    </div>`;
}

// ── My Booking Lookup ────────────────────────────────────────
async function lookupBooking() {
  const inputId = document.getElementById("lookupId")?.value.trim();
  const email   = document.getElementById("lookupEmail")?.value.trim();
  const el      = document.getElementById("lookupResult");
  if (!inputId || !email) { el.innerHTML = `<div class="info-box error">Please enter both fields.</div>`; return; }

  el.innerHTML = `<div style="text-align:center;padding:12px;color:var(--gray-dark);font-size:13px;">🔍 Searching…</div>`;

  try {
    const snap = await db.collection("reservations").get();
    const all  = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    const found = all.find(r =>
      (r.id.slice(-8).toUpperCase() === inputId.toUpperCase() || r.id === inputId) &&
      r.guest?.email?.toLowerCase() === email.toLowerCase()
    );

    if (!found) { el.innerHTML = `<div class="info-box error">No booking found. Please check your Booking ID and email.</div>`; return; }

    const room = allRooms.find(r => r.id === found.roomId) || { number:"?", name:"Unknown" };
    el.innerHTML = `
      <div style="border:1.5px solid var(--fern);border-radius:var(--radius-sm);padding:16px;margin-top:8px;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
          <strong>${found.guest.firstName} ${found.guest.lastName}</strong>
          <span class="badge badge-${found.status}">${found.status}</span>
        </div>
        <div style="font-size:13px;color:var(--gray-dark);margin-bottom:4px;">Room ${room.number} — ${room.name}</div>
        <div style="font-size:13px;margin-bottom:4px;">📅 ${Utils.formatDate(found.checkIn)} → ${Utils.formatDate(found.checkOut)}</div>
        <div style="font-size:13px;margin-bottom:14px;">💰 ₱${Number(found.totalAmount||0).toLocaleString()}</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          ${found.status === "confirmed" ? `
            <button class="btn btn-secondary btn-sm" onclick="openModify('${found.id}','${found.roomId}',${room.price||0})">✏️ Modify</button>
            <button class="btn btn-danger btn-sm"    onclick="cancelMyBooking('${found.id}')">✕ Cancel</button>` : ""}
        </div>
      </div>`;
  } catch (e) {
    el.innerHTML = `<div class="info-box error">Error searching. Please try again.</div>`;
  }
}

async function cancelMyBooking(id) {
  if (!confirm("Cancel this booking? This cannot be undone.")) return;
  await BookNookDB.cancelReservation(id);
  Utils.showToast("Booking cancelled successfully.", "success");
  Utils.closeModal("myBookingModal");
  await loadRooms();
}

function openModify(reservationId, roomId, roomPrice) {
  const res = null; // we'll fetch inline
  document.getElementById("lookupResult").innerHTML += `
    <div id="modifyForm" style="margin-top:12px;border:1.5px solid var(--amber);border-radius:var(--radius-sm);padding:16px;">
      <div class="info-box warning" style="margin-bottom:12px;font-size:13px;">
        ⚠️ Each modification adds a fee of ₱${MODIFICATION_FEE.toLocaleString()}.
      </div>
      <div class="form-row">
        <div class="form-group"><label class="form-label">New Check-in</label>
          <input type="date" id="mod_ci" class="form-input" min="${Utils.getToday()}" /></div>
        <div class="form-group"><label class="form-label">New Check-out</label>
          <input type="date" id="mod_co" class="form-input" /></div>
      </div>
      <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:8px;">
        <button class="btn btn-secondary btn-sm" onclick="document.getElementById('modifyForm').remove()">← Back</button>
        <button class="btn btn-amber btn-sm" onclick="submitModify('${reservationId}',${roomPrice})">Save Changes</button>
      </div>
    </div>`;
}

async function submitModify(reservationId, roomPrice) {
  const ci = document.getElementById("mod_ci")?.value;
  const co = document.getElementById("mod_co")?.value;
  if (!ci || !co || co <= ci) { Utils.showToast("Invalid dates.", "error"); return; }
  const res = await BookNookDB.getReservation(reservationId);
  const mods   = (res.modifications || 0) + 1;
  const nights = Utils.getNights(ci, co);
  await BookNookDB.updateReservation(reservationId, {
    checkIn: ci, checkOut: co, nights,
    totalAmount: roomPrice * nights + mods * MODIFICATION_FEE,
    modifications: mods
  });
  Utils.showToast("Reservation modified successfully!", "success");
  Utils.closeModal("myBookingModal");
  await loadRooms();
}

// ── Helpers ──────────────────────────────────────────────────
function toggleMobileNav() {
  document.querySelector(".navbar-nav")?.classList.toggle("open");
}

function setupModalDismiss() {
  document.addEventListener("click", e => {
    if (e.target.classList.contains("modal-overlay")) {
      e.target.classList.add("hidden");
      document.body.style.overflow = "";
    }
  });
}
