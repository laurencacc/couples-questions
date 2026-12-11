// The data layer. The rest of the app only talks to this file.
// Two versions with the same functions:
//   - SupabaseBackend: the real thing. Data is shared between two phones.
//   - DemoBackend: everything saved in this browser, for trying things out.

import { CONFIG } from "./config.js?v=3";
import { localScore } from "./match.js?v=3";

export async function createBackend() {
  if (CONFIG.SUPABASE_URL && CONFIG.SUPABASE_ANON_KEY) {
    const { createClient } = await import(
      "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm"
    );
    return new SupabaseBackend(createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_ANON_KEY));
  }
  return new DemoBackend();
}

// ---------------------------------------------------------------------------
// Real backend
// ---------------------------------------------------------------------------

class SupabaseBackend {
  constructor(client) {
    this.sb = client;
    this.mode = "live";
    this.user = null;
    this.coupleId = null;
  }

  async getUser() {
    const { data } = await this.sb.auth.getSession();
    if (!data.session) {
      this.user = null;
      return null;
    }
    // Make sure the saved login still exists on the server. If the account
    // was deleted (for example, after a reset), forget it and start fresh.
    const { data: check, error } = await this.sb.auth.getUser();
    if (error && error.status >= 400 && error.status < 500) {
      await this.sb.auth.signOut({ scope: "local" });
      this.user = null;
      return null;
    }
    this.user = check?.user ?? data.session.user;
    return this.user;
  }

  onAuthChange(callback) {
    this.sb.auth.onAuthStateChange((_event, session) => {
      this.user = session?.user ?? null;
      callback(this.user);
    });
  }

  // No email needed. Each phone gets an "anonymous" account the first time
  // you start, join, or sign back in to a pair. Your pair code, name and
  // PIN are how you get back to it on another phone.
  async ensureSession() {
    if (this.user) return;
    const { data, error } = await this.sb.auth.signInAnonymously();
    if (error) throw error;
    this.user = data.user;
  }

  // Runs a database function. If this phone's saved login belongs to an
  // account that was deleted (error 23503), it gets a fresh login and tries once more.
  async rpcFresh(name, args) {
    await this.ensureSession();
    let result = await this.sb.rpc(name, args);
    if (result.error?.code === "23503") {
      await this.sb.auth.signOut({ scope: "local" });
      this.user = null;
      await this.ensureSession();
      result = await this.sb.rpc(name, args);
    }
    return result;
  }

  async signBackIn(code, nickname, pin) {
    const { data, error } = await this.rpcFresh("sign_back_in", {
      p_code: code.trim().toUpperCase(),
      p_nickname: nickname,
      p_pin: pin,
    });
    if (error) throw error;
    if (data === "wrong_pin") throw new Error("That PIN is wrong.");
  }

  async signOut() {
    await this.sb.auth.signOut();
  }

  async getMembership() {
    const uid = this.user.id;
    const { data: me, error } = await this.sb
      .from("members").select("*").eq("user_id", uid).maybeSingle();
    if (error) throw error;
    if (!me) return { me: null, couple: null, partner: null };

    this.coupleId = me.couple_id;
    const [{ data: couple }, { data: members }] = await Promise.all([
      this.sb.from("couples").select("*").eq("id", me.couple_id).single(),
      this.sb.from("members").select("*").eq("couple_id", me.couple_id),
    ]);
    const partner = (members || []).find((m) => m.user_id !== uid) || null;
    return { me, couple, partner };
  }

  async createCouple(nickname, timezone, pin) {
    const { data, error } = await this.rpcFresh("create_couple", {
      p_nickname: nickname,
      p_timezone: timezone,
      p_pin: pin,
    });
    if (error) throw error;
    return data; // the pair code
  }

  async joinCouple(code, nickname, pin) {
    const { error } = await this.rpcFresh("join_couple", {
      p_code: code.trim().toUpperCase(),
      p_nickname: nickname,
      p_pin: pin,
    });
    if (error) throw error;
  }

