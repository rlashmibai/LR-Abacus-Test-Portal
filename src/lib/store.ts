import { promises as fs } from "fs";
import path from "path";
import type { Student, TestSession, TestResult } from "./types";
import { istDay } from "./visitor";
import {
  isDbConfigured,
  dbGetStudents,
  dbGetStudentById,
  dbGetStudentByUserId,
  dbDeleteStudentAndData,
  dbSaveStudent,
  dbSaveSession,
  dbGetSession,
  dbGetResults,
  dbGetResultsByStudentIds,
  dbGetResult,
  dbSaveResult,
  dbNextCounter,
  dbGetCounter,
  dbLogPageView,
  dbGetPageViews,
  dbGetDailyVisitors,
} from "./db";

export interface PageView {
  id: string;
  viewedAt: string;
  city?: string; // approximate, from the visitor's network - never their address
  country?: string;
  source?: string; // site the visit came from ("LinkedIn", "Direct", ...) - a name only, never a full address
  viewer?: string; // "you" | "claude" | "visitor" | "bot"
  visitorHash?: string; // anonymous per-day ID, only for real visitors - see dailyVisitorHash
}

// Local JSON files are used when no database is configured (e.g. local
// dev). On a deployment like Vercel, DATABASE_URL is set and everything
// routes to Postgres instead - see db.ts - since serverless hosts don't
// keep a writable, persistent filesystem between requests.

const DATA_DIR = path.join(process.cwd(), "data");
const SESSIONS_DIR = path.join(DATA_DIR, "sessions");
const STUDENTS_FILE = path.join(DATA_DIR, "students.json");
const RESULTS_FILE = path.join(DATA_DIR, "results.json");
const COUNTERS_FILE = path.join(DATA_DIR, "counters.json");
const PAGE_VIEWS_FILE = path.join(DATA_DIR, "pageViews.json");

async function ensureDirs() {
  await fs.mkdir(SESSIONS_DIR, { recursive: true });
}

