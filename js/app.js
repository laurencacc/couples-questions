import { QUESTIONS } from "./questions.js?v=3";
import { createBackend, localDay } from "./backend.js?v=3";

const app = document.getElementById("app");

const state = {
  backend: null,
  user: null,
  me: null,
  couple: null,
  partner: null,
  view: "today",
  day: null,
  question: null,
  dayData: null,
  history: [],
  aiTried: new Set(),
  animated: new Set(), // days whose reveal animation has already played
  pairMode: "start", // "start", "join" or "back"
  flash: "",
  busy: false,
};

// ---------------------------------------------------------------------------
// Picking today's question
// ---------------------------------------------------------------------------
// Each couple gets their own shuffled order, so every question comes up
// once before any repeats. Both partners compute the same order.

function hashString(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function seededRandom(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function questionOrder(coupleId) {
  const order = QUESTIONS.map((_, i) => i);
  const rand = seededRandom(hashString(coupleId));
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

function daysBetween(from, to) {
  return Math.round((Date.parse(to + "T00:00:00Z") - Date.parse(from + "T00:00:00Z")) / 86400000);
}

function questionForDay(couple, day) {
  const order = questionOrder(couple.id);
  const n = order.length;
  const index = daysBetween(couple.start_date, day);
  return QUESTIONS[order[((index % n) + n) % n]];
}

function questionById(id) {
  return QUESTIONS.find((q) => q.id === id) || { id, theme: "", text: "(This question was removed.)" };
}

// ---------------------------------------------------------------------------
// Scoring
// ---------------------------------------------------------------------------
// A guess is "spot on" (2 points), "close" (1) or "not quite" (0).
// The person whose answer it was has the final say. Until they decide,
// we use the AI's score as a stand-in.

const POINTS = { match: 2, close: 1, miss: 0 };
const VERDICT_WORDS = { match: "Spot on", close: "Close", miss: "Not quite" };

function guessLevel(row) {
  if (!row) return null;
  if (row.verdict) return row.verdict;
  if (row.ai_score == null) return null;
  if (row.ai_score >= 75) return "match";
  if (row.ai_score >= 45) return "close";
  return "miss";
}

function dayScore(rowA, rowB) {
  return (POINTS[guessLevel(rowA)] ?? 0) + (POINTS[guessLevel(rowB)] ?? 0);
}

const SCORE_LINES = [
  "The brain cell is on vacation.",
  "The brain cell was busy today.",
  "Half a brain cell each. Fair.",
  "Mostly in sync.",
  "Fully synced. One brain cell, perfectly shared.",
];

function streak(history, today) {
  const complete = new Set();
  const byDay = {};
  for (const row of history) (byDay[row.day] ||= []).push(row);
  for (const [day, rows] of Object.entries(byDay)) if (rows.length === 2) complete.add(day);

  let count = 0;
  let cursor = today;
  if (!complete.has(cursor)) cursor = shiftDay(cursor, -1);
  while (complete.has(cursor)) {
    count++;
    cursor = shiftDay(cursor, -1);
  }
  return count;
}

function shiftDay(day, delta) {
  const d = new Date(day + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}

// ---------------------------------------------------------------------------
// The brain cell picture
// ---------------------------------------------------------------------------
// Two lobes joined in the middle.
//   Left lobe:  your guess about your partner (your partner makes the call).
//   Right lobe: your partner's guess about you (you make the call).
// Each lobe turns the color of the call: Spot on, Close, or Not quite.
// Until someone makes the call, it shows the AI's guess, faded with a dashed edge.

function lobeState(row) {
  const level = guessLevel(row);
  return { level, final: !!row?.verdict };
}

function brainCell({ left = {}, right = {}, joined = false, size = "big", label = "", animate = false }) {
  const lobe = (side, { level = null, final = true }) => {
    const d =
      side === "left"
        ? "M96 60 C96 31 77 15 54 17 C30 19 13 37 15 61 C17 86 35 103 58 101 C80 99 96 87 96 60 Z"
        : "M104 60 C104 31 123 15 146 17 C170 19 187 37 185 61 C183 86 165 103 142 101 C120 99 104 87 104 60 Z";
    const colored = level === "match" || level === "close" || level === "miss";
    const guess = colored && !final ? "is-guess" : "";
    const id = `clip-${side}-${Math.random().toString(36).slice(2, 8)}`;
    // The AI's guess shows as stripes in the call's color; a real call is solid.
    const stripes = guess
      ? `<pattern id="s-${id}" patternUnits="userSpaceOnUse" width="14" height="14" patternTransform="rotate(45)">
           <rect width="14" height="14" fill="var(--lobe)"/><rect width="7" height="14" class="f-${level}"/>
         </pattern>`
      : "";
    return `
      <clipPath id="${id}"><path d="${d}"/></clipPath>${stripes}
      <path d="${d}" class="lobe ${level === "locked" ? "lobe-locked" : ""}"/>
      ${colored ? `<g clip-path="url(#${id})">
        <rect class="lobe-fill lobe-fill-${side} f-${level} ${guess}" x="0" y="10" width="200" height="100"
          ${guess ? `style="fill:url(#s-${id})"` : ""}/>
      </g>` : ""}
      <path d="${d}" class="lobe-outline ${guess}"/>`;
  };

  return `
    <svg class="cell cell-${size} ${joined ? "is-joined" : ""} ${animate ? "animate" : ""}"
      viewBox="0 0 200 120" role="img" aria-label="${escape(label)}">
      ${size === "tiny" ? "" : `<g class="dendrites">
        <path d="M18 44 C8 38 6 28 2 22"/><circle cx="2" cy="22" r="2.5"/>
        <path d="M16 74 C6 80 4 92 6 100"/><circle cx="6" cy="100" r="2.5"/>
        <path d="M182 44 C192 38 194 28 198 22"/><circle cx="198" cy="22" r="2.5"/>
        <path d="M184 74 C194 80 196 92 194 100"/><circle cx="194" cy="100" r="2.5"/>
      </g>`}
      ${lobe("left", left)}
      ${lobe("right", right)}
      <path class="bridge" d="M88 53 Q100 47 112 53 L112 67 Q100 73 88 67 Z"/>
    </svg>`;
}

// The tally: one tiny brain cell per day, oldest first, plus a count of
// each kind of call.
function tallyHtml() {
  const myId = state.user.id;
  const byDay = {};
  for (const row of state.history) (byDay[row.day] ||= []).push(row);
  const days = Object.keys(byDay).sort();

  const counts = { match: 0, close: 0, miss: 0 };
  const cells = days.map((day) => {
    const rows = byDay[day];
    const mine = rows.find((r) => r.user_id === myId);
    const theirs = rows.find((r) => r.user_id !== myId);
    const date = new Date(day + "T12:00:00Z").toLocaleDateString(undefined, {
      month: "short", day: "numeric", timeZone: "UTC",
    });
    if (!mine || !theirs) {
      return `<li title="${date}: skipped">${brainCell({ size: "tiny", label: `${date}: skipped` })}</li>`;
    }
    const left = lobeState(mine);
    const right = lobeState(theirs);
    for (const s of [left, right]) if (s.level in counts) counts[s.level]++;
    const text = `${date}: ${dayScore(mine, theirs)} of 4`;
    return `<li title="${text}">${brainCell({ left, right, joined: true, size: "tiny", label: text })}</li>`;
  });

  if (!cells.length) return "";
  const count = (level) =>
    `<li><span class="dot f-${level}" aria-hidden="true"></span>${counts[level]} ${VERDICT_WORDS[level].toLowerCase()}</li>`;
  return `
    <section class="tally">
      <h2>Every day so far</h2>
      <ol class="tally-cells">${cells.join("")}</ol>
      <ul class="tally-counts">${count("match")}${count("close")}${count("miss")}</ul>
    </section>`;
}

// ---------------------------------------------------------------------------
// Screens
// ---------------------------------------------------------------------------

function escape(text) {
  return String(text ?? "")
    .replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;").replaceAll("'", "&#39;");
}

function flashHtml() {
  return state.flash ? `<p class="flash" role="alert">${escape(state.flash)}</p>` : "";
}

function demoBar() {
  if (state.backend?.mode !== "demo") return "";
  const who = state.me?.nickname || (state.backend.user.id === "demo-a" ? "Partner A" : "Partner B");
  const offset = state.backend.dayOffset;
  return `
    <div class="demo-bar">
      <p>Demo mode. Saved in this browser only. You're playing as <strong>${escape(who)}</strong>${
        offset ? `, ${offset} day${offset > 1 ? "s" : ""} in the future` : ""
      }.</p>
      <div class="demo-actions">
        <button data-action="demo-switch">Switch partner</button>
        <button data-action="demo-skip">Skip to tomorrow</button>
        <button data-action="demo-reset">Start over</button>
      </div>
    </div>`;
}

function pairScreen() {
  const mode = state.pairMode;
  const choice = (value, text) =>
    `<button type="button" class="choice ${mode === value ? "is-current" : ""}" data-action="pair-mode"
      data-mode="${value}" aria-pressed="${mode === value}">${text}</button>`;

  const codeField = `
    <label for="paircode">Pair code</label>
    <input id="paircode" name="paircode" maxlength="6" autocapitalize="characters"
      autocomplete="off" spellcheck="false" placeholder="e.g. K7MPQ2" required>`;
  const nameField = `
    <label for="nickname">${mode === "back" ? "Your name in the app" : "What should your partner call you?"}</label>
    <input id="nickname" name="nickname" maxlength="30" required autocomplete="nickname">`;
  const pinField = `
    <label for="pin">${mode === "back" ? "Your PIN" : "Pick a PIN (4 to 8 numbers)"}</label>
    <input id="pin" name="pin" type="password" inputmode="numeric" pattern="[0-9]{4,8}"
      minlength="4" maxlength="8" autocomplete="${mode === "back" ? "current-password" : "new-password"}" required>`;

  const forms = {
    start: `${nameField}${pinField}
      <p class="fine">You'll need your name and PIN to sign in on a new phone.</p>
      <button class="primary" ${state.busy ? "disabled" : ""}>Start a new pair</button>`,
    join: `${codeField}${nameField}${pinField}
      <p class="fine">You'll need your name and PIN to sign in on a new phone.</p>
      <button class="primary" ${state.busy ? "disabled" : ""}>Join their pair</button>`,
    back: `${codeField}${nameField}${pinField}
      <button class="primary" ${state.busy ? "disabled" : ""}>Sign back in</button>`,
  };

  return `
    <section class="intro">
      <h1 class="wordmark">Sharing a Brain Cell</h1>
      ${brainCell({ left: { level: "match" }, right: { level: "close" }, joined: true, label: "A brain cell with two lobes" })}
      <p class="lede">One question a day. Answer it for yourself, then guess what your partner said.</p>
      <div class="choices" role="group" aria-label="How do you want to start?">
        ${choice("start", "Start a pair")}${choice("join", "Join a pair")}${choice("back", "Sign back in")}
      </div>
      <form data-form="pair" class="stack">${forms[mode]}</form>
      ${flashHtml()}
    </section>`;
}

function waitingForPartnerScreen() {
  return `
    <section class="intro">
      <h1 class="wordmark">Sharing a Brain Cell</h1>
      <h2>Send this code to your partner</h2>
      <p class="pair-code" aria-label="Pair code">${escape(state.couple.code)}</p>
      <p>Your first question shows up as soon as they join.</p>
      <div class="row">
        <button class="primary" data-action="share-code">Share code</button>
        <button data-action="refresh">Check if they joined</button>
      </div>
      ${flashHtml()}
    </section>`;
}

function nav() {
  const tab = (view, text) =>
    `<button class="tab ${state.view === view ? "is-current" : ""}" data-action="view" data-view="${view}"
      ${state.view === view ? 'aria-current="page"' : ""}>${text}</button>`;
  return `<nav class="tabs" aria-label="Main">${tab("today", "Today")}${tab("history", "Past days")}${tab("settings", "Settings")}</nav>`;
}

function header() {
  const days = daysBetween(state.couple.start_date, state.day) + 1;
  const s = streak(state.history, state.day);
  return `
    <header class="top">
      <p class="wordmark small">Sharing a Brain Cell</p>
      <p class="meta">Day ${days}${s > 1 ? `<span class="streak">${s}-day streak</span>` : ""}</p>
    </header>`;
}

function todayScreen() {
  const { mine, theirs, partnerDone } = state.dayData;
  const q = state.question;
  const partnerName = escape(state.partner.nickname);

  const questionBlock = `
    <article class="question">
      <h1>${escape(q.text)}</h1>
      ${q.theme ? `<p class="theme">${escape(q.theme)}</p>` : ""}
    </article>`;

  // 1. Not answered yet
  if (!mine) {
    return `
      ${questionBlock}
      <form data-form="answer" class="stack answer-form">
        <label for="self">Your answer</label>
        <textarea id="self" name="self" rows="2" maxlength="300" required></textarea>
        <label for="guess">What will ${partnerName} say?</label>
        <textarea id="guess" name="guess" rows="2" maxlength="300" required></textarea>
        <p class="fine">Keep it short. A few words is perfect. ${
          partnerDone ? `${partnerName} already answered.` : ""
        }</p>
        <button class="primary" ${state.busy ? "disabled" : ""}>Lock in my answers</button>
      </form>
      ${flashHtml()}
      ${tallyHtml()}`;
  }

  // 2. You answered, partner hasn't
  if (!theirs) {
    return `
      ${questionBlock}
      ${brainCell({ left: { level: "locked" }, label: "Your half is in. Waiting for your partner." })}
      <h2>Locked in. Waiting for ${partnerName}.</h2>
      <dl class="pair">
        <div><dt>You said</dt><dd>${escape(mine.self_answer)}</dd></div>
        <div><dt>Your guess for ${partnerName}</dt><dd>${escape(mine.guess)}</dd></div>
      </dl>
      <p>You'll both see the results once ${partnerName} answers.</p>
      <button data-action="refresh">Check again</button>
      ${flashHtml()}
      ${tallyHtml()}`;
  }

  // 3. Both answered: the reveal
  const left = lobeState(mine);
  const right = lobeState(theirs);
  const total = dayScore(mine, theirs);
  const scored = left.level && right.level;
  const bothCalled = left.final && right.final;
  const animate = !state.animated.has(state.day);
  state.animated.add(state.day);

  const aiLine = (row) =>
    row.ai_score == null
      ? `<p class="ai">No AI score yet.</p>`
      : `<p class="ai">AI: ${row.ai_score}/100. ${escape(row.ai_reason || "")}</p>`;

  const verdictButtons = (row) => `
    <div class="verdicts" role="group" aria-label="How close was ${partnerName}'s guess?">
      ${["match", "close", "miss"].map((v) => `
        <button data-action="verdict" data-id="${row.id}" data-verdict="${v}"
          class="${row.verdict === v ? "is-picked" : ""}" aria-pressed="${row.verdict === v}">
          <span class="dot f-${v}" aria-hidden="true"></span>${VERDICT_WORDS[v]}</button>`).join("")}
    </div>`;

  return `
    ${questionBlock}
    <div class="reveal">
      ${brainCell({
        left, right, joined: true, animate,
        label: `Today's score: ${total} out of 4`,
      })}
      <p class="lobe-labels" aria-hidden="true"><span>Your guess</span><span>${partnerName}'s guess</span></p>
      <p class="score"><strong>${total} of 4.</strong> ${scored ? SCORE_LINES[total] : "Scoring…"}</p>
      ${scored && !bothCalled ? `<p class="fine">Stripes mean it's the AI's guess. It turns solid once the call is made.</p>` : ""}
    </div>

    <section class="result">
      <h2>How well ${partnerName} knows you</h2>
      <dl class="pair">
        <div><dt>You said</dt><dd>${escape(mine.self_answer)}</dd></div>
        <div><dt>${partnerName} guessed</dt><dd>${escape(theirs.guess)}</dd></div>
      </dl>
      ${aiLine(theirs)}
      <p class="ask">Your call. How close was it?</p>
      ${verdictButtons(theirs)}
    </section>

    <section class="result">
      <h2>How well you know ${partnerName}</h2>
      <dl class="pair">
        <div><dt>${partnerName} said</dt><dd>${escape(theirs.self_answer)}</dd></div>
        <div><dt>You guessed</dt><dd>${escape(mine.guess)}</dd></div>
      </dl>
      ${aiLine(mine)}
      <p class="ask">${
        mine.verdict
          ? `${partnerName} says: <span class="dot f-${mine.verdict}" aria-hidden="true"></span><strong>${VERDICT_WORDS[mine.verdict]}</strong>`
          : `Waiting for ${partnerName} to judge your guess.`
      }</p>
    </section>
    <p class="fine">Come back tomorrow for a new question.</p>
    ${flashHtml()}
    ${tallyHtml()}`;
}

function historyScreen() {
  const byDay = {};
  for (const row of state.history) (byDay[row.day] ||= []).push(row);
  const days = Object.keys(byDay).filter((d) => d !== state.day).sort().reverse();

  if (!days.length) {
    return `<h1>Past days</h1>${tallyHtml()}<p>Nothing else here yet. Your answers show up here from tomorrow on.</p>`;
  }

  const myId = state.user.id;
  const items = days.map((day) => {
    const rows = byDay[day];
    const mine = rows.find((r) => r.user_id === myId);
    const theirs = rows.find((r) => r.user_id !== myId);
    const q = questionById(rows[0].question_id);
    const date = new Date(day + "T12:00:00Z").toLocaleDateString(undefined, {
      weekday: "short", month: "short", day: "numeric", timeZone: "UTC",
    });

    if (!mine || !theirs) {
      return `<li class="past"><p class="past-date">${date}</p><p class="past-q">${escape(q.text)}</p>
        <p class="fine">${mine ? `${escape(state.partner.nickname)} skipped this one.` : "You skipped this one."}</p></li>`;
    }
    const total = dayScore(mine, theirs);
    return `
      <li class="past">
        <details>
          <summary>
            ${brainCell({ left: lobeState(mine), right: lobeState(theirs), joined: true, size: "small", label: `${total} of 4` })}
            <span><span class="past-date">${date}</span><span class="past-q">${escape(q.text)}</span></span>
            <span class="past-score">${total}/4</span>
          </summary>
          <dl class="pair">
            <div><dt>You said</dt><dd>${escape(mine.self_answer)}</dd></div>
            <div><dt>${escape(state.partner.nickname)} guessed</dt><dd>${escape(theirs.guess)}</dd></div>
            <div><dt>${escape(state.partner.nickname)} said</dt><dd>${escape(theirs.self_answer)}</dd></div>
            <div><dt>You guessed</dt><dd>${escape(mine.guess)}</dd></div>
          </dl>
        </details>
      </li>`;
  });

  return `<h1>Past days</h1>${tallyHtml()}<ul class="history">${items.join("")}</ul>`;
}

function settingsScreen() {
  return `
    <h1>Settings</h1>
    <dl class="pair">
      <div><dt>You</dt><dd>${escape(state.me.nickname)}</dd></div>
      <div><dt>Your partner</dt><dd>${escape(state.partner.nickname)}</dd></div>
      <div><dt>Pair code</dt><dd>${escape(state.couple.code)}</dd></div>
      <div><dt>New question each day at midnight in</dt><dd>${escape(state.couple.timezone)}</dd></div>
    </dl>
    <h2>Using another phone?</h2>
    <p>Pick "Sign back in" and enter your pair code, your name, and your PIN.
      Your past answers come with you.</p>
    ${state.backend.mode === "live" ? `
      <p class="fine">Signing out keeps your answers. You'll need your pair code, name and PIN to get back in.</p>
      <button data-action="sign-out">Sign out</button>` : ""}
    <p class="fine">Questions so far: ${QUESTIONS.length} in the bank.</p>`;
}

// ---------------------------------------------------------------------------
// Drawing the page
// ---------------------------------------------------------------------------

function render() {
  let body;
  let withNav = false;
  if (!state.backend) body = `<p class="loading">Loading…</p>`;
  else if (!state.user || !state.me) body = pairScreen();
  else if (!state.partner) body = waitingForPartnerScreen();
  else {
    withNav = true;
    const screens = { today: todayScreen, history: historyScreen, settings: settingsScreen };
    body = header() + `<main>${screens[state.view]()}</main>`;
  }
  // Keep whatever was typed, so a redraw (like after an error) doesn't wipe it.
  const typed = {};
  app.querySelectorAll("input[id], textarea[id]").forEach((el) => (typed[el.id] = el.value));
  app.innerHTML = demoBar() + `<div class="page">${body}</div>` + (withNav ? nav() : "");
  for (const [id, value] of Object.entries(typed)) {
    const el = document.getElementById(id);
    if (el && !el.value) el.value = value;
  }
}

// ---------------------------------------------------------------------------
// Loading data
// ---------------------------------------------------------------------------

async function loadEverything() {
  const b = state.backend;
  state.user = await b.getUser();
  if (!state.user) return render();

  const { me, couple, partner } = await b.getMembership();
  Object.assign(state, { me, couple, partner });
  if (!me || !partner) return render();

  await loadDay();
}

async function loadDay() {
  const b = state.backend;
  state.day = localDay(state.couple.timezone, b.dayOffset || 0);
  state.dayData = await b.getDay(state.day);
  const fromRow = state.dayData.mine?.question_id;
  state.question = fromRow ? questionById(fromRow) : questionForDay(state.couple, state.day);

  // Both answered but no AI score yet? Ask for one (once per visit).
  const { mine, theirs } = state.dayData;
  if (mine && theirs && (mine.ai_score == null || theirs.ai_score == null) && !state.aiTried.has(state.day)) {
    state.aiTried.add(state.day);
    render();
    const ok = await b.runAiCheck(state.day, state.question.text);
    if (ok) state.dayData = await b.getDay(state.day);
  }

  state.history = await b.getHistory();
  render();
}

async function act(fn) {
  state.flash = "";
  state.busy = true;
  render();
  try {
    await fn();
  } catch (err) {
    state.flash = friendlyError(err);
  } finally {
    state.busy = false;
    render();
  }
}

function friendlyError(err) {
  const msg = err?.message || String(err);
  if (/already in a pair/i.test(msg)) return "You're already in a pair.";
  if (/no pair with that code|doesn't match/i.test(msg)) return "That code doesn't match any pair. Check it and try again.";
  if (/already has two/i.test(msg)) return "That pair already has two people.";
  if (/duplicate key|already answered/i.test(msg)) return "You already answered today.";
  if (/foreign key|members_user_id_fkey/i.test(msg)) return "Your saved login is out of date. Reload the page and try again.";
  if (/anonymous sign-ins are disabled/i.test(msg)) return "Sign-in is turned off. In Supabase, turn on anonymous sign-ins (see README).";
  if (/rate limit/i.test(msg)) return "Too many tries from this network. Wait a bit, then try again.";
  return msg;
}

// ---------------------------------------------------------------------------
// Buttons and forms
// ---------------------------------------------------------------------------

app.addEventListener("submit", (event) => {
  event.preventDefault();
  const form = event.target;
  const data = new FormData(form);
  const b = state.backend;

  switch (form.dataset.form) {
    case "pair":
      return act(async () => {
        const nickname = (data.get("nickname") || "").trim();
        const pin = (data.get("pin") || "").trim();
        const code = (data.get("paircode") || "").trim();
        if (!nickname) throw new Error("Add a name first.");
        if (!/^[0-9]{4,8}$/.test(pin)) throw new Error("Your PIN needs 4 to 8 numbers.");
        if (state.pairMode !== "start" && code.length !== 6) {
          throw new Error("Pair codes have 6 letters and numbers.");
        }

        if (state.pairMode === "start") {
          const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
          await b.createCouple(nickname, tz, pin);
        } else if (state.pairMode === "join") {
          await b.joinCouple(code, nickname, pin);
        } else {
          await b.signBackIn(code, nickname, pin);
        }
        await loadEverything();
      });

    case "answer":
      return act(async () => {
        const selfAnswer = data.get("self").trim();
        const guess = data.get("guess").trim();
        if (!selfAnswer || !guess) throw new Error("Fill in both boxes.");
        await b.submitAnswer({ day: state.day, questionId: state.question.id, selfAnswer, guess });
        await loadDay();
      });
  }
});

app.addEventListener("click", (event) => {
  const button = event.target.closest("[data-action]");
  if (!button) return;
  const b = state.backend;

  switch (button.dataset.action) {
    case "view":
      state.view = button.dataset.view;
      state.flash = "";
      render();
      window.scrollTo(0, 0);
      return;

    case "refresh":
      return act(loadEverything);

    case "verdict":
      return act(async () => {
        await b.setVerdict(button.dataset.id, button.dataset.verdict);
        await loadDay();
      });

    case "share-code": {
      const text = `Join me on Sharing a Brain Cell. Our pair code is ${state.couple.code}. ${location.href}`;
      if (navigator.share) {
        navigator.share({ text }).catch(() => {});
      } else {
        navigator.clipboard?.writeText(text);
        state.flash = "Copied. Paste it in a message to your partner.";
        render();
      }
      return;
    }

    case "pair-mode":
      state.pairMode = button.dataset.mode;
      state.flash = "";
      return render();

    case "sign-out":
      return act(async () => {
        await b.signOut();
        Object.assign(state, { user: null, me: null, couple: null, partner: null, view: "today", pairMode: "back" });
      });

    case "demo-switch":
      b.switchUser();
      state.view = "today";
      return act(loadEverything);

    case "demo-skip":
      b.skipDay();
      return act(loadEverything);

    case "demo-reset":
      b.reset();
      Object.assign(state, { me: null, couple: null, partner: null, view: "today", aiTried: new Set() });
      return act(loadEverything);
  }
});

// Check for your partner's answers when you come back to the app,
// and every 20 seconds while you're waiting on them.
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && state.partner) loadDay().catch(() => {});
});
setInterval(() => {
  const waiting = state.partner && state.view === "today" && state.dayData?.mine && !state.dayData?.theirs;
  const joining = state.me && !state.partner;
  if (document.visibilityState === "visible" && (waiting || joining)) loadEverything().catch(() => {});
}, 20000);

// ---------------------------------------------------------------------------
// Start
// ---------------------------------------------------------------------------

(async function start() {
  render();
  try {
    state.backend = await createBackend();
    state.backend.onAuthChange(() => loadEverything().catch((e) => {
      state.flash = friendlyError(e);
      render();
    }));
    await loadEverything();
  } catch (err) {
    state.flash = friendlyError(err);
    app.innerHTML = `<div class="page">${flashHtml()}</div>`;
  }
})();
