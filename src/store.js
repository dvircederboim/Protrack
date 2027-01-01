// Data layer: Firebase (Auth + Firestore + Storage) when firebase-config.js is filled in,
// otherwise everything stays in this browser's localStorage.
import { firebaseConfig } from "./firebase-config.js";

export const COLS = ["workouts", "runs", "weights", "photos", "meals", "messages", "measures"];
export const cloud = !!(firebaseConfig && firebaseConfig.apiKey);
export const empty = () => ({
  settings: { rest_seconds: 60, cycle_index: 0 },
  workouts: [], runs: [], weights: [], photos: [], meals: [], messages: [], measures: [],
  guides: {}, overrides: {}, custom: [], tplPlans: [], tplMenus: [],
  plan: null, profile: null,
});

const LKEY = "protrack-v1";
let getS = () => empty();
let onError = () => {};
let F = null; // firebase modules + instances
let uid = null;

export function bind(getter, errorHandler) {
  getS = getter;
  onError = errorHandler;
}

const clean = (o) => JSON.parse(JSON.stringify(o));
const fire = (p) => p.catch((e) => { console.error(e); onError(e); });

function saveLocal() {
  try { localStorage.setItem(LKEY, JSON.stringify(getS())); }
  catch { onError(new Error("storage-full")); }
}

/* ---------- auth ---------- */
export async function init(onUser) {
  if (!cloud) { onUser({ local: true }); return; }
  const [appM, authM, fsM, stM] = await Promise.all([
    import("firebase/app"), import("firebase/auth"),
    import("firebase/firestore"), import("firebase/storage"),
  ]);
  const app = appM.initializeApp(firebaseConfig);
  // inside the phone app the page is not on a web address, and the popup helper that getAuth loads would hang there
  const auth = window.Capacitor?.isNativePlatform?.()
    ? authM.initializeAuth(app, { persistence: authM.indexedDBLocalPersistence })
    : authM.getAuth(app);
  let db;
  try {
    db = fsM.initializeFirestore(app, {
      localCache: fsM.persistentLocalCache({ tabManager: fsM.persistentMultipleTabManager() }),
    });
  } catch {
    db = fsM.getFirestore(app);
  }
  F = { auth, db, storage: stM.getStorage(app), a: authM, f: fsM, s: stM, app: appM };
  authM.getRedirectResult(auth).catch(() => {});
  authM.onAuthStateChanged(auth, (u) => { uid = u ? u.uid : null; onUser(u); });
}

// Popup only. The redirect flow sends the user to workout-b5dfd.firebaseapp.com and back;
// browsers that partition third-party storage (Safari, newer Chrome) lose the result on the
// way back to github.io, which shows as a white screen and a return with no sign-in.
export async function signInGoogle() {
  const { a, auth } = F;
  const provider = new a.GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  await a.signInWithPopup(auth, provider);
}
// Trainees get a username from their coach; behind the scenes it is an address on a private domain.
export const TRAINEE_DOMAIN = "trainee.protrack.app";
export const loginId = (name) => {
  const v = String(name || "").trim().toLowerCase();
  return v.includes("@") ? v : `${v}@${TRAINEE_DOMAIN}`;
};
export const usernameOf = (email) => String(email || "").endsWith("@" + TRAINEE_DOMAIN) ? email.split("@")[0] : "";
export const signInEmail = (name, pw) => F.a.signInWithEmailAndPassword(F.auth, loginId(name), pw);
export async function signUpEmail(email, pw, name) {
  const cred = await F.a.createUserWithEmailAndPassword(F.auth, email, pw);
  if (name) await F.a.updateProfile(cred.user, { displayName: name }).catch(() => {});
  return cred;
}
export const resetPassword = (email) => F.a.sendPasswordResetEmail(F.auth, email);
export const logout = () => (F ? F.a.signOut(F.auth) : Promise.resolve());

/* ---------- read ---------- */
export async function load() {
  const S = empty();
  if (!cloud) {
    try { const r = localStorage.getItem(LKEY); if (r) Object.assign(S, JSON.parse(r)); } catch { /* empty */ }
    return S;
  }
  const { f, db } = F;
  const m = await f.getDoc(f.doc(db, "users", uid));
  if (m.exists()) {
    const d = m.data();
    if (d.settings) S.settings = { ...S.settings, ...d.settings };
    S.guides = d.guides || {};
    S.overrides = d.overrides || {};
    S.custom = d.custom || [];
    S.tplPlans = d.tplPlans || [];
    S.tplMenus = d.tplMenus || [];
    S.chatTpl = d.chatTpl || [];
    S.plan = d.plan || null;
    S.profile = d.profile || null;
  }
  await loadWindow(S);
  return S;
}

/* ---------- read budget ----------
   Firestore's free plan allows 50,000 document reads a day for the whole project, and a query bills every
   document it returns. So a trainee loads only the last WIN_DAYS days, and on later opens only what is new
   since the last sync (the rest comes from Firestore's own on-device cache). Once a week, or when the cache is
   empty, the window is read in full again so deletions made on another device arrive.
   The first weight, photo and measurement are always kept (before/after and total change). */
