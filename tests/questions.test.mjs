// Every generated question is solved again from the text shown on screen.
import { test } from "node:test";
import assert from "node:assert/strict";
import { generateQuestions } from "../src/lib/questions.ts";
import { formatRow } from "../src/lib/formatRow.ts";
import { OPERATIONS, QUESTION_COUNTS, ROW_COUNTS, defaultVariant, isValidVariant } from "../src/lib/testTypes.ts";

const RANGE = { 1: [1, 9], 2: [10, 99], 3: [100, 999] };

function solve(lines) {
  let total = Number(lines[0]);
  for (const line of lines.slice(1)) {
    const [, sign, digits] = line.match(/^(x |\/ |- )?(\d+)$/);
    const n = Number(digits);
    if (sign === "x ") total *= n;
    else if (sign === "/ ") total /= n;
    else if (sign === "- ") total -= n;
    else total += n;
    assert.ok(total > 0, `running total went to ${total}: ${lines.join(" ")}`);
  }
  return total;
}

for (const op of OPERATIONS) {
  for (const variant of op.variants) {
    const rowChoices = op.value === "addition_subtraction" ? ROW_COUNTS : [undefined];
    for (const rows of rowChoices) {
      test(`${op.value} ${variant.value}${rows ? ` ${rows} rows` : ""}: answers are right`, () => {
        const [min, max] = RANGE[variant.value[0]];
        for (let t = 0; t < 150; t++) {
          const totalQuestions = QUESTION_COUNTS[t % QUESTION_COUNTS.length];
          const params = { testId: `t-${t}`, operation: op.value, variant: variant.value, totalQuestions, rows };
          const questions = generateQuestions(params);
          assert.equal(questions.length, totalQuestions);
          assert.deepEqual(generateQuestions(params), questions, "same test must give same questions");

          let previous = "";
          for (const q of questions) {
            const kind = q.opKind ?? op.value;
            const lines = q.values.map((v, i) => formatRow(kind, v, i, q.signs[i]));
            assert.equal(solve(lines), q.answer, lines.join(" "));
            assert.ok(Number.isInteger(q.answer));
            const sized = kind === "addition_subtraction" ? q.values : [q.values[0]];
            for (const v of sized) assert.ok(v >= min && v <= max, `${v} is the wrong size`);
            if (rows) assert.equal(q.values.length, rows);
            assert.notEqual(lines.join(" "), previous, "same question twice in a row");
            previous = lines.join(" ");
          }
        }
      });
    }
  }
}

test("a missing digit size falls back to one the operation really has", () => {
  for (const op of OPERATIONS) assert.ok(isValidVariant(op.value, defaultVariant(op.value)), op.value);
});
