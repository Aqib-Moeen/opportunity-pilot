import { opportunities as seedOpportunities } from "./data/opportunities.js";
import { internships, sourceHubs } from "./data/internships.js";
import { scout } from "./agents/scout.js";
import { buildPlan } from "./agents/planner.js";
import { buildIcs, planToMarkdown } from "./agents/planner.js";
import { readiness, coverLetter, applicationPacket, APPLICATION_STATUSES } from "./agents/apply.js";
import { classifyResponse, notificationFor, followUpDue } from "./agents/watcher.js";

const $ = (id) => document.getElementById(id);
const store = {
  get(key, fallback) {
    try {
      return JSON.parse(localStorage.getItem(key)) ?? fallback;
    } catch {
      return fallback;
    }
  },
  set(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
  },
};
const esc = (s) =>
  String(s ?? "").replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
  );

const custom = store.get("mauqa-custom", []);
let uploadedDocs = store.get("mauqa-docs", []);
const applications = store.get("mauqa-applications", []);
const notifications = store.get("mauqa-notifications", []);
let currentResults = [];
let applyStep = 1;
let activeType = "Internship";

const VAULT_DOCS = [
  "CV",
  "Latest transcript",
  "CNIC copy",
  "University enrollment proof",
  "GitHub / project portfolio",
  "LinkedIn profile",
];
const STATUS_LABEL = { eligible: "Eligible", check: "Needs check", "not-eligible": "Not eligible" };

/* ---------- profile ---------- */

function readProfile() {
  return {
    name: $("name").value.trim(),
    email: $("email").value.trim(),
    phone: $("phone").value.trim(),
    degree: $("degree").value.trim(),
    university: $("university").value.trim(),
    level: $("level").value,
    field: $("field").value,
    semester: Number($("semester").value),
    graduationYear: $("graduationYear").value,
    cgpa: Number($("cgpa").value),
    city: $("city").value.trim(),
    workMode: $("workMode").value,
    skills: $("skills")
      .value.split(",")
      .map((s) => s.trim())
      .filter(Boolean),
    github: $("github").value.trim(),
    linkedin: $("linkedin").value.trim(),
    availability: $("availability").value.trim(),
    hasRequiredTest: $("testScore").value,
    interests: $("interests")
      .value.split(",")
      .map((s) => s.trim())
      .filter(Boolean),
  };
}

function restoreProfile() {
  const p = store.get("mauqa-profile", null);
  if (!p) return;
  const map = {
    name: "name",
    email: "email",
    phone: "phone",
    degree: "degree",
    university: "university",
    level: "level",
    field: "field",
    semester: "semester",
    graduationYear: "graduationYear",
    cgpa: "cgpa",
    city: "city",
    workMode: "workMode",
    github: "github",
    linkedin: "linkedin",
    availability: "availability",
    testScore: "hasRequiredTest",
  };
  for (const [id, key] of Object.entries(map)) {
    if (p[key] != null && $(id)) $(id).value = p[key];
  }
  if (p.skills) $("skills").value = p.skills.join(", ");
  if (p.interests) $("interests").value = p.interests.join(", ");
}

function profileComplete(profile) {
  return Boolean(profile.degree && profile.university);
}

function renderSidebarProfile(profile) {
  $("sidebarProfile").textContent = profile.name || "Your profile";
  $("profileBanner").hidden = profileComplete(profile);
}

/* ---------- routing ---------- */

const VIEWS = ["discover", "profile", "applications", "notifications", "apply"];

function showView(name) {
  for (const view of VIEWS) {
    $(`view-${view}`).hidden = view !== name;
  }
  document.querySelectorAll("[data-nav]").forEach((link) => {
    link.classList.toggle("active", link.dataset.nav === name);
  });
  window.scrollTo({ top: 0 });
}

function route() {
  const name = (location.hash.replace("#/", "") || "discover").split("/")[0];
  showView(VIEWS.includes(name) ? name : "discover");
}

window.addEventListener("hashchange", route);

/* ---------- toast ---------- */

let toastTimer;
function toast(message) {
  const el = $("toast");
  el.textContent = message;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.hidden = true;
  }, 4200);
}

const TILE_COLORS = [
  "#15803d",
  "#0f766e",
  "#1d4ed8",
  "#7c3aed",
  "#b45309",
  "#be185d",
  "#0369a1",
  "#4d7c0f",
];

