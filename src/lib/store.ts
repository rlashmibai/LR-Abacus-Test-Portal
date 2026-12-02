import { promises as fs } from "fs";
import path from "path";
import { randomBytes } from "crypto";
import type { Student, TestSession, TestResult, Center, TestLink } from "./types";
import { istDay } from "./visitor";
import {
  isDbConfigured,
  dbGetStudents,
  dbGetStudent,
  dbSaveStudents,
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
  dbCreateCenter,
  dbGetCenter,
  dbGetCenters,
  dbGetStudentsByCenterId,
  dbInsertStudents,
  dbReserveCounterRange,
  dbCreateTestLink,
  dbGetTestLink,
  dbGetTestLinksByCenterId,
  dbDeleteTestLink,
  dbSetStudentLevel,
  dbSetStudentCredentials,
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
const CENTERS_FILE = path.join(DATA_DIR, "centers.json");
const TEST_LINKS_FILE = path.join(DATA_DIR, "testLinks.json");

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

async function fileGetStudent(id: string): Promise<Student | undefined> {
  const students = await fileGetStudents();
  const needle = id.toLowerCase();
  return students.find((s) => s.id === id || s.userId.toLowerCase() === needle);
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

async function fileReserveCounterRange(name: string, count: number): Promise<number> {
  await ensureDirs();
  const counters = await readJson<Record<string, number>>(COUNTERS_FILE, {});
  const first = (counters[name] ?? 0) + 1;
  counters[name] = (counters[name] ?? 0) + count;
  await writeJson(COUNTERS_FILE, counters);
  return first;
}

async function fileInsertStudents(newStudents: Student[]): Promise<number> {
  const students = await fileGetStudents();
  const taken = new Set(students.map((s) => s.userId.toLowerCase()));
  let inserted = 0;
  for (const s of newStudents) {
    if (taken.has(s.userId.toLowerCase())) continue;
    students.push(s);
    taken.add(s.userId.toLowerCase());
    inserted++;
  }
  await fileSaveStudents(students);
  return inserted;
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

async function fileGetCenters(): Promise<Center[]> {
  return readJson<Center[]>(CENTERS_FILE, []);
}

async function fileGetCenter(idOrUserId: string): Promise<Center | undefined> {
  const centers = await fileGetCenters();
  const needle = idOrUserId.toLowerCase();
  return centers.find((c) => c.id === idOrUserId || c.userId.toLowerCase() === needle);
}

async function fileCreateCenter(center: Center): Promise<void> {
  const centers = await fileGetCenters();
  centers.push(center);
  await writeJson(CENTERS_FILE, centers);
}

async function fileGetStudentsByCenterId(centerId: string): Promise<Student[]> {
  const students = await fileGetStudents();
  return students.filter((s) => s.centerId === centerId);
}

async function fileGetTestLinks(): Promise<TestLink[]> {
  return readJson<TestLink[]>(TEST_LINKS_FILE, []);
}

export async function getStudents(): Promise<Student[]> {
  return isDbConfigured() ? dbGetStudents() : fileGetStudents();
}

export async function getStudent(id: string): Promise<Student | undefined> {
  return isDbConfigured() ? dbGetStudent(id) : fileGetStudent(id);
}

export async function saveStudents(students: Student[]): Promise<void> {
  return isDbConfigured() ? dbSaveStudents(students) : fileSaveStudents(students);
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

export async function createCenter(center: Center): Promise<void> {
  return isDbConfigured() ? dbCreateCenter(center) : fileCreateCenter(center);
}

export async function getCenter(idOrUserId: string): Promise<Center | undefined> {
  return isDbConfigured() ? dbGetCenter(idOrUserId) : fileGetCenter(idOrUserId);
}

export async function getCenters(): Promise<Center[]> {
  return isDbConfigured() ? dbGetCenters() : fileGetCenters();
}

export async function getStudentsByCenterId(centerId: string): Promise<Student[]> {
  return isDbConfigured()
    ? dbGetStudentsByCenterId(centerId)
    : fileGetStudentsByCenterId(centerId);
}

// Letters and digits that can't be mistaken for each other when a link is
// read aloud or typed from a printout (no 0/o, 1/l/i).
const LINK_CODE_ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";

/** A fresh, unguessable code for a test link's URL. */
export function newTestLinkCode(): string {
  const bytes = randomBytes(10);
  return Array.from(bytes, (b) => LINK_CODE_ALPHABET[b % LINK_CODE_ALPHABET.length]).join("");
}

export async function createTestLink(link: TestLink): Promise<void> {
  if (isDbConfigured()) return dbCreateTestLink(link);
  const links = await fileGetTestLinks();
  links.push({ ...link, createdAt: link.createdAt ?? new Date().toISOString() });
  await ensureDirs();
  await writeJson(TEST_LINKS_FILE, links);
}

export async function getTestLink(code: string): Promise<TestLink | undefined> {
  if (isDbConfigured()) return dbGetTestLink(code);
  return (await fileGetTestLinks()).find((l) => l.code === code);
}

export async function getTestLinksByCenterId(centerId: string): Promise<TestLink[]> {
  if (isDbConfigured()) return dbGetTestLinksByCenterId(centerId);
  return (await fileGetTestLinks())
    .filter((l) => l.centerId === centerId)
    .sort((a, b) => a.level - b.level);
}

const MAX_LINKS_PER_CENTER = 50;

/** The centre's link for a level + mode + length, creating it if it doesn't
 * exist yet - so every level has a link without anyone having to make one.
 * The link for a given combination stays the same each time it's asked for.
 *
 * With `fresh`, any existing link for that combination is deleted (it stops
 * working) and a brand-new code is made. Returns null only when the centre is
 * already at its link limit. */
export async function ensureTestLink(
  centerId: string,
  level: number,
  mode: TestLink["mode"],
  questionCount: number,
  { fresh = false }: { fresh?: boolean } = {}
): Promise<{ link: TestLink; existing: boolean } | null> {
  const links = await getTestLinksByCenterId(centerId);
  const matches = links.filter(
    (l) => l.level === level && l.mode === mode && l.questionCount === questionCount
  );

  if (!fresh && matches[0]) return { link: matches[0], existing: true };

  const remaining = links.length - (fresh ? matches.length : 0);
  if (remaining >= MAX_LINKS_PER_CENTER) return null;

  if (fresh) await Promise.all(matches.map((l) => deleteTestLink(l.code)));

  // centerId is always supplied by the caller from the session, never the client.
  const link: TestLink = { code: newTestLinkCode(), centerId, level, mode, questionCount };
  await createTestLink(link);
  return { link, existing: false };
}

export async function deleteTestLink(code: string): Promise<void> {
  if (isDbConfigured()) return dbDeleteTestLink(code);
  const links = await fileGetTestLinks();
  await ensureDirs();
  await writeJson(
    TEST_LINKS_FILE,
    links.filter((l) => l.code !== code)
  );
}

/** Student and centre sign-in IDs share one namespace, since a single
 * sign-in page serves both - so a new ID must be free in both tables. */
export async function isUserIdTaken(userId: string): Promise<boolean> {
  const [student, center] = await Promise.all([getStudent(userId), getCenter(userId)]);
  return Boolean(student || center);
}

/** Reserves `count` sequential student ids ("STUD_007", "STUD_008", ...) in
 * one step - the bulk-upload counterpart of nextStudentId(). */
export async function nextStudentIds(count: number): Promise<string[]> {
  if (count <= 0) return [];
  const first = isDbConfigured()
    ? await dbReserveCounterRange("student", count)
    : await fileReserveCounterRange("student", count);
  return Array.from({ length: count }, (_, i) => `STUD_${String(first + i).padStart(3, "0")}`);
}

/** Sets the password (and its recoverable copy) for several of a centre's
 * students at once; students that belong to a different centre are ignored. */
export async function setStudentCredentials(
  centerId: string,
  updates: { id: string; passwordHash: string; passwordEnc: string }[]
): Promise<void> {
  if (isDbConfigured()) return dbSetStudentCredentials(centerId, updates);
  const byId = new Map(updates.map((u) => [u.id, u]));
  const students = await fileGetStudents();
  await fileSaveStudents(
    students.map((s) => {
      const u = byId.get(s.id);
      return u && s.centerId === centerId
        ? { ...s, passwordHash: u.passwordHash, passwordEnc: u.passwordEnc }
        : s;
    })
  );
}

/** Changes one student's stored level ("LEVEL 4") without touching anyone
 * else's record. */
export async function setStudentLevel(studentId: string, level: string): Promise<void> {
  if (isDbConfigured()) return dbSetStudentLevel(studentId, level);
  const students = await fileGetStudents();
  await fileSaveStudents(students.map((s) => (s.id === studentId ? { ...s, level } : s)));
}

/** Adds new students without re-saving everyone who already exists
 * (unlike saveStudents). Returns how many were actually inserted. */
export async function addStudents(students: Student[]): Promise<number> {
  return isDbConfigured() ? dbInsertStudents(students) : fileInsertStudents(students);
}

/** The next sequential "CTR_001", "CTR_002", ... id for a newly
 * registered centre. */
export async function nextCenterId(): Promise<string> {
  const n = await nextCounterValue("center");
  return `CTR_${String(n).padStart(3, "0")}`;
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
