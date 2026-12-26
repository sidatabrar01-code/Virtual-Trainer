"use strict";
// Library order keeps the first ten IDs compatible with the pose engine.
const catalogue = `Bicep Curls|Arms|Dumbbells|Side
Squat|Legs|Bodyweight|Side
Push-ups|Chest|Bodyweight|Side
Crunches|Core|Bodyweight|Side
Lunges|Legs|Bodyweight|Side
Shoulder Press|Shoulders|Dumbbells|Front
Lateral Raises|Shoulders|Dumbbells|Front
Knee Raises|Core|Bodyweight|Side
Tricep Extensions|Arms|Dumbbells|Side
Plank|Core|Bodyweight|Side
Wall push-up|Chest|Bodyweight|Stand facing a wall. Bend your elbows and press away.
Incline push-up|Chest|Bench|Place hands on a stable bench. Lower and press away as one unit.
Floor press|Chest|Dumbbells|Lie on your back. Press the weights up and return elbows to the floor.
Close-grip push-up|Arms|Bodyweight|Use a narrower hand position. Keep elbows near the ribcage.
Chest press|Chest|Band|Loop the band across your upper back. Press both hands forward.
One-arm row|Back|Dumbbells|Support your free hand. Draw the weight toward your hip.
Bent-over row|Back|Dumbbells|Hinge forward and bring elbows toward the torso.
Band pull-apart|Back|Band|Hold the band at chest height. Spread your hands and return slowly.
Reverse fly|Back|Dumbbells|Hinge at the hips. Open the arms out to the sides.
Prone W raise|Back|Bodyweight|Lie face down. Form a W with the arms and lift slightly.
Bird dog|Core|Bodyweight|From all fours reach opposite arm and leg away. Switch sides.
Dead bug|Core|Bodyweight|On your back, slowly extend opposite arm and leg. Alternate.
Side plank|Core|Bodyweight|Support yourself on one forearm and the side of your feet or knees.
Glute bridge|Hips|Bodyweight|Lie on your back with knees bent. Lift and lower the hips.
Hip hinge|Hips|Bodyweight|Send hips backward while keeping the torso steady. Stand tall.
Romanian deadlift|Hips|Dumbbells|Hinge with a soft knee bend. Keep weights close to the legs.
Goblet squat|Legs|Dumbbells|Hold one weight at the chest. Sit down and stand back up.
Reverse lunge|Legs|Bodyweight|Step backward, bend both knees and return to standing.
Split squat|Legs|Bodyweight|Keep a split stance. Lower and rise without stepping.
Sit to stand|Legs|Bench|Stand from a stable seat and lower back with control.
Calf raise|Legs|Bodyweight|Use support as needed. Rise onto your toes and lower the heels.
Side steps|Hips|Band|Use a loop above the knees. Step sideways and bring feet closer.
Clamshell|Hips|Bodyweight|Lie on your side with knees bent. Open the upper knee without rolling.
Single-leg bridge|Hips|Bodyweight|Press through one foot to lift the hips. Switch legs.
Hammer curl|Arms|Dumbbells|Keep palms facing inward as you bend and straighten the elbows.
Concentration curl|Arms|Dumbbells|Seated, brace the upper arm against the thigh. Curl slowly.
Tricep kickback|Arms|Dumbbells|Hinge forward. Keep upper arms still while extending elbows.
Band curl|Arms|Band|Stand on the band and curl the handles with elbows by your sides.
Front raise|Shoulders|Dumbbells|Raise the weights in front with soft elbows. Lower slowly.
Wall slide|Shoulders|Bodyweight|Face a wall and slide your forearms upward within a comfortable range.
March in place|Cardio|Bodyweight|Alternate knee lifts with a relaxed arm swing.
Step jack|Cardio|Bodyweight|Tap one foot to the side while lifting the arms. Alternate sides.
Jumping jack|Cardio|Bodyweight|Move feet apart and arms up, then return with a controlled landing.
Mountain climber|Cardio|Bodyweight|From a high plank draw one knee forward at a time.
Shadow boxing|Cardio|Bodyweight|Alternate easy punches and bring each hand back to guard.
Cat and cow|Mobility|Bodyweight|On all fours gently alternate rounding and extending the back.
Shoulder circles|Mobility|Bodyweight|Circle shoulders slowly in both directions.
Ankle rocks|Mobility|Bodyweight|With the heel grounded, move the knee gently forward and back.
Open book|Mobility|Bodyweight|Lie on one side with knees stacked. Rotate your upper arm open.
Thoracic rotation|Mobility|Bodyweight|On all fours, turn the chest gently toward one side, then switch.`
  .split("\n")
  .map((line, i) => {
    const [name, group, gear, tip] = line.split("|");
    return {
      name,
      group,
      gear,
      tip: i < 10 ? moves[name][3] : tip,
      view: i < 10 ? tip : "Manual",
      i,
    };
  });