export const WIN_DAYS = 90;
const DAY = 864e5;
async function loadWindow(S) {
  const { f, db } = F;
  const cutoff = new Date(Date.now() - WIN_DAYS * DAY).toISOString();
  const key = "pt_sync_" + uid;
  let sync = {};
  try { sync = JSON.parse(localStorage.getItem(key) || "{}"); } catch { /* none */ }
  const started = new Date().toISOString();
  const col = (c) => f.collection(db, "users", uid, c);
  const win = (c, since) => f.query(col(c), f.where("date", ">=", since), f.orderBy("date", "desc"), f.limit(500));
  let cached = null;
  if (sync.full && sync.win === WIN_DAYS && Date.now() - sync.full < 7 * DAY) {
    cached = await Promise.all(COLS.map(async (c) => {
      try { return (await f.getDocsFromCache(win(c, cutoff))).docs.map((x) => x.data()); } catch { return null; }
    }));
    if (cached.some((x) => x === null) || cached.every((x) => !x.length)) cached = null;
  }
  if (cached) {
    const since = new Date(Date.parse(sync.t) - 2 * DAY).toISOString();
    await Promise.all(COLS.map(async (c, i) => {
      const fresh = (await f.getDocs(win(c, since))).docs.map((x) => x.data());
      const m = new Map(cached[i].map((x) => [x.id ?? x.date, x]));
      fresh.forEach((x) => m.set(x.id ?? x.date, x));
      S[c] = [...m.values()].sort((a, b) => (a.date < b.date ? 1 : -1));
    }));
    sync.t = started;
  } else {
    await Promise.all(COLS.map(async (c) => { S[c] = (await f.getDocs(win(c, cutoff))).docs.map((x) => x.data()); }));
    sync = { t: started, full: Date.now(), win: WIN_DAYS };
  }
  await Promise.all(["weights", "photos", "measures"].map(async (c) => {
    const first = (await f.getDocs(f.query(col(c), f.orderBy("date", "asc"), f.limit(1))).catch(() => null))?.docs[0]?.data();
    if (first && !S[c].some((x) => (x.id ?? x.date) === (first.id ?? first.date))) S[c].push(first);
  }));
  try { localStorage.setItem(key, JSON.stringify(sync)); } catch { /* private mode */ }
  S.windowed = true;
}

// Reads everything older than the window (the "show all history" button).
export async function loadOlder(S) {
  const { f, db } = F;
  const cutoff = new Date(Date.now() - WIN_DAYS * DAY).toISOString();
  await Promise.all(COLS.map(async (c) => {
    const q = f.query(f.collection(db, "users", uid, c), f.where("date", "<", cutoff), f.orderBy("date", "desc"), f.limit(500));
    const older = (await f.getDocs(q)).docs.map((x) => x.data());
    const have = new Set(S[c].map((x) => x.id ?? x.date));
    S[c] = [...S[c], ...older.filter((x) => !have.has(x.id ?? x.date))].sort((a, b) => (a.date < b.date ? 1 : -1));
  }));
  S.windowed = false;
  return S;
}

/* ---------- write ---------- */
// main.js plugs in here (notifications): put = a record was saved, sent = the coach sent something to a trainee
export const hooks = { put: null, sent: null };
export function put(col, rec) {
  try { hooks.put?.(col, rec); } catch { /* never block a save */ }
  if (!cloud) return saveLocal();
  const { f, db } = F;
  fire(f.setDoc(f.doc(db, "users", uid, col, rec.id), clean(rec)));
}

export function meta() {
  if (!cloud) return saveLocal();
  const { f, db } = F;
  const S = getS();
  fire(f.setDoc(f.doc(db, "users", uid), clean({
    settings: S.settings, guides: S.guides, overrides: S.overrides, custom: S.custom,
    tplPlans: S.tplPlans || [], tplMenus: S.tplMenus || [], chatTpl: S.chatTpl || [],
    plan: S.plan || null, profile: S.profile || null,
    updated_at: new Date().toISOString(),
  }), { merge: true }));
}

// Steps read from the phone: one small document, daily numbers only. The linked coach may read it (firestore.rules).
export function stepsSave(data) {
  if (!cloud) return;
  const { f, db } = F;
  fire(f.setDoc(f.doc(db, "users", uid, "health", "steps"), clean(data)));
}
export function stepsDelete() {
  if (!cloud) return;
  const { f, db } = F;
  fire(f.deleteDoc(f.doc(db, "users", uid, "health", "steps")));
}

export async function addPhoto(dataUrl, id, extra = {}) {
  if (!dataUrl.startsWith("data:image/jpeg;base64,") || dataUrl.length > 750000) throw new Error("invalid-photo");
  const rec = { id, date: new Date().toISOString(), src: dataUrl, ...extra };
  if (!cloud) {
    const state = getS();
    localStorage.setItem(LKEY, JSON.stringify({...state, photos:[rec,...(state.photos||[])]}));
    return rec;
  }
  const { f, db, auth } = F;
  if (!uid || auth.currentUser?.uid !== uid) throw new Error("signed-out");
  // Same private document and permissions as existing photo metadata.
  await f.setDoc(f.doc(db, "users", uid, "photos", id), rec);
  return rec;
}

