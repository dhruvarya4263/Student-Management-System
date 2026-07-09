/**
 * results.js
 * ==========
 * Powers the Results page: a live-computed table of every
 * student's total marks, percentage, grade, and pass/fail
 * status, plus an action to persist an official snapshot.
 */

let allResultsCache = [];

async function initResultsPage() {
  const body = document.getElementById("page-body");
  if (!body) return;

  body.innerHTML = `
    <div class="page-header">
      <div>
        <h1>Results</h1>
        <p>Automatically calculated percentage, grade, and pass/fail status for every student.</p>
      </div>
    </div>

    <div class="card" style="padding: 20px 24px;">
      <div class="table-toolbar">
        <div class="table-search">
          <span class="icon">&#128269;</span>
          <input type="text" id="results-search" placeholder="Search by student name or roll number..." />
        </div>
      </div>
      <div class="table-count" id="results-count"></div>
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Roll No.</th>
              <th>Student</th>
              <th>Class</th>
              <th>Total Marks</th>
              <th>Percentage</th>
              <th>Grade</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody id="results-tbody">
            <tr><td colspan="8" class="text-muted">Calculating results...</td></tr>
          </tbody>
        </table>
      </div>
    </div>
  `;

  const searchInput = document.getElementById("results-search");
  searchInput.addEventListener("input", debounce((e) => loadResults(e.target.value.trim()), 300));

  await loadResults();
}

async function loadResults(search = "") {
  const tbody = document.getElementById("results-tbody");
  const countEl = document.getElementById("results-count");
  try {
    const res = await api.results.list(search);
    allResultsCache = res.data || [];
    countEl.textContent = `${allResultsCache.length} result(s)`;

    if (allResultsCache.length === 0) {
      tbody.innerHTML = `<tr><td colspan="8"><div class="empty-state"><div class="icon">&#128202;</div>No results yet &mdash; add marks first.</div></td></tr>`;
      return;
    }

    tbody.innerHTML = allResultsCache.map((r) => {
      const statusBadge = r.status === "Pass" ? "badge-success" : "badge-danger";
      const gradeBadge = r.grade === "Fail" ? "badge-danger" : (r.percentage >= 80 ? "badge-success" : "badge-warning");
      return `
      <tr>
        <td><span class="badge badge-neutral">${escapeHtml(r.roll_number)}</span></td>
        <td>
          <div class="name-cell">
            <div class="avatar-sm">${initialsOf(r.first_name, r.last_name)}</div>
            <span>${escapeHtml(r.first_name)} ${escapeHtml(r.last_name)}</span>
          </div>
        </td>
        <td class="cell-muted">${escapeHtml(r.class_name || "-")}</td>
        <td class="cell-muted">${r.total_marks} / ${r.max_total_marks}</td>
        <td>
          <span class="progress-track"><span class="progress-fill" style="width:${Math.min(r.percentage, 100)}%"></span></span>
          ${r.percentage}%
        </td>
        <td><span class="badge ${gradeBadge}">${escapeHtml(r.grade)}</span></td>
        <td><span class="badge ${statusBadge}">${escapeHtml(r.status)}</span></td>
        <td>
          <div class="cell-actions">
            <button class="btn btn-secondary btn-icon btn-sm" title="View Breakdown" data-action="view" data-id="${r.student_id}">&#128065;</button>
            <button class="btn btn-secondary btn-sm" title="Save official snapshot" data-action="generate" data-id="${r.student_id}">Generate</button>
          </div>
        </td>
      </tr>`;
    }).join("");

    tbody.querySelectorAll("[data-action]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = Number(btn.getAttribute("data-id"));
        const action = btn.getAttribute("data-action");
        if (action === "view") viewResultBreakdown(id);
        if (action === "generate") generateResultSnapshot(id, btn);
      });
    });
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="8" class="text-danger">Failed to load results: ${escapeHtml(err.message)}</td></tr>`;
  }
}

async function viewResultBreakdown(studentId) {
  try {
    const res = await api.results.get(studentId);
    const r = res.data;

    const subjectsHtml = r.subjects.map((sub) => {
      const pct = (sub.marks_obtained / sub.max_marks) * 100;
      return `
        <div class="mini-list-row">
          <span>${escapeHtml(sub.subject_name)} <span class="text-muted">(${escapeHtml(sub.subject_code)})</span></span>
          <span class="badge ${pct >= 50 ? "badge-success" : "badge-danger"}">${sub.marks_obtained} / ${sub.max_marks}</span>
        </div>
      `;
    }).join("");

    openModal({
      title: `${r.first_name} ${r.last_name}'s Result`,
      bodyHtml: `
        <div class="flex-between" style="margin-bottom:16px;">
          <span class="text-muted">${escapeHtml(r.roll_number)} &middot; ${escapeHtml(r.class_name || "-")}</span>
          <span class="badge ${r.status === "Pass" ? "badge-success" : "badge-danger"}">${r.grade} &middot; ${r.status}</span>
        </div>
        <div class="mini-list" style="margin-bottom:16px;">
          <div class="mini-list-row"><span class="text-muted">Total Marks</span><span>${r.total_marks} / ${r.max_total_marks}</span></div>
          <div class="mini-list-row"><span class="text-muted">Percentage</span><span>${r.percentage}%</span></div>
        </div>
        <strong>Subject-wise Breakdown</strong>
        <div class="mini-list" style="margin-top:8px;">${subjectsHtml}</div>
      `,
      footerHtml: `<button type="button" class="btn btn-secondary" data-close-modal>Close</button>`,
    });
  } catch (err) {
    toastError(err.message || "Failed to load result breakdown.");
  }
}

async function generateResultSnapshot(studentId, btn) {
  const original = btn.textContent;
  btn.disabled = true;
  btn.textContent = "Saving...";
  try {
    await api.results.generate(studentId);
    toastSuccess("Official result snapshot saved successfully.");
  } catch (err) {
    toastError(err.message || "Failed to generate result.");
  } finally {
    btn.disabled = false;
    btn.textContent = original;
  }
}