const byName = (n) => catalogue.find((x) => x.name === n);
function node(tag, text, cls = "") {
  const x = document.createElement(tag);
  x.textContent = text;
  x.className = cls;
  return x;
}
function action(text, fn, cls = "") {
  let b = node("button", text, cls);
  b.type = "button";
  b.onclick = fn;
  return b;
}
function options(id, items) {
  $(id).replaceChildren(...items.map((x) => new Option(x, x)));
}
const dayNames = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const dow = () => (new Date().getDay() + 6) % 7;
const dateOf = (i) => dayAgo(dow() - i);
let plannedSets = 1,
  chosenDay = dow(),
  session = [],
  activeIndex = -1,
  browsingMonth = 0,
  filterDate = "",
  manualItem,
  workingPlan = [],
  sessionSets = 1;
const targetTime = () => ({ Beginner: 30, Intermediate: 45, Advanced: 60 })[settings.level];
const daySlots = { 2: [0, 3], 3: [0, 2, 4], 4: [0, 1, 3, 5], 5: [0, 1, 3, 4, 5] };
function schedule(day) {
  const custom = settings.schedule?.[day];
  if (Array.isArray(custom)) return custom;
  let slot = daySlots[settings.days].indexOf(day);
  if (slot < 0) return [];
  const selection = {
    Balanced: [
      [1, 2, 19, 23, 20],
      [27, 10, 24, 21, 7],
      [28, 2, 19, 23, 9],
    ],
    "Upper body": [
      [2, 19, 39, 13],
      [10, 19, 39, 13],
    ],
    "Lower body": [
      [1, 23, 30, 24],
      [27, 28, 32, 33],
    ],
    Core: [
      [20, 21, 9, 7],
      [22, 3, 20, 21],
    ],
  }[settings.focus];
  let ids = [...selection[slot % selection.length]];
  if (settings.gear === "Dumbbells")
    ids = ids.map((i) => ({ 19: 15, 10: 12, 24: 25, 1: 26, 39: 5 })[i] ?? i);
  if (settings.gear === "Band") ids = ids.map((i) => ({ 19: 17, 10: 14, 23: 31 })[i] ?? i);
  if (settings.objective === "Movement practice") ids = [45, 47, ...ids];
  if (settings.objective === "Conditioning") ids = [40, ...ids, 41];
  return ids.slice(0, +settings.minutes / 5);
}
function updateHome() {
  const list = schedule(dow()),
    has = list.length > 0;
  $("plan").replaceChildren();
  $("planText").textContent = has
    ? settings.objective +
      " · " +
      list.length +
      (list.length === 1 ? " exercise · " : " exercises · ") +
      settings.rounds +
      (+settings.rounds === 1 ? " set each" : " sets each")
    : "Recovery day. Choose another day or build your own session.";
  $("todayHeadline").textContent = has ? "Today’s session" : "Scheduled rest";
  $("startPlan").textContent = has ? "Start session →" : "Plan my week →";
  $("startPlan").onclick = () => selectSession();
  list.forEach((i, index) => {
    let x = catalogue[i],
      btn = action(x.name, () => startSession(list, index));
    btn.append(node("span", x.i < 10 ? "Camera ↗" : "Log ↗"));
    $("plan").append(btn);
  });
  $("setup").hidden = settings.configured === true;
  $("libraryTotal").textContent = catalogue.length + " exercises · 10 with camera tracking";
  $("badges").hidden = false;
  if (!run) loadHint();
}
function startSession(list, index = 0, sets = +settings.rounds) {
  plannedSets = sets;
  if (!list.length) return;
  session = [...list];
  activeIndex = index;
  sessionSets = 0;
  openMovement(session[index]);
}
function openMovement(i) {
  const x = catalogue[i];
  if (i >= 10) {
    openManual(i);
    return;
  }
  $("exercise").value = x.name;
  $("duration").value = targetTime();
  $("exercise").onchange();
  show(1);
  updateBanner();
}
function updateBanner() {
  const inSession = activeIndex >= 0;
  $("studioBanner").hidden = !inSession || page !== 1;
  if (inSession)
    $("sessionText").textContent =
      "Exercise " +
      (activeIndex + 1) +
      " of " +
      session.length +
      " · " +
      catalogue[session[activeIndex]].name +
      " · Set " +
      (sessionSets + 1) +
      " of " +
      plannedSets;
}
function stopSession() {
  activeIndex = -1;
  session = [];
  sessionSets = 0;
  updateBanner();
}
function nextMovement() {
  if (activeIndex < 0) {
    reset();
    return;
  }
  sessionSets++;
  if (sessionSets >= plannedSets) {
    sessionSets = 0;
    activeIndex++;
  }
  if (activeIndex >= session.length) {
    stopSession();
    show(2);
    note("Session finished. Your sets are in Progress.");
    return;
  }
  openMovement(session[activeIndex]);
}
function openManual(i, extra) {
  if (stream) stopCamera();
  manualItem = extra || catalogue[i];
  $("manualTitle").textContent = manualItem.name;
  $("manualTip").textContent = manualItem.tip;
  $("manualForm").reset();
  $("manualSecs").value = targetTime();
  $("manualInfo").textContent =
    activeIndex >= 0
      ? "Exercise " +
        (activeIndex + 1) +
        " of " +
        session.length +
        " · Set " +
        (sessionSets + 1) +
        " of " +
        plannedSets
      : "Manual entry";
  $("manual").showModal();
}
function manualSave(e) {
  e.preventDefault();
  const reps = +$("manualReps").value,
    seconds = +$("manualSecs").value;
  if (!reps && !seconds) return note("Enter repetitions or seconds.");
  const meta = {
    manual: true,
    kg: +$("manualLoad").value,
    rir: $("manualEffort").value,
    energy: kcal(seconds),
  };
  $("saveManual").disabled = true;
  api("save", { exercise: manualItem.name, reps, seconds, uid: crypto.randomUUID(), hold: 0, meta })
    .then((p) => {
      render(p);
      $("manual").close();
      note("Set saved");
      if (activeIndex >= 0) nextMovement();
    })
    .finally(() => ($("saveManual").disabled = false));
}
async function saveConfig(update) {
  const cfg = { ...settings, ...update };
  render(await api("profile", { settings: cfg }));
}
function library() {
  if(window.cloudSession) cloudSession.extras();
  const term = $("search").value.trim().toLowerCase();
  $("tiles").replaceChildren();
  let count = 0;
  for (const x of catalogue) {
    const star = settings.favourites.includes(x.i);
    if (
      ![x.name, x.group, x.gear].join(" ").toLowerCase().includes(term) ||
      !["All groups", x.group].includes($("muscle").value) ||
      !["All equipment", x.gear].includes($("equipment").value)
    )
      continue;
    if (
      ($("mode").value === "Camera" && x.i >= 10) ||
      ($("mode").value === "Manual" && x.i < 10) ||
      ($("mode").value === "Favourites" && !star)
    )
      continue;
    count++;
    const card = node("section", "", "tile"),
      line = node("div", "", "flow");
    const fav = action(
      star ? "★" : "☆",
      async () => {
        await saveConfig({
          favourites: star
            ? settings.favourites.filter((i) => i !== x.i)
            : [...settings.favourites, x.i],
        });
        library();
      },
      "ghost star",
    );
    fav.setAttribute("aria-label", (star ? "Unfavourite " : "Favourite ") + x.name);
    line.append(
      node("span", x.i < 10 ? "Camera · " + x.view : "Manual", x.i < 10 ? "chip ai" : "chip"),
      fav,
    );
    card.append(
      line,
      node("h3", x.name),
      node("small", x.group + " · " + x.gear),
      node("p", x.tip),
    );
    const actions = node("div", "", "flow");
    actions.append(
      action(x.i < 10 ? "Train" : "Log set", () => {
        stopSession();
        openMovement(x.i);
      }),
    );
    if (x.i < 10)
      actions.append(
        action(
          "Demo",
          () => {
            $("exercise").value = x.name;
            $("exercise").onchange();
            $("demo").click();
          },
          "ghost",
        ),
      );
    actions.append(
      action(
        "+ Plan",
        () => {
          show(6);
          $("builderItem").value = x.i;
          addMove();
        },
        "ghost",
      ),
    );
    card.append(actions);
    $("tiles").append(card);
  }
  $("libraryTotal").textContent = count + " of " + catalogue.length + " exercises";
  if (!count) $("tiles").append(node("p", "No matches. Try fewer filters."));
}
function planner() {
  $("weekRows").replaceChildren();
  dayNames.forEach((d, i) => {
    let row = node("div", "", "weekRow" + (i === dow() ? " today" : "")),
      ids = schedule(i);
    row.append(
      node("strong", d + " " + Number(dateOf(i).slice(-2))),
      node("div", ids.map((n) => catalogue[n].name).join(" · ") || "Rest"),
      action(
        "Edit",
        () => {
          chosenDay = i;
          editPlan();
        },
        i === chosenDay ? "" : "ghost",
      ),
    );
    $("weekRows").append(row);
  });
}
function editPlan() {
  workingPlan = [...schedule(chosenDay)];
  planner();
  draft();
}
function draft() {
  $("editing").textContent = dayNames[chosenDay] + " routine";
  $("customList").replaceChildren();
  workingPlan.forEach((idx, k) => {
    const row = node("div", "", "flow");
    row.append(
      node("span", catalogue[idx].name),
      action(
        "↑",
        () => {
          if (k) {
            workingPlan.splice(k - 1, 0, ...workingPlan.splice(k, 1));
            draft();
          }
        },
        "ghost",
      ),
      action(
        "Remove",
        () => {
          workingPlan.splice(k, 1);
          draft();
        },
        "ghost",
      ),
    );
    $("customList").append(row);
  });
  if (!workingPlan.length) $("customList").append(node("p", "Empty day · Save to schedule rest."));
  $("tryPlan").disabled = !workingPlan.length;
}
function addMove() {
  if (workingPlan.length >= 12) return note("A session holds up to 12 exercises.");
  workingPlan.push(+$("builderItem").value);
  draft();
}
async function saveDay(reset = false) {
  const schedule = { ...settings.schedule };
  if (reset) delete schedule[chosenDay];
  else schedule[chosenDay] = [...workingPlan];
  await saveConfig({ schedule });
  editPlan();
  note("Weekly schedule updated");
}
function loadHint() {
  const prior = profile.history.filter((r) => r[0] === exercise());
  const last = prior[0];
  $("load").value = last?.[7]?.kg || "";
  $("assist").textContent = last
    ? "Last set · " + last[1] + " reps · " + (last[7]?.kg || 0) + " kg external load · " + last[3]
    : "Log external weight only. Leave blank for bodyweight.";
  if (
    last &&
    last[7]?.rir !== "0" &&
    prior.length >= 2 &&
    prior
      .slice(0, 2)
      .every(
        (r) => +r[7]?.rir >= 2 && r[7]?.kg === last[7]?.kg && r[7]?.clean >= +settings.repTarget,
      )
  )
    $("assist").textContent +=
      " · Two sets met your target with reps to spare. Review your next target.";
}
function calendar() {
  const m = new Date();
  m.setDate(1);
  m.setMonth(m.getMonth() + browsingMonth);
  $("calendarTitle").textContent = m.toLocaleDateString("en", { month: "long", year: "numeric" });
  const panel = $("month");
  panel.replaceChildren(...dayNames.map((n) => node("small", n)));
  for (let i = 0; i < (m.getDay() + 6) % 7; i++) panel.append(node("span", ""));
  const month = m.getMonth();
  while (m.getMonth() === month) {
    const key = dateKey(m),
      logs = profile.history.filter((r) => r[3] === key);
    const btn = action(
      m.getDate(),
      () => {
        filterDate = filterDate === key ? "" : key;
        calendar();
      },
      (logs.length ? "logged" : "") + (filterDate === key ? " chosen" : ""),
    );
    btn.title = key + " · " + logs.length + " sets";
    panel.append(btn);
    m.setDate(m.getDate() + 1);
  }
  const filtered = profile.history.filter((r) => !filterDate || r[3] === filterDate);
  $("logFilter").textContent = filterDate
    ? filterDate + " · " + filtered.length + " sets · Clear filter"
    : "All dates";
  $("history").replaceChildren();
  for (const [ex, reps, seconds, date, _, id, hold, v] of filtered) {
    const row = node("div", "", "row entry");
    for (let txt of [ex, ex === "Plank" ? hold + "s aligned" : reps + " reps", seconds + "s", date])
      row.append(node("span", txt));
    if (v) {
      let extra = [
        v.manual ? "Manual" : "Camera",
        v.kg != null ? v.kg + " kg" : "",
        v.rir ? "RIR " + v.rir : "",
        v.clean != null
          ? v.clean +
            " within target · " +
            v.flagged +
            " flagged · " +
            v.partial +
            " partial · " +
            v.gaps +
            " tracking gaps"
          : "",
        v.tempo ? v.tempo + "s / rep" : "",
      ].filter(Boolean);
      row.append(node("div", extra.join("  ·  "), "detail"));
    }
    $("history").append(row);
  }
  if (!filtered.length) $("history").textContent = "No sets logged for this period.";
  $("records").replaceChildren();
  const best = new Map();
  for (let [ex, reps, s, d, _, id, hold, v] of profile.history) {
    let score = ex === "Plank" ? hold : reps;
    if (!best.has(ex) || score > best.get(ex)[0]) best.set(ex, [score, d, v?.kg]);
  }
  for (let [ex, [score, date, kg]] of best)
    $("records").append(
      node(
        "p",
        ex +
          " · " +
          score +
          (ex === "Plank" ? "s" : " reps") +
          (kg ? " at " + kg + " kg" : "") +
          " · " +
          date,
        "fine",
      ),
    );
  if (!best.size) $("records").textContent = "Your best set for each exercise will appear here.";
}
// Pose-only review buffers are intentionally ephemeral.
let frames = [],
  events = [],
  clean = 0,
  flagged = 0,
  partial = 0,
  gaps = 0,
  missing = false,
  effortStart = 0,
  warning = "",
  speeds = [],
  lastPose = 0,
  activeWarning = 0;
