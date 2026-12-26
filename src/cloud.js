// Bundle as a classic script. Existing application functions live in the page's global scope.
import { initializeApp } from "firebase/app";
import {
  initializeAuth,
  inMemoryPersistence, browserLocalPersistence, setPersistence, onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  sendPasswordResetEmail,
  connectAuthEmulator,
} from "firebase/auth";
import {
  getFirestore,
  connectFirestoreEmulator,
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  addDoc,
  serverTimestamp,
  query,
  where,
} from "firebase/firestore/lite";
const el = (id) => document.getElementById(id);
const local = location.protocol === "file:";
const demo =
  ["127.0.0.1", "localhost"].includes(location.hostname) &&
  location.port === "5000";
let auth,
  db,
  user,
  admin = false,
  ownProfile,
  custom = [],
  sets = [],
  members = [],
  inbox = [],
  banned,
  roles,
  editing = null;
const box = document.createElement("label");
box.innerHTML = '<input type="checkbox" id="rememberCloud" style="width:18px;height:18px;min-height:0;margin:0 8px 0 0;vertical-align:middle">Keep me signed in on this personal device';
el("pass").after(box);
let activeUid;
async function init() {
  if (db) return;
  const cfg = demo
    ? { projectId: "demo-trainer", apiKey: "demo-key", appId: "demo" }
    : await fetch("/__/firebase/init.json")
        .then((r) => r.json())
        .catch(() => null);
  if (!cfg?.apiKey || !cfg.projectId)
    throw Error(
      "Cloud access requires Firebase Hosting. Choose Local account to run offline.",
    );
  const app = initializeApp(cfg);
  auth = initializeAuth(app, { persistence: [browserLocalPersistence, inMemoryPersistence] });
  db = getFirestore(app);
  onAuthStateChanged(auth, current => {
    if (activeUid && current?.uid !== activeUid) location.reload();
  });
  if (demo) {
    connectAuthEmulator(auth, "http://127.0.0.1:9099");
    connectFirestoreEmulator(db, "127.0.0.1", 8080);
  }
}
const ref = (c, id) => doc(db, c, id);
const read = async (c, id) => (await getDoc(ref(c, id))).data();
const list = async (c, filter) =>
  (
    await getDocs(filter ? query(collection(db, c), filter) : collection(db, c))
  ).docs.map((x) => ({ ...x.data(), id: x.id }));
const add = (c, data) => addDoc(collection(db, c), data);
const stamp = () => serverTimestamp();
const explanation = (e) =>
  ({
    "auth/invalid-credential": "Check your email and password.",
    "auth/invalid-login-credentials": "Check your email and password.",
    "auth/email-already-in-use":
      "Email already registered. Sign in or reset the password.",
    "permission-denied":
      "Access denied. Check your account status or the Firestore rules.",
    "auth/operation-not-allowed":
      "Enable Email/Password in Firebase Authentication.",
  })[e.code] || e.message;
