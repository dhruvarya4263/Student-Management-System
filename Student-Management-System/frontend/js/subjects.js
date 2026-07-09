/**
 * subjects.js
 * ===========
 * Powers the Subjects page: list/search table, Add/Edit modal,
 * and delete confirmation.
 */

let allSubjectsCache = [];

async function initSubjectsPage() {
  const body = document.getElementById("page-body");
  if (!body) return;

  body.innerHTML = `
    <div class="page-header">
      <div>
        <h1>Subjects</h1>
        <p>Manage the subject catalog: add, edit, search, and remove subjects.</p>
      </div>
      <button class="btn btn-primary" id="btn-add-subject">+ Add Subject</button>
    </div>

    <div class="card" style="padding: 20px 24px;">
      <div class="table-toolbar">
        <div class="table-search">
          <span class="icon">&#128269;</span>
          <input type="text" id="subject-search" placeholder="Search by subject name or code..." />
        </div>
      </div>
      <div class="table-count" id="subject-count"></div>
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Code</th>
              <th>Subject Name</th>
              <th>Max Marks</th>
              <th>Credits</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody id="subjects-tbody">
            <tr><td colspan="5" class="text-muted">Loading subjects...</td></tr>
          </tbody>
        </table>
      </div>
    </div>
  `;

  document.getElementById("btn-add-subject").addEventListener("click", () => openSubjectForm());

  const searchInput = document.getElementById("subject-search");
  searchInput.addEventListener("input", debounce((e) => loadSubjects(e.target.value.trim()), 300));

  await loadSubjects();
}

async function loadSubjects(search = "") {
  const tbody = document.getElementById("subjects-tbody");
  const countEl = document.getElementById("subject-count");
  try {
    const res = await api.subjects.list(search);
    allSubjectsCache = res.data || [];
    countEl.textContent = `${allSubjectsCache.length} subject(s)`;

    if (allSubjectsCache.length === 0) {
      tbody.innerHTML = `<tr><td colspan="5"><div class="empty-state"><div class="icon">&#128218;</div>No subjects found.</div></td></tr>`;
      return;
    }

    tbody.innerHTML = allSubjectsCache.map((sub) => `
      <tr>
        <td><span class="badge badge-neutral">${escapeHtml(sub.subject_code)}</span></td>
        <td>${escapeHtml(sub.subject_name)}</td>
        <td class="cell-muted">${sub.max_marks}</td>
        <td class="cell-muted">${sub.credits}</td>
        <td>
          <div class="cell-actions">
            <button class="btn btn-secondary btn-icon btn-sm" title="Edit" data-action="edit" data-id="${sub.subject_id}">&#9998;</button>
            <button class="btn btn-danger btn-icon btn-sm" title="Delete" data-action="delete" data-id="${sub.subject_id}">&#128465;</button>
          </div>
        </td>
      </tr>
    `).join("");

    tbody.querySelectorAll("[data-action]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = Number(btn.getAttribute("data-id"));
        const action = btn.getAttribute("data-action");
        if (action === "edit") openSubjectForm(id);
        if (action === "delete") deleteSubject(id);
      });
    });
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="5" class="text-danger">Failed to load subjects: ${escapeHtml(err.message)}</td></tr>`;
  }
}

function subjectFormTemplate(sub = {}) {
  return `
    <div id="subject-form-error"></div>
    <form id="subject-form">
      <div class="form-group">
        <label>Subject Code <span class="required">*</span></label>
        <input class="form-control" name="subject_code" value="${escapeHtml(sub.subject_code || "")}" placeholder="MATH101" required />
      </div>
      <div class="form-group">
        <label>Subject Name <span class="required">*</span></label>
        <input class="form-control" name="subject_name" value="${escapeHtml(sub.subject_name || "")}" placeholder="Mathematics" required />
      </div>
      <div class="form-row">
        <div class="form-group">
          <label>Max Marks</label>
          <input class="form-control" type="number" name="max_marks" value="${sub.max_marks ?? 100}" min="1" />
        </div>
        <div class="form-group">
          <label>Credits</label>
          <input class="form-control" type="number" name="credits" value="${sub.credits ?? 4}" min="1" />
        </div>
      </div>
    </form>
  `;
}

function openSubjectForm(subjectId = null) {
  const isEdit = subjectId !== null;
  const existing = isEdit ? allSubjectsCache.find((s) => s.subject_id === subjectId) : {};

  const overlay = openModal({
    title: isEdit ? "Edit Subject" : "Add Subject",
    bodyHtml: subjectFormTemplate(existing || {}),
    footerHtml: `
      <button type="button" class="btn btn-secondary" data-close-modal>Cancel</button>
      <button type="button" class="btn btn-primary" id="save-subject-btn">${isEdit ? "Save Changes" : "Add Subject"}</button>
    `,
  });

  overlay.querySelector("#save-subject-btn").addEventListener("click", async () => {
    const form = overlay.querySelector("#subject-form");
    const formData = new FormData(form);
    const payload = Object.fromEntries(formData.entries());

    const saveBtn = overlay.querySelector("#save-subject-btn");
    saveBtn.disabled = true;
    saveBtn.textContent = "Saving...";

    try {
      if (isEdit) {
        await api.subjects.update(subjectId, payload);
        toastSuccess("Subject updated successfully.");
      } else {
        await api.subjects.create(payload);
        toastSuccess("Subject added successfully.");
      }
      closeModal();
      await loadSubjects(document.getElementById("subject-search")?.value.trim() || "");
    } catch (err) {
      renderFormErrors(overlay.querySelector("#subject-form-error"), err);
      saveBtn.disabled = false;
      saveBtn.textContent = isEdit ? "Save Changes" : "Add Subject";
    }
  });
}

async function deleteSubject(id) {
  const sub = allSubjectsCache.find((s) => s.subject_id === id);
  const label = sub ? `${sub.subject_name} (${sub.subject_code})` : "this subject";
  const confirmed = await confirmDialog("Delete Subject", `Are you sure you want to delete ${label}? All marks recorded for this subject will also be deleted.`);
  if (!confirmed) return;

  try {
    await api.subjects.remove(id);
    toastSuccess("Subject deleted successfully.");
    await loadSubjects(document.getElementById("subject-search")?.value.trim() || "");
  } catch (err) {
    toastError(err.message || "Failed to delete subject.");
  }
}