function newReview() {
  frames = [];
  events = [];
  clean = flagged = partial = gaps = 0;
  missing = false;
  effortStart = 0;
  warning = "";
  speeds = [];
  lastPose = 0;
  activeWarning = 0;
  $("coachstats").textContent = "Tracking started";
}
function reviewEvent(text) {
  events.push({ text, frame: Math.max(0, frames.length - 1) });
}
function lost() {
  if (run && !paused && !missing) {
    missing = true;
    gaps++;
    reviewEvent("Tracking interrupted");
    effortStart = 0;
    warning = "";
    activeWarning = 0;
  }
}
function monitor(p, ids, s, now, a, home, end, error, msg) {
  const marked = ids.map((i) => i + s);
  const colour = error > 18 ? "#ff7664" : error > 10 ? "#ffe367" : "#69f9b3";
  ctx.strokeStyle = colour;
  ctx.lineWidth = 6;
  ctx.beginPath();
  marked.forEach((j, k) => (k ? ctx.lineTo(...p[j]) : ctx.moveTo(...p[j])));
  ctx.stroke();
  marked.forEach((j) => {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.arc(p[j][0], p[j][1], 7, 0, Math.PI * 2);
    ctx.fill();
  });
  if (!run || paused) return;
  if (lastPose && now - lastPose > 500) lost();
  lastPose = now;
  missing = false;
  if ($("allowReview").checked && (!frames.length || now - frames.at(-1).time >= 95)) {
    frames.push({
      time: now,
      pose: p.map(([x, y, v]) => (v > 0.55 ? [x / canvas.width, y / canvas.height] : null)),
      marked,
      colour,
      msg: error > 18 ? msg : "Tracking",
      ratio: canvas.width / canvas.height,
    });
  }
  if (exercise() === "Plank") return;
  let amount = (a - home) / (end - home);
  if (cycle.phase === 1 && amount > 0.32 && !effortStart) {
    effortStart = now;
    warning = "";
    activeWarning = 0;
  }
  if (effortStart) {
    if (error > 18) {
      if (!activeWarning) activeWarning = now;
      if (now - activeWarning >= 100) warning = msg;
    } else activeWarning = 0;
    if (cycle.phase === 1 && amount < 0.04 && now - effortStart > 300) {
      partial++;
      reviewEvent("Partial · returned before target");
      effortStart = 0;
      warning = "";
    }
  }
}
function closeRep(now) {
  const secs = effortStart ? (now - effortStart) / 1000 : 0;
  if (secs) speeds.push(secs);
  if (warning) flagged++;
  else clean++;
  reviewEvent(
    "Rep " +
      total +
      " · " +
      (warning || "Within targets") +
      (secs ? " · " + secs.toFixed(1) + "s" : ""),
  );
  $("coachstats").textContent =
    clean + " within targets · " + flagged + " flagged · " + partial + " partial";
  effortStart = 0;
  warning = "";
  activeWarning = 0;
}
function reviewMeta() {
  return {
    kg: +$("load").value,
    clean: exercise() === "Plank" ? null : clean,
    flagged,
    partial,
    gaps,
    tempo: speeds.length ? +(speeds.reduce((a, b) => a + b, 0) / speeds.length).toFixed(1) : null,
    notes: events.map((e) => e.text),
  };
}
function drawReview() {
  const f = frames[+$("seek").value];
  if (!f) return;
  const c = $("replay"),
    g = c.getContext("2d");
  c.width = 480;
  c.height = Math.min(520, 480 / f.ratio);
  let w = Math.min(c.width, c.height * f.ratio),
    x0 = (480 - w) / 2;
  const xy = (i) => [x0 + (1 - f.pose[i][0]) * w, f.pose[i][1] * c.height];
  g.lineWidth = 4;
  g.lineCap = "round";
  for (const line of [
    [11, 12, 24, 23, 11],
    [15, 13, 11],
    [12, 14, 16],
    [23, 25, 27],
    [24, 26, 28],
    f.marked,
  ]) {
    g.strokeStyle = line === f.marked ? f.colour : "#93cec1";
    for (let i = 1; i < line.length; i++)
      if (f.pose[line[i - 1]] && f.pose[line[i]]) {
        g.beginPath();
        g.moveTo(...xy(line[i - 1]));
        g.lineTo(...xy(line[i]));
        g.stroke();
      }
  }
  f.pose.forEach((pt, j) => {
    if (pt) {
      g.fillStyle = f.marked.includes(j) ? f.colour : "#fff";
      g.beginPath();
      g.arc(...xy(j), j < 11 ? 2 : 5, 0, 7);
      g.fill();
    }
  });
  $("frameInfo").textContent = ((f.time - frames[0].time) / 1000).toFixed(1) + "s · " + f.msg;
}
function recapDetails() {
  $("reviewBox").hidden = !frames.length;
  $("seek").max = Math.max(0, frames.length - 1);
  $("seek").value = 0;
  drawReview();
  $("reviewList").replaceChildren();
  for (const event of events) {
    const btn = action(event.text, () => {
      $("seek").value = event.frame;
      drawReview();
    });
    btn.disabled = !frames.length;
    $("reviewList").append(btn);
  }
  $("effort").value = "";
  $("effortSaved").textContent = "";
  $("goNext").textContent =
    activeIndex < 0
      ? "Next set"
      : sessionSets + 1 < plannedSets
        ? "Repeat exercise"
        : activeIndex + 1 < session.length
          ? "Next exercise"
          : "Finish session";
}
function initStudio() {
  options("muscle", ["All groups", ...new Set(catalogue.map((x) => x.group))]);
  options("equipment", ["All equipment", ...new Set(catalogue.map((x) => x.gear))]);
  for (const x of catalogue) $("builderItem").add(new Option(x.name, x.i));
  for (const id of ["search", "muscle", "equipment", "mode"]) $(id).oninput = library;
  $("manualForm").onsubmit = manualSave;
  $("manual").oncancel = stopSession;
  $("seek").oninput = drawReview;
  $("playback").onclick = () => {
    if (+$("seek").value >= frames.length - 1) $("seek").value = 0;
    clearInterval(window.playing);
    window.playing = setInterval(() => {
      if (!$("result").open || +$("seek").value >= frames.length - 1)
        return clearInterval(window.playing);
      $("seek").value = +$("seek").value + 1;
      drawReview();
    }, 110);
  };
  $("effort").onchange = async () => {
    $("effortSaved").textContent = "Saving…";
    $("goNext").disabled = true;
    try {
      render(await api("effort", { uid, rir: $("effort").value }));
      $("effortSaved").textContent = "Saved";
    } finally {
      $("goNext").disabled = false;
    }
  };
  $("goNext").onclick = () => {
    $("result").close();
    reset();
    nextMovement();
  };
  $("result").onclose = () => {
    clearInterval(window.playing);
    frames = [];
    $("replay").width = 480;
  };
  $("reference").onchange = () => {
    $("ghost").hidden = !$("reference").checked;
  };
  setInterval(() => {
    if (page === 1 && stream && $("reference").checked && !$("guide").open) {
      drawDemo(performance.now());
      $("ghost").innerHTML = '<svg viewBox="0 -30 216 240">' + $("figure").innerHTML + "</svg>";
    }
  }, 100);
  $("exercise").addEventListener("change", () => {
    stopSession();
    loadHint();
  });
  $("enableQuick").onclick = () => {
    show(4);
    $("nickname").focus();
  };
  $("peek").onclick = () => {
    $("tour").showModal();
  };
}
initStudio();

