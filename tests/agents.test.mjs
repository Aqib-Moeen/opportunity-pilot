import test from "node:test";
import assert from "node:assert/strict";
import { checkEligibility } from "../src/agents/eligibility.js";
import { scout } from "../src/agents/scout.js";
import { buildPlan, buildIcs } from "../src/agents/planner.js";
import { opportunities } from "../src/data/opportunities.js";

const profile = {
  level: "Undergraduate",
  field: "Artificial Intelligence",
  semester: 4,
  cgpa: 3.6,
  city: "Lahore",
  hasRequiredTest: "unknown",
  interests: ["AI", "Hackathon"],
};
const now = new Date("2026-12-20T21:32:00+05:00");

test("eligibility: intermediate-only scholarship rejects an undergraduate", () => {
  const ogdcl = opportunities.find((o) => o.id === "ogdcl-nthp-2027");
  assert.equal(checkEligibility(profile, ogdcl).status, "not-eligible");
});

test("eligibility: unknown test score asks to confirm instead of guessing", () => {
  const csc = opportunities.find((o) => o.id === "chinese-govt-scholarship-hec-2027");
  assert.equal(checkEligibility(profile, csc).status, "check");
  assert.equal(checkEligibility({ ...profile, hasRequiredTest: "yes" }, csc).status, "eligible");
  assert.equal(checkEligibility({ ...profile, hasRequiredTest: "no" }, csc).status, "not-eligible");
});

test("scout: expired opportunities are hidden by default and ranked by match", () => {
  const results = scout(profile, opportunities, {}, now);
  assert.ok(results.every((r) => r.daysLeft == null || r.daysLeft >= 0));
  assert.ok(results[0].score >= results[results.length - 1].score);
  const withExpired = scout(profile, opportunities, { showExpired: true }, now);
  assert.ok(withExpired.some((r) => r.opportunity.id === "eth-ssrf-2027"));
});

test("planner: builds checklist, future reminders and a valid .ics", () => {
  const yai = opportunities.find((o) => o.id === "yai-singapore-2027");
  const plan = buildPlan(yai, now);
  assert.ok(plan.checklist.length >= 3);
  assert.deepEqual(
    plan.reminders.map((r) => r.daysBefore),
    [7, 3, 1],
  );
  const ics = buildIcs(yai, plan);
  assert.match(ics, /BEGIN:VCALENDAR/);
  assert.match(ics, /DEADLINE: YAI Singapore/);
});

import { readiness, applicationPacket } from "../src/agents/apply.js";
import { classifyResponse, notificationFor } from "../src/agents/watcher.js";
import { internships } from "../src/data/internships.js";

test("internships: Pakistan seed covers remote, on-site and hybrid", () => {
  const modes = new Set(internships.map((i) => i.mode));
  assert.ok(modes.has("Remote") && modes.has("On-site") && modes.has("Hybrid"));
  assert.ok(internships.every((i) => i.sourceUrl && i.lastVerified));
});

test("scout: mode and city filters work for internships", () => {
  const remote = scout(profile, internships, { type: "Internship", mode: "Remote" }, now);
  assert.ok(remote.length > 0 && remote.every((r) => r.opportunity.mode === "Remote"));
  const lahore = scout(profile, internships, { type: "Internship", city: "Lahore" }, now);
  assert.ok(lahore.some((r) => r.opportunity.city === "Lahore"));
});

test("apply agent: missing documents are reported, packet includes profile", () => {
  const bugbrain = internships.find((i) => i.id === "bugbrain-ai-llm-lahore");
  const none = readiness(bugbrain, []);
  assert.equal(none.ready, false);
  assert.ok(none.missing.includes("CV"));
  const full = readiness(
    bugbrain,
    none.required.map((label) => ({ label, fileName: "x.pdf" })),
  );
  assert.equal(full.percent, 100);
  const packet = applicationPacket(
    {
      ...profile,
      name: "Test Student",
      degree: "BS Robotics & AI",
      university: "Test University",
      skills: ["Python"],
    },
    bugbrain,
    [],
  );
  assert.match(packet, /BS Robotics & AI/);
  assert.match(packet, /missing/);
});

test("watcher: company responses are classified into statuses", () => {
  assert.equal(
    classifyResponse("You are shortlisted for an interview next week").status,
    "Interview",
  );
  assert.equal(
    classifyResponse("We regret to inform you that you were not selected").status,
    "Rejected",
  );
  assert.equal(classifyResponse("Please complete the assessment test link").status, "Assessment");
  const notif = notificationFor(
    { id: "a1", title: "AI Intern", organization: "Example" },
    classifyResponse("pleased to offer you the internship"),
  );
  assert.match(notif.body, /offer/);
});