  // Your partner's answers only come back once you've answered too.
  // The database enforces that, so nobody can peek.
  async getDay(day) {
    const { data, error } = await this.sb
      .from("answers").select("*").eq("couple_id", this.coupleId).eq("day", day);
    if (error) throw error;
    const mine = data.find((r) => r.user_id === this.user.id) || null;
    const theirs = data.find((r) => r.user_id !== this.user.id) || null;
    let partnerDone = !!theirs;
    if (!partnerDone) {
      const { data: done } = await this.sb.rpc("partner_has_answered", { p_day: day });
      partnerDone = !!done;
    }
    return { mine, theirs, partnerDone };
  }

  async submitAnswer({ day, questionId, selfAnswer, guess }) {
    const { error } = await this.sb.from("answers").insert({
      couple_id: this.coupleId,
      user_id: this.user.id,
      day,
      question_id: questionId,
      self_answer: selfAnswer,
      guess,
    });
    if (error) throw error;
  }

  // Asks the AI to score both guesses. Runs on the server so the
  // API key stays secret. Returns false if the AI isn't set up.
  async runAiCheck(day, questionText) {
    const { error } = await this.sb.functions.invoke("check-guess", {
      body: { day, questionText },
    });
    if (error) {
      console.warn("AI check failed:", error);
      return false;
    }
    return true;
  }

  async setVerdict(answerId, verdict) {
    const { error } = await this.sb.rpc("set_verdict", {
      p_answer_id: answerId,
      p_verdict: verdict,
    });
    if (error) throw error;
  }

  async getHistory() {
    const { data, error } = await this.sb
      .from("answers").select("*").eq("couple_id", this.coupleId)
      .order("day", { ascending: false }).limit(400);
    if (error) throw error;
    return data;
  }
}

// ---------------------------------------------------------------------------
// Demo backend (saved in this browser only)
// ---------------------------------------------------------------------------

const DEMO_KEY = "brain-cell-demo-v1";
const DEMO_USERS = [
  { id: "demo-a", email: "partner-a@demo" },
  { id: "demo-b", email: "partner-b@demo" },
];

class DemoBackend {
  constructor() {
    this.mode = "demo";
    this.load();
  }

  load() {
    let saved = null;
    try {
      saved = JSON.parse(localStorage.getItem(DEMO_KEY));
    } catch (_) {
      /* storage blocked or empty */
    }
    this.db = saved || { as: "demo-a", dayOffset: 0, couples: [], members: [], answers: [] };
  }

  save() {
    try {
      localStorage.setItem(DEMO_KEY, JSON.stringify(this.db));
    } catch (_) {
      /* storage blocked: demo still works until you reload */
    }
  }

  get user() {
    return DEMO_USERS.find((u) => u.id === this.db.as);
  }

  // Demo-only controls
  switchUser() {
    this.db.as = this.db.as === "demo-a" ? "demo-b" : "demo-a";
    this.save();
  }
  skipDay() {
    this.db.dayOffset += 1;
    this.save();
  }
  get dayOffset() {
    return this.db.dayOffset;
  }
  reset() {
    try {
      localStorage.removeItem(DEMO_KEY);
    } catch (_) {}
    this.load();
  }

  async getUser() {
    return this.user;
  }
  onAuthChange() {}
  async ensureSession() {}
  async signOut() {}

  async signBackIn(code, nickname, pin) {
    const couple = this.db.couples.find((c) => c.code === code.trim().toUpperCase());
    const member = couple && this.db.members.find(
      (m) => m.couple_id === couple.id && m.nickname.toLowerCase() === nickname.trim().toLowerCase()
    );
    if (!member) throw new Error("No one with that name in that pair.");
    if (member.pin !== pin) throw new Error("That PIN is wrong.");
    this.db.as = member.user_id;
    this.save();
  }