export function delPhoto(p) {
  if (!cloud) return saveLocal();
  const { f, s, db, storage } = F;
  if (p.path) fire(s.deleteObject(s.ref(storage, p.path)));
  fire(f.deleteDoc(f.doc(db, "users", uid, "photos", p.id)));
}

export async function wipe() {
  if (!cloud) return saveLocal();
  const { f, s, db, storage } = F;
  for (const c of COLS) {
    const snap = await f.getDocs(f.collection(db, "users", uid, c));
    const docs = snap.docs;
    for (let i = 0; i < docs.length; i += 400) {
      const b = f.writeBatch(db);
      docs.slice(i, i + 400).forEach((d) => {
        if (c === "photos" && d.data().path) s.deleteObject(s.ref(storage, d.data().path)).catch(() => {});
        b.delete(d.ref);
      });
      await b.commit();
    }
  }
  await f.deleteDoc(f.doc(db, "users", uid, "coach", "face")).catch(() => {});
  meta();
}

/* ---------- coach mode: trainees (cloud only) ---------- */
const emailKey = (e) => String(e || "").trim().toLowerCase();

export async function roleOf() {
  if (!cloud) return "athlete";
  const { f, db } = F;
  const m = await f.getDoc(f.doc(db, "users", uid));
  return m.exists() && m.data().role === "coach" ? "coach" : "athlete";
}

export async function setRole(role) {
  if (!cloud) return;
  const { f, db } = F;
  await f.setDoc(f.doc(db, "users", uid), { role }, { merge: true });
}

export async function listTrainees() {
  if (DEMO) return demo.list();
  if (!cloud) return [];
  const { f, db } = F;
  const snap = await f.getDocs(f.collection(db, "users", uid, "trainees"));
  return snap.docs.map((d) => d.data());
}

export async function addTrainee({ email, name, phone }) {
  if (!cloud) throw new Error("cloud-required");
  const { f, db, auth } = F;
  const k = emailKey(email);
  const created = new Date().toISOString();
  await f.setDoc(f.doc(db, "invites", k), {
    email: k, coachUid: uid, coachName: auth.currentUser?.displayName || "", coachEmail: (auth.currentUser?.email || "").toLowerCase(), created,
  });
  const rec = { email: k, name: name || k, phone: phone || "", created };
  await f.setDoc(f.doc(db, "users", uid, "trainees", k), rec);
  return rec;
}

// Coach side: create a trainee account with a username and password the coach chooses.
// A second Firebase app instance creates the account so the coach stays signed in.
export async function issueTrainee({ username, password, name, phone }) {
  if (!cloud) throw new Error("cloud-required");
  const { f, db, a, app: appM, auth } = F;
  const k = loginId(username);
  const created = new Date().toISOString();
  await f.setDoc(f.doc(db, "invites", k), {
    email: k, coachUid: uid, coachName: auth.currentUser?.displayName || "", coachEmail: (auth.currentUser?.email || "").toLowerCase(), created,
  });
  const sec = appM.initializeApp(firebaseConfig, "issuer-" + Date.now());
  let traineeUid = "";
  try {
    const sAuth = a.getAuth(sec);
    const cred = await a.createUserWithEmailAndPassword(sAuth, k, password);
    traineeUid = cred.user.uid;
    if (name) await a.updateProfile(cred.user, { displayName: name }).catch(() => {});
    const sDb = f.getFirestore(sec);
    await f.setDoc(f.doc(sDb, "links", traineeUid), { coachUid: uid, traineeUid });
    await f.updateDoc(f.doc(sDb, "invites", k), { traineeUid });
    await a.signOut(sAuth);
  } catch (e) {
    if (!traineeUid) await f.deleteDoc(f.doc(db, "invites", k)).catch(() => {});
    throw e;
  } finally {
    appM.deleteApp(sec).catch(() => {});
  }
  const rec = { email: k, username: usernameOf(k), name: name || username, phone: phone || "", traineeUid, created };
  await f.setDoc(f.doc(db, "users", uid, "trainees", k), rec);
  return rec;
}

export async function traineeInfo(email) {
  if (DEMO) return demo.info(email);
  if (!cloud) return null;
  const { f, db } = F;
  const s = await f.getDoc(f.doc(db, "invites", emailKey(email)));
  return s.exists() ? s.data() : null;
}

export async function removeTrainee(email) {
  if (DEMO) { const b = demoBuild(); b.list.splice(b.list.findIndex((x) => x.email === email), 1); return; }
  if (!cloud) return;
  const { f, db } = F;
  const k = emailKey(email);
  const inv = await traineeInfo(k);
  if (inv?.traineeUid) {
    const link = f.doc(db, "links", inv.traineeUid);
    if ((await f.getDoc(link)).exists()) await f.deleteDoc(link);
  }
  await f.deleteDoc(f.doc(db, "invites", k));
  await f.deleteDoc(f.doc(db, "users", uid, "trainees", k));
}

