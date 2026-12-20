// Eligibility check: compares a student profile with one listing.
// Returns a status and the reasons behind it; the UI shows both.
export function checkEligibility(profile, opportunity) {
  const reasons = [];
  let hardFail = false;
  let needsCheck = false;

  if (opportunity.levels?.length && !opportunity.levels.includes(profile.level)) {
    hardFail = true;
    reasons.push(`Open to ${opportunity.levels.join(" / ")} only; your level is ${profile.level}.`);
  } else if (opportunity.levels?.length) {
    reasons.push(`Level matches (${profile.level}).`);
  }

  // Related fields count as a match (e.g. Robotics & AI ↔ AI / CS / Data).
  const RELATED = {
    "Artificial Intelligence": ["Computer Science", "Robotics", "Data Science"],
    Robotics: ["Artificial Intelligence", "Computer Science", "Electrical Engineering"],
    "Computer Science": ["Artificial Intelligence", "Data Science", "Robotics"],
    "Data Science": ["Artificial Intelligence", "Computer Science"],
  };
  const fields = opportunity.fields ?? [];
  const openToAll = fields.includes("All fields");
  const fieldMatch =
    fields.includes(profile.field) ||
    (RELATED[profile.field] ?? []).some((f) => fields.includes(f));
  if (!openToAll && fields.length && !fieldMatch) {
    hardFail = true;
    reasons.push(`Field does not match; this is for ${fields.join(", ")}.`);
  } else if (fields.length) {
    reasons.push(openToAll ? "Open to all fields." : `Field matches (${profile.field}).`);
  }

  if (opportunity.minCgpa != null) {
    if (Number(profile.cgpa) >= opportunity.minCgpa) {
      reasons.push(`CGPA ${profile.cgpa} meets the ${opportunity.minCgpa} requirement.`);
    } else {
      hardFail = true;
      reasons.push(
        `CGPA below requirement: needs ${opportunity.minCgpa}, yours is ${profile.cgpa}.`,
      );
    }
  }

  if (opportunity.minSemester != null) {
    if (Number(profile.semester) >= opportunity.minSemester) {
      reasons.push(
        `Semester ${profile.semester} meets the ${opportunity.minSemester}+ requirement.`,
      );
    } else {
      needsCheck = true;
      reasons.push(
        `Prefers semester ${opportunity.minSemester}+; you are in semester ${profile.semester}. Confirm before applying.`,
      );
    }
  }

  if (
    opportunity.mode &&
    profile.workMode &&
    profile.workMode !== "Any" &&
    opportunity.mode !== profile.workMode
  ) {
    reasons.push(`Note: this role is ${opportunity.mode}; your preference is ${profile.workMode}.`);
  }

  if (opportunity.requiresTest) {
    if (profile.hasRequiredTest === "yes") {
      reasons.push(`Required test score available (${opportunity.requiresTest}).`);
    } else if (profile.hasRequiredTest === "no") {
      hardFail = true;
      reasons.push(`Missing required test score: ${opportunity.requiresTest}.`);
    } else {
      needsCheck = true;
      reasons.push(`Needs confirmation: ${opportunity.requiresTest} is required.`);
    }
  }

  const status = hardFail ? "not-eligible" : needsCheck ? "check" : "eligible";
  return { status, reasons };
}