function orgTile(organization) {
  const initials = organization
    .split(/[^A-Za-z0-9]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("");
  let hash = 0;
  for (const ch of organization) hash = (hash * 31 + ch.charCodeAt(0)) % 997;
  const color = TILE_COLORS[hash % TILE_COLORS.length];
  return `<span class="org-tile" style="background:${color}" aria-hidden="true">${esc(initials || "OP")}</span>`;
}

function matchRing(score) {
  const r = 19;
  const circumference = 2 * Math.PI * r;
  const filled = (Math.min(score, 100) / 100) * circumference;
  return `<span class="match-ring">
    <svg width="48" height="48" viewBox="0 0 48 48" role="img" aria-label="${score}% match">
      <circle cx="24" cy="24" r="${r}" fill="none" stroke="#e6ece4" stroke-width="5"/>
      <circle cx="24" cy="24" r="${r}" fill="none" stroke="#15803d" stroke-width="5"
        stroke-linecap="round" stroke-dasharray="${filled.toFixed(1)} ${circumference.toFixed(1)}"
        transform="rotate(-90 24 24)"/>
      <text x="24" y="28" text-anchor="middle" font-size="13" font-weight="750" fill="#14201a">${score}</text>
    </svg><span>match</span></span>`;
}

/* ---------- discover ---------- */

function deadlinePill(result) {
  const { opportunity, daysLeft } = result;
  if (!opportunity.deadline) return `<span class="pill">Deadline: confirm on listing</span>`;
  const date = new Date(opportunity.deadline).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  if (daysLeft < 0) return `<span class="pill">Closed ${date}</span>`;
  return `<span class="pill${daysLeft <= 14 ? " urgent" : ""}">Deadline ${date} · ${daysLeft} days left</span>`;
}

function renderDiscover() {
  const profile = readProfile();
  store.set("mauqa-profile", profile);
  renderSidebarProfile(profile);

  const filters = {
    query: $("query").value,
    type: activeType,
    mode: $("modeFilter").value === "All modes" ? "All" : $("modeFilter").value,
    city: $("cityFilter").value === "All cities" ? "All" : $("cityFilter").value,
    sort: $("sort").value,
    onlyEligible: $("onlyEligible").checked,
    paidOnly: $("paidOnly").checked,
    showExpired: $("showExpired").checked,
  };
  currentResults = scout(profile, [...custom, ...internships, ...seedOpportunities], filters);

  const eligible = currentResults.filter((r) => r.eligibility.status === "eligible").length;
  const closing = currentResults.filter(
    (r) => r.daysLeft != null && r.daysLeft >= 0 && r.daysLeft <= 14,
  ).length;
  $("summary").textContent =
    `Internships, scholarships and hackathons across Pakistan, ranked for ` +
    `${profile.degree || profile.field}${profile.university ? ` at ${profile.university}` : ""} — ` +
    `with eligibility checks, document preparation and reply tracking.`;
  const total = currentResults.length || 1;
  $("stats").innerHTML = [
    [currentResults.length, "Listings shown", 100],
    [eligible, "You are eligible for", Math.round((eligible / total) * 100)],
    [closing, "Closing within 14 days", Math.round((closing / total) * 100)],
    [applications.length, "Applications tracked", applications.length ? 100 : 0],
  ]
    .map(
      ([value, label, pct]) =>
        `<div class="stat"><b>${value}</b><span>${label}</span><div class="stat-bar"><i style="width:${pct}%"></i></div></div>`,
    )
    .join("");

  $("cards").innerHTML = currentResults.length
    ? currentResults
        .map(
          (r, i) => `
      <button type="button" class="card" data-open="${i}">
        <span class="card-head">
          ${orgTile(r.opportunity.organization)}
          <span class="card-title">
            <h3>${esc(r.opportunity.title)}</h3>
            <p class="org">${esc(r.opportunity.organization)} · ${esc(r.opportunity.location)}</p>
          </span>
          ${matchRing(r.score)}
        </span>
        <span class="meta">
          <span class="pill">${esc(r.opportunity.type)}</span>
          <span class="pill">${esc(r.opportunity.mode)}</span>
          <span class="pill ${r.eligibility.status}">${STATUS_LABEL[r.eligibility.status]}</span>
          ${r.opportunity.paid === true ? `<span class="pill eligible">Paid</span>` : r.opportunity.paid === false ? `<span class="pill">Unpaid</span>` : ""}
          ${r.opportunity.stipend ? `<span class="pill">${esc(r.opportunity.stipend)}</span>` : ""}
        </span>
        <p class="summary-text">${esc(r.opportunity.summary)}</p>
        <span class="card-foot">
          <span>${r.opportunity.deadline ? deadlinePill(r).replace(/<[^>]+>/g, "") : "Deadline: confirm on listing"}</span>
          <span class="view-link">View details →</span>
        </span>
      </button>`,
        )
        .join("")
    : `<div class="empty">No matches with these filters.<br />Loosen a filter, or add a listing of your own.</div>`;

  document.querySelectorAll("[data-open]").forEach((card) => {
    card.addEventListener("click", () => openDetail(currentResults[Number(card.dataset.open)]));
  });
}

/* ---------- detail drawer ---------- */

function openDetail(result) {
  const { opportunity, eligibility } = result;
  const plan = buildPlan(opportunity);
  const docState = readiness(opportunity, uploadedDocs);

  $("drawerBody").innerHTML = `
    ${orgTile(opportunity.organization)}
    <h2 id="drawerTitle">${esc(opportunity.title)}</h2>
    <p class="org">${esc(opportunity.organization)} · ${esc(opportunity.location)}${opportunity.location !== opportunity.mode ? ` · ${esc(opportunity.mode)}` : ""}${opportunity.duration ? ` · ${esc(opportunity.duration)}` : ""}</p>
    <div class="meta">
      <span class="pill">${esc(opportunity.type)}</span>
      <span class="pill ${eligibility.status}">${STATUS_LABEL[eligibility.status]}</span>
      ${opportunity.paid === true ? `<span class="pill eligible">Paid</span>` : opportunity.paid === false ? `<span class="pill">Unpaid</span>` : ""}
      ${deadlinePill(result)}
    </div>
    <p>${esc(opportunity.summary)}</p>
    ${opportunity.stipend ? `<p class="hint">Stipend: ${esc(opportunity.stipend)}</p>` : ""}
    ${opportunity.notes ? `<p class="hint">${esc(opportunity.notes)}</p>` : ""}

    <h4>Eligibility</h4>
    <ul class="reasons">${eligibility.reasons.map((r) => `<li>${esc(r)}</li>`).join("")}</ul>

    <h4>Required documents</h4>
    <ul class="doc-list">
      ${docState.required
        .map((label) => {
          const have = uploadedDocs.some((d) => d.label === label);
          return `<li><span>${esc(label)}</span><span class="${have ? "ready" : "missing"}">${have ? "In vault" : "Missing"}</span></li>`;
        })
        .join("")}
    </ul>

    <h4>Deadline reminders</h4>
    <ul class="reasons">
      ${
        plan.reminders.length
          ? plan.reminders
              .map(
                (r) =>
                  `<li>${new Date(r.when).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })} — ${esc(r.label)}</li>`,
              )
              .join("")
          : "<li>No fixed deadline stated. Confirm the date on the official listing.</li>"
      }
    </ul>

    <div class="actions-col">
      <button id="drawerApply" class="btn btn-primary btn-block" type="button">Prepare application</button>
      <button id="drawerIcs" class="btn btn-block" type="button">Download calendar reminders (.ics)</button>
      <button id="drawerPlan" class="btn btn-block" type="button">Download plan (.md)</button>
      <a class="btn btn-block" href="${esc(opportunity.sourceUrl)}" target="_blank" rel="noopener">Official listing</a>
    </div>
    <p class="hint">Source last verified ${esc(opportunity.lastVerified ?? "—")}.</p>
  `;

  $("drawerOverlay").hidden = false;
  $("drawerClose").focus();
  $("drawerApply").addEventListener("click", () => {
    closeDetail();
    openApply(result);
  });
  $("drawerIcs").addEventListener("click", () =>
    download(`${opportunity.id}-reminders.ics`, buildIcs(opportunity, plan), "text/calendar"),
  );
  $("drawerPlan").addEventListener("click", () =>
    download(
      `${opportunity.id}-plan.md`,
      planToMarkdown(opportunity, plan, eligibility),
      "text/markdown",
    ),
  );
}

