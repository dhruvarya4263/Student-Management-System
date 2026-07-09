/**
 * main.js
 * =======
 * Shared logic that runs on every page:
 *   - Injects the sidebar + topbar markup (so it isn't duplicated
 *     across 5 HTML files)
 *   - Highlights the active nav link based on the current page
 *   - Wires up the mobile menu toggle
 *   - Populates dashboard stats/quick-links when on index.html
 *
 * Every page includes this file AFTER dom-utils.js and api.js.
 */

const NAV_ITEMS = [
  { href: "index.html", icon: "\u25A6", label: "Dashboard" },
  { href: "students.html", icon: "\u{1F393}", label: "Students" },
  { href: "subjects.html", icon: "\u{1F4DA}", label: "Subjects" },
  { href: "marks.html", icon: "\u{1F4DD}", label: "Marks" },
  { href: "results.html", icon: "\u{1F4CA}", label: "Results" },
];

function currentPage() {
  const path = window.location.pathname.split("/").pop();
  return path === "" ? "index.html" : path;
}

function renderLayout(pageTitle) {
  const active = currentPage();

  const navLinksHtml = NAV_ITEMS.map((item) => `
    <a class="nav-link ${item.href === active ? "active" : ""}" href="${item.href}">
      <span class="nav-icon">${item.icon}</span>
      <span>${item.label}</span>
    </a>
  `).join("");

  const shell = document.getElementById("app-shell");
  if (!shell) return;

  shell.innerHTML = `
    <aside class="sidebar" id="sidebar">
      <div class="sidebar-brand">
        <div class="logo-mark">SM</div>
        <div class="brand-text">
          <strong>StudentMS</strong>
          <span>Management System</span>
        </div>
      </div>
      <nav class="sidebar-nav">
        <div class="nav-label">Main</div>
        ${navLinksHtml}
      </nav>
      <div class="sidebar-footer">v1.0 &middot; Flask + MySQL</div>
    </aside>

    <div class="main-content">
      <header class="topbar">
        <div class="flex-gap">
          <button class="menu-toggle" id="menu-toggle" aria-label="Toggle menu">&#9776;</button>
          <div class="topbar-title">${escapeHtml(pageTitle)}</div>
        </div>
        <div class="topbar-right">
          <div class="topbar-search">
            <span class="icon">&#128269;</span>
            <input type="text" id="global-search" placeholder="Search students, subjects..." />
          </div>
          <div class="topbar-user">
            <div class="avatar">A</div>
            <div class="user-meta">
              <strong>Admin</strong>
              <span>Administrator</span>
            </div>
          </div>
        </div>
      </header>
      <main class="page-body" id="page-body"></main>
    </div>
  `;

  const toggle = document.getElementById("menu-toggle");
  const sidebar = document.getElementById("sidebar");
  if (toggle && sidebar) {
    toggle.addEventListener("click", () => sidebar.classList.toggle("open"));
  }

  // Global search box: jump to the students page with the query applied
  const globalSearch = document.getElementById("global-search");
  if (globalSearch) {
    globalSearch.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && globalSearch.value.trim()) {
        window.location.href = `students.html?search=${encodeURIComponent(globalSearch.value.trim())}`;
      }
    });
  }
}

/* ===========================================================
   Dashboard-specific rendering (only runs on index.html)
   =========================================================== */
async function initDashboardPage() {
  const body = document.getElementById("page-body");
  if (!body) return;

  body.innerHTML = `
    <div class="page-header">
      <div>
        <h1>Dashboard</h1>
        <p>Overview of students, subjects, and academic performance.</p>
      </div>
    </div>

    <div class="stats-grid" id="stats-grid">
      ${renderStatSkeletons()}
    </div>

    <div class="dashboard-grid">
      <div class="card panel">
        <div class="panel-header">
          <h3>Recent Students</h3>
          <a href="students.html" class="btn btn-secondary btn-sm">View all</a>
        </div>
        <div id="recent-students" class="mini-list"><p class="text-muted">Loading...</p></div>
      </div>

      <div class="card panel">
        <div class="panel-header"><h3>Quick Actions</h3></div>
        <div class="quick-links">
          <a class="quick-link" href="students.html">
            <div class="ql-icon">${"\u{1F393}"}</div>
            <div class="ql-text"><strong>Add Student</strong><span>Register a new student</span></div>
          </a>
          <a class="quick-link" href="subjects.html">
            <div class="ql-icon">${"\u{1F4DA}"}</div>
            <div class="ql-text"><strong>Add Subject</strong><span>Create a new subject</span></div>
          </a>
          <a class="quick-link" href="marks.html">
            <div class="ql-icon">${"\u{1F4DD}"}</div>
            <div class="ql-text"><strong>Enter Marks</strong><span>Record exam scores</span></div>
          </a>
          <a class="quick-link" href="results.html">
            <div class="ql-icon">${"\u{1F4CA}"}</div>
            <div class="ql-text"><strong>View Results</strong><span>Grades &amp; pass/fail status</span></div>
          </a>
        </div>
      </div>
    </div>
  `;

  await Promise.all([loadDashboardStats(), loadRecentStudents()]);
}

function renderStatSkeletons() {
  const cards = [
    { tone: "blue", icon: "\u{1F393}", label: "Total Students", key: "total_students" },
    { tone: "green", icon: "\u{1F4DA}", label: "Total Subjects", key: "total_subjects" },
    { tone: "amber", icon: "\u{1F4DD}", label: "Marks Recorded", key: "total_marks_recorded" },
    { tone: "red", icon: "\u2705", label: "Students Passed", key: "students_passed" },
  ];
  return cards.map((c) => `
    <div class="card stat-card tone-${c.tone}" data-stat-key="${c.key}">
      <div class="stat-icon">${c.icon}</div>
      <div class="stat-value">&mdash;</div>
      <div class="stat-label">${c.label}</div>
    </div>
  `).join("");
}

async function loadDashboardStats() {
  try {
    const res = await api.dashboard.stats();
    const stats = res.data;
    document.querySelectorAll("[data-stat-key]").forEach((card) => {
      const key = card.getAttribute("data-stat-key");
      const valueEl = card.querySelector(".stat-value");
      if (valueEl && stats[key] !== undefined) {
        valueEl.textContent = stats[key];
      }
    });
  } catch (err) {
    toastError(err.message || "Failed to load dashboard stats.");
  }
}

async function loadRecentStudents() {
  const container = document.getElementById("recent-students");
  try {
    const res = await api.students.list();
    const students = (res.data || []).slice(0, 5);

    if (students.length === 0) {
      container.innerHTML = `<p class="text-muted">No students added yet.</p>`;
      return;
    }

    container.innerHTML = students.map((s) => `
      <div class="mini-list-row">
        <span class="flex-gap">
          <span class="badge badge-neutral">${escapeHtml(s.roll_number)}</span>
          ${escapeHtml(s.first_name)} ${escapeHtml(s.last_name)}
        </span>
        <span class="text-muted">${escapeHtml(s.class_name || "-")}</span>
      </div>
    `).join("");
  } catch (err) {
    container.innerHTML = `<p class="text-danger">Failed to load students.</p>`;
  }
}