async function readJson<T>(file: string, fallback: T): Promise<T> {
  try {
    const raw = await fs.readFile(file, "utf-8");
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

async function writeJson(file: string, data: unknown) {
  await fs.writeFile(file, JSON.stringify(data, null, 2), "utf-8");
}

async function fileGetStudents(): Promise<Student[]> {
  await ensureDirs();
  return readJson<Student[]>(STUDENTS_FILE, []);
}

async function fileSaveStudents(students: Student[]): Promise<void> {
  await ensureDirs();
  await writeJson(STUDENTS_FILE, students);
}

async function fileSaveSession(session: TestSession): Promise<void> {
  await ensureDirs();
  await writeJson(path.join(SESSIONS_DIR, `${session.id}.json`), session);
}

async function fileGetSession(id: string): Promise<TestSession | undefined> {
  await ensureDirs();
  return readJson<TestSession | undefined>(
    path.join(SESSIONS_DIR, `${id}.json`),
    undefined
  );
}

async function fileGetResults(): Promise<TestResult[]> {
  await ensureDirs();
  return readJson<TestResult[]>(RESULTS_FILE, []);
}

async function fileGetResult(id: string): Promise<TestResult | undefined> {
  const results = await fileGetResults();
  return results.find((r) => r.id === id);
}

async function fileSaveResult(result: TestResult): Promise<void> {
  const results = await fileGetResults();
  if (results.some((r) => r.id === result.id)) return;
  results.unshift(result);
  await writeJson(RESULTS_FILE, results);
}

async function fileNextCounter(name: string): Promise<number> {
  await ensureDirs();
  const counters = await readJson<Record<string, number>>(COUNTERS_FILE, {});
  const next = (counters[name] ?? 0) + 1;
  counters[name] = next;
  await writeJson(COUNTERS_FILE, counters);
  return next;
}

async function fileGetCounter(name: string): Promise<number> {
  await ensureDirs();
  const counters = await readJson<Record<string, number>>(COUNTERS_FILE, {});
  return counters[name] ?? 0;
}

async function fileLogPageView(
  id: string,
  location: {
    city?: string;
    country?: string;
    source?: string;
    viewer?: string;
    visitorHash?: string;
  }
): Promise<void> {
  await ensureDirs();
  const views = await readJson<PageView[]>(PAGE_VIEWS_FILE, []);
  views.unshift({ id, viewedAt: new Date().toISOString(), ...location });
  await writeJson(PAGE_VIEWS_FILE, views);
}

async function fileGetPageViews(): Promise<PageView[]> {
  await ensureDirs();
  return readJson<PageView[]>(PAGE_VIEWS_FILE, []);
}

export async function getStudents(): Promise<Student[]> {
  return isDbConfigured() ? dbGetStudents() : fileGetStudents();
}

/** By the internal ID ("STUD_001") - what a sign-in cookie holds. */
export async function getStudentById(id: string): Promise<Student | undefined> {
  if (isDbConfigured()) return dbGetStudentById(id);
  return (await fileGetStudents()).find((s) => s.id === id);
}

/** By the User ID the student chose, ignoring capitals. */
export async function getStudentByUserId(userId: string): Promise<Student | undefined> {
  if (isDbConfigured()) return dbGetStudentByUserId(userId);
  const needle = userId.toLowerCase();
  return (await fileGetStudents()).find((s) => s.userId.toLowerCase() === needle);
}

/** Saves ONE student (new or changed) without touching anyone else's row.
 * Prefer this to getStudents() + saveStudents(everyone). */
export async function saveStudent(student: Student): Promise<void> {
  if (isDbConfigured()) return dbSaveStudent(student);
  const students = await fileGetStudents();
  const idx = students.findIndex((s) => s.id === student.id);
  if (idx === -1) students.push(student);
  else students[idx] = student;
  await fileSaveStudents(students);
}

/** Permanently removes one account, its results and its test papers. */
export async function deleteStudentAndData(studentId: string): Promise<void> {
  if (isDbConfigured()) return dbDeleteStudentAndData(studentId);
  const students = await fileGetStudents();
  await fileSaveStudents(students.filter((s) => s.id !== studentId));
  const results = await fileGetResults();
  await writeJson(RESULTS_FILE, results.filter((r) => r.studentId !== studentId));
  for (const name of await fs.readdir(SESSIONS_DIR)) {
    const file = path.join(SESSIONS_DIR, name);
    const session = await readJson<TestSession | null>(file, null);
    if (session?.studentId === studentId) await fs.unlink(file);
  }
}

export async function saveSession(session: TestSession): Promise<void> {
  return isDbConfigured() ? dbSaveSession(session) : fileSaveSession(session);
}

export async function getSession(id: string): Promise<TestSession | undefined> {
  return isDbConfigured() ? dbGetSession(id) : fileGetSession(id);
}

export async function getResults(): Promise<TestResult[]> {
  return isDbConfigured() ? dbGetResults() : fileGetResults();
}

/** One student's results, newest first - loads only their rows. */
export async function getResultsByStudentId(studentId: string): Promise<TestResult[]> {
  return getResultsByStudentIds([studentId]);
}

/** The result already saved for this test, if it has been submitted. */
export async function getResultForTest(
  studentId: string,
  testId: string
): Promise<TestResult | undefined> {
  return (await getResultsByStudentId(studentId)).find((r) => r.testId === testId);
}

/** Results for just these students, newest first. */
export async function getResultsByStudentIds(studentIds: string[]): Promise<TestResult[]> {
  if (isDbConfigured()) return dbGetResultsByStudentIds(studentIds);
  const ids = new Set(studentIds);
  return (await fileGetResults()).filter((r) => ids.has(r.studentId));
}

export async function getResult(id: string): Promise<TestResult | undefined> {
  return isDbConfigured() ? dbGetResult(id) : fileGetResult(id);
}

export async function saveResult(result: TestResult): Promise<void> {
  return isDbConfigured() ? dbSaveResult(result) : fileSaveResult(result);
}

/** Atomically bump a named counter and return its new value - backs
 * both the STUD_### and GUEST_### sequences below, so two people
 * registering or starting a guest session at the same moment never
 * collide on the same number. */
export async function nextCounterValue(name: string): Promise<number> {
  return isDbConfigured() ? dbNextCounter(name) : fileNextCounter(name);
}

/** Read a counter's current value without incrementing it - for display
 * purposes (e.g. an admin dashboard), unlike nextCounterValue above. */
export async function getCounterValue(name: string): Promise<number> {
  return isDbConfigured() ? dbGetCounter(name) : fileGetCounter(name);
}

/** Logs one homepage view with its own timestamp, so the admin
 * dashboard can list individual visits with a real date/time - not
 * just a running total. */
export async function logPageView(
  location: {
    city?: string;
    country?: string;
    source?: string;
    viewer?: string;
    visitorHash?: string;
  } = {}
): Promise<void> {
  const id = newId("view_");
  return isDbConfigured() ? dbLogPageView(id, location) : fileLogPageView(id, location);
}

export interface DailyVisitors {
  day: string; // YYYY-MM-DD, India time
  visitors: number; // distinct visitors that day
  views: number; // total homepage views by those visitors that day
}

/** The last `days` days (oldest first, today last), one entry per day with
 * zeros filled in. Only real visitors count - bots, you and Claude do not. */
export async function getDailyVisitors(days = 30): Promise<DailyVisitors[]> {
  let found: { day: string; visitors: number; views: number }[];
  if (isDbConfigured()) {
    found = await dbGetDailyVisitors(days);
  } else {
    const perDay = new Map<string, { hashes: Set<string>; views: number }>();
    for (const v of await fileGetPageViews()) {
      if (!v.visitorHash) continue;
      const day = istDay(new Date(v.viewedAt));
      const entry = perDay.get(day) ?? { hashes: new Set<string>(), views: 0 };
      entry.hashes.add(v.visitorHash);
      entry.views++;
      perDay.set(day, entry);
    }
    found = [...perDay].map(([day, e]) => ({ day, visitors: e.hashes.size, views: e.views }));
  }

  const byDay = new Map(found.map((r) => [r.day, r]));
  const [y, m, d] = istDay().split("-").map(Number);
  const out: DailyVisitors[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const day = new Date(Date.UTC(y, m - 1, d - i)).toISOString().slice(0, 10);
    const hit = byDay.get(day);
    out.push({ day, visitors: hit?.visitors ?? 0, views: hit?.views ?? 0 });
  }
  return out;
}

export async function getPageViews(): Promise<PageView[]> {
  return isDbConfigured() ? dbGetPageViews() : fileGetPageViews();
}

export async function isUserIdTaken(userId: string): Promise<boolean> {
  return Boolean((await getStudentByUserId(userId)) ?? (await getStudentById(userId)));
}

/** The next sequential "STUD_001", "STUD_002", ... id for a newly
 * registered student. */
export async function nextStudentId(): Promise<string> {
  const n = await nextCounterValue("student");
  return `STUD_${String(n).padStart(3, "0")}`;
}

/** The next sequential "GUEST_001", "GUEST_002", ... id for a guest
 * session. Guests are still never persisted to the students table (see
 * the guest auth route) - this counter exists purely so the numbering
 * itself doubles as a rough count of how many times "try as guest" has
 * been used. */
export async function nextGuestId(): Promise<string> {
  const n = await nextCounterValue("guest");
  return `GUEST_${String(n).padStart(3, "0")}`;
}

export function newId(prefix = ""): string {
  // Timestamp + random suffix: unique per call even across many tests in
  // quick succession, which matters since each test's question set is
  // seeded from this id.
  const stamp = Date.now().toString(36);
  const rand = Math.floor(Math.random() * 46656)
    .toString(36)
    .padStart(3, "0");
  return `${prefix}${stamp}${rand}`;
}