function closeDetail() {
  $("drawerOverlay").hidden = true;
}

$("drawerClose").addEventListener("click", closeDetail);
$("drawerOverlay").addEventListener("click", (event) => {
  if (event.target === $("drawerOverlay")) closeDetail();
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") closeDetail();
});

/* ---------- application flow ---------- */

function stepsHeader(current, docPercent) {
  const labels = ["Documents", "Cover letter", "Review & submit"];
  return `<div class="steps">${labels
    .map((label, i) => {
      const n = i + 1;
      const cls = n === current ? "current" : n < current ? "done" : "";
      const suffix = n === 1 && docPercent != null ? ` · ${docPercent}%` : "";
      return `<div class="step ${cls}"><span class="step-num">${n}</span>${label}${suffix}</div>`;
    })
    .join("")}</div>`;
}

function openApply(result, step = 1) {
  applyStep = step;
  const profile = readProfile();
  const { opportunity, eligibility } = result;
  const r = readiness(opportunity, uploadedDocs);

  let body = "";
  if (step === 1) {
    body = `
      <div class="card-panel">
        <h2>Required documents</h2>
        <p class="hint">Upload anything missing. Files stay on your device; only file names are recorded.</p>
        <div class="readiness"><div style="width:${r.percent}%"></div></div>
        ${r.required
          .map((label) => {
            const up = uploadedDocs.find((d) => d.label === label);
            return `<div class="doc-row">
              <label>${esc(label)}<small>${up ? `Uploaded: ${esc(up.fileName)}` : "Required — please upload"}</small>
              <input type="file" data-apply-doc="${esc(label)}" /></label>
              <span class="${up ? "ready" : "missing"}">${up ? "Ready" : "Missing"}</span>
            </div>`;
          })
          .join("")}
        ${
          r.missing.length
            ? `<p class="hint">Still missing: ${r.missing.map(esc).join(", ")}. You can continue and add them later.</p>`
            : `<p class="hint">Everything required is in your vault.</p>`
        }
        <div class="actions-row">
          <button id="applyNext" class="btn btn-primary" type="button">Continue to cover letter</button>
        </div>
      </div>`;
  } else if (step === 2) {
    body = `
      <div class="card-panel">
        <h2>Cover letter</h2>
        <p class="hint">Drafted from your profile. Edit it before you use it — employers can tell.</p>
        <textarea id="coverLetter" aria-label="Cover letter">${esc(coverLetter(profile, opportunity))}</textarea>
        <div class="actions-row">
          <button id="applyBack" class="btn" type="button">Back</button>
          <button id="applyNext" class="btn btn-primary" type="button">Continue to review</button>
        </div>
      </div>`;
  } else {
    body = `
      <div class="card-panel">
        <h2>Review &amp; submit</h2>
        <ul class="doc-list">
          <li><span>Listing</span><span>${esc(opportunity.title)}</span></li>
          <li><span>Organization</span><span>${esc(opportunity.organization)}</span></li>
          <li><span>Eligibility</span><span class="${eligibility.status === "eligible" ? "ready" : "missing"}">${STATUS_LABEL[eligibility.status]}</span></li>
          <li><span>Documents</span><span class="${r.ready ? "ready" : "missing"}">${r.percent}% ready</span></li>
          <li><span>Deadline</span><span>${opportunity.deadline ? new Date(opportunity.deadline).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "Confirm on listing"}</span></li>
        </ul>
        <p class="hint">
          Submission happens on the employer's page — logins and CAPTCHAs are their requirement.
          Download the packet first so every answer and document is in one place, then submit and
          mark it as applied here so the reply can be tracked.
        </p>
        <div class="actions-row">
          <button id="applyBack" class="btn" type="button">Back</button>
          <button id="downloadPacket" class="btn" type="button">Download packet (.md)</button>
          <a class="btn btn-primary" href="${esc(opportunity.sourceUrl)}" target="_blank" rel="noopener">Apply on the official page</a>
          <button id="markApplied" class="btn" type="button">I applied — track this</button>
        </div>
      </div>`;
  }

  $("applyBody").innerHTML = `
    <header class="page-head">
      <div>
        <h1>${esc(opportunity.title)}</h1>
        <p class="page-sub">${esc(opportunity.organization)} · ${esc(opportunity.location)}${opportunity.location !== opportunity.mode ? ` · ${esc(opportunity.mode)}` : ""}</p>
      </div>
    </header>
    ${stepsHeader(step, r.percent)}
    ${body}
  `;

  location.hash = "#/apply";
  showView("apply");

  document.querySelectorAll("[data-apply-doc]").forEach((input) => {
    input.addEventListener("change", () => {
      const file = input.files[0];
      if (!file) return;
      saveDocument(input.dataset.applyDoc, file);
      openApply(result, 1);
    });
  });
  const next = $("applyNext");
  if (next) next.addEventListener("click", () => openApply(result, applyStep + 1));
  const back = $("applyBack");
  if (back) back.addEventListener("click", () => openApply(result, applyStep - 1));

  const packetBtn = $("downloadPacket");
  if (packetBtn) {
    packetBtn.addEventListener("click", () =>
      download(
        `${opportunity.id}-application-packet.md`,
        applicationPacket(profile, opportunity, uploadedDocs),
        "text/markdown",
      ),
    );
  }
  const appliedBtn = $("markApplied");
  if (appliedBtn) {
    appliedBtn.addEventListener("click", () => {
      if (!applications.some((a) => a.oppId === opportunity.id && a.status !== "Rejected")) {
        applications.unshift({
          id: `app-${Date.now()}`,
          oppId: opportunity.id,
          title: opportunity.title,
          organization: opportunity.organization,
          sourceUrl: opportunity.sourceUrl,
          status: "Applied",
          appliedAt: new Date().toISOString(),
        });
        store.set("mauqa-applications", applications);
        pushNotification({
          id: `notif-${Date.now()}`,
          title: "Application tracked",
          body: `${opportunity.title} at ${opportunity.organization} is being tracked. Paste the employer's reply under Applications to classify it.`,
          status: "Applied",
          createdAt: new Date().toISOString(),
          read: false,
        });
      }
      renderApplications();
      location.hash = "#/applications";
      toast("Application added to your tracker.");
    });
  }
}

