import { neon } from "@neondatabase/serverless";
import type { Student, TestSession, TestResult } from "./types";

// The demo account, seeded once so a fresh deployment has something to
// sign in with immediately. Same account/password as local dev.
const DEMO_STUDENT = {
  id: "5506",
  userId: "XGDEMOL3001",
  name: "XGDEMOL3",
  centerName: "XTRAGENIUS",
  level: "LEVEL 3",
  passwordHash:
    "b9b4dfe3ed467382b993ca218376a915:0ff8c62db3054b4dfc9985d5e6918a84c8b7d02ecf608e29c8a0e60b535f6a7d0b5bff8a51ff31fa70dd92ff869e17e0553215f2a4e6c53e37e98bd70e3f8417",
};

function connectionString(): string | undefined {
  // Vercel's Neon integration commonly injects one of these names
  // depending on how the database was provisioned.
  return (
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL ||
    process.env.DATABASE_URL_UNPOOLED
  );
}

export function isDbConfigured(): boolean {
  return Boolean(connectionString());
}

type SqlClient = ReturnType<typeof neon>;
let sqlClient: SqlClient | null = null;

function getSql(): SqlClient {
  if (!sqlClient) {
    const conn = connectionString();
    if (!conn) throw new Error("No database connection string configured");
    sqlClient = neon(conn);
  }
  return sqlClient;
}

let schemaReady: Promise<void> | null = null;

function ensureSchema(): Promise<void> {
  if (!schemaReady) {
    schemaReady = (async () => {
      const sql = getSql();
      await sql`
        CREATE TABLE IF NOT EXISTS students (
          id TEXT PRIMARY KEY,
          user_id TEXT UNIQUE NOT NULL,
          name TEXT NOT NULL,
          center_name TEXT NOT NULL,
          level TEXT NOT NULL,
          password_hash TEXT,
          created_at TIMESTAMPTZ NOT NULL DEFAULT now()
        )
      `;
      // The table already existed without this column on earlier
      // deployments - add it if missing so registration date is tracked
      // going forward (pre-existing rows get "now" as a placeholder,
      // since their real signup date was never recorded).
      await sql`
        ALTER TABLE students ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      `;
      await sql`
        CREATE TABLE IF NOT EXISTS test_sessions (
          id TEXT PRIMARY KEY,
          student_id TEXT NOT NULL,
          data JSONB NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT now()
        )
      `;
      await sql`
        CREATE TABLE IF NOT EXISTS results (
          id TEXT PRIMARY KEY,
          student_id TEXT NOT NULL,
          data JSONB NOT NULL,
          submitted_at TIMESTAMPTZ NOT NULL DEFAULT now()
        )
      `;
      await sql`
        CREATE INDEX IF NOT EXISTS results_student_idx ON results (student_id, submitted_at DESC)
      `;
      await sql`
        CREATE TABLE IF NOT EXISTS counters (
          name TEXT PRIMARY KEY,
          value INTEGER NOT NULL DEFAULT 0
        )
      `;
      await sql`
        CREATE TABLE IF NOT EXISTS page_views (
          id TEXT PRIMARY KEY,
          viewed_at TIMESTAMPTZ NOT NULL DEFAULT now()
        )
      `;
      // Approximate place of each homepage view (city/country only - never
      // the visitor's network address). Older rows simply have none.
      await sql`ALTER TABLE page_views ADD COLUMN IF NOT EXISTS city TEXT`;
      await sql`ALTER TABLE page_views ADD COLUMN IF NOT EXISTS country TEXT`
      // Where the visit came from (a site name only) and who it was by
      // (you / Claude / visitor / bot) - see src/lib/visitor.ts.
      await sql`ALTER TABLE page_views ADD COLUMN IF NOT EXISTS source TEXT`
      await sql`ALTER TABLE page_views ADD COLUMN IF NOT EXISTS viewer TEXT`
      // A one-way daily scramble used only to count unique visitors per day
      // (see dailyVisitorHash in src/lib/visitor.ts) - not an address.
      await sql`ALTER TABLE page_views ADD COLUMN IF NOT EXISTS visitor_hash TEXT`;

      await sql`
        INSERT INTO students (id, user_id, name, center_name, level, password_hash)
        VALUES (
          ${DEMO_STUDENT.id}, ${DEMO_STUDENT.userId}, ${DEMO_STUDENT.name},
          ${DEMO_STUDENT.centerName}, ${DEMO_STUDENT.level}, ${DEMO_STUDENT.passwordHash}
        )
        ON CONFLICT (user_id) DO NOTHING
      `;
    })();
  }
  return schemaReady;
}