function mode() {
  const offline = el("access").value === "local",
    panel = el("access").value === "admin";
  el("rememberCloud").checked = false;
  const label = offline ? "Username" : "Email";
  const input = el("user");
  input.type = offline ? "text" : "email";
  input.placeholder = label;
  input.maxLength = offline ? 30 : 254;
  input.setAttribute("aria-label", label);
  el("userLabel").textContent = label;
  el("forgot").hidden = offline;
  el("credentials").querySelector("[value=register]").hidden = panel;
  el("credentials").querySelector("[value=login]").textContent = panel
    ? "Admin sign in"
    : "Sign in";
  el("loginError").textContent = "";
  el("storage").textContent = offline
    ? "This account and its workouts stay in this browser."
    : panel
      ? "Only an account authorised by the project owner can open the dashboard."
      : "Workouts sync with Firebase. Project admins can see your email and logged sets. Camera video stays on your device.";
}
if (local || !navigator.onLine || (["127.0.0.1","localhost"].includes(location.hostname) && !demo)) el("access").value = "local";
el("access").onchange = mode;
mode();
el("forgot").onclick = async () => {
  const mail = el("user");
  if (!mail.reportValidity()) return;
  try {
    await init();
    await sendPasswordResetEmail(auth, mail.value.trim());
    el("loginError").textContent =
      "Check your email for a reset link if the account exists.";
  } catch (e) {
    el("loginError").textContent = explanation(e);
  }
};
async function enterCloud(kind, restore = false) {
  let panel = el("access").value === "admin";
  const controls = [...el("credentials").elements];
  controls.forEach((c) => (c.disabled = true));
  el("loginError").textContent = "Connecting…";
  try {
    await init();
    await auth.authStateReady();
    if (restore) {
      if (!auth.currentUser) return;
      user = auth.currentUser;
    } else {
      await setPersistence(auth, inMemoryPersistence);
      const login =
      kind === "register" && !panel
        ? createUserWithEmailAndPassword
        : signInWithEmailAndPassword;
    user = (await login(auth, el("user").value.trim(), el("pass").value)).user;
    }
    el("pass").value = "";
    if (await read("suspended", user.uid))
      throw Error("Cloud access suspended. Contact the project owner.");
    admin = !!(await read("admins", user.uid));
    // The saved destination never grants permissions. Firestore verifies each login.
    if (restore) panel = localStorage.getItem("vt:admin-destination") === user.uid;
    if (panel && !admin)
      throw Error(
        "This account has no administrator role. Choose Cloud account to train.",
      );
    await setDoc(ref("members", user.uid), {
      email: user.email,
      lastLogin: stamp(),
    });
    if (!restore) {
      localStorage.removeItem("vt:local-session");
      localStorage.removeItem("vt:admin-destination");
      if (el("rememberCloud").checked) {
        if (panel) localStorage.setItem("vt:admin-destination", user.uid);
        await setPersistence(auth, browserLocalPersistence);
      }
    }
    if (auth.currentUser?.uid !== user.uid) return location.reload();
    activeUid = user.uid;
    window.cloudSession = { request, extras };
    el("toAdmin").hidden = !admin;
    if (panel) await dashboardView();
    else await trainer();
    el("loginError").textContent = "";
  } catch (e) {
    window.cloudSession = null;
    user = null;
    admin = false;
    activeUid = null;
    if (auth && (!restore || e.code === "permission-denied" || e.message.includes("suspended") || e.message.includes("no administrator role")))
      await signOut(auth);
    el("loginError").textContent = explanation(e);
    el("auth").hidden = false;
    el("shell").hidden = el("consoleView").hidden = true;
  } finally {
    if (el("loginError").textContent === "Connecting…") el("loginError").textContent = "";
    controls.forEach((c) => (c.disabled = false));
  }
};
window.cloudLogin = kind => enterCloud(kind);
async function trainer() {
  const [p, moves, news] = await Promise.all([
    read("profiles", user.uid),
    list("exercises"),
    read("news", "current"),
  ]);
  const records = await list("sets", where("owner", "==", user.uid));
  custom = moves;
  ownProfile = {
    name: user.email,
    goals: p?.goals || [30, 3],
    settings: p?.settings || {},
    history: records
      .sort((a, b) => b.created.toMillis() - a.created.toMillis())
      .map((v) => [
        v.exercise,
        v.reps,
        v.seconds,
        v.day,
        v.day === dateKey(),
        v.id,
        v.hold,
        v.meta,
      ]),
  };
  render(ownProfile);
  show(0);
  el("consoleView").hidden = true;
  el("cloudTools").hidden = false;
  el("accountUID").textContent = "Firebase UID · " + user.uid;
  el("bulletin").hidden = !news;
  el("bulletin").textContent = news ? "Announcement · " + news.text : "";
}
async function request(path, d) {
  if (path === "logout") return forgetCloud();
  const id = user.uid,
    profileRef = ref("profiles", id);
  if (path === "profile" || path === "goals") {
    const patch =
      path === "goals"
        ? { goals: [d.reps, d.sets] }
        : { settings: JSON.parse(JSON.stringify(d.settings)) };
    await setDoc(profileRef, patch, { mergeFields: Object.keys(patch) });
    Object.assign(ownProfile, patch);
  } else if (path === "save") {
    const day = dateKey(),
      meta = JSON.parse(JSON.stringify(d.meta || {}));
    const data = {
      owner: id,
      exercise: d.exercise,
      reps: d.reps,
      seconds: d.seconds,
      day,
      hold: d.hold || 0,
      meta,
      created: stamp(),
    };
    if (!ownProfile.history.some((r) => r[5] === d.uid)) {
      await setDoc(ref("sets", d.uid), data);
      ownProfile.history.unshift([
        d.exercise,
        d.reps,
        d.seconds,
        day,
        true,
        d.uid,
        data.hold,
        meta,
      ]);
    }
  } else if (path === "effort") {
    await updateDoc(ref("sets", d.uid), { "meta.rir": d.rir });
    const item = ownProfile.history.find((r) => r[5] === d.uid);
    if (item) item[7].rir = d.rir;
  }
  ownProfile.history.forEach((r) => (r[4] = r[3] === dateKey()));
  return ownProfile;
}
function extras() {
  const box = el("coachExtras");
  box.replaceChildren();
  const visible = custom.filter(
    (x) =>
      ["Everything", "Manual"].includes(el("mode").value) &&
      el("muscle").selectedIndex === 0 &&
      el("equipment").selectedIndex === 0 &&
      x.name.toLowerCase().includes(el("search").value.trim().toLowerCase()),
  );
  box.hidden = !visible.length;
  if (visible.length) box.append(node("h3", "Custom exercises"));
  for (const x of visible)
    box.append(
      row(
        x.name,
        x.tip,
        action("Log set", () => {
          stopSession();
          openManual(null, x);
        }),
      ),
    );
}
el("syncCloud").onclick = trainer;
el("toTrainer").onclick = trainer;
el("sendFeedback").onclick = () => {
  el("feedbackStatus").textContent = "";
  el("feedbackBox").showModal();
};
el("closeFeedback").onclick = () => el("feedbackBox").close();
el("feedbackForm").onsubmit = async (e) => {
  e.preventDefault();
  const text = el("feedbackText").value.trim();
  if (!text) return;
  try {
    await add("feedback", {
      owner: user.uid,
      text,
      resolved: false,
      created: stamp(),
    });
    el("feedbackText").value = "";
    el("feedbackBox").close();
    note("Feedback sent");
  } catch (err) {
    el("feedbackStatus").textContent = explanation(err);
  }
};
function row(title, detail, ...buttons) {
  const r = node("div", "", "entry"),
    copy = node("div", ""),
    b = node("b", title);
  copy.append(b, node("p", detail));
  r.append(copy, ...buttons);
  return r;
}
async function dashboardView() {
  if (!admin) throw Error("Administrator access required.");
  const [m, s, blocked, a, f, news, x] = await Promise.all([
    list("members"),
    list("sets"),
    list("suspended"),
    list("admins"),
    list("feedback"),
    read("news", "current"),
    list("exercises"),
  ]);
  members = m;
  sets = s;
  roles = new Set(a.map((i) => i.id));
  banned = new Set(blocked.map((i) => i.id));
  inbox = f;
  custom = x;
  el("shell").hidden = el("auth").hidden = true;
  el("consoleView").hidden = false;
  el("newsText").value = news?.text || "";
  const recent = new Set(
    sets
      .filter((i) => Date.now() - i.created.toMillis() < 604800000)
      .map((i) => i.owner),
  );
  const sum = (items, k) => items.reduce((v, i) => v + i[k], 0);
  el("totals").replaceChildren(
    ...[
      ["Cloud members", m.length],
      ["Trained in 7 days", recent.size],
      ["Sets logged", s.length],
      ["Repetitions", sum(s, "reps")],
      ["Training minutes", Math.round(sum(s, "seconds") / 60)],
    ].map(([k, v]) => {
      const box = node("aside", "");
      box.append(node("small", k), node("strong", String(v)));
      return box;
    }),
  );
  const rollup = new Map();
  for (const i of s) {
    if (!rollup.has(i.exercise)) rollup.set(i.exercise, []);
    rollup.get(i.exercise).push(i);
  }
  el("usage").replaceChildren(
    ...[...rollup.entries()]
      .sort((a, b) => b[1].length - a[1].length)
      .map(([name, r]) =>
        row(
          name,
          r.length +
            " sets · " +
            sum(r, "reps") +
            " reps · " +
            sum(r, "seconds") +
            " sec",
        ),
      ),
  );
  if (!s.length)
    el("usage").textContent = "Activity will appear after the first saved set.";
  drawMembers();
  el("messages").replaceChildren(
    ...inbox
      .sort((a, b) => b.created.toMillis() - a.created.toMillis())
      .map((i) =>
        row(
          m.find((v) => v.id === i.owner)?.email || "Member",
          i.text,
          action(
            i.resolved ? "Reopen" : "Resolve",
            () =>
              change(() =>
                updateDoc(ref("feedback", i.id), { resolved: !i.resolved }),
              ),
            "ghost",
          ),
        ),
      ),
  );
  if (!f.length) el("messages").textContent = "No feedback yet.";
  el("moveList").replaceChildren(
    ...x.map((i) =>
      row(
        i.name,
        i.tip,
        action(
          "Edit",
          () => {
            editing = i.id;
            el("moveName").value = i.name;
            el("moveTip").value = i.tip;
            el("saveMove").textContent = "Save changes";
          },
          "ghost",
        ),
        action(
          "Remove",
          () => {
            if (confirm("Remove this custom exercise? Saved sets will stay."))
              change(() => deleteDoc(ref("exercises", i.id)));
          },
          "ghost",
        ),
      ),
    ),
  );
  el("adminMessage").textContent =
    "Signed in as " +
    user.email +
    " · Updated " +
    new Date().toLocaleTimeString();
}
function drawMembers() {
  const q = el("filterMembers").value.trim().toLowerCase();
  el("people").replaceChildren(
    ...members
      .filter((m) => m.email.toLowerCase().includes(q))
      .map((m) => {
        const locked = banned.has(m.id),
          isAdmin = roles.has(m.id);
        const btn = action(
          locked ? "Restore" : "Suspend",
          () => {
            if (
              !confirm(
                (locked ? "Restore" : "Suspend") +
                  " cloud access for " +
                  m.email +
                  "?",
              )
            )
              return;
            change(() =>
              locked
                ? deleteDoc(ref("suspended", m.id))
                : setDoc(ref("suspended", m.id), { at: stamp() }),
            );
          },
          "ghost",
        );
        btn.disabled = isAdmin;
        btn.hidden = isAdmin;
        return row(
          m.email,
          (isAdmin ? "Administrator" : locked ? "Suspended" : "Member") +
            " · " +
            sets.filter((i) => i.owner === m.id).length +
            " sets · Last login " +
            m.lastLogin.toDate().toLocaleDateString(),
          btn,
        );
      }),
  );
}
async function change(work) {
  try {
    await work();
    await dashboardView();
  } catch (e) {
    el("adminMessage").textContent = explanation(e);
    note(explanation(e));
  }
}
el("filterMembers").oninput = drawMembers;
async function forgetCloud() {
  localStorage.removeItem("vt:admin-destination");
  activeUid = null;
  await signOut(auth);
}
el("signOutAdmin").onclick = async () => {
  await forgetCloud();
  location.reload();
};
el("toAdmin").onclick = el("reloadAdmin").onclick = () =>
  change(async () => {});