function saveDocument(label, file) {
  uploadedDocs = uploadedDocs.filter((d) => d.label !== label);
  uploadedDocs.push({
    label,
    fileName: file.name,
    size: file.size,
    uploadedAt: new Date().toISOString(),
  });
  store.set("mauqa-docs", uploadedDocs);
  renderVault();
}

/* ---------- document vault ---------- */

function renderVault() {
  $("vault").innerHTML = VAULT_DOCS.map((label) => {
    const up = uploadedDocs.find((d) => d.label === label);
    return `<div class="doc-row">
      <label>${esc(label)}<small>${up ? `Uploaded: ${esc(up.fileName)}` : "Not uploaded yet"}</small>
      <input type="file" data-vault="${esc(label)}" /></label>
      <span class="${up ? "ready" : "missing"}">${up ? "Ready" : "Missing"}</span>
    </div>`;
  }).join("");
  document.querySelectorAll("[data-vault]").forEach((input) => {
    input.addEventListener("change", () => {
      const file = input.files[0];
      if (!file) return;
      saveDocument(input.dataset.vault, file);
      toast(`${input.dataset.vault} added to your vault.`);
    });
  });
}

/* ---------- applications & notifications ---------- */

function renderApplications() {
  $("appCount").textContent = applications.length || "";
  $("applicationList").innerHTML = applications.length
    ? applications
        .map(
          (a) => `
      <article class="application">
        <h3>${esc(a.title)}</h3>
        <p class="org">${esc(a.organization)} · Applied ${new Date(a.appliedAt).toLocaleDateString("en-GB")} · Status: <strong>${esc(a.status)}</strong>${
          followUpDue(a)
            ? ` · <span class="missing">7 days with no reply — send a follow-up</span>`
            : ""
        }</p>
        <label>Update status
          <select class="status-select" data-status="${a.id}">
            ${APPLICATION_STATUSES.map((s) => `<option ${s === a.status ? "selected" : ""}>${s}</option>`).join("")}
          </select>
        </label>
        <label>Paste the employer's reply
          <textarea data-response="${a.id}" placeholder="e.g. Dear candidate, you are shortlisted for an interview…"></textarea>
        </label>
        <div class="actions-row">
          <button class="btn" type="button" data-classify="${a.id}">Classify reply</button>
          <a class="btn" href="${esc(a.sourceUrl)}" target="_blank" rel="noopener">Official listing</a>
        </div>
      </article>`,
        )
        .join("")
    : `<div class="empty">No applications tracked yet.<br />Prepare an application from Discover, submit it, then mark it as applied.</div>`;

  document.querySelectorAll("[data-status]").forEach((sel) => {
    sel.addEventListener("change", () => {
      const app = applications.find((a) => a.id === sel.dataset.status);
      app.status = sel.value;
      store.set("mauqa-applications", applications);
      renderApplications();
      toast("Status updated.");
    });
  });
  document.querySelectorAll("[data-classify]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const app = applications.find((a) => a.id === btn.dataset.classify);
      const text = document.querySelector(`[data-response="${app.id}"]`).value;
      if (!text.trim()) {
        toast("Paste the employer reply first.");
        return;
      }
      const classification = classifyResponse(text);
      if (APPLICATION_STATUSES.includes(classification.status)) app.status = classification.status;
      store.set("mauqa-applications", applications);
      pushNotification(notificationFor(app, classification));
      renderApplications();
      location.hash = "#/notifications";
    });
  });
}

