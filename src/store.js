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
  const auth = authM.getAuth(app);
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
  await Promise.all(COLS.map(async (c) => {
    const q = f.query(f.collection(db, "users", uid, c), f.orderBy("date", "desc"), f.limit(500));
    S[c] = (await f.getDocs(q)).docs.map((x) => x.data());
  }));
  return S;
}

/* ---------- write ---------- */
export function put(col, rec) {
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

export async function addPhoto(blob, dataUrl, id) {
  const rec = { id, date: new Date().toISOString(), src: dataUrl };
  if (!cloud) return rec;
  const { s, storage } = F;
  const path = `users/${uid}/photos/${id}.jpg`;
  const r = s.ref(storage, path);
  await s.uploadBytes(r, blob, { contentType: "image/jpeg" });
  rec.src = await s.getDownloadURL(r);
  rec.path = path;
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
    email: k, coachUid: uid, coachName: auth.currentUser?.displayName || "", created,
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
    email: k, coachUid: uid, coachName: auth.currentUser?.displayName || "", created,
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
  if (!cloud) return null;
  const { f, db } = F;
  const s = await f.getDoc(f.doc(db, "invites", emailKey(email)));
  return s.exists() ? s.data() : null;
}

export async function removeTrainee(email) {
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

export async function loadTraineeData(traineeUid) {
  const { f, db } = F;
  const get = async (c, n) => (await f.getDocs(
    f.query(f.collection(db, "users", traineeUid, c), f.orderBy("date", "desc"), f.limit(n)))).docs.map((x) => x.data());
  const doc = async (name) => { const d = await f.getDoc(f.doc(db, "users", traineeUid, "coach", name)).catch(() => null); return d?.exists() ? d.data() : null; };
  const [workouts, weights, meals, plan, menu, messages, runs, measures, chat] = await Promise.all([
    get("workouts", 30), get("weights", 30), get("meals", 60).catch(() => []), doc("plan"), doc("menu"),
    get("messages", 50).catch(() => []), get("runs", 20).catch(() => []), get("measures", 20).catch(() => []), doc("chat")]);
  return { workouts, weights, meals, plan, menu, messages, runs, measures, chat };
}

// Coach CRM: the coach's own record of a trainee (notes, goal, payment) lives under the coach.
export async function updateTrainee(email, patch) {
  if (!cloud) return;
  const { f, db } = F;
  await f.setDoc(f.doc(db, "users", uid, "trainees", emailKey(email)), clean(patch), { merge: true });
}

// What the coach sends to the trainee: users/{trainee}/coach/plan and users/{trainee}/coach/menu.
export async function sendToTrainee(traineeUid, name, data) {
  const { f, db } = F;
  await f.setDoc(f.doc(db, "users", traineeUid, "coach", name), clean({ ...data, updated: new Date().toISOString(), coachUid: uid }));
}

// Trainee side: read what the coach sent.
export async function loadFromCoach() {
  if (!cloud) return { plan: null, menu: null, chat: null };
  const { f, db } = F;
  const doc = async (name) => { const d = await f.getDoc(f.doc(db, "users", uid, "coach", name)).catch(() => null); return d?.exists() ? d.data() : null; };
  const [plan, menu, chat] = await Promise.all([doc("plan"), doc("menu"), doc("chat")]);
  return { plan, menu, chat };
}

// Trainee side: if a coach invited this email, link the account to that coach.
export async function claimInvite() {
  if (!cloud) return null;
  const { f, db, auth } = F;
  const k = emailKey(auth.currentUser?.email);
  if (!k) return null;
  const inv = await f.getDoc(f.doc(db, "invites", k));
  if (!inv.exists()) return null;
  const d = inv.data();
  const link = f.doc(db, "links", uid);
  if (!(await f.getDoc(link)).exists()) {
    await f.setDoc(link, { coachUid: d.coachUid, traineeUid: uid });
  }
  if (d.traineeUid !== uid) await f.updateDoc(f.doc(db, "invites", k), { traineeUid: uid });
  return d.coachName || "המאמן שלך";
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
  if (!cloud) { const o = LC(); o.cm = msgs; LCsave(o); return; }
  const { f, db } = F;
  await f.setDoc(f.doc(db, "users", traineeUid, "coach", "chat"), clean({ msgs, updated: new Date().toISOString(), coachUid: uid }));
}
// side "c": coach state (coach writes); side "t": trainee state (trainee writes).
export async function chatState(traineeUid, side, patch) {
  if (!cloud) { const o = LC(); const k = side === "c" ? "cst" : "tst"; o[k] = { ...(o[k] || {}), ...patch }; LCsave(o); return; }
  const { f, db } = F, t = traineeUid || uid;
  const ref = side === "c" ? f.doc(db, "users", t, "coach", "cstate") : f.doc(db, "users", t, "tstate", "s");
  await f.setDoc(ref, clean(patch), { merge: true });
}
export async function mediaPut(traineeUid, side, dataUrl) {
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
  if (!cloud) return LC().media?.[m.id] || "";
  const { f, db } = F, t = traineeUid || uid;
  const ps = await Promise.all([...Array(m.chunks)].map((_, i) => f.getDoc(side === "c" ? f.doc(db, "users", t, "coach", `m_${m.id}_${i}`) : f.doc(db, "users", t, "media", `${m.id}_${i}`))));
  return ps.map((p) => p.data()?.data || "").join("");
}
