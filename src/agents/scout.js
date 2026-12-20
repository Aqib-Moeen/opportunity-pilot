// Matching: filters listings and ranks them against a student profile.
import { checkEligibility } from "./eligibility.js";

export function daysUntil(deadline, now = new Date()) {
  if (!deadline) return null;
  return Math.ceil((new Date(deadline) - now) / 86400000);
}

export function matchScore(profile, opportunity, eligibility, now = new Date()) {
  let score = 35;
  const interests = (profile.interests ?? []).map((i) => i.toLowerCase());
  const haystack = [opportunity.type, ...(opportunity.tags ?? []), ...(opportunity.fields ?? [])]
    .join(" ")
    .toLowerCase();
  for (const interest of interests) {
    if (interest && haystack.includes(interest)) score += 12;
  }
  if ((opportunity.fields ?? []).includes(profile.field)) score += 15;
  if (eligibility.status === "eligible") score += 20;
  if (eligibility.status === "check") score += 6;
  if (eligibility.status === "not-eligible") score -= 25;

  const days = daysUntil(opportunity.deadline, now);
  if (days != null && days >= 0 && days <= 14) score += 8; // urgent but still open
  if (days != null && days < 0) score -= 40; // expired
  return Math.max(0, Math.min(100, score));
}

export function scout(profile, opportunities, filters = {}, now = new Date()) {
  const query = (filters.query ?? "").trim().toLowerCase();
  return opportunities
    .map((opportunity) => {
      const eligibility = checkEligibility(profile, opportunity);
      return {
        opportunity,
        eligibility,
        score: matchScore(profile, opportunity, eligibility, now),
        daysLeft: daysUntil(opportunity.deadline, now),
      };
    })
    .filter(({ opportunity, eligibility, daysLeft }) => {
      if (!filters.showExpired && daysLeft != null && daysLeft < 0) return false;
      if (filters.type && filters.type !== "All" && opportunity.type !== filters.type) return false;
      if (filters.mode && filters.mode !== "All" && opportunity.mode !== filters.mode) return false;
      if (
        filters.city &&
        filters.city !== "All" &&
        opportunity.city !== filters.city &&
        opportunity.mode !== "Remote"
      )
        return false;
      if (filters.paidOnly && opportunity.paid !== true) return false;
      if (filters.onlyEligible && eligibility.status === "not-eligible") return false;
      if (query) {
        const text =
          `${opportunity.title} ${opportunity.organization} ${opportunity.type} ${(opportunity.tags ?? []).join(" ")}`.toLowerCase();
        if (!text.includes(query)) return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (filters.sort === "deadline") {
        const da = a.opportunity.deadline
          ? new Date(a.opportunity.deadline)
          : new Date("2999-01-01");
        const db = b.opportunity.deadline
          ? new Date(b.opportunity.deadline)
          : new Date("2999-01-01");
        return da - db;
      }
      return b.score - a.score;
    });
}
