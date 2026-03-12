// ================================================================
//  BOOKNOOK — Shared Firebase Config, DB Service, Auth & Utils
//  Using: Firebase Realtime Database (not Firestore)
//  Imported by: Guest, Admin, and Receptionist portals
// ================================================================

const firebaseConfig = {
  apiKey:            "AIzaSyA30V3mCocYLF8x4H_6OAXWQffh3Tgyn50",
  authDomain:        "booknook-5b06f.firebaseapp.com",
  databaseURL:       "https://booknook-5b06f-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId:         "booknook-5b06f",
  storageBucket:     "booknook-5b06f.firebasestorage.app",
  messagingSenderId: "725230588310",
  appId:             "1:725230588310:web:59dc26aa49256ae2878db7",
  measurementId:     "G-TGSZM4CGZT"
};

if (!firebase.apps.length) firebase.initializeApp(firebaseConfig);

const db   = firebase.database();
const auth = firebase.auth();
const ref  = (path) => db.ref(path);

// ================================================================
//  CONSTANTS
// ================================================================
const ADMIN_USERNAME           = "booknook_admin";
const ADMIN_PASSWORD           = "Admin@2024!";
const TAX_RATE                 = 0.12;
const LATE_CHECKOUT_RATE       = 0.5;
const LATE_CHECKOUT_FREE_HOURS = 2;
const MODIFICATION_FEE         = 500;

// ================================================================
//  ROOM TYPE DEFINITIONS
// ================================================================
const ROOM_TYPES = {
  standard:     { label: "Standard Room",     emoji: "🛏️", bg: "#e8f5e9" },
  deluxe:       { label: "Deluxe Room",        emoji: "🛌", bg: "#e3f2fd" },
  suite:        { label: "Suite",              emoji: "🏨", bg: "#fce4ec" },
  family:       { label: "Family Room",        emoji: "👨‍👩‍👧",bg: "#fff8e1" },
  presidential: { label: "Presidential Suite", emoji: "👑", bg: "#f3e5f5" }
};

// ================================================================
//  SEED DATA
// ================================================================
const SEED_ROOMS = [
  { number:"101", floor:1, type:"standard",     name:"Standard Twin",      beds:2, bedType:"Single",           maxGuests:2, price:2500,  amenities:["WiFi","TV","AC","En-suite Bathroom"],                                                           status:"available", description:"Cozy room with two single beds, perfect for friends or colleagues." },
  { number:"102", floor:1, type:"standard",     name:"Standard Queen",     beds:1, bedType:"Queen",            maxGuests:2, price:2800,  amenities:["WiFi","TV","AC","En-suite Bathroom"],                                                           status:"available", description:"Comfortable standard room with a queen-size bed." },
  { number:"103", floor:1, type:"standard",     name:"Standard King",      beds:1, bedType:"King",             maxGuests:2, price:3200,  amenities:["WiFi","TV","AC","En-suite Bathroom","Mini Fridge"],                                             status:"available", description:"Spacious standard room with a king-size bed and mini fridge." },
  { number:"201", floor:2, type:"deluxe",       name:"Deluxe Twin",        beds:2, bedType:"Double",           maxGuests:3, price:4500,  amenities:["WiFi","Smart TV","AC","En-suite Bathroom","Mini Bar","City View"],                              status:"available", description:"Elegant deluxe room with two double beds and city view." },
  { number:"202", floor:2, type:"deluxe",       name:"Deluxe Queen",       beds:1, bedType:"Queen",            maxGuests:2, price:5000,  amenities:["WiFi","Smart TV","AC","En-suite Bathroom","Mini Bar","Balcony"],                                status:"available", description:"Premium deluxe room with queen bed and private balcony." },
  { number:"203", floor:2, type:"deluxe",       name:"Deluxe King",        beds:1, bedType:"King",             maxGuests:2, price:5800,  amenities:["WiFi","Smart TV","AC","En-suite Bathroom","Mini Bar","Balcony","Bathtub"],                       status:"available", description:"Luxurious deluxe room featuring king bed, balcony and soaking tub." },
  { number:"301", floor:3, type:"family",       name:"Family Suite",       beds:3, bedType:"1 King + 2 Single",maxGuests:5, price:7500,  amenities:["WiFi","Smart TV","AC","2 Bathrooms","Living Area","Mini Bar","Kids TV"],                        status:"available", description:"Spacious family room with separate sleeping areas for kids and parents." },
  { number:"302", floor:3, type:"family",       name:"Family Deluxe",      beds:2, bedType:"1 Queen + 1 Twin", maxGuests:4, price:6800,  amenities:["WiFi","Smart TV","AC","2 Bathrooms","Living Area"],                                             status:"available", description:"Comfortable family room with queen and twin beds." },
  { number:"401", floor:4, type:"suite",        name:"Junior Suite",       beds:1, bedType:"King",             maxGuests:2, price:9500,  amenities:["WiFi","Smart TV","AC","Jacuzzi","Living Room","Mini Bar","City View","Room Service"],            status:"available", description:"Elegant junior suite with separate living area and jacuzzi." },
  { number:"402", floor:4, type:"suite",        name:"Executive Suite",    beds:1, bedType:"King",             maxGuests:3, price:12000, amenities:["WiFi","Smart TV","AC","Jacuzzi","Living Room","Mini Bar","Panoramic View","Room Service","Work Desk"], status:"available", description:"Premium executive suite with panoramic views and luxury amenities." },
  { number:"501", floor:5, type:"presidential", name:"Presidential Suite", beds:2, bedType:"King",             maxGuests:4, price:25000, amenities:["WiFi","Smart TV","AC","Private Pool","2 Living Rooms","Full Bar","Panoramic View","24hr Butler","Private Dining"], status:"available", description:"The pinnacle of luxury — private pool, butler service, and panoramic views." }
];