interface StudentRow {
  id: string;
  user_id: string;
  name: string;
  center_name: string;
  level: string;
  password_hash: string | null;
  created_at: string;
}

function rowToStudent(row: StudentRow): Student {
  return {
    id: row.id,
    userId: row.user_id,
    name: row.name,
    centerName: row.center_name,
    level: row.level,
    passwordHash: row.password_hash ?? undefined,
    createdAt: row.created_at,
  };
}

export async function dbGetStudents(): Promise<Student[]> {
  await ensureSchema();
  const sql = getSql();
  const rows = (await sql`SELECT * FROM students`) as unknown as StudentRow[];
  return rows.map(rowToStudent);
}

export async function dbGetStudent(id: string): Promise<Student | undefined> {
  await ensureSchema();
  const sql = getSql();
  const rows = (await sql`
    SELECT * FROM students WHERE id = ${id} OR lower(user_id) = lower(${id}) LIMIT 1
  `) as unknown as StudentRow[];
  return rows[0] ? rowToStudent(rows[0]) : undefined;
}

/** Inserts or updates ONE student with a single query. */
export async function dbSaveStudent(s: Student): Promise<void> {
  await ensureSchema();
  const sql = getSql();
  await sql`
    INSERT INTO students (id, user_id, name, center_name, level, password_hash)
    VALUES (${s.id}, ${s.userId}, ${s.name}, ${s.centerName}, ${s.level}, ${s.passwordHash ?? null})
    ON CONFLICT (id) DO UPDATE SET
      user_id = EXCLUDED.user_id,
      name = EXCLUDED.name,
      center_name = EXCLUDED.center_name,
      level = EXCLUDED.level,
      password_hash = EXCLUDED.password_hash
  `;
}

export async function dbSaveSession(session: TestSession): Promise<void> {
  await ensureSchema();
  const sql = getSql();
  await sql`
    INSERT INTO test_sessions (id, student_id, data)
    VALUES (${session.id}, ${session.studentId}, ${JSON.stringify(session)}::jsonb)
    ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data
  `;
}

export async function dbGetSession(id: string): Promise<TestSession | undefined> {
  await ensureSchema();
  const sql = getSql();
  const rows = (await sql`SELECT data FROM test_sessions WHERE id = ${id} LIMIT 1`) as unknown as {
    data: TestSession;
  }[];
  return rows[0]?.data;
}

export async function dbGetResults(): Promise<TestResult[]> {
  await ensureSchema();
  const sql = getSql();
  const rows = (await sql`
    SELECT data FROM results ORDER BY submitted_at DESC
  `) as unknown as { data: TestResult }[];
  return rows.map((r) => r.data);
}

/** Only the given students' results, newest first - so a page never has to
 * load everyone's. */
export async function dbGetResultsByStudentIds(studentIds: string[]): Promise<TestResult[]> {
  if (studentIds.length === 0) return [];
  await ensureSchema();
  const sql = getSql();
  const rows = (await sql`
    SELECT data FROM results WHERE student_id = ANY(${studentIds}::text[]) ORDER BY submitted_at DESC
  `) as unknown as { data: TestResult }[];
  return rows.map((r) => r.data);
}

