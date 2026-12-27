const $ = (id) => document.getElementById(id),
  video = document.querySelector("video"),
  canvas = document.querySelector("canvas"),
  ctx = canvas.getContext("2d");
let profile,
  page = 0,
  stream,
  run = false,
  paused = false,
  elapsed = 0,
  since,
  uid,
  total = 0,
  armed = false,
  reader,
  talk = false,
  lastCue = 0,
  timeout;
function note(t) {
  $("notice").textContent = t;
  clearTimeout(timeout);
  timeout = setTimeout(() => ($("notice").textContent = ""), 6500);
}
const portable = true;
let model,
  localUser = "";
const localSessionKey = "vt:local-session";
async function restoreLocalAccount() {
  try {
    const session = JSON.parse(localStorage.getItem(localSessionKey));
    if (!session?.token || !/^[a-z0-9]{1,30}$/.test(session.name)) return false;
    const record = JSON.parse(localStorage.getItem("vt2:" + session.name));
    if (record?.sessionToken !== session.token) return false;
    localUser = session.name;
    $("access").value = "local";
    render(await api("me"));
    show(0);
    return true;
  } catch {
    localUser = "";
    return false;
  }
}
function dateKey(d = new Date()) {
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

// Local accounts, stored workouts and pose inference
async function api(path, data = {}) {
  if (!portable) return server(path, data);
  if (path === "frame") {
    if (typeof loadPose !== "function")
      throw Error("Extract the full ZIP and keep the assets folder beside the HTML file.");
    if (!model) model = await loadPose();
    if (!stream || video.readyState < 2) return [];
    return (model.detectForVideo(video, performance.now()).landmarks[0] || []).map((p) => [
      p.x,
      p.y,
      p.visibility,
    ]);
  }
  if (window.cloudSession) return cloudSession.request(path,data);
  if (path === "logout") {
    localStorage.removeItem(localSessionKey);
    localUser = "";
    return {};
  }
  const name = data.name?.trim().toLowerCase() || localUser;
  if (!name || !/^[a-z0-9]{1,30}$/.test(name))
    throw Error("Use letters and numbers for your username.");
  const key = "vt2:" + name;
  let record = JSON.parse(localStorage.getItem(key) || "null");
  if (path === "register" || path === "login") {
    if (path === "register" && record)
      throw Error("Account already exists in this browser. Choose Sign in.");
    const salt = record?.salt || crypto.randomUUID(),
      enc = new TextEncoder();
    const secret = await crypto.subtle.importKey(
      "raw",
      enc.encode(data.password),
      "PBKDF2",
      false,
      ["deriveBits"],
    );
    const hash = Array.from(
      new Uint8Array(
        await crypto.subtle.deriveBits(
          { name: "PBKDF2", hash: "SHA-256", iterations: 600000, salt: enc.encode(salt) },
          secret,
          256,
        ),
      ),
    ).join(".");
    if (path === "register") record = { salt, hash, goals: [30, 3], history: [] };
    if (!record || record.hash !== hash)
      throw Error("Check your username and password or create a local account.");
    localStorage.removeItem(localSessionKey);
    delete record.sessionToken;
    if ($("rememberCloud")?.checked) {
      record.sessionToken = crypto.randomUUID();
      localStorage.setItem(localSessionKey, JSON.stringify({ name, token: record.sessionToken }));
    }
    localUser = name;
  }
  if (!record || name !== localUser) throw Error("Sign in again");
  if (path === "effort") {
    const entry = record.history.find((row) => row[5] === data.uid);
    if (entry) entry[7] = { ...entry[7], rir: data.rir };
  }
  if (path === "profile") record.settings = data.settings;
  if (path === "goals") record.goals = [data.reps, data.sets];
  if (path === "save" && !record.history.some((r) => r[5] === data.uid))
    record.history.unshift([
      data.exercise,
      data.reps,
      data.seconds,
      dateKey(),
      true,
      data.uid,
      data.hold,
      data.meta,
    ]);
  localStorage.setItem(key, JSON.stringify(record));
  record.history.forEach((r) => (r[4] = r[3] === dateKey()));
  return { name, settings: record.settings, history: record.history, goals: record.goals };
}
async function server(path, data = {}) {
  let r;
  try {
    r = await fetch("/api/" + path, {
      method: "POST",
      headers: {
        "X-Trainer": "1",
        "Content-Type": data instanceof Blob ? "image/jpeg" : "application/json",
      },
      body: data instanceof Blob ? data : JSON.stringify(data),
    });
  } catch (err) {
    throw Error(
      "Cannot reach the local server. Restart Start-Windows.bat, keep its window open and reload this page.",
    );
  }
  if (!r.ok) throw Error((await r.json()).detail);
  return r.json();
}
window.onunhandledrejection = (e) => note(e.reason.message);

const icon = (i) =>
  '<svg viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.9" aria-hidden="true"><path d="' +
  [
    "M3 10L12 3L21 10V21H15V14H9V21H3Z",
    "M5 6V18M2 9V15M19 6V18M22 9V15M5 12H19",
    "M4 20V12M12 20V4M20 20V8",
    "M3 8V4H8M16 4H21V8M3 16V20H8M16 20H21V16M16 12A4 4 0 1 1 8 12A4 4 0 1 1 16 12",
    "M21 12A9 9 0 1 1 3 12A9 9 0 1 1 21 12M16 12A4 4 0 1 1 8 12A4 4 0 1 1 16 12M12 12L21 3",
  ][i] +
  '"/></svg>';
const pages = [
  "Home",
  "Workout studio",
  "Progress",
  "Camera setup",
  "Training profile",
  "Exercise library",
  "Weekly planner",
];
const sequence = [0, 1, 5, 6, 2, 3, 4];
sequence.forEach((i) => {
  let btn = document.createElement("button");
  btn.innerHTML =
    (i < 5
      ? icon(i)
      : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="' +
        (i === 5
          ? "M3 4H10V11H3ZM14 4H21V11H14ZM3 15H10V22H3ZM14 15H21V22H14Z"
          : "M3 5H21V21H3ZM3 10H21M8 2V7M16 2V7M7 14H11M14 14H17") +
        '"/></svg>') + ["Home", "Train", "Progress", "Camera", "Profile", "Library", "Plan"][i];
  btn.title = pages[i];
  btn.onclick = () => show(i);
  document.querySelector("nav").append(btn);
});
function show(i) {
  if (run && i !== 1) return note("Finish the current set first.");
  if (preparing || waiting) cancelPrep();
  focusMode(false);
  $("settingsPane").hidden = i !== 4;
  page = i;
  if (i !== 1) stopSession();
  $("planner").hidden = i !== 6;
  $("library").hidden = i !== 5;
  if (i === 5) library();
  if (i === 6) editPlan();
  if (i === 2) calendar();
  if (i === 1) {
    loadHint();
    updateBanner();
  }
  window.scrollTo(0, 0);
  $("date").textContent = new Date().toLocaleDateString("en", {
    weekday: "long",
    day: "numeric",
    month: "short",
  });
  $("home").hidden = i !== 0;
  if (i !== 1 && i !== 3) stopCamera();
  else ready = false;
  document
    .querySelectorAll("nav button")
    .forEach((b, j) => b.classList.toggle("active", i === sequence[j]));
  $("title").textContent =
    i === 0 ? "Hi, " + (settings.nickname || profile.name).slice(0, 16) : pages[i];
  $("analytics").hidden = i !== 2;
  $("goals").hidden = i !== 4;
  $("live").hidden = i !== 1 && i !== 3;
  $("cal").hidden = i !== 3;
  $("metrics").hidden = $("controls").hidden = $("exercise").hidden = i === 3;
  if (i !== 1 && voiceEnabled) stopVoice();
}
function render(p) {
  profile = p;
  $("who").textContent = p.name;
  $("auth").hidden = true;
  $("shell").hidden = false;
  const h = p.history,
    sum = (k, list = h) => list.reduce((s, r) => s + r[k], 0),
    today = h.filter((r) => r[4]);
  $("stats").innerHTML = ["Sets", "Total reps", "Total time", "Calories ≈"]
    .map(
      (k, i) =>
        "<aside><small>" +
        k +
        "</small><strong>" +
        [h.length, sum(1), sum(2) + "s", Math.round(sum(2) / 10)][i] +
        "</strong></aside>",
    )
    .join("");
  dashboard(p, today);
  personalize(p);
  updateHome();
  calendar();
  const [r, s] = p.goals;
  $("reps").value = r;
  $("sets").value = s;
  $("progress").textContent = $("daily").textContent =
    "Today · " +
    sum(1, today) +
    " / " +
    r +
    " reps   ·   " +
    today.length +
    " / " +
    s +
    " sets" +
    (today.length >= s && sum(1, today) >= r ? "   ✓ Goals reached" : "");
}
$("credentials").onsubmit = async (e) => {
  e.preventDefault();
  if ($("access").value !== "local") return cloudLogin(e.submitter?.value || "login");
  render(await api(e.submitter.value, { name: $("user").value, password: $("pass").value }));
  $("pass").value = "";
  show(0);
};
$("targets").onsubmit = async (e) => {
  e.preventDefault();
  render(await api("goals", { reps: +$("reps").value, sets: +$("sets").value }));
  note("Goals saved");
};
$("logout").onclick = async () => {
  if (run) return note("Finish your set before signing out.");
  stopCamera();
  await api("logout");
  location.reload();
};
if (portable) {
  $("storage").textContent = "First visit? Choose Create account. Your data stays in this browser.";
} else if (location.protocol === "file:") {
  $("auth").hidden = true;
  $("offline").hidden = false;
} else
  window.addEventListener("load", () =>
    api("me")
      .then((p) => {
        render(p);
        show(0);
      })
      .catch((e) => {
        if (e.message !== "Sign in again") note(e.message);
      }),
  );
// Joint indices, home angle, endpoint angle, technique cue.
// A rep is a complete home -> target -> home cycle with stable endpoints.
class Cycle {
  clear() {
    this.phase = 0;
    this.avg = null;
    this.at = null;
    this.last = null;
  }
  constructor() {
    this.clear();
  }
  sample(raw, home, end, t) {
    if (this.last != null && t - this.last > 450) this.clear();
    let dt = this.last == null ? 0 : t - this.last;
    this.last = t;
    this.avg = this.avg == null ? raw : this.avg + (raw - this.avg) * (1 - Math.exp(-dt / 65));
    const forward = end > home ? 1 : -1;
    const reached =
      this.phase === 1 ? (this.avg - end) * forward >= 0 : (this.avg - home) * forward <= 0;
    if (!reached) {
      this.at = null;
      return false;
    }
    if (this.at == null) this.at = t;
    if (t - this.at < 85) return false;
    this.at = null;
    if (!this.phase) {
      this.phase = 1;
      this.start = t;
      return false;
    }
    if (this.phase === 1) {
      if (t - this.start < 230) return false;
      this.phase = 2;
      this.turn = t;
      return false;
    }
    if (t - this.turn < 230) return false;
    this.phase = 1;
    this.start = t;
    return true;
  }
}
let cycle = new Cycle(),
  otherCycle = new Cycle();
function clearTracking() {
  cycle.clear();
  otherCycle.clear();
}

// Select the moving limb when both sides are visible.
function chooseSide(p, ids, quality, s, home, end, now) {
  const other = 1 - s;
  if (quality(other) < 0.56) {
    otherCycle.clear();
    return s;
  }
  const a = joint(p, ...ids.map((i) => i + s)),
    b = joint(p, ...ids.map((i) => i + other));
  if (!Number.isFinite(b)) {
    otherCycle.clear();
    return s;
  }
  // A stationary limb may have better visibility. Require the other limb's own start before following it.
  const progress = (v) => (v - home) / (end - home);
  const take =
    otherCycle.phase === 1 &&
    cycle.phase !== 2 &&
    !effortStart &&
    progress(b) > 0.3 &&
    progress(a) < 0.22;
  if (take) {
    otherCycle.sample(b, home, end, now);
    const saved = otherCycle;
    otherCycle = cycle;
    cycle = saved;
    otherCycle.sample(a, home, end, now);
    return other;
  }
  otherCycle.sample(b, home, end, now);
  return s;
}
let scan = [],
  scanAt = 0,
  summaryScores = [],
  differences = [],
  lastSample = 0,
  light = 120;

// Measure the angle at joint B from three visible landmarks.
function joint(p, a, b, c) {
  const u = p[a],
    v = p[b],
    w = p[c];
  if (!u || !v || !w || Math.min(u[2], v[2], w[2]) < 0.56) return NaN;
  if (Math.min(Math.hypot(u[0] - v[0], u[1] - v[1]), Math.hypot(w[0] - v[0], w[1] - v[1])) < 8)
    return NaN;
  return (
    (Math.acos(
      Math.cos(Math.atan2(u[1] - v[1], u[0] - v[0]) - Math.atan2(w[1] - v[1], w[0] - v[0])),
    ) *
      180) /
    Math.PI
  );
}
// Motion ranges over a rolling window disambiguate similar static poses.

// Identify exercises from motion over time.
function recognize(p, t) {
  const q = (i) => Math.min(...[11, 13, 15, 23, 25, 27].map((k) => p[k + i]?.[2] || 0));
  const s = q(1) > q(0) ? 1 : 0;
  if (q(s) < 0.56) {
    scan = [];
    return "";
  }
  const [a, b, c, d, e, f] = [11, 13, 15, 23, 25, 27].map((i) => p[i + s]),
    size = Math.hypot(a[0] - d[0], a[1] - d[1]);
  if (size < 30) return "";
  const angle = (x, y, z) => joint(p, x + s, y + s, z + s);
  scan.push({
    t,
    y: d[1],
    el: angle(11, 13, 15),
    k: angle(23, 25, 27),
    hip: angle(11, 23, 25),
    lift: angle(23, 11, 13),
    line: angle(11, 23, 27),
    flat: Math.abs(a[1] - d[1]) / size,
    wrist: (a[1] - c[1]) / size,
    upper: (a[1] - b[1]) / size,
    knee: (d[1] - e[1]) / size,
    stance: p[28]?.[2] > 0.55 && p[27][2] > 0.55 ? Math.abs(p[28][0] - p[27][0]) / size : 0,
    drop: (f[1] - d[1]) / size,
  });
  scan = scan.filter((v) => t - v.t < 4200);
  if (scan.length < 7 || t - scan[0].t < 950) return "";
  const lo = (k) => Math.min(...scan.map((v) => v[k])),
    hi = (k) => Math.max(...scan.map((v) => v[k])),
    range = (k) => hi(k) - lo(k);
  if (hi("flat") < 0.62) {
    if (hi("hip") < 145 && range("hip") > 17) return "Crunches";
    if (lo("line") > 140 && range("el") > 32) return "Push-ups";
    if (lo("line") > 150 && range("el") < 15 && t - scan[0].t > 3100) return "Plank";
    return "";
  }
  if (lo("flat") < 0.65) return "";
  if (range("hip") > 32 && hi("knee") > -0.22 && range("y") < size * 0.35) return "Knee Raises";
  if (range("k") > 32 && range("y") > size * 0.23) return hi("stance") > 1.08 ? "Lunges" : "Squat";
  if (range("el") > 38 && lo("upper") > 0.22) return "Tricep Extensions";
  if (range("el") > 32 && hi("wrist") > 0.65 && hi("upper") > 0.18) return "Shoulder Press";
  if (range("k") < 18 && range("lift") > 40 && hi("lift") > 60 && lo("el") > 125)
    return "Lateral Raises";
  if (range("el") > 45 && hi("upper") < -0.18) return "Bicep Curls";
  return "";
}
function autoScan(p, now) {
  let guess = recognize(p, now);
  $("scanMsg").textContent = guess
    ? "Detected " + guess
    : scan.length
      ? "Keep moving slowly…"
      : "Show your whole body in good light.";
  if (guess) {
    if (activeIndex >= 0 && catalogue[session[activeIndex]].name !== guess) stopSession();
    $("exercise").value = guess;
    $("exercise").onchange();
    $("auto").checked = false;
    scan = [];
    note(
      guess +
        (waiting ? " detected. Get ready." : " selected. Check the exercise before starting."),
    );
  }
}

const moves = {
  "Bicep Curls": [[11, 13, 15], 150, 60, "Stand side-on. Keep your elbow close to your body."],
  Squat: [[23, 25, 27], 158, 108, "Stand side-on and bend your knees within a comfortable range."],
  "Push-ups": [[11, 13, 15], 152, 100, "Use a side view. Keep shoulders, hips and ankles in line."],
  Crunches: [
    [11, 23, 25],
    110,
    80,
    "Lie side-on with knees bent. Curl your shoulders toward your knees.",
  ],
  Lunges: [[23, 25, 27], 155, 105, "Keep the working leg closest to the camera."],
  "Shoulder Press": [
    [11, 13, 15],
    100,
    155,
    "Face the camera. Press upward with wrists above elbows.",
  ],
  "Lateral Raises": [[23, 11, 13], 25, 75, "Face forward. Raise arms to shoulder height."],
  "Knee Raises": [
    [11, 23, 25],
    155,
    105,
    "Stand side-on and lift the near knee toward your torso.",
  ],
  "Tricep Extensions": [[11, 13, 15], 150, 85, "Use a side view. Keep the upper arm overhead."],
  Plank: [[11, 23, 27], 0, 0, "Hold a horizontal line from shoulders through hips to ankles."],
};
for (let k in moves) {
  $("exercise").add(new Option(k, k));
  let shortcut = document.createElement("button");
  shortcut.innerHTML = icon(1) + k;
  shortcut.onclick = () => {
    stopSession();
    $("exercise").value = k;
    $("exercise").onchange();
    show(1);
  };
  $("pick").append(shortcut);
}
const exercise = () => $("exercise").value;
function reset() {
  $("coachstats").textContent = "";
  clearTracking();
  armed = false;
  total = elapsed = 0;
  $("count").textContent = "0";
  $("phase").textContent = "Ready";
  $("unit").textContent = exercise() === "Plank" ? "Hold · seconds" : "Repetitions";
  $("tip").textContent = moves[exercise()][3];
  tick();
}
$("exercise").onchange = () => {
  if (profile) loadHint();
  ready = false;
  side = null;
  scan = [];
  $("auto").checked = false;
  $("scanMsg").textContent = "";
  $("comparison").textContent = "";
  reset();
};
$("duration").onchange = reset;
function tick() {
  if (run && !paused && lastFrame && performance.now() - lastFrame > 4000) {
    $("pause").click();
    note("Paused. Camera frames stopped arriving.");
  }

  const d = +$("duration").value,
    t = elapsed + (run && !paused ? (performance.now() - since) / 1000 : 0),
    left = Math.max(0, Math.ceil(d - t));
  $("clock").textContent = [Math.floor(left / 60), left % 60]
    .map((v) => String(v).padStart(2, "0"))
    .join(":");
  $("bar").value = Math.min(1, t / d);
  if (run) {
    $("hudTime").textContent = $("clock").textContent;
    $("hudReps").textContent = Math.floor(total) + (exercise() === "Plank" ? "s" : " reps");
    $("hudCue").textContent = paused ? "Paused" : $("cue").textContent;
  }
  if (run && !paused && t >= d) $("finish").click();
}
$("pause").hidden = $("finish").hidden = true;
reset();
setInterval(tick, 150);
function buttons() {
  clearTracking();
  for (const id of ["auto", "demo"]) $(id).disabled = run;
  $("loadbox").hidden = run;
  $("load").disabled = run;
  if (!stream || !run) focusMode(false);

  document.body.classList.toggle("training", run && !!stream);
  $("hud").hidden = !run;
  $("start").hidden = run;
  $("finish").hidden = $("pause").hidden = !run;

  $("discard").hidden = !run;
  for (let id of ["device", "duration", "exercise", "start", "cam"]) $(id).disabled = run;
  $("pause").disabled = $("finish").disabled = !run;
  $("pause").textContent = paused ? "Resume" : "Pause";
  $("phase").textContent = run ? (paused ? "Paused" : "Running") : "Finished";
}
$("pause").onclick = () => {
  if (paused && !stream) return note("Reconnect the camera first.");
  if (paused && !ready) return note("Move into view before resuming.");
  effortStart = 0;
  warning = "";
  lastPose = 0;
  if (!paused) elapsed += (performance.now() - since) / 1000;
  else since = performance.now();
  paused = !paused;
  armed = false;
  buttons();
};
$("finish").onclick = async () => {
  if (!paused) $("pause").click();
  $("discard").disabled = true;
  $("finish").disabled = $("pause").disabled = true;
  try {
    const seconds = Math.min(+$("duration").value, Math.round(elapsed));
    const meta = { ...reviewMeta(), gap: average(differences), energy: kcal(seconds) };
    render(
      await api("save", {
        meta,
        exercise: exercise(),
        reps: exercise() === "Plank" ? 0 : total,
        seconds,
        uid,
        hold: exercise() === "Plank" ? Math.floor(total) : 0,
      }),
    );
    run = paused = false;
    focusMode(false);
    finishSummary(seconds, meta);
  } finally {
    $("discard").disabled = false;
    buttons();
  }
};
let lastFrame = 0,
  side = null,
  ready = false,
  lostAt = 0;
function coach(msg, score = "—", a = "—") {
  $("formScore").textContent = score;
  $("angle").textContent = a;
  if (talk && run && !paused && $("cue").textContent !== msg && Date.now() - lastCue > 5000) {
    window.speechSynthesis?.speak(new SpeechSynthesisUtterance(msg));
    lastCue = Date.now();
  }
  $("cue").textContent = msg;
}

// Draw the skeleton and update form cues, hold time or rep count.
function analyse(points) {
  const w = canvas.width,
    h = canvas.height,
    now = performance.now(),
    delta = Math.min(0.25, (now - lastFrame) / 1000);
  lastFrame = now;
  ctx.clearRect(0, 0, w, h);
  const p = points.map(([x, y, v]) => [x * w, y * h, x >= 0 && x <= 1 && y >= 0 && y <= 1 ? v : 0]),
    ok = (i) => p[i]?.[2] > 0.55;
  $("visible").textContent = p.filter((_, i) => ok(i)).length + "/33";
  ctx.strokeStyle = "#6effaf";
  ctx.fillStyle = "#baffd5";
  ctx.lineWidth = 3;
  for (let chain of [
    [0, 1, 2, 3, 7],
    [0, 4, 5, 6, 8],
    [9, 10],
    [15, 13, 11, 12, 14, 16],
    [11, 23, 24, 12],
    [23, 25, 27, 31],
    [24, 26, 28, 32],
  ]) {
    for (let i = 1; i < chain.length; i++) {
      let a = chain[i - 1],
        b = chain[i];
      if (ok(a) && ok(b)) {
        ctx.beginPath();
        ctx.moveTo(...p[a]);
        ctx.lineTo(...p[b]);
        ctx.stroke();
      }
    }
  }
  p.forEach(([x, y], i) => {
    if (ok(i)) {
      ctx.beginPath();
      ctx.arc(x, y, 4, 0, 7);
      ctx.fill();
    }
  });
  if (page === 3) {
    $("connection").textContent =
      p.filter((_, i) => ok(i)).length >= 23 ? "Good coverage" : "Camera connected";
    return;
  }
  if ($("auto").checked && !run) {
    autoScan(p, now);
    if ($("auto").checked) return;
  }
  const ex = exercise(),
    [ids, home, end] = moves[ex],
    required = ex === "Push-ups" ? [...ids, 23, 27] : ids,
    quality = (s) => Math.min(...required.map((i) => p[i + s]?.[2] || 0));
  let s = quality(0) >= quality(1) ? 0 : 1;
  if (side !== null && quality(side) > 0.55 && (run || quality(side) + 0.18 >= quality(s)))
    s = side;
  if (quality(s) < 0.56 || !Number.isFinite(joint(p, ...ids.map((i) => i + s)))) {
    if (run && !paused && side !== null && lastPose && now - lastPose <= 180) {
      ready = false;
      cycle.at = null;
      otherCycle.at = null;
      return coach("Rechecking joints");
    }
    ready = false;
    $("readiness").textContent =
      "Tracking lost · Show your " +
      required
        .map(
          (i) =>
            ({ 11: "shoulder", 13: "elbow", 15: "wrist", 23: "hip", 25: "knee", 27: "ankle" })[i],
        )
        .join(", ");
    if (!lostAt) lostAt = now;
    if (run && !paused && now - lostAt > 2400) {
      $("pause").click();
      note("Paused because tracking was lost. Return to view and resume.");
    }
    lost();
    clearTracking();
    $("comparison").textContent = "";
    armed = false;
    side = null;
    return coach("Move into view");
  }
  lostAt = 0;
  ready = true;
  $("readiness").textContent = "✓ Joints visible · " + (s ? "Right" : "Left") + " side tracked";
  if (paused) return;
  if (side !== s) {
    clearTracking();
    effortStart = 0;
    warning = "";
    activeWarning = 0;
  }
  if (run && ex !== "Plank") s = chooseSide(p, ids, quality, s, home, end, now);
  $("readiness").textContent = "✓ Joints visible · " + (s ? "Right" : "Left") + " side tracked";
  side = s;
  function angle(a, b, c) {
    let [x, y] = p[a + s],
      [u, v] = p[b + s],
      [m, n] = p[c + s];
    return (
      (Math.acos(Math.cos(Math.atan2(y - v, x - u) - Math.atan2(n - v, m - u))) * 180) / Math.PI
    );
  }
  const both = [0, 1].map((j) => joint(p, ...ids.map((i) => i + j)));
  if (!Number.isFinite(both[s])) {
    clearTracking();
    ready = false;
    $("readiness").textContent = "Move closer or turn slightly";
    return coach("Show your joints clearly");
  }
  const gap = Math.abs(both[0] - both[1]);
  $("comparison").textContent = Number.isFinite(gap)
    ? "Left " +
      Math.round(both[0]) +
      "° · Right " +
      Math.round(both[1]) +
      "° · Gap " +
      Math.round(gap) +
      "°"
    : "One side visible";
  const a = angle(...ids),
    [A, B, C] = ids.map((i) => p[i + s]),
    deg = Math.round(a) + "°";
  let error = 0,
    msg = "";
  if (ex === "Plank" || ex === "Push-ups") {
    if (![11, 23, 27].every((i) => ok(i + s))) {
      armed = false;
      return coach("Show your whole body");
    }
    error = Math.max(
      180 - angle(11, 23, 27),
      (Math.atan2(Math.abs(p[11 + s][1] - p[27 + s][1]), Math.abs(p[11 + s][0] - p[27 + s][0])) *
        180) /
        Math.PI,
    );
    msg = "Align shoulders, hips and ankles";
  } else if (ex === "Bicep Curls") {
    error = (Math.atan2(Math.abs(A[0] - B[0]), B[1] - A[1]) * 180) / Math.PI;
    msg = "Keep your elbow by your side";
  } else if (ex === "Shoulder Press" || ex === "Tricep Extensions") {
    error =
      (C[1] > B[1] && ex === "Shoulder Press") || (B[1] > A[1] && ex === "Tricep Extensions")
        ? 35
        : 0;
    msg = ex === "Shoulder Press" ? "Keep wrists above elbows" : "Keep elbows raised";
  } else if (ex === "Lateral Raises") {
    error = Math.max(0, a - 92);
    msg = "Lower to shoulder height";
  } else if (ex === "Squat" || ex === "Lunges") {
    error = 0;
    msg = "";
  } else {
    error = Math.max(0, 70 - a);
    msg = "Return slowly to the start";
  }
  if (
    ["Squat", "Shoulder Press", "Lateral Raises"].includes(ex) &&
    gap > 25 &&
    Number.isFinite(gap)
  ) {
    error = Math.max(error, gap);
    msg = "Check left and right alignment";
  }
  if (ex === "Lateral Raises" && joint(p, 11 + s, 13 + s, 15 + s) < 125) {
    error = 30;
    msg = "Keep a softer bend in the elbows";
  }
  if (ex === "Squat" && ok(11 + s) && p[11 + s][1] >= p[23 + s][1]) {
    error = 40;
    msg = "Check torso position";
  }
  if (ex === "Knee Raises" && ok(27 + s) && p[25 + s][1] > p[27 + s][1]) {
    error = 25;
    msg = "Keep your foot below the knee";
  }
  if (ex === "Crunches" && ok(27 + s) && joint(p, 23 + s, 25 + s, 27 + s) > 155) {
    error = 25;
    msg = "Check the bend in your knees";
  }
  if (run && now - lastSample >= 150) {
    summaryScores.push(Math.max(0, 100 - Math.round(error)));
    if (Number.isFinite(gap)) differences.push(gap);
    lastSample = now;
  }
  monitor(p, ids, s, now, a, home, end, error, msg);
  const score = error > 18 ? "Review" : error > 10 ? "Watch" : "Steady";
  if (!run)
    return coach(
      preparing
        ? "Get ready"
        : waiting
          ? "Step back into position"
          : error > 18
            ? msg
            : "Preview · Press Start workout",
      score,
      deg,
    );
  if (ex === "Plank") {
    if (error <= 18) total += Math.min(delta, Math.max(0, (now - since) / 1000));
    $("count").textContent = Math.floor(total);
    return coach(error > 18 ? msg : "Hold steady", score, deg);
  }
  const completed = cycle.sample(a, home, end, now);
  let cue = ["Find the starting position", "Move with control", "Return slowly"][cycle.phase];
  $("phase").textContent = ["Find start", "Move", "Return"][cycle.phase];
  $("launchInfo").textContent =
    (s ? "Right" : "Left") +
    " side · " +
    deg +
    " · " +
    (cycle.phase === 1 ? "Target " : "Start ") +
    (cycle.phase === 1 ? (end > home ? "≥" : "≤") : end > home ? "≤" : "≥") +
    (cycle.phase === 1 ? end : home) +
    "°";
  if (completed) {
    otherCycle.clear();
    $("count").textContent = ++total;
    closeRep(now);
    cue = "Rep " + total;
    announce(cue);
    lastCue = now;
  }
  coach(error > 18 ? msg : cue, score, deg);
}
function stopCamera() {
  if (preparing || waiting) cancelPrep();
  clearTracking();
  scan = [];
  $("light").hidden = true;

  ready = false;
  armed = false;
  side = null;
  lostAt = 0;
  $("readiness").textContent = "Enable a camera to check your position.";
  stream?.getTracks().forEach((t) => t.stop());
  stream = null;
  video.srcObject = null;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  $("idle").hidden = false;
  $("cam").textContent = "Enable Camera";
  $("status").textContent = $("connection").textContent = "Camera off";
  $("visible").textContent = "0/33";
  coach("Check your position");
}

// Read camera frames and pass detected landmarks to the workout logic.
async function loop(source) {
  const buf = document.createElement("canvas");
  buf.width = canvas.width = 640;
  buf.height = canvas.height = Math.round((640 * video.videoHeight) / video.videoWidth);
  while (stream === source) {
    try {
      if (video.videoWidth && video.videoHeight) {
        const currentHeight = Math.round((640 * video.videoHeight) / video.videoWidth);
        if (currentHeight !== buf.height) {
          buf.height = canvas.height = currentHeight;
          clearTracking();
        }
      }
      lighting();
      if (!portable) buf.getContext("2d").drawImage(video, 0, 0, buf.width, buf.height);
      let points = await api(
        "frame",
        portable ? null : await new Promise((resolve) => buf.toBlob(resolve, "image/jpeg", 0.78)),
      );
      if (source !== stream) return;
      if (!waiting && !preparing) $("status").textContent = "Camera on · AI ready";
      analyse(points);
      trackStart();
    } catch (e) {
      if (source !== stream) return;
      if (run && !paused) $("pause").click();
      stopCamera();
      if (run) buttons();
      $("cam").disabled = false;
      note("Tracking interrupted. " + e.message);
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, 35));
  }
}
$("cam").onclick = async () => {
  if (openingCamera) return;
  if (stream) return stopCamera();
  openingCamera = true;
  $("cam").disabled = true;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: {
        width: 640,
        height: 480,
        ...($("device").value
          ? { deviceId: { exact: $("device").value } }
          : { facingMode: { ideal: "user" } }),
      },
      audio: false,
    });
    video.srcObject = stream;
    await video.play();
    $("stage").classList.toggle(
      "rear",
      stream.getVideoTracks()[0].getSettings().facingMode === "environment",
    );
    if (run) buttons();
    devices().catch(() => {});
    if (page !== 1 && page !== 3) return stopCamera();
    stream.getVideoTracks()[0].onended = () => {
      if (run && !paused) $("pause").click();
      stopCamera();
      if (run) buttons();
      $("cam").disabled = false;
    };
    $("idle").hidden = true;
    $("cam").textContent = "Disable Camera";
    $("status").textContent = "Loading pose model…";
    $("connection").textContent = "Camera connected";
    loop(stream);
  } catch (e) {
    stopCamera();
    note("Camera unavailable. Check browser permissions and camera connection. " + e.message);
  } finally {
    openingCamera = false;
    $("cam").disabled = run && !!stream;
  }
};
$("speech").onclick = () => {
  talk = !talk;
  $("speech").textContent = "Read cues " + (talk ? "on" : "off");
  if (!talk) window.speechSynthesis?.cancel();
};
// Voice commands: process only final phrases and never restart after a manual stop.
const voiceButton = $("voice");
const voiceStatus = document.createElement("p");
voiceStatus.setAttribute("role","status");
voiceStatus.id = "voiceStatus";
voiceButton.parentElement.after(voiceStatus);
let voiceEnabled = false, voiceTimer, silentEnds = 0, lastVoiceAt = 0, lastCommand = "";
function voiceState(label, message) {
  voiceButton.textContent = label;
  voiceButton.setAttribute("aria-pressed", String(voiceEnabled));
  voiceStatus.textContent = message;
}
function stopVoice(message = "Microphone off.") {
  voiceEnabled = false;
  clearTimeout(voiceTimer);
  const old = reader;
  reader = null;
  try { old?.abort(); } catch {}
  voiceState("Voice control off", message);
}
function voiceCommand(raw) {
  if (page !== 1 || document.hidden || $("result").open) return;
  const phrase = raw.toLowerCase().replace(/[^a-z ]/g," ").trim().replace(/ +/g," ");
  const match = phrase.match(/^(?:please )?(start|begin|pause|resume|continue|finish|end|stop)(?: (?:my |the )?(?:workout|exercise|set|training))?(?: please)?$/);
  if (!match) {
    voiceStatus.textContent = "Heard “" + phrase.slice(0,55) + "”. Say start, pause, resume or finish.";
    return;
  }
  const cmd = ({begin:"start",continue:"resume",end:"finish",stop:"finish"})[match[1]] || match[1];
  if (cmd === lastCommand && Date.now() - lastVoiceAt < 1200) return;
  lastCommand = cmd;
  lastVoiceAt = Date.now();
  const button = $(cmd === "resume" ? "pause" : cmd);
  if (cmd === "start" ? run || preparing || waiting : !run ||
      (cmd === "pause" && paused) || (cmd === "resume" && !paused)) {
    voiceStatus.textContent = "Heard “" + cmd + "”. No change needed.";
    return;
  }
  if (button.disabled) return;
  voiceStatus.textContent = "Heard “" + cmd + "”.";
  button.click();
}
function listenForCommands() {
  if (!voiceEnabled || page !== 1 || document.hidden) return stopVoice();
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!Recognition) return stopVoice("Speech recognition is unavailable. Try Chrome or use the workout buttons.");
  voiceState("Connecting…","Allow microphone access when prompted.");
  try {
    const current = reader = new Recognition();
    current.continuous = true;
    current.interimResults = false;
    current.lang = navigator.language?.startsWith("en-") ? navigator.language : "en-US";
    const started = Date.now();
    current.onstart = () => {
      if (reader === current) voiceState("Voice control on","Listening · Say start workout, pause, resume or finish.");
    };
    current.onresult = event => {
      if (reader !== current || !voiceEnabled) return;
      silentEnds = 0;
      for (let i=event.resultIndex; i<event.results.length; i++) {
        const item = event.results[i];
        if (item.isFinal !== false && item[0]?.transcript) voiceCommand(item[0].transcript);
      }
    };
    current.onerror = event => {
      if (reader !== current || event.error === "no-speech") return;
      const reason = {
        "not-allowed":"Allow the microphone in site and device settings, then retry.",
        "service-not-allowed":"Speech service blocked. Check browser permissions or try Chrome.",
        "audio-capture":"No microphone available. Check the selected input and other apps.",
        "network":"Speech service unreachable. Check internet access and retry.",
        "language-not-supported":"English voice recognition is unavailable in this browser."
      };
      stopVoice(reason[event.error] || "Speech stopped (" + event.error + "). Tap to retry.");
    };
    current.onend = () => {
      if (reader !== current) return;
      reader = null;
      if (!voiceEnabled || document.hidden || page !== 1) return stopVoice();
      silentEnds = Date.now()-started < 2000 ? silentEnds+1 : 0;
      if (silentEnds >= 3) return stopVoice("Listening stopped repeatedly. Check your microphone and tap to retry.");
      voiceState("Reconnecting…","Restarting the microphone…");
      voiceTimer = setTimeout(listenForCommands, 500);
    };
    current.start();
  } catch { stopVoice("Could not start listening. Check microphone permissions and retry."); }
}
voiceButton.onclick = () => {
  if (voiceEnabled) return stopVoice();
  silentEnds = 0;
  lastCommand = "";
  voiceEnabled = true;
  listenForCommands();
};
window.addEventListener("pagehide",()=>stopVoice());
document.addEventListener("visibilitychange",()=>{if(document.hidden && voiceEnabled)stopVoice();});
function dashboard(p, today) {
  const [r, s] = p.goals,
    n = today.reduce((a, row) => a + row[1], 0);
  $("quick").innerHTML = [
    ["Repetitions", n, r, "#198962"],
    ["Sets", today.length, s, "#f58a53"],
  ]
    .map(([label, num, target, color]) => {
      let pct = Math.min(100, Math.floor((100 * num) / target));
      return (
        '<aside><div class="ring" style="--accent:' +
        color +
        ";--pct:" +
        pct +
        '%"><span>' +
        pct +
        "%</span></div><div><small>" +
        label +
        "</small><strong>" +
        num +
        " <em>/ " +
        target +
        "</em></strong></div></aside>"
      );
    })
    .join("");
  $("welcome").innerHTML =
    n >= r && today.length >= s
      ? "Goals<br>reached!"
      : today.length
        ? "One more<br>set?"
        : "Ready to<br>move?";
  const days = Array.from({ length: 7 }, (_, i) => {
    let d = new Date();
    d.setDate(d.getDate() - 6 + i);
    return [
      d.toLocaleDateString("en", { weekday: "short" }),
      p.history.filter((x) => x[3] === dateKey(d)).reduce((a, row) => a + row[2], 0),
    ];
  });
  let peak = Math.max(1, ...days.map((d) => d[1]));
  $("week").innerHTML = days
    .map(
      ([day, v]) =>
        "<div>" +
        v +
        's<i style="height:' +
        Math.max(3, (75 * v) / peak) +
        "px;opacity:" +
        (v ? 1 : 0.15) +
        '"></i>' +
        day +
        "</div>",
    )
    .join("");
  $("download").disabled = !p.history.length;
}
$("download").onclick = () => {
  const rows = profile.history.map(([ex, r, s, d, _, uid, hold, meta]) =>
    [
      d,
      '"' + (/^[\s]*[=+@-]/.test(ex) ? "'" : "") + ex.replaceAll('"', '""') + '"',
      r,
      s,
      hold || 0,
      meta?.clean ?? "",
      meta?.flagged ?? "",
      meta?.partial ?? "",
      meta?.gaps ?? "",
      meta?.kg ?? "",
      meta?.rir ?? "",
      meta?.tempo ?? "",
      meta?.gap ?? "",
      meta?.energy?.toFixed(2) ?? "",
    ].join(","),
  );
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob(
      [
        [
          "Date,Exercise,Reps,Set seconds,Aligned hold seconds,Within target,Flagged,Partial,Tracking gaps,Load kg,RIR,Seconds per rep,Angle gap degrees,Estimated kcal",
          ...rows,
        ].join("\r\n"),
      ],
      { type: "text/csv" },
    ),
  );
  link.download = "workouts-" + dateKey() + ".csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1500);
};
async function devices() {
  const cameras = (await navigator.mediaDevices.enumerateDevices()).filter(
    (d) => d.kind === "videoinput" && d.deviceId,
  );
  const pick = $("device"),
    current = stream?.getVideoTracks()[0]?.getSettings().deviceId || pick.value;
  pick.replaceChildren(new Option("Default camera", ""));
  cameras.forEach((item, i) =>
    pick.add(new Option(item.label || "Camera " + (i + 1), item.deviceId)),
  );
  pick.value = cameras.some((item) => item.deviceId === current) ? current : "";
}
$("device").onchange = () => {
  if (stream) {
    stopCamera();
    $("cam").click();
  }
};
if (navigator.mediaDevices) {
  devices().catch(() => {});
  navigator.mediaDevices.ondevicechange = () => devices().catch(() => {});
}
$("discard").onclick = () => {
  if (confirm("Discard this set without saving?")) {
    run = paused = false;
    buttons();
    reset();
  }
};
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    if (preparing || waiting) cancelPrep();
    if (run && !paused) $("pause").click();
  }
});
const prefs = {
  nickname: "",
  weight: "",
  level: "Beginner",
  focus: "Balanced",
  delay: 3,
  rest: 45,
  objective: "Strength practice",
  gear: "Bodyweight",
  days: 3,
  minutes: 15,
  rounds: 2,
  repTarget: 10,
};
let settings = { ...prefs },
  preparing = false,
  restEnd = 0,
  prepEnd = 0,
  previousAnnouncement = "";
