// Response tracking: classifies an employer reply (pasted by the student,
// or later read from a connected mailbox) into an application status.
const RULES = [
  {
    status: "Offer",
    words: [
      "offer letter",
      "pleased to offer",
      "selected for the internship",
      "welcome aboard",
      "joining date",
    ],
  },
  {
    status: "Interview",
    words: ["interview", "schedule a call", "meet with", "google meet", "zoom"],
  },
  {
    status: "Assessment",
    words: ["assessment", "test link", "coding challenge", "assignment", "task submission"],
  },
  { status: "Shortlisted", words: ["shortlisted", "short-listed", "next round", "moved forward"] },
  {
    status: "Rejected",
    words: ["regret", "not selected", "unfortunately", "other candidates", "not moving forward"],
  },
  {
    status: "Applied",
    words: [
      "application received",
      "thank you for applying",
      "successfully submitted",
      "we have received",
    ],
  },
];

export function classifyResponse(text) {
  const lower = ` ${(text ?? "").toLowerCase()} `;
  for (const rule of RULES) {
    const hit = rule.words.find((w) => lower.includes(w));
    if (hit) return { status: rule.status, signal: hit, confidence: "high" };
  }
  return { status: "Response received", signal: null, confidence: "low" };
}

export function notificationFor(application, classification) {
  const title = `Reply from ${application.organization}`;
  const messages = {
    Offer: `${application.title}: this looks like an offer. Read the email carefully and confirm the joining details.`,
    Interview: `${application.title}: interview invitation. Confirm the date and time, add it to your calendar, and start preparing.`,
    Assessment: `${application.title}: an assessment was sent. Check its deadline and submit on time.`,
    Shortlisted: `${application.title}: you have been shortlisted. Watch your inbox for the next round.`,
    Rejected: `${application.title}: not selected this time. New matches will keep appearing in your list.`,
    Applied: `${application.title}: application received by the employer. A follow-up reminder is set for 7 days.`,
    "Response received": `${application.title}: employer replied. Read the email and update the status.`,
  };
  return {
    id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    title,
    body: messages[classification.status] ?? messages["Response received"],
    status: classification.status,
    applicationId: application.id,
    createdAt: new Date().toISOString(),
    read: false,
  };
}

export function followUpDue(application, now = new Date()) {
  if (!application.appliedAt || application.status !== "Applied") return false;
  return now - new Date(application.appliedAt) >= 7 * 86400000;
}