export async function dbGetResult(id: string): Promise<TestResult | undefined> {
  await ensureSchema();
  const sql = getSql();
  const rows = (await sql`SELECT data FROM results WHERE id = ${id} LIMIT 1`) as unknown as {
    data: TestResult;
  }[];
  return rows[0]?.data;
}

/** Atomically bump a named counter and return its new value - used to
 * hand out sequential STUD_### and GUEST_### numbers without a race
 * between two people signing up/starting a guest session at once. */
export async function dbNextCounter(name: string): Promise<number> {
  await ensureSchema();
  const sql = getSql();
  const rows = (await sql`
    INSERT INTO counters (name, value) VALUES (${name}, 1)
    ON CONFLICT (name) DO UPDATE SET value = counters.value + 1
    RETURNING value
  `) as unknown as { value: number }[];
  return rows[0].value;
}

/** Read-only lookup of a counter's current value - unlike dbNextCounter,
 * this never increments it. Used to display a total without consuming
 * one of the sequential IDs it hands out. */
export async function dbGetCounter(name: string): Promise<number> {
  await ensureSchema();
  const sql = getSql();
  const rows = (await sql`
    SELECT value FROM counters WHERE name = ${name} LIMIT 1
  `) as unknown as { value: number }[];
  return rows[0]?.value ?? 0;
}

/** Logs one homepage load with its own timestamp (not just a running
 * total) so the admin dashboard can show a real date/time per visit. */
export async function dbLogPageView(
  id: string,
  info: {
    city?: string;
    country?: string;
    source?: string;
    viewer?: string;
    visitorHash?: string;
  } = {}
): Promise<void> {
  await ensureSchema();
  const sql = getSql();
  await sql`
    INSERT INTO page_views (id, city, country, source, viewer, visitor_hash)
    VALUES (${id}, ${info.city ?? null}, ${info.country ?? null}, ${info.source ?? null}, ${info.viewer ?? null}, ${info.visitorHash ?? null})
  `;
}

/** Per India-calendar day: distinct visitors and total views, counting only
 * views that carry a daily visitor ID (real visitors, not bots/you/Claude).
 * Days with nothing are left out - the caller fills the gaps. */
export async function dbGetDailyVisitors(
  days: number
): Promise<{ day: string; visitors: number; views: number }[]> {
  await ensureSchema();
  const sql = getSql();
  const rows = (await sql`
    SELECT to_char((viewed_at AT TIME ZONE 'Asia/Kolkata')::date, 'YYYY-MM-DD') AS day,
           COUNT(DISTINCT visitor_hash)::int AS visitors,
           COUNT(*)::int AS views
    FROM page_views
    WHERE visitor_hash IS NOT NULL
      AND viewed_at >= now() - make_interval(days => ${days + 1})
    GROUP BY 1
    ORDER BY 1
  `) as unknown as { day: string; visitors: number; views: number }[];
  return rows;
}

export async function dbGetPageViews(): Promise<
  {
    id: string;
    viewedAt: string;
    city?: string;
    country?: string;
    source?: string;
    viewer?: string;
  }[]
> {
  await ensureSchema();
  const sql = getSql();
  const rows = (await sql`
    SELECT id, viewed_at, city, country, source, viewer FROM page_views ORDER BY viewed_at DESC
  `) as unknown as {
    id: string;
    viewed_at: string;
    city: string | null;
    country: string | null;
    source: string | null;
    viewer: string | null;
  }[];
  return rows.map((r) => ({
    id: r.id,
    viewedAt: r.viewed_at,
    city: r.city ?? undefined,
    country: r.country ?? undefined,
    source: r.source ?? undefined,
    viewer: r.viewer ?? undefined,
  }));
}

export async function dbSaveResult(result: TestResult): Promise<void> {
  await ensureSchema();
  const sql = getSql();
  await sql`
    INSERT INTO results (id, student_id, data)
    VALUES (${result.id}, ${result.studentId}, ${JSON.stringify(result)}::jsonb)
  `;
}