function pushNotification(notif) {
  notifications.unshift(notif);
  store.set("mauqa-notifications", notifications);
  renderNotifications();
  if ("Notification" in window && Notification.permission === "granted") {
    new Notification(notif.title, { body: notif.body });
  }
}

function renderNotifications() {
  const unread = notifications.filter((n) => !n.read).length;
  $("notifCount").textContent = unread || "";
  $("notificationList").innerHTML = notifications.length
    ? notifications
        .map(
          (n) => `
      <article class="notification ${n.read ? "" : "unread"}">
        <strong>${esc(n.title)}</strong>
        <p>${esc(n.body)}</p>
        <small>${new Date(n.createdAt).toLocaleString("en-GB")} · ${esc(n.status)}</small>
      </article>`,
        )
        .join("")
    : `<div class="empty">No notifications yet.<br />Employer replies and follow-up reminders will appear here.</div>`;
}

function download(filename, content, type) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

/* ---------- wiring ---------- */

$("toggleAdd").addEventListener("click", () => {
  $("addPanel").hidden = !$("addPanel").hidden;
});

$("addCustom").addEventListener("click", () => {
  const title = $("customTitle").value.trim();
  if (!title) {
    toast("Enter a title first.");
    return;
  }
  custom.unshift({
    id: `custom-${Date.now()}`,
    title,
    organization: $("customOrg").value.trim() || "Added by you",
    type: $("customType").value,
    deadline: $("customDeadline").value ? `${$("customDeadline").value}T23:59:00+05:00` : null,
    location: $("customCity").value.trim() || "Pakistan",
    city: $("customCity").value.trim() || "Remote",
    mode: $("customMode").value,
    paid: null,
    stipend: "",
    duration: "",
    levels: [],
    fields: ["All fields"],
    minCgpa: null,
    requiresTest: null,
    tags: [],
    summary:
      "Added by you. Documents, cover letter and reply tracking work as for listed opportunities.",
    documents: ["CV", "Latest transcript", "CNIC copy", "University enrollment proof"],
    sourceUrl: $("customLink").value.trim() || "#",
    notes: "",
    lastVerified: new Date().toISOString().slice(0, 10),
  });
  store.set("mauqa-custom", custom);
  $("addPanel").hidden = true;
  renderDiscover();
  toast("Listing added.");
});

