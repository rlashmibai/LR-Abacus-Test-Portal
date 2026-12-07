// Marking, recorded time, account rules, India-time dates, and the admin guard.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { markAnswers, recordedSeconds } from "../src/lib/marking.ts";
import { asText, readBody, newAccountProblem, passwordProblem } from "../src/lib/accountRules.ts";
import { dayKey, shiftDay, formatDate, formatDateTime } from "../src/lib/dates.ts";
import { computeStreakInfo } from "../src/lib/streak.ts";

const questions = [1, 2, 3, 4].map((qNo) => ({ qNo, values: [qNo, 2], signs: [1, 1], answer: qNo * 2 }));

test("marking: right, wrong, blank and non-numbers", () => {
  const marked = markAnswers(questions, { 1: 2, 2: 5, 3: "6" });
  assert.deepEqual(marked.map((m) => m.isCorrect), [true, false, false, false]);
  assert.deepEqual(marked.map((m) => m.givenAnswer), [2, 5, null, null]);
  for (const junk of [null, undefined, "abc", 7]) {
    assert.ok(markAnswers(questions, junk).every((m) => m.givenAnswer === null));
  }
});

test("recorded time cannot exceed the exam or the time really passed", () => {
  const exam = { mode: "exam", durationMinutes: 3, createdAt: "2026-01-01T00:00:00Z" };
  const later = new Date("2026-01-01T01:00:00Z").getTime();
  assert.equal(recordedSeconds(999999, exam, later), 180);
  assert.equal(recordedSeconds(100, exam, later), 100);
  assert.equal(recordedSeconds(-5, exam, later), 0);
  assert.equal(recordedSeconds("abc", exam, later), 0);
  const soon = new Date("2026-01-01T00:00:10Z").getTime();
  assert.equal(recordedSeconds(500, { ...exam, mode: "practice" }, soon), 15);
});

test("new accounts: reserved, over-long and non-text details are refused", () => {
  assert.equal(newAccountProblem("Anu", "Anu K", "abcd"), null);
  for (const id of ["STUD_013", "stud013", "GUEST_001"]) assert.match(newAccountProblem(id, "x", "abcd"), /reserved/);
  assert.equal(newAccountProblem("STUDENT", "x", "abcd"), null);
  assert.match(newAccountProblem("a".repeat(31), "x", "abcd"), /at most 30/);
  assert.match(newAccountProblem("ok", "x".repeat(61), "abcd"), /at most 60/);
  assert.match(passwordProblem("abc"), /at least 4/);
  assert.match(passwordProblem("a".repeat(101)), /at most 100/);
  assert.equal(asText(12345), "");
});

test("a request body that isn't an object is treated as empty", async () => {
  for (const value of [null, 5, "x", [1]]) assert.deepEqual(await readBody({ json: async () => value }), {});
  assert.deepEqual(await readBody({ json: async () => { throw new Error("bad json"); } }), {});
});

test("days and times are India's, whatever the server clock says", () => {
  assert.equal(dayKey("2026-12-04T22:30:00Z"), "2026-12-05"); // 4:00 am on the 5th in India
  assert.equal(shiftDay("2026-03-01", -1), "2026-02-28");
  assert.match(formatDateTime("2026-12-04T22:30:00Z"), /5.*4:00.*IST$/);
});

test("streak counts India days", (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: new Date("2026-12-04T23:00:00Z") });
  const results = [{ submittedAt: "2026-12-04T01:30:00Z" }, { submittedAt: "2026-12-04T22:30:00Z" }];
  assert.equal(computeStreakInfo(results).currentStreak, 2);
});

test("the admin page checks for the admin before it reads any data", () => {
  const page = readFileSync(new URL("../src/app/admin/page.tsx", import.meta.url), "utf8");
  const body = page.slice(page.indexOf("export default async function"));
  const guard = body.indexOf("await requireAdminOrRedirect()");
  assert.ok(guard > 0, "guard is missing");
  assert.ok(guard < body.indexOf("getStudents()"), "guard must come before data is read");
});

test("dates read as day, short month, year", () => {
  assert.equal(formatDate("2026-12-07T05:00:00Z"), "7 Dec 2026");
  assert.match(formatDateTime("2026-12-07T05:00:00Z"), /^7 Dec 2026.*10:30.*IST$/);
});