// Local history queries use only the active profile. No external model or network.
function answerHistory(input) {
  const q = input.trim().toLowerCase();
  const h = profile.history,
    week = h.filter((r) => r[3] >= dayAgo(6));
  const add = (rows, k) => rows.reduce((a, r) => a + r[k], 0);
  const match = catalogue.find((x) => q.includes(x.name.toLowerCase().replace(/s$/, "")));
  if (match) {
    const list = h.filter((r) => r[0] === match.name);
    if (!list.length)
      return "No logged sets for " + match.name + ". Find it in Library. " + match.tip;
    const [n, r, s, d, _, id, hold, v] = list[0];
    const last = [
      d,
      n,
      hold ? hold + "s aligned" : r + " reps",
      s + "s set",
      v?.kg ? v.kg + " kg external load" : "",
      v?.rir ? "RIR " + v.rir : "",
    ].filter(Boolean);
    return last.join(" · ") + ". " + list.length + " sets on record. " + match.tip;
  }
  if (/deviation|flag|form|mistake|cue/.test(q)) {
    const counts = new Map();
    for (const row of week)
      for (const text of row[7]?.notes || []) {
        const cue = text.split(" · ")[1];
        if (text.startsWith("Rep ") && cue && cue !== "Within targets")
          counts.set(cue, (counts.get(cue) || 0) + 1);
      }
    const top = [...counts].sort((a, b) => b[1] - a[1]).slice(0, 3);
    return top.length
      ? "Most frequent flags this week: " +
          top.map(([name, num]) => name + " (" + num + ")").join(", ") +
          ". Review the demo and camera view."
      : "No flagged rep notes in the last seven days. This cannot establish technique quality.";
  }
  if (/load|volume|weight/.test(q)) {
    const rows = week.filter((r) => r[7]?.kg > 0 && r[1]);
    return rows.length
      ? "Logged external volume over seven days: " +
          rows.reduce((a, r) => a + r[7].kg * r[1], 0).toFixed(1) +
          " kg across " +
          rows.length +
          " loaded sets. Compare similar exercises using consistent loads."
      : "No loaded reps in seven days. Enter the combined external weight before you start a set.";
  }
  if (/week|progress|compare/.test(q)) {
    const prior = h.filter((r) => r[3] < dayAgo(6) && r[3] >= dayAgo(13));
    return (
      "Last seven days: " +
      week.length +
      " sets, " +
      add(week, 1) +
      " reps and " +
      add(week, 2) +
      " seconds. Previous seven days: " +
      prior.length +
      " sets, " +
      add(prior, 1) +
      " reps and " +
      add(prior, 2) +
      " seconds."
    );
  }
  if (/today|plan|next/.test(q)) {
    const ids = schedule(dow());
    return ids.length
      ? "Scheduled today: " +
          ids.map((i) => catalogue[i].name).join(", ") +
          ". " +
          settings.rounds +
          " sets each. Use Plan to substitute movements."
      : "Today is a scheduled rest day. Open Plan to review upcoming sessions.";
  }
  return "Try a movement name from Library or ask about today’s plan, weekly progress, technique flags or external load.";
}
$("askForm").onsubmit = (e) => {
  e.preventDefault();
  $("response").textContent = answerHistory($("question").value);
};
for (const example of ["Today’s plan", "Weekly progress", "Form flags", "Training volume"])
  $("prompts").append(
    action(
      example,
      () => {
        $("question").value = example;
        $("response").textContent = answerHistory(example);
      },
      "ghost compact",
    ),
  );
$("help").onclick = () => {
  $("advisor").showModal();
};
function selectSession() {
  const ids = schedule(dow());
  if (!ids.length) return show(6);
  $("sessionChoice").textContent = ids.map((i) => catalogue[i].name).join("  ·  ");
  $("checkIn").showModal();
}
$("checkIn").onclick = (e) => {
  const mode = e.target.dataset.choice;
  if (!mode) return;
  $("checkIn").close();
  if (mode === "rest") return note("Rest selected. Your weekly plan is unchanged.");
  const ids = schedule(dow());
  startSession(
    mode === "short" ? ids.slice(0, 2) : ids,
    0,
    mode === "short" ? 1 : +settings.rounds,
  );
};
$("report").onclick = () => {
  filterDate = "";
  calendar();
  window.print();
};