$("enableNotifications").addEventListener("click", async () => {
  if (!("Notification" in window)) {
    toast("This browser does not support notifications.");
    return;
  }
  const permission = await Notification.requestPermission();
  toast(
    permission === "granted"
      ? "Browser notifications are on."
      : "Notifications were not allowed. Alerts will still appear here.",
  );
});

$("sourceHubs").innerHTML = sourceHubs
  .map(
    (h) =>
      `<a class="hub" href="${esc(h.url)}" target="_blank" rel="noopener"><b>${esc(h.name)}</b><p>${esc(h.note)}</p></a>`,
  )
  .join("");

const PROFILE_IDS = [
  "name",
  "email",
  "phone",
  "degree",
  "university",
  "level",
  "field",
  "semester",
  "graduationYear",
  "cgpa",
  "city",
  "workMode",
  "skills",
  "github",
  "linkedin",
  "availability",
  "testScore",
  "interests",
];
const FILTER_IDS = [
  "query",
  "modeFilter",
  "cityFilter",
  "sort",
  "onlyEligible",
  "paidOnly",
  "showExpired",
];
for (const id of PROFILE_IDS) {
  $(id).addEventListener("input", () => {
    renderDiscover();
    $("profileSaved").textContent = "Saved";
  });
}
for (const id of FILTER_IDS) {
  $(id).addEventListener("input", renderDiscover);
}
document.querySelectorAll(".type-tab").forEach((tab) => {
  tab.addEventListener("click", () => {
    activeType = tab.dataset.type;
    document
      .querySelectorAll(".type-tab")
      .forEach((el) => el.classList.toggle("active", el === tab));
    renderDiscover();
  });
});

restoreProfile();
renderVault();
renderDiscover();
renderApplications();
renderNotifications();
route();
