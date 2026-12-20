// Pipeline: runs matching and eligibility, then summarises the result
// for the status strip at the top of the page.
import { scout } from "./scout.js";
import { buildPlan } from "./planner.js";

export function runPipeline(profile, opportunities, filters = {}, now = new Date()) {
  const results = scout(profile, opportunities, filters, now);
  const eligible = results.filter((r) => r.eligibility.status === "eligible").length;
  const check = results.filter((r) => r.eligibility.status === "check").length;
  const urgent = results.filter(
    (r) => r.daysLeft != null && r.daysLeft >= 0 && r.daysLeft <= 14,
  ).length;

  return {
    results,
    report: [
      { agent: "Matches", detail: `${results.length} listings ranked for your profile.` },
      { agent: "Eligibility", detail: `${eligible} eligible, ${check} need confirmation.` },
      { agent: "Deadlines", detail: `${urgent} closing within 14 days.` },
      { agent: "Applications", detail: "Prepare documents and a cover letter per listing." },
      { agent: "Tracking", detail: "Employer replies are classified and notified." },
    ],
  };
}

export { buildPlan };