// ================================================================
//  HELPER — snapshot to array with id
// ================================================================
function snapToArray(snapshot) {
  if (!snapshot.exists()) return [];
  return Object.entries(snapshot.val()).map(([id, data]) => ({ id, ...data }));
}

// ================================================================
//  DATABASE SERVICE  (Realtime Database)
// ================================================================
const BookNookDB = {

  /* ── ROOMS ──────────────────────────────────────────────── */
  async getRooms(filters = {}) {
    try {
      const snap = await ref("rooms").once("value");
      let rooms  = snapToArray(snap);
      if (filters.status) rooms = rooms.filter(r => r.status === filters.status);
      if (filters.type)   rooms = rooms.filter(r => r.type   === filters.type);
      return rooms;
    } catch (e) { console.error("getRooms:", e); return []; }
  },

  async getRoom(id) {
    try {
      const snap = await ref(`rooms/${id}`).once("value");
      return snap.exists() ? { id, ...snap.val() } : null;
    } catch (e) { return null; }
  },

  async addRoom(data) {
    const newRef = ref("rooms").push();
    await newRef.set({ ...data, createdAt: Date.now() });
    return newRef.key;
  },

  async updateRoom(id, data) {
    return ref(`rooms/${id}`).update({ ...data, updatedAt: Date.now() });
  },

  /* ── RESERVATIONS ───────────────────────────────────────── */
  async createReservation(data) {
    const newRef = ref("reservations").push();
    await newRef.set({
      ...data,
      status:        "confirmed",
      modifications: 0,
      createdAt:     Date.now()
    });
    const roomStatus = data.type === "reservation" ? "reserved" : "booked";
    await ref(`rooms/${data.roomId}`).update({ status: roomStatus });
    return newRef.key;
  },

  async getReservations(filters = {}) {
    try {
      const snap = await ref("reservations").once("value");
      let list   = snapToArray(snap);
      list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      if (filters.status) list = list.filter(r => r.status === filters.status);
      if (filters.roomId) list = list.filter(r => r.roomId === filters.roomId);
      return list;
    } catch (e) { console.error("getReservations:", e); return []; }
  },

  async getReservation(id) {
    try {
      const snap = await ref(`reservations/${id}`).once("value");
      return snap.exists() ? { id, ...snap.val() } : null;
    } catch (e) { return null; }
  },

  async updateReservation(id, data) {
    return ref(`reservations/${id}`).update({ ...data, updatedAt: Date.now() });
  },

  async cancelReservation(id) {
    const res = await this.getReservation(id);
    if (!res) return;
    await ref(`reservations/${id}`).update({ status: "cancelled", cancelledAt: Date.now() });
    await ref(`rooms/${res.roomId}`).update({ status: "available" });
  },

  /* ── STAFF ──────────────────────────────────────────────── */
  async getReceptionists() {
    try {
      const snap = await ref("staff").once("value");
      return snapToArray(snap).filter(s => s.role === "receptionist");
    } catch (e) { return []; }
  },

  async addReceptionist(data) {
    const cred = await auth.createUserWithEmailAndPassword(data.email, data.password);
    await ref(`staff/${cred.user.uid}`).set({
      firstName: data.firstName, lastName: data.lastName,
      email: data.email, role: "receptionist", active: true,
      createdAt: Date.now()
    });
    return cred.user.uid;
  },

  async toggleReceptionistStatus(id, active) {
    return ref(`staff/${id}`).update({ active });
  },

  /* ── BILLING ────────────────────────────────────────────── */
  async saveBill(bill) {
    const newRef = ref("bills").push();
    await newRef.set({ ...bill, timestamp: Date.now() });
    return newRef.key;
  },

  async getBills() {
    try {
      const snap = await ref("bills").once("value");
      const list = snapToArray(snap);
      list.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
      return list;
    } catch (e) { return []; }
  },

  /* ── SEED ───────────────────────────────────────────────── */
  async seedRoomsIfEmpty() {
    const snap = await ref("rooms").once("value");
    if (snap.exists()) return;
    const updates = {};
    SEED_ROOMS.forEach(room => {
      const key = ref("rooms").push().key;
      updates[`rooms/${key}`] = { ...room, createdAt: Date.now() };
    });
    await db.ref().update(updates);
    console.log("Rooms seeded into Realtime Database.");
  }
};