// light: for the coach's lists. Latest items only, no photos or measurements (a trainee's page loads those in full).
export async function loadTraineeData(traineeUid, light = false) {
  if (isDemoUid(traineeUid)) return demo.data(traineeUid);
  const { f, db } = F;
  const L = light ? { workouts: 30, weights: 10, meals: 0, messages: 30, runs: 8, measures: 0, photos: 0 } : { workouts: 30, weights: 30, meals: 60, messages: 50, runs: 20, measures: 20, photos: 24 };
  const meal0 = new Date(Date.now() - 35 * DAY).toISOString();
  const get = async (c, n) => {
    if (!n && light) return [];
    const q = c === "meals" && light
      ? f.query(f.collection(db, "users", traineeUid, c), f.where("date", ">=", meal0), f.orderBy("date", "desc"), f.limit(40))
      : f.query(f.collection(db, "users", traineeUid, c), f.orderBy("date", "desc"), f.limit(n));
    return (await f.getDocs(q)).docs.map((x) => x.data());
  };
  const doc = async (name) => { const d = await f.getDoc(f.doc(db, "users", traineeUid, "coach", name)).catch(() => null); return d?.exists() ? d.data() : null; };
  const [workouts, weights, meals, plan, menu, messages, runs, measures, chat, photos, steps] = await Promise.all([
    get("workouts", L.workouts), get("weights", L.weights), get("meals", light ? 1 : L.meals).catch(() => []), doc("plan"), doc("menu"),
    get("messages", L.messages).catch(() => []), get("runs", L.runs).catch(() => []), get("measures", L.measures).catch(() => []), doc("chat"),
    get("photos", L.photos).catch(() => []),
    light ? null : f.getDoc(f.doc(db, "users", traineeUid, "health", "steps")).then((d) => (d.exists() ? d.data() : null)).catch(() => null)]);
  return { workouts, weights, meals, plan, menu, messages, runs, measures, chat, photos, steps };
}

// Result cards: the first and the latest weight (2 reads) and, when asked, the first and latest photo (2 reads).
export async function loadResult(traineeUid, withPhotos = false) {
  if (isDemoUid(traineeUid)) {
    const d = await demo.data(traineeUid);
    const ws = (d.weights || []).slice().sort((a, b) => (a.date < b.date ? -1 : 1));
    const ps = (d.photos || []).filter((p) => p.src).sort((a, b) => (a.date < b.date ? -1 : 1));
    return { w0: ws[0] || null, w1: ws.length > 1 ? ws[ws.length - 1] : null, p0: withPhotos ? ps[0] || null : null, p1: withPhotos && ps.length > 1 ? ps[ps.length - 1] : null };
  }
  const { f, db } = F;
  const one = async (c, dir) => (await f.getDocs(f.query(f.collection(db, "users", traineeUid, c), f.orderBy("date", dir), f.limit(1)))).docs.map((x) => x.data())[0] || null;
  const [w0, w1] = await Promise.all([one("weights", "asc"), one("weights", "desc")]);
  const out = { w0, w1: w1 && w0 && w1.date !== w0.date ? w1 : null, p0: null, p1: null };
  if (withPhotos) {
    const [p0, p1] = await Promise.all([one("photos", "asc").catch(() => null), one("photos", "desc").catch(() => null)]);
    out.p0 = p0; out.p1 = p1 && p0 && p1.date !== p0.date ? p1 : null;
  }
  return out;
}

// Coach CRM: the coach's own record of a trainee (notes, goal, payment) lives under the coach.
export async function updateTrainee(email, patch) {
  if (DEMO) { const t = demoBuild().list.find((x) => x.email === email); if (t) Object.assign(t, patch); return; }
  if (!cloud) return;
  const { f, db } = F;
  await f.setDoc(f.doc(db, "users", uid, "trainees", emailKey(email)), clean(patch), { merge: true });
}

// What the coach sends to the trainee: users/{trainee}/coach/plan and users/{trainee}/coach/menu.
export async function sendToTrainee(traineeUid, name, data) {
  if (isDemoUid(traineeUid)) { demoBuild().data[traineeUid][name] = data; return; }
  const { f, db } = F;
  await f.setDoc(f.doc(db, "users", traineeUid, "coach", name), clean({ ...data, updated: new Date().toISOString(), coachUid: uid }));
  try { hooks.sent?.(traineeUid, name); } catch { /* the notice is a bonus */ }
}

// Trainee side: read what the coach sent.
export async function loadFromCoach() {
  if (!cloud) return { plan: null, menu: null, chat: null };
  const { f, db } = F;
  const doc = async (name) => { const d = await f.getDoc(f.doc(db, "users", uid, "coach", name)).catch(() => null); return d?.exists() ? d.data() : null; };
  const [plan, menu, chat, checkin, recipes, brand, account, face] = await Promise.all([doc("plan"), doc("menu"), doc("chat"), doc("checkin"), doc("recipes"), doc("brand"), doc("account"), doc("face")]);
  return { plan, menu, chat, checkin, recipes, brand, account, face };
}

// The trainee's profile photo: users/{trainee}/coach/face. Both the trainee and the linked coach may write it; the last one wins.
export async function loadFace(traineeUid) {
  if (!cloud || isDemoUid(traineeUid)) return null;
  const { f, db } = F;
  const d = await f.getDoc(f.doc(db, "users", traineeUid, "coach", "face"));
  return d.exists() ? d.data() : null;
}
export async function saveFace(traineeUid, src) {
  if (!cloud || isDemoUid(traineeUid)) return;
  const { f, db } = F;
  await f.setDoc(f.doc(db, "users", traineeUid || uid, "coach", "face"), { src, updated: new Date().toISOString() });
}

