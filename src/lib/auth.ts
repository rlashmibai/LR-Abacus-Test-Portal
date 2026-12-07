import {
  createHmac,
  randomBytes,
  scrypt,
  scryptSync,
  timingSafeEqual,
} from "crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getStudentById } from "./store";
import type { Student } from "./types";

export const SESSION_COOKIE = "abacus_session";
const SESSION_MAX_AGE = 60 * 60 * 24 * 7; // 7 days

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

/** Same hash format as hashPassword, but computed off the main thread so a
 * bulk upload can hash many passwords in parallel instead of one by one. */
export async function hashPasswordAsync(password: string): Promise<string> {
  const salt = randomBytes(16).toString("hex");
  const hash = await new Promise<Buffer>((resolve, reject) =>
    scrypt(password, salt, 64, (err, key) => (err ? reject(err) : resolve(key)))
  );
  return `${salt}:${hash.toString("hex")}`;
}

export function verifyPassword(password: string, stored: string | undefined): boolean {
  if (!stored) return false;
  const [salt, hashHex] = stored.split(":");
  if (!salt || !hashHex) return false;
  const candidate = scryptSync(password, salt, 64);
  const expected = Buffer.from(hashHex, "hex");
  if (candidate.length !== expected.length) return false;
  return timingSafeEqual(candidate, expected);
}

export type SessionPayload =
  | { kind: "student"; studentId: string }
  | { kind: "guest"; student: Student };

/** The session cookie is signed with this so a client can't hand-craft
 * `{"kind":"student","studentId":"STUD_002"}` and log in as someone else -
 * it must be set in every environment (see .env.local / Netlify env vars). */
function getSessionSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (!secret) {
    throw new Error(
      "SESSION_SECRET is not set - sessions cannot be signed without it."
    );
  }
  return secret;
}

function sign(data: string): string {
  return createHmac("sha256", getSessionSecret()).update(data).digest("base64url");
}

/** A signed "this browser is you / Claude" marker, only used to label homepage
 * views in the admin table - it grants no access to anything. */
export const WHO_COOKIE = "abacus_who";
export const WHO_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;
export type WhoMarker = "you" | "claude";

export function signWho(who: WhoMarker): string {
  return `${who}.${sign(`who:${who}`)}`;
}

export function readWho(raw: string | undefined): WhoMarker | null {
  if (!raw) return null;
  const dot = raw.indexOf(".");
  if (dot === -1) return null;
  const who = raw.slice(0, dot);
  if (who !== "you" && who !== "claude") return null;
  const a = Buffer.from(raw.slice(dot + 1));
  const b = Buffer.from(sign(`who:${who}`));
  return a.length === b.length && timingSafeEqual(a, b) ? who : null;
}

export function encodeSession(payload: SessionPayload): string {
  const data = Buffer.from(JSON.stringify(payload), "utf-8").toString("base64url");
  return `${data}.${sign(data)}`;
}

function decodeSession(raw: string): SessionPayload | null {
  const dot = raw.lastIndexOf(".");
  if (dot === -1) return null;
  const data = raw.slice(0, dot);
  const signature = raw.slice(dot + 1);

  const expected = sign(data);
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;

  try {
    return JSON.parse(Buffer.from(data, "base64url").toString("utf-8"));
  } catch {
    return null;
  }
}

export const SESSION_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production", // https only on the live site
  sameSite: "lax" as const,
  path: "/",
  maxAge: SESSION_MAX_AGE,
};

export async function getSessionStudent(): Promise<Student | null> {
  const store = await cookies();
  const raw = store.get(SESSION_COOKIE)?.value;
  if (!raw) return null;

  const payload = decodeSession(raw);
  if (!payload) return null;

  if (payload.kind === "guest") return payload.student;
  if (payload.kind === "student") return (await getStudentById(payload.studentId)) ?? null;
  return null; // e.g. an old cookie of a kind that no longer exists
}

export function isAdmin(student: Student): boolean {
  const adminUserId = process.env.ADMIN_USER_ID;
  return Boolean(adminUserId) && student.userId.toLowerCase() === adminUserId!.toLowerCase();
}

/** Every admin page must call this itself, before it reads any data: a check in
 * a layout alone does not stop the page from rendering into the response. */
export async function requireAdminOrRedirect(): Promise<Student> {
  const student = await requireSessionOrRedirect();
  if (!isAdmin(student)) redirect("/dashboard");
  return student;
}

/** For server components/pages: redirects to /login when there's no session. */
export async function requireSessionOrRedirect(): Promise<Student> {
  const student = await getSessionStudent();
  if (!student) redirect("/login");
  return student;
}