// ================================================================
//  AUTH SERVICE
// ================================================================
const Auth = {
  currentUser: null,
  role:        null,

  async loginReceptionist(email, password) {
    const cred = await auth.signInWithEmailAndPassword(email, password);
    const snap = await ref(`staff/${cred.user.uid}`).once("value");
    if (!snap.exists()) throw new Error("Staff record not found.");
    const data = snap.val();
    if (data.role !== "receptionist") throw new Error("Not a receptionist account.");
    if (!data.active)                 throw new Error("This account has been deactivated.");
    this.currentUser = { uid: cred.user.uid, ...data };
    this.role        = "receptionist";
    sessionStorage.setItem("booknook_role", "receptionist");
    sessionStorage.setItem("booknook_user", JSON.stringify(this.currentUser));
    return this.currentUser;
  },

  adminLogin(username, password) {
    if (username !== ADMIN_USERNAME || password !== ADMIN_PASSWORD)
      throw new Error("Invalid administrator credentials.");
    this.role        = "admin";
    this.currentUser = { displayName: "Administrator" };
    sessionStorage.setItem("booknook_role", "admin");
    sessionStorage.setItem("booknook_user", JSON.stringify(this.currentUser));
    return true;
  },

  logout(redirectPath = "../guest/index.html") {
    auth.signOut().catch(() => {});
    sessionStorage.clear();
    window.location.href = redirectPath;
  },

  restoreSession() {
    const role = sessionStorage.getItem("booknook_role");
    const user = sessionStorage.getItem("booknook_user");
    if (role && user) {
      this.role        = role;
      this.currentUser = JSON.parse(user);
      return true;
    }
    return false;
  }
};

// ================================================================
//  UTILITY HELPERS
// ================================================================
const Utils = {
  formatDate(d) {
    if (!d) return "—";
    return new Date(d).toLocaleDateString("en-PH", { year:"numeric", month:"long", day:"numeric" });
  },
  formatDateTime(d) {
    if (!d) return "—";
    return new Date(d).toLocaleString("en-PH", { year:"numeric", month:"short", day:"numeric", hour:"2-digit", minute:"2-digit" });
  },
  formatCurrency(n) {
    return "₱" + Number(n || 0).toLocaleString("en-PH", { minimumFractionDigits:2, maximumFractionDigits:2 });
  },
  getNights(ci, co) {
    return Math.max(1, Math.ceil((new Date(co) - new Date(ci)) / 86400000));
  },
  getToday()    { return new Date().toISOString().split("T")[0]; },
  getTomorrow() {
    const d = new Date(); d.setDate(d.getDate() + 1);
    return d.toISOString().split("T")[0];
  },
  getDayAfter(dateStr, days = 1) {
    const d = new Date(dateStr); d.setDate(d.getDate() + days);
    return d.toISOString().split("T")[0];
  },
  showToast(msg, type = "info") {
    let box = document.getElementById("toastContainer");
    if (!box) {
      box = document.createElement("div");
      box.id = "toastContainer";
      box.className = "toast-container";
      document.body.appendChild(box);
    }
    const icons = { success:"✅", error:"❌", info:"ℹ️", warning:"⚠️" };
    const t = document.createElement("div");
    t.className = `toast toast-${type}`;
    t.innerHTML = `<span>${icons[type]||"ℹ️"}</span><span>${msg}</span>`;
    box.appendChild(t);
    setTimeout(() => {
      t.style.cssText = "opacity:0;transform:translateX(40px);transition:.3s;";
      setTimeout(() => t.remove(), 300);
    }, 3200);
  },
  openModal(id)  { document.getElementById(id)?.classList.remove("hidden"); document.body.style.overflow = "hidden"; },
  closeModal(id) { document.getElementById(id)?.classList.add("hidden");    document.body.style.overflow = ""; }
};