// Trainee side: the state of the link to a coach. `pending` is an invite for this email that the trainee has not
// answered yet (nothing is linked until they accept, see acceptInvite). `linked` is the coach they are connected to.
export async function coachState() {
  if (!cloud) return null;
  const { f, db, auth } = F;
  const k = emailKey(auth.currentUser?.email);
  if (!k) return null;
  const [inv, link] = await Promise.all([f.getDoc(f.doc(db, "invites", k)), f.getDoc(f.doc(db, "links", uid))]);
  const d = inv.exists() ? inv.data() : null;
  const who = d ? { coachName: d.coachName || "", coachEmail: d.coachEmail || "" } : null;
  if (link.exists()) {
    if (d && d.traineeUid !== uid) await f.updateDoc(f.doc(db, "invites", k), { traineeUid: uid }).catch(() => {});
    return { pending: null, linked: who || { coachName: "", coachEmail: "" } };
  }
  return { pending: who, linked: null };
}

// The trainee ends the connection: the coach stops seeing their data. What the coach already sent stays.
export async function leaveCoach() {
  const { f, db, auth } = F;
  await f.deleteDoc(f.doc(db, "links", uid));
  await f.deleteDoc(f.doc(db, "invites", emailKey(auth.currentUser?.email))).catch(() => {});
}

export async function acceptInvite() {
  const { f, db, auth } = F;
  const k = emailKey(auth.currentUser?.email);
  const inv = await f.getDoc(f.doc(db, "invites", k));
  if (!inv.exists()) throw new Error("no-invite");
  const d = inv.data();
  await f.setDoc(f.doc(db, "links", uid), { coachUid: d.coachUid, traineeUid: uid });
  if (d.traineeUid !== uid) await f.updateDoc(f.doc(db, "invites", k), { traineeUid: uid }).catch(() => {});
  return d.coachName || "המאמן שלך";
}

export async function declineInvite() {
  const { f, db, auth } = F;
  await f.deleteDoc(f.doc(db, "invites", emailKey(auth.currentUser?.email)));
}

// Sign-in token for the push/food worker.
export async function idToken() {
  try { return (await F?.auth?.currentUser?.getIdToken()) || ""; } catch { return ""; }
}

// The signed-in user changes their own password (needs the current one).
export async function changePassword(current, next) {
  if (!cloud) return;
  const { a, auth } = F;
  const u = auth.currentUser;
  await a.reauthenticateWithCredential(u, a.EmailAuthProvider.credential(u.email, current));
  await a.updatePassword(u, next);
}

/* ---------- documents to sign (stored in Firestore in chunks, no Cloud Storage needed) ---------- */
const CH = 600000; // characters of base64 per Firestore document (under the 1 MiB limit)
const LD = () => { try { return JSON.parse(localStorage.getItem("pt_docs_local") || "{}"); } catch { return {}; } };
const LDsave = (o) => { try { localStorage.setItem("pt_docs_local", JSON.stringify(o)); } catch (e) { console.error(e); } };
const fileToDataUrl = (file) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); r.readAsDataURL(file); });
const split = (s) => { const out = []; for (let i = 0; i < s.length; i += CH) out.push(s.slice(i, i + CH)); return out; };

