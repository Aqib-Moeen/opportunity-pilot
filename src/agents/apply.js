// Application preparation: required documents, missing items, a cover
// letter draft and a complete application packet. Submission itself stays
// with the student on the official page — logins, CAPTCHAs and employer
// terms make silent auto-submit both unreliable and inappropriate.
export function requiredDocuments(opportunity) {
  const docs = new Set(opportunity.documents ?? ["CV"]);
  docs.add("CV");
  return [...docs];
}

export function readiness(opportunity, uploadedDocs) {
  const required = requiredDocuments(opportunity);
  const uploaded = new Set(uploadedDocs.map((d) => d.label));
  const missing = required.filter((d) => !uploaded.has(d));
  const percent = required.length
    ? Math.round(((required.length - missing.length) / required.length) * 100)
    : 100;
  return { required, missing, percent, ready: missing.length === 0 };
}

export function coverLetter(profile, opportunity) {
  const skills = (profile.skills ?? []).slice(0, 5).join(", ");
  return `Dear ${opportunity.organization} Team,

I am ${profile.name || "a student"}${profile.degree ? `, a ${profile.degree} student` : ""}${profile.university ? ` at ${profile.university}` : ""}${profile.semester ? ` (Semester ${profile.semester})` : ""}${profile.cgpa ? ` with a CGPA of ${profile.cgpa}` : ""}. I am applying for the ${opportunity.title} position${opportunity.mode ? ` (${opportunity.mode}${opportunity.city && opportunity.city !== "Remote" ? `, ${opportunity.city}` : ""})` : ""}.

${skills ? `My relevant skills include ${skills}. ` : ""}I am particularly interested in this opportunity because it matches my field of ${profile.field || "study"} and my goal of gaining practical, real-world experience while contributing to your team.

${profile.github ? `You can view my projects on GitHub: ${profile.github}\n` : ""}${profile.linkedin ? `LinkedIn: ${profile.linkedin}\n` : ""}${profile.availability ? `I am available ${profile.availability}.\n` : ""}
Thank you for your consideration. I would welcome the opportunity to discuss how I can contribute.

Best regards,
${profile.name || ""}
${profile.email || ""}${profile.phone ? ` | ${profile.phone}` : ""}${profile.city ? ` | ${profile.city}, Pakistan` : ""}`;
}

export function emailDraft(profile, opportunity) {
  return {
    subject: `Application for ${opportunity.title} - ${profile.name || "Student"}${profile.university ? ` (${profile.university})` : ""}`,
    body: coverLetter(profile, opportunity),
  };
}

export function applicationPacket(profile, opportunity, uploadedDocs) {
  const r = readiness(opportunity, uploadedDocs);
  const email = emailDraft(profile, opportunity);
  return [
    `# Application Packet — ${opportunity.title}`,
    ``,
    `## Student Profile`,
    `- Name: ${profile.name || "—"}`,
    `- Degree: ${profile.degree || "—"} (${profile.level || "—"}, Semester ${profile.semester || "—"})`,
    `- University: ${profile.university || "—"}`,
    `- Field: ${profile.field || "—"} | CGPA: ${profile.cgpa || "—"} | Expected graduation: ${profile.graduationYear || "—"}`,
    `- City: ${profile.city || "—"} | Email: ${profile.email || "—"} | Phone: ${profile.phone || "—"}`,
    `- Skills: ${(profile.skills ?? []).join(", ") || "—"}`,
    `- GitHub: ${profile.github || "—"} | LinkedIn: ${profile.linkedin || "—"}`,
    `- Availability: ${profile.availability || "—"}`,
    ``,
    `## Opportunity`,
    `- Organization: ${opportunity.organization}`,
    `- Mode / City: ${opportunity.mode || "—"} / ${opportunity.city || opportunity.location || "—"}`,
    `- Deadline: ${opportunity.deadline ?? "Confirm on the listing"}`,
    `- Apply: ${opportunity.sourceUrl || "—"} (${opportunity.applyMethod || "source page"})`,
    ``,
    `## Documents (${r.percent}% ready)`,
    ...r.required.map((d) => {
      const up = uploadedDocs.find((u) => u.label === d);
      return `- [${up ? "x" : " "}] ${d}${up ? ` — ${up.fileName}` : " — missing, please upload"}`;
    }),
    ``,
    `## Email / Cover Letter`,
    `Subject: ${email.subject}`,
    ``,
    email.body,
    ``,
    `_Prepared by OpportunityPilot. Review everything before submitting on the official page._`,
  ].join("\n");
}

export const APPLICATION_STATUSES = [
  "Preparing",
  "Applied",
  "Assessment",
  "Interview",
  "Shortlisted",
  "Offer",
  "Rejected",
  "No response",
];

export function followUpDate(appliedAt, days = 7) {
  return new Date(new Date(appliedAt).getTime() + days * 86400000).toISOString();
}