el("editMove").onreset = () => {
  editing = null;
  el("saveMove").textContent = "Add exercise";
};
el("editMove").onsubmit = (e) => {
  e.preventDefault();
  const name = el("moveName").value.trim(),
    tip = el("moveTip").value.trim();
  if (
    !name ||
    !tip ||
    catalogue.some((x) => x.name.toLowerCase() === name.toLowerCase()) ||
    custom.some(
      (x) => x.id !== editing && x.name.toLowerCase() === name.toLowerCase(),
    )
  )
    return note("Enter instructions and a unique name.");
  change(async () => {
    if (editing) await updateDoc(ref("exercises", editing), { name, tip });
    else await add("exercises", { name, tip });
    el("editMove").reset();
  });
};
el("postNews").onsubmit = (e) => {
  e.preventDefault();
  const text = el("newsText").value.trim();
  if (text)
    change(() => setDoc(ref("news", "current"), { text, created: stamp() }));
};
el("clearNews").onclick = () => {
  if (confirm("Remove this announcement?"))
    change(() => deleteDoc(ref("news", "current")));
};
el("printAdmin").onclick = () => window.print();
el("exportAdmin").onclick = () => {
  const quote = (v) => {
    const raw = String(v);
    return (
      '"' +
      (/^[\s]*[=+@-]/.test(raw) ? "'" : "") +
      raw.replaceAll('"', '""') +
      '"'
    );
  };
  const lines = [
    ["Exercise", "Date", "Reps", "Seconds", "Hold seconds"],
    ...sets.map((i) => [i.exercise, i.day, i.reps, i.seconds, i.hold]),
  ];
  const link = document.createElement("a");
  link.download = "training-report.csv";
  link.href = URL.createObjectURL(
    new Blob([lines.map((r) => r.map(quote).join(",")).join("\r\n")], {
      type: "text/csv",
    }),
  );
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 2000);
};

async function resumeAccount() {
  if (await restoreLocalAccount()) return;
  if (el("access").value === "cloud" && navigator.onLine) await enterCloud("login", true);
}
resumeAccount();