// Coach: the library of documents the coach uploaded.
export async function docList() {
  if (!cloud) return Object.values(LD().lib || {}).map((x) => x.meta).sort((a, b) => (a.date < b.date ? 1 : -1));
  const { f, db } = F;
  const s = await f.getDocs(f.collection(db, "users", uid, "docs"));
  return s.docs.map((d) => d.data()).sort((a, b) => (a.date < b.date ? 1 : -1));
}
export async function docUpload(file) {
  const data = await fileToDataUrl(file), parts = split(data), id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const meta = { id, name: file.name.replace(/\.[^.]+$/, ""), type: file.type || "application/pdf", size: file.size, chunks: parts.length, date: new Date().toISOString() };
  if (!cloud) { const o = LD(); o.lib = o.lib || {}; o.lib[id] = { meta, data }; LDsave(o); return meta; }
  const { f, db } = F;
  for (let i = 0; i < parts.length; i++) await f.setDoc(f.doc(db, "users", uid, "docchunks", `${id}_${i}`), { data: parts[i] });
  await f.setDoc(f.doc(db, "users", uid, "docs", id), meta);
  return meta;
}
export async function docRename(id, name) {
  if (!cloud) { const o = LD(); if (o.lib?.[id]) { o.lib[id].meta.name = name; LDsave(o); } return; }
  const { f, db } = F;
  await f.setDoc(f.doc(db, "users", uid, "docs", id), { name }, { merge: true });
}
export async function docDelete(meta) {
  if (!cloud) { const o = LD(); delete o.lib?.[meta.id]; LDsave(o); return; }
  const { f, db } = F;
  await f.deleteDoc(f.doc(db, "users", uid, "docs", meta.id));
  for (let i = 0; i < meta.chunks; i++) await f.deleteDoc(f.doc(db, "users", uid, "docchunks", `${meta.id}_${i}`)).catch(() => {});
}
// The file itself. owner "lib": the coach's library copy; otherwise the trainee's copy (traineeUid, or "me" for the trainee).
export async function docData(meta, owner = "lib") {
  if (!cloud) { const o = LD(); return owner === "lib" ? o.lib?.[meta.id]?.data : (o.sent?.[meta.id]?.data || o.lib?.[meta.id]?.data); }
  const { f, db } = F, who = owner === "me" ? uid : owner;
  const parts = await Promise.all([...Array(meta.chunks)].map((_, i) => owner === "lib"
    ? f.getDoc(f.doc(db, "users", uid, "docchunks", `${meta.id}_${i}`))
    : f.getDoc(f.doc(db, "users", who, "coach", `docc_${meta.id}_${i}`))));
  return parts.map((p) => p.data()?.data || "").join("");
}
// Coach: send a library document to a trainee (a copy under users/{trainee}/coach, plus the list in coach/docs).
export async function docSend(traineeUid, meta, list) {
  if (isDemoUid(traineeUid)) return;
  const rec = { id: meta.id, name: meta.name, type: meta.type, size: meta.size, chunks: meta.chunks, sentAt: new Date().toISOString() };
  const next = [...(list || []).filter((x) => x.id !== meta.id), rec];
  if (!cloud) { const o = LD(); o.sent = o.sent || {}; o.sent[meta.id] = { data: o.lib?.[meta.id]?.data }; o.sentList = next; LDsave(o); return next; }
  const { f, db } = F, data = await docData(meta, "lib"), parts = split(data);
  for (let i = 0; i < parts.length; i++) await f.setDoc(f.doc(db, "users", traineeUid, "coach", `docc_${meta.id}_${i}`), { data: parts[i] });
  await f.setDoc(f.doc(db, "users", traineeUid, "coach", "docs"), { list: next, updated: new Date().toISOString(), coachUid: uid });
  return next;
}
// Coach: what was sent to a trainee and what they signed.
export async function docsOfTrainee(traineeUid) {
  if (isDemoUid(traineeUid)) return { list: [], signs: [] };
  if (!cloud) { const o = LD(); return { list: o.sentList || [], signs: Object.values(o.signs || {}) }; }
  const { f, db } = F;
  const [d, s] = await Promise.all([f.getDoc(f.doc(db, "users", traineeUid, "coach", "docs")).catch(() => null), f.getDocs(f.collection(db, "users", traineeUid, "signs")).catch(() => null)]);
  return { list: d?.exists() ? d.data().list || [] : [], signs: s ? s.docs.map((x) => x.data()) : [] };
}
// Trainee: my documents and my signatures.
export async function myDocs() {
  if (!cloud) { const o = LD(); return { list: o.sentList || [], signs: Object.values(o.signs || {}) }; }
  return docsOfTrainee(uid);
}
export async function signDoc(rec) {
  if (!cloud) { const o = LD(); o.signs = o.signs || {}; o.signs[rec.id] = rec; LDsave(o); return; }
  const { f, db } = F;
  await f.setDoc(f.doc(db, "users", uid, "signs", rec.id), clean(rec));
}

/* ---------- live chat ----------
   trainee messages:  users/{t}/messages/{id}          (trainee writes)
   coach messages:    users/{t}/coach/chat {msgs:[]}    (coach writes; trainee may update reactions)
   coach state:       users/{t}/coach/cstate            (coach: readAt, typingAt, seenAt, reacts, reqs, avail)
   trainee state:     users/{t}/tstate/s                (trainee: readAt, typingAt, seenAt, reacts)
   media:             users/{t}/media/{id}_{i} (trainee) · users/{t}/coach/m_{id}_{i} (coach) */