const dayAgo = (n) => {
  let d = new Date();
  d.setDate(d.getDate() - n);
  return dateKey(d);
};
const kcal = (s, kg = +settings.weight) => (kg ? (kg * 3.5 * 3.5 * s) / 12000 : null);
function personalize(p) {
  settings = { ...prefs, schedule: {}, favourites: [], ...p.settings };
  for (const k in prefs) $(k).value = settings[k];
  $("title").textContent =
    page === 0 ? "Hi, " + (settings.nickname || p.name).slice(0, 16) : pages[page];
  const h = p.history,
    days = new Set(h.map((r) => r[3])),
    recent = h.filter((r) => r[3] >= dayAgo(6)),
    prev = h.filter((r) => r[3] < dayAgo(6) && r[3] >= dayAgo(13));
  const sum = (a, k) => a.reduce((n, r) => n + r[k], 0);
  let streak = 0;
  while (days.has(dayAgo(streak))) streak++;
  $("badges").textContent =
    streak +
    " day streak   ·   " +
    ([
      h.length ? "First set" : "",
      sum(h, 1) >= 100 ? "100 reps" : "",
      days.size >= 7 ? "7 active days" : "",
      streak >= 3 ? "On a roll" : "",
    ]
      .filter(Boolean)
      .join("  •  ") || "Finish a set to earn a badge");
  const diff = sum(recent, 2) - sum(prev, 2);
  const text = (id, value) => ($(id).textContent = value);
  text(
    "reportTitle",
    recent.length + " sets · " + sum(recent, 1) + " reps · " + sum(recent, 2) + "s",
  );
  text(
    "compare",
    (diff > 0 ? "+" : "") +
      diff +
      "s compared with the previous 7 days. " +
      new Set(recent.map((r) => r[3])).size +
      " active days.",
  );
  const avg = (k) => {
    let a = recent.filter((r) => r[7]?.[k] != null);
    return a.length ? Math.round(a.reduce((n, r) => n + r[7][k], 0) / a.length) : null;
  };
  const evaluated = recent.filter((r) => r[7]?.clean != null);
  text(
    "quality",
    evaluated.length
      ? evaluated.reduce((n, r) => n + r[7].clean, 0) +
          " reps within targets · " +
          evaluated.reduce((n, r) => n + r[7].flagged, 0) +
          " flagged · " +
          evaluated.reduce((n, r) => n + r[7].partial, 0) +
          " partial"
      : "Log a camera set to see rep details.",
  );
  const names = catalogue.map((x) => x.name),
    frequency = (n) => recent.filter((r) => r[0] === n).length;
  $("bars").replaceChildren();
  for (let n of names.filter(frequency)) {
    let row = document.createElement("label");
    row.textContent = n + " · " + frequency(n) + " sets";
    let bar = document.createElement("progress");
    bar.max = recent.length;
    bar.value = frequency(n);
    row.append(bar);
    $("bars").append(row);
  }
  const energy = h.reduce((s, r) => s + (r[7]?.energy ?? kcal(r[2]) ?? 0), 0);
  $("stats").lastElementChild.querySelector("strong").textContent =
    settings.weight || energy ? Math.round(energy) : "—";
}
$("profileForm").onsubmit = async (e) => {
  e.preventDefault();
  const cfg = Object.fromEntries(Object.keys(prefs).map((k) => [k, $(k).value.trim()]));
  await saveConfig({ ...cfg, configured: true });
  note("Profile saved. Your plan is on Home.");
};
function appearance(dark) {
  document.body.classList.toggle("dark", dark);
  $("theme").textContent = dark ? "Light" : "Dark";
  $("theme").setAttribute("aria-label", "Switch to " + (dark ? "light" : "dark") + " mode");
}
appearance(
  (localStorage.getItem("vtTheme") ||
    (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light")) === "dark",
);
$("theme").onclick = () => {
  let dark = !document.body.classList.contains("dark");
  appearance(dark);
  localStorage.setItem("vtTheme", dark ? "dark" : "light");
};
$("auto").onchange = () => {
  scan = [];
  $("scanMsg").textContent = $("auto").checked
    ? "Enable the camera and perform one slow practice rep."
    : "";
};
function announce(msg) {
  if (!talk || previousAnnouncement === msg) return;
  previousAnnouncement = msg;
  if (window.speechSynthesis) {
    speechSynthesis.cancel();
    speechSynthesis.speak(new SpeechSynthesisUtterance(msg));
  }
}
let waiting = false,
  walkUntil = 0,
  visibleSince = 0,
  poseTime = 0,
  openingCamera = false;

// Collect fresh, visible frames before starting the countdown.
function trackStart() {
  if (!waiting && !preparing) return;
  const now = performance.now();
  if ($("auto").checked || !ready) {
    visibleSince = 0;
    return;
  }
  if (!visibleSince || now - poseTime > 900) visibleSince = now;
  poseTime = now;
}
function posePresent(now) {
  return stream && ready && !$("auto").checked && visibleSince && now - poseTime < 900;
}
function syncLaunch() {
  if (page !== 1) return;
  const button = $("launchSet"),
    info = $("launchInfo"),
    phase = $("phase");
  if ((waiting || preparing) && document.hidden) return cancelPrep();
  if (run) {
    button.hidden = true;
    if (paused || !ready || exercise() === "Plank") {
      phase.textContent = paused ? "Paused" : !ready ? "Tracking lost" : "Holding";
      info.textContent = paused
        ? "Return to view and press Resume."
        : !ready
          ? $("readiness").textContent
          : "Planks count seconds.";
    }
    return;
  }
  button.hidden = false;
  if (waiting || preparing) {
    const now = performance.now();
    const auto = $("auto").checked;
    const title = preparing
      ? "Get ready"
      : !stream
        ? "Opening camera"
        : auto
          ? "Practice"
          : now < walkUntil
            ? "Step back"
            : posePresent(now)
              ? "Pose detected"
              : "Waiting for pose";
    const label = preparing ? "Cancel countdown" : "Cancel start";
    phase.textContent = title;
    button.textContent = $("start").textContent = label;
    info.textContent = preparing
      ? exercise() + " starts in " + Math.max(0, Math.ceil((prepEnd - now) / 1000)) + "s"
      : !stream
        ? "Allow camera access to continue."
        : auto
          ? "Do a practice rep to identify the exercise. The set will start automatically."
          : now < walkUntil
            ? "Move into position. The timer will wait for you."
            : posePresent(now)
              ? "Hold your position briefly."
              : $("readiness").textContent;
    if (stream && model && lastFrame)
      $("status").textContent = title + " · " + (auto ? "Auto detect" : exercise());
    return;
  }
  phase.textContent = !stream
    ? "Camera off"
    : $("auto").checked
      ? "Practice"
      : ready
        ? "Preview"
        : "Position check";
  button.textContent = $("start").textContent = "Start workout";
  info.textContent =
    "Press Start workout first, then step into view. Your timer waits for your pose.";
}
$("launchSet").onclick = () => $("start").click();
setInterval(syncLaunch, 160);
function cancelPrep() {
  waiting = preparing = false;
  visibleSince = poseTime = 0;
  $("start").textContent = "Start workout";
  $("countdown").hidden = true;
  for (const id of ["duration", "device", "exercise", "auto", "demo", "load"])
    $(id).disabled = false;
  $("cam").disabled = openingCamera;
  syncLaunch();
}
function begin() {
  cancelPrep();
  newReview();
  reset();
  clearTracking();
  summaryScores = [];
  differences = [];
  lastSample = 0;
  uid = crypto.randomUUID();
  run = true;
  paused = false;
  since = performance.now();
  buttons();
  syncLaunch();
  window.scrollTo(0, 0);
  announce("Begin");
}
$("start").onclick = () => {
  if (preparing || waiting) return cancelPrep();
  if (
    run ||
    page !== 1 ||
    document.hidden ||
    $("result").open ||
    $("guide").open ||
    !$("load").reportValidity()
  )
    return;
  reset();
  previousAnnouncement = "";
  visibleSince = poseTime = 0;
  waiting = true;
  scan = [];
  walkUntil = performance.now() + 3000;
  for (const id of ["duration", "device", "exercise", "auto", "demo", "load"])
    $(id).disabled = true;
  if (!stream && !openingCamera) $("cam").click();
  syncLaunch();
  $("stage").scrollIntoView({ block: "nearest" });
  announce("Step into position");
};

// Wait for a stable pose and restart preparation if tracking drops.
function updatePrep() {
  if (waiting || preparing) {
    if (document.hidden || page !== 1 || $("guide").open || $("result").open) return cancelPrep();
    const now = performance.now();
    if (preparing && !posePresent(now)) {
      preparing = false;
      waiting = true;
      visibleSince = 0;
      $("countdown").hidden = true;
      syncLaunch();
    }
    if (waiting && now >= walkUntil && posePresent(now) && poseTime - visibleSince >= 600) {
      waiting = false;
      preparing = true;
      prepEnd = now + 1000 * Number(settings.delay || 0);
      $("countdown").hidden = false;
      syncLaunch();
    }
    if (preparing) {
      const n = Math.ceil((prepEnd - now) / 1000);
      if (n <= 0) begin();
      else {
        $("countdown").textContent = n;
        announce(String(n));
      }
    }
  }
  if ($("result").open) {
    let n = Math.max(0, Math.ceil((restEnd - Date.now()) / 1000));
    $("restText").textContent = n ? "Rest · " + n + "s" : "Ready when you are";
    if (!n && restEnd) {
      restEnd = 0;
      announce("Rest complete");
    }
  }
}
setInterval(updatePrep, 100);
const average = (a) => (a.length ? Math.round(a.reduce((n, v) => n + v, 0) / a.length) : null);
function finishSummary(sec, meta) {
  $("recap").textContent =
    exercise() +
    " · " +
    (exercise() === "Plank" ? Math.floor(total) + "s aligned" : total + " reps");
  $("summary").textContent =
    sec +
    "s active" +
    (meta.clean == null
      ? ""
      : " · " +
        clean +
        " within target · " +
        flagged +
        " flagged · " +
        partial +
        " partial · " +
        gaps +
        " gaps") +
    (meta.tempo ? " · " + meta.tempo + "s mean rep" : "") +
    (meta.energy == null ? "" : " · ≈ " + meta.energy.toFixed(1) + " kcal");
  recapDetails();
  restEnd = Date.now() + settings.rest * 1000;
  $("result").showModal();
  updatePrep();
  announce("Set complete");
}
function focusMode(enabled) {
  document.body.classList.toggle("focus", enabled);
  $("expand").textContent = enabled ? "Exit focus" : "Full screen";
  if (!enabled && document.fullscreenElement) document.exitFullscreen().catch(() => {});
}
$("expand").onclick = () => {
  const on = !document.body.classList.contains("focus");
  focusMode(on);
  if (on && document.documentElement.requestFullscreen)
    document.documentElement.requestFullscreen().catch(() => {});
};
document.addEventListener("fullscreenchange", () => {
  if (!document.fullscreenElement) focusMode(false);
});
const meter = document.createElement("canvas");
meter.width = 32;
meter.height = 24;
const meterCtx = meter.getContext("2d", { willReadFrequently: true });
let nextCheck = 0;
function lighting() {
  if (performance.now() < nextCheck) return;
  nextCheck = performance.now() + 650;
  meterCtx.drawImage(video, 0, 0, 32, 24);
  const pixels = meterCtx.getImageData(0, 0, 32, 24).data;
  let v = 0;
  for (let i = 0; i < pixels.length; i += 4)
    v += pixels[i] * 0.21 + pixels[i + 1] * 0.72 + pixels[i + 2] * 0.07;
  light = v / 768;
  $("light").textContent =
    light < 55 ? "Low light · Face a light source" : light > 221 ? "Too bright · Avoid glare" : "";
  $("light").hidden = !$("light").textContent;
}
// Two key poses per exercise. Each limb rotates around its parent joint.
const demoData = [
  [
    [100, 102, -90, 90, 90, 90, 90],
    [100, 102, -90, 90, 90, 90, -45],
  ],
  [
    [100, 102, -90, 90, 90, 90, 90],
    [74, 140, -64, 24, 113, 0, 0],
  ],
  [
    [111, 105, -160, 20, 20, 90, 90],
    [111, 132, -170, 10, 10, 18, 121],
  ],
  [
    [100, 155, -172, -48, 51, -36, -100],
    [100, 155, -121, -48, 51, -65, -130],
  ],
  [
    [90, 102, -90, 90, 90, 90, 90, 90, 90],
    [90, 140, -82, 3, 92, 127, 30, 103, -170],
  ],
  [
    [106, 102, -90, 90, 90, 0, -90],
    [106, 102, -90, 90, 90, -84, -91],
  ],
  [
    [106, 102, -90, 90, 90, 78, 80],
    [106, 102, -90, 90, 90, 0, 0],
  ],
  [
    [96, 102, -90, 90, 90, 90, 90, 90, 90],
    [96, 102, -90, -5, 87, 90, 90, 90, 90],
  ],
  [
    [101, 108, -90, 90, 90, -90, -90],
    [101, 108, -90, 90, 90, -90, 135],
  ],
  [
    [111, 105, -160, 20, 20, 90, 0],
    [111, 105, -160, 20, 20, 90, 0],
  ],
];
function drawDemo(t) {
  const idx = Object.keys(moves).indexOf(exercise()),
    [a, b] = demoData[idx];
  const mix = (1 - Math.cos((t * Math.PI) / 1900)) / 2;
  const [x, y, sp, th, sh, arm, fore, back, foot] = a.map(
    (v, i) => v + mix * (i < 2 ? b[i] - v : ((b[i] - v + 540) % 360) - 180),
  );
  let svg = '<path d="M5 191H211" stroke="#486961" stroke-width="2"/>';
  const dot = (p, r, c) =>
    (svg += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="' + r + '" fill="' + c + '"/>');
  function bone(p, angle, len, c = "#c7f565", width = 9) {
    const u = (angle * Math.PI) / 180,
      q = [p[0] + len * Math.cos(u), p[1] + len * Math.sin(u)];
    svg +=
      '<path d="M' +
      p.join(" ") +
      "L" +
      q.join(" ") +
      '" stroke="' +
      c +
      '" stroke-width="' +
      width +
      '" stroke-linecap="round"/>';
    return q;
  }
  const hip = [x, y],
    shoulder = bone(hip, sp, 45, "#56ccab", 18);
  if (back !== undefined) bone(bone(hip, back, 43, "#50857c"), foot, 43, "#50857c");
  if (idx === 5 || idx === 6)
    bone(bone(shoulder, 180 - arm, 29, "#50857c"), 180 - fore, 29, "#50857c");
  const knee = bone(hip, th, 43),
    ankle = bone(knee, sh, 43),
    elbow = bone(shoulder, arm, 29);
  bone(elbow, fore, 28);
  bone(ankle, idx === 2 || idx === 9 ? 90 : 0, 12);
  dot(bone(shoulder, sp, 17, "#78d7c4"), 11, "#ff9969");
  for (const pt of [hip, shoulder, knee, elbow]) dot(pt, 4, "white");
  $("figure").innerHTML = svg;
}
let demoTime = 0;
setInterval(() => {
  if ($("guide").open && !$("freeze").checked) {
    demoTime += 50;
    drawDemo(demoTime);
  }
}, 50);
$("demo").onclick = () => {
  $("guideName").textContent = exercise();
  $("guideTip").textContent = moves[exercise()][3];
  demoTime = 0;
  drawDemo(0);
  $("guide").showModal();
};
$("freeze").checked = matchMedia("(prefers-reduced-motion: reduce)").matches;