  async getMembership() {
    const me = this.db.members.find((m) => m.user_id === this.user.id) || null;
    if (!me) return { me: null, couple: null, partner: null };
    const couple = this.db.couples.find((c) => c.id === me.couple_id);
    const partner =
      this.db.members.find((m) => m.couple_id === me.couple_id && m.user_id !== me.user_id) || null;
    return { me, couple, partner };
  }

  async createCouple(nickname, timezone, pin) {
    const code = makeCode();
    const couple = {
      id: "couple-" + Math.random().toString(36).slice(2),
      code,
      timezone,
      start_date: localDay(timezone, this.db.dayOffset),
    };
    this.db.couples.push(couple);
    this.db.members.push({ user_id: this.user.id, couple_id: couple.id, nickname, pin });
    this.save();
    return code;
  }

  async joinCouple(code, nickname, pin) {
    const couple = this.db.couples.find((c) => c.code === code.trim().toUpperCase());
    if (!couple) throw new Error("That code doesn't match any pair. Check it and try again.");
    const others = this.db.members.filter((m) => m.couple_id === couple.id);
    if (others.length >= 2) throw new Error("That pair already has two people.");
    if (others.some((m) => m.nickname.toLowerCase() === nickname.toLowerCase())) {
      throw new Error("Your partner already uses that name. Pick a different one.");
    }
    this.db.members.push({ user_id: this.user.id, couple_id: couple.id, nickname, pin });
    this.save();
  }

  async getDay(day) {
    const { me } = await this.getMembership();
    const rows = this.db.answers.filter((r) => r.couple_id === me.couple_id && r.day === day);
    const mine = rows.find((r) => r.user_id === this.user.id) || null;
    const other = rows.find((r) => r.user_id !== this.user.id) || null;
    // Same rule as the real database: no peeking before you answer.
    return { mine, theirs: mine ? other : null, partnerDone: !!other };
  }

  async submitAnswer({ day, questionId, selfAnswer, guess }) {
    const { me } = await this.getMembership();
    if (this.db.answers.some((r) => r.couple_id === me.couple_id && r.user_id === this.user.id && r.day === day)) {
      throw new Error("You already answered today.");
    }
    this.db.answers.push({
      id: "ans-" + Math.random().toString(36).slice(2),
      couple_id: me.couple_id,
      user_id: this.user.id,
      day,
      question_id: questionId,
      self_answer: selfAnswer,
      guess,
      ai_score: null,
      ai_reason: null,
      verdict: null,
    });
    this.save();
  }

  async runAiCheck(day) {
    const { me } = await this.getMembership();
    const rows = this.db.answers.filter((r) => r.couple_id === me.couple_id && r.day === day);
    if (rows.length !== 2) return false;
    for (const row of rows) {
      const other = rows.find((r) => r !== row);
      const result = localScore(other.self_answer, row.guess);
      row.ai_score = result.score;
      row.ai_reason = result.reason + " (Demo check, not real AI.)";
    }
    this.save();
    return true;
  }

  async setVerdict(answerId, verdict) {
    const row = this.db.answers.find((r) => r.id === answerId);
    if (!row || row.user_id === this.user.id) throw new Error("You can only judge your partner's guess.");
    row.verdict = verdict;
    this.save();
  }

  async getHistory() {
    const { me } = await this.getMembership();
    return this.db.answers
      .filter((r) => r.couple_id === me.couple_id)
      .sort((a, b) => (a.day < b.day ? 1 : -1));
  }
}

// ---------------------------------------------------------------------------
// Shared helpers
// ---------------------------------------------------------------------------

// No 0/O or 1/I/L, so codes are easy to read out loud.
function makeCode() {
  const letters = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 6; i++) code += letters[Math.floor(Math.random() * letters.length)];
  return code;
}

// Today's date (YYYY-MM-DD) in the couple's time zone, so both
// partners flip to the next question at the same moment.
export function localDay(timezone, offsetDays = 0) {
  const now = new Date(Date.now() + offsetDays * 86400000);
  return new Intl.DateTimeFormat("en-CA", { timeZone: timezone }).format(now);
}