const LC = () => { try { return JSON.parse(localStorage.getItem("pt_chat_local") || "{}"); } catch { return {}; } };
const LCsave = (o) => { try { localStorage.setItem("pt_chat_local", JSON.stringify(o)); } catch (e) { console.error(e); } };
const localChat = () => { const o = LC(); return { tm: o.tm || [], cm: o.cm || [], cst: o.cst || {}, tst: o.tst || {} }; };
export const myUid = () => uid;
export function chatListen(traineeUid, cb) {
  if (isDemoUid(traineeUid)) return demo.listen(traineeUid, cb);
  if (!cloud) { let last = ""; const tick = () => { const s = JSON.stringify(localChat()); if (s !== last) { last = s; cb(JSON.parse(s)); } }; tick(); const h = setInterval(tick, 700); return () => clearInterval(h); }
  const { f, db } = F, t = traineeUid || uid, st = { tm: [], cm: [], cst: {}, tst: {} }, push = () => cb({ ...st });
  const un = [
    f.onSnapshot(f.query(f.collection(db, "users", t, "messages"), f.orderBy("date", "desc"), f.limit(150)), (s) => { st.tm = s.docs.map((d) => d.data()); push(); }, (e) => console.error(e)),
    f.onSnapshot(f.doc(db, "users", t, "coach", "chat"), (d) => { st.cm = d.exists() ? d.data().msgs || [] : []; push(); }, (e) => console.error(e)),
    f.onSnapshot(f.doc(db, "users", t, "coach", "cstate"), (d) => { st.cst = d.exists() ? d.data() : {}; push(); }, (e) => console.error(e)),
    f.onSnapshot(f.doc(db, "users", t, "tstate", "s"), (d) => { st.tst = d.exists() ? d.data() : {}; push(); }, (e) => console.error(e)),
  ];
  return () => un.forEach((u) => u());
}
export async function chatSendT(rec) {
  if (!cloud) { const o = LC(); o.tm = [rec, ...(o.tm || []).filter((x) => x.id !== rec.id)]; LCsave(o); return; }
  const { f, db } = F;
  await f.setDoc(f.doc(db, "users", uid, "messages", rec.id), clean(rec));
}
export async function chatSetC(traineeUid, msgs) {
  if (isDemoUid(traineeUid)) return demo.setC(traineeUid, msgs);
  if (!cloud) { const o = LC(); o.cm = msgs; LCsave(o); return; }
  const { f, db } = F;
  await f.setDoc(f.doc(db, "users", traineeUid, "coach", "chat"), clean({ msgs, updated: new Date().toISOString(), coachUid: uid }));
}
// side "c": coach state (coach writes); side "t": trainee state (trainee writes).
export async function chatState(traineeUid, side, patch) {
  if (isDemoUid(traineeUid)) return demo.state(traineeUid, side, patch);
  if (!cloud) { const o = LC(); const k = side === "c" ? "cst" : "tst"; o[k] = { ...(o[k] || {}), ...patch }; LCsave(o); return; }
  const { f, db } = F, t = traineeUid || uid;
  const ref = side === "c" ? f.doc(db, "users", t, "coach", "cstate") : f.doc(db, "users", t, "tstate", "s");
  await f.setDoc(ref, clean(patch), { merge: true });
}
export async function mediaPut(traineeUid, side, dataUrl) {
  if (isDemoUid(traineeUid)) { const id = "dm" + Date.now(); (DM.media = DM.media || {})[id] = dataUrl; return { id, chunks: 1 }; }
  const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6), parts = split(dataUrl);
  if (!cloud) { const o = LC(); o.media = o.media || {}; o.media[id] = dataUrl; LCsave(o); return { id, chunks: parts.length }; }
  const { f, db } = F, t = traineeUid || uid;
  for (let i = 0; i < parts.length; i++) {
    const ref = side === "c" ? f.doc(db, "users", t, "coach", `m_${id}_${i}`) : f.doc(db, "users", t, "media", `${id}_${i}`);
    await f.setDoc(ref, { data: parts[i] });
  }
  return { id, chunks: parts.length };
}
export async function mediaGet(traineeUid, side, m) {
  if (isDemoUid(traineeUid)) return DM.media?.[m.id] || "";
  if (!cloud) return LC().media?.[m.id] || "";
  const { f, db } = F, t = traineeUid || uid;
  const ps = await Promise.all([...Array(m.chunks)].map((_, i) => f.getDoc(side === "c" ? f.doc(db, "users", t, "coach", `m_${m.id}_${i}`) : f.doc(db, "users", t, "media", `${m.id}_${i}`))));
  return ps.map((p) => p.data()?.data || "").join("");
}

/* ---------- demo mode (?demo=1 / ?demo=0): 25 sample trainees for the coach, kept only in this browser ---------- */
export const DEMO = (() => { try { const q = new URLSearchParams(location.search).get("demo"); if (q === "1") localStorage.setItem("pt_demo", "1"); if (q === "0") localStorage.removeItem("pt_demo"); return localStorage.getItem("pt_demo") === "1"; } catch { return false; } })();
const DM = { built: null, chat: {}, cst: {}, subs: {} };
function demoBuild() {
  if (DM.built) return DM.built;
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, pick = (a) => a[Math.floor(rnd() * a.length)];
  const D = (n) => new Date(Date.now() - n * 864e5).toISOString(), ISO = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
  const NM = ["מיכל צדרבוים","נועה בר","אורי לוי","דנה כהן","יואב פרץ","שירה כץ","עומר דהן","רוני מזרחי","גל אדרי","מאיה אוחיון","איתי שפירא","הילה ביטון","תומר אזולאי","ליאור גבאי","עדי מלכה","נטע פרידמן","אלון רוזן","שני חדד","יובל עמר","קרן אברהם","רועי סויסה","טל שגיא","ענבל דוד","אביב נחום","ליה גולן"];
  const MSG = ["סיימתי את אימון ב׳ 💪","אפשר להחליף את הלאנג׳ים?","כאב לי הברך היום","תודה!","מה לאכול לפני אימון?","ירדתי עוד חצי קילו 🎉","לא אספיק להתאמן מחר"];
  const plan = (n) => ({ cycle: ["a", "b"], label: "עליון / תחתון", validUntil: ISO(Math.round(rnd() * 40) - 5), updated: D(10), workouts: {
    a: { key: "a", letter: "א", name: "פלג גוף עליון", days: [0, 3], exercises: [{ name: "לחיצת חזה בשכיבה עם מוט", muscles: "חזה", sets: 4, reps: 8, repsLabel: "6-8", weight: 30 + n % 20, rest: 120 }, { name: "חתירה עם תמיכה בחזה", muscles: "גב", sets: 3, reps: 10, repsLabel: "8-10", weight: 25, rest: 90 }] },
    b: { key: "b", letter: "ב", name: "פלג גוף תחתון", days: [1, 4], exercises: [{ name: "סקוואט עם מוט", muscles: "רגליים", sets: 4, reps: 8, repsLabel: "6-8", weight: 40 + n % 25, rest: 120 }, { name: "לאנג׳ים עם משקולות", muscles: "רגליים", sets: 3, reps: 10, repsLabel: "10", weight: 12, rest: 90 }] } } });
  const list = [], data = {};
  NM.forEach((name, i) => {
    const u = "demo_" + i, email = `demo${i}@${TRAINEE_DOMAIN}`, amount = pick([450, 500, 550, 600, 650]), late = rnd() < 0.25, active = rnd() > 0.1;
    list.push({ email, username: "demo" + i, name, phone: "050-000" + String(1000 + i).slice(1), traineeUid: u, created: D(20 + Math.round(rnd() * 200)),
      goalKey: pick(["loss", "loss", "mass", "fit"]), goal: pick(["ירידה במשקל", "חיטוב", "עלייה במסה"]), demo: true,
      payment: { amount, paidUntil: ISO(late ? -Math.round(rnd() * 12) - 1 : Math.round(rnd() * 25) + 1) }, payments: late ? [] : [{ date: D(Math.round(rnd() * 20)), amount }] });
    const gap = active ? Math.round(rnd() * 3) : 6 + Math.round(rnd() * 5), nW = active ? 6 + Math.round(rnd() * 8) : 2;
    const workouts = [...Array(nW)].map((_, k) => ({ id: u + "w" + k, program_key: k % 2 ? "a" : "b", program_name: k % 2 ? "אימון א · פלג גוף עליון" : "אימון ב · פלג גוף תחתון", date: D(gap + k * 2 + rnd()), duration_minutes: 38 + Math.round(rnd() * 25), rpe: 3 + Math.round(rnd() * 2) }));
    const start = 58 + Math.round(rnd() * 30), drop = rnd() * 3 - 0.4;
    const weights = [0, 7, 14, 21, 30, 45].map((d, k) => ({ id: u + "k" + k, kg: Math.round((start - drop * (1 - d / 45)) * 10) / 10, date: D(d + 0.3) }));
    const logDays = Math.round(rnd() * 7);
    const meals = [...Array(7)].map((_, n) => { const id = new Date(Date.now() - n * 864e5 - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
      return { id, date: D(n), checked: [], log: n < logDays ? [{ id: id + "b", type: "b", time: D(n + 0.6), items: [{ name: "יוגורט טבעי", g: 200, kcal: 122 }, { name: "גרנולה", g: 40, kcal: 188 }] }, { id: id + "l", type: "l", time: D(n + 0.3), items: [{ name: "חזה עוף צלוי", g: 160, kcal: 264 }, { name: "אורז מלא מבושל", g: 150, kcal: 167 }] }] : [] }; });
    const hasMsg = rnd() < 0.45, messages = hasMsg ? [{ id: u + "m1", date: D(rnd() * 0.9), text: pick(MSG), from: "trainee" }] : [];
    const chat = { msgs: [{ id: u + "c1", date: D(2 + rnd() * 3), text: pick(["שבוע מעולה, תמשיך ככה", "איך הרגיש האימון?", "עדכנתי לך את התוכנית"]) }] };
    data[u] = { workouts, weights, meals, plan: rnd() < 0.9 ? plan(i) : null, menu: { kcal: pick([1500, 1650, 1800, 2100, 2400]), protein: pick([100, 120, 140, 160]) }, messages, runs: [], measures: [], chat };
    DM.chat[u] = { tm: messages, cm: chat.msgs, cst: { readAt: hasMsg && rnd() < 0.4 ? new Date().toISOString() : D(3) }, tst: {} };
  });
  return (DM.built = { list, data });
}
const isDemoUid = (t) => DEMO && String(t || "").startsWith("demo_");
export const demo = {
  on: () => DEMO,
  list: async () => demoBuild().list,
  info: async (email) => { const t = demoBuild().list.find((x) => x.email === email); return t ? { traineeUid: t.traineeUid } : null; },
  data: async (u) => JSON.parse(JSON.stringify(demoBuild().data[u] || {})),
  is: isDemoUid,
  listen(u, cb) { demoBuild(); const push = () => cb(JSON.parse(JSON.stringify(DM.chat[u] || { tm: [], cm: [], cst: {}, tst: {} }))); (DM.subs[u] = DM.subs[u] || new Set()).add(push); push(); return () => DM.subs[u].delete(push); },
  setC(u, msgs) { demoBuild(); DM.chat[u].cm = msgs; DM.subs[u]?.forEach((f) => f()); },
  state(u, side, patch) { demoBuild(); const k = side === "c" ? "cst" : "tst"; DM.chat[u][k] = { ...DM.chat[u][k], ...patch }; DM.subs[u]?.forEach((f) => f()); },
};
