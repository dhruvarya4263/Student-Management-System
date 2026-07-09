/**
 * marks.js
 * ========
 * Powers the Marks page: list/search table joined with student &
 * subject names, Add/Edit modal (with dropdown selectors), and
 * delete confirmation.
 */

let allMarksCache = [];
let studentsForDropdown = [];
let subjectsForDropdown = [];

async function initMarksPage() {
  const body = document.getElementById("page-body");
  if (!body) return;

  body.innerHTML = `
    <div class="page-header">
      <div>
        <h1>Marks</h1>
        <p>Record and manage exam marks for each student and subject.</p>
      </div>
      <button class="btn btn-primary" id="btn-add-mark">+ Add Marks</button>
    </div>

    <div class="card" style="padding: 20px 24px;">
      <div class="table-toolbar">
        <div class="table-search">
          <span class="icon">&#128269;</span>
          <input type="text" id="marks-search" placeholder="Search by student name, roll number, or subject..." />
        </div>
      </div>
      <div class="table-count" id="marks-count"></div>
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Roll No.</th>
              <th>Student</th>
              <th>Subject</th>
              <th>Exam Type</th>
              <th>Marks</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody id="marks-tbody">
            <tr><td colspan="6" class="text-muted">Loading marks...</td></tr>
          </tbody>
        </table>
      </div>
    </div>
  `;

  document.getElementById("btn-add-mark").addEventListener("click", () => openMarkForm());

  const searchInput = document.getElementById("marks-search");
  searchInput.addEventListener("input", debounce((e) => loadMarks(e.target.value.trim()), 300));

  // Preload dropdown data + table in parallel
  await Promise.all([loadDropdownData(), loadMarks()]);
}

async function loadDropdownData() {
  try {
    const [studentsRes, subjectsRes] = await Promise.all([
      api.students.list(),
      api.subjects.list(),
    ]);
    studentsForDropdown = studentsRes.data || [];
    subjectsForDropdown = subjectsRes.data || [];
  } catch (err) {
    toastError("Failed to load students/subjects for the marks form.");
  }
}

async function loadMarks(search = "") {
  const tbody = document.getElementById("marks-tbody");
  const countEl = document.getElementById("marks-count");
  try {
    const res = await api.marks.list(search);
    allMarksCache = res.data || [];
    countEl.textContent = `${allMarksCache.length} record(s)`;

    if (allMarksCache.length === 0) {
      tbody.innerHTML = `<tr><td colspan="6"><div class="empty-state"><div class="icon">&#128221;</div>No marks found.</div></td></tr>`;
      return;
    }

    tbody.innerHTML = allMarksCache.map((m) => {
      const pct = m.max_marks ? (m.marks_obtained / m.max_marks) * 100 : 0;
      const tone = pct >= 50 ? "badge-success" : "badge-danger";
      return `
      <tr>
        <td><span class="badge badge-neutral">${escapeHtml(m.roll_number)}</span></td>
        <td>
          <div class="name-cell">
            <div class="avatar-sm">${initialsOf(m.first_name, m.last_name)}</div>
            <span>${escapeHtml(m.first_name)} ${escapeHtml(m.last_name)}</span>
          </div>
        </td>
        <td>${escapeHtml(m.subject_name)} <span class="text-muted">(${escapeHtml(m.subject_code)})</span></td>
        <td class="cell-muted">${escapeHtml(m.exam_type)}</td>
        <td><span class="badge ${tone}">${m.marks_obtained} / ${m.max_marks}</span></td>
        <td>
          <div class="cell-actions">
            <button class="btn btn-secondary btn-icon btn-sm" title="Edit" data-action="edit" data-id="${m.mark_id}">&#9998;</button>
            <button class="btn btn-danger btn-icon btn-sm" title="Delete" data-action="delete" data-id="${m.mark_id}">&#128465;</button>
          </div>
        </td>
      </tr>`;
    }).join("");

    tbody.querySelectorAll("[data-action]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = Number(btn.getAttribute("data-id"));
        const action = btn.getAttribute("data-action");
        if (action === "edit") openMarkForm(id);
        if (action === "delete") deleteMark(id);
      });
    });
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="6" class="text-danger">Failed to load marks: ${escapeHtml(err.message)}</td></tr>`;
  }
}

function markFormTemplate(m = {}, isEdit = false) {
  const studentOptions = studentsForDropdown.map((s) => `
    <option value="${s.student_id}" ${m.student_id === s.student_id ? "selected" : ""}>
      ${escapeHtml(s.roll_number)} - ${escapeHtml(s.first_name)} ${escapeHtml(s.last_name)}
    </option>
  `).join("");

  const subjectOptions = subjectsForDropdown.map((sub) => `
    <option value="${sub.subject_id}" ${m.subject_id === sub.subject_id ? "selected" : ""}>
      ${escapeHtml(sub.subject_code)} - ${escapeHtml(sub.subject_name)}
    </option>
  `).join("");

  return `
    <div id="mark-form-error"></div>
    <form id="mark-form">
      <div class="form-group">
        <label>Student <span class="required">*</span></label>
        <select class="form-control" name="student_id" required ${isEdit ? "disabled" : ""}>
          <option value="">Select a student</option>
          ${studentOptions}
        </select>
      </div>
      <div class="form-group">
        <label>Subject <span class="required">*</span></label>
        <select class="form-control" name="subject_id" required ${isEdit ? "disabled" : ""}>
          <option value="">Select a subject</option>
          ${subjectOptions}
        </select>
      </div>
      <div class="form-row">
        <div class="form-group">
          <label>Exam Type</label>
          <select class="form-control" name="exam_type">
            ${["Midterm", "Final", "Quiz", "Assignment"].map((t) => `<option value="${t}" ${m.exam_type === t ? "selected" : ""}>${t}</option>`).join("")}
          </select>
        </div>
        <div class="form-group">
          <label>Marks Obtained (0-100) <span class="required">*</span></label>
          <input class="form-control" type="number" step="0.01" min="0" max="100" name="marks_obtained" value="${m.marks_obtained ?? ""}" required />
        </div>
      </div>
      ${isEdit ? `<p class="form-hint">Student and subject cannot be changed once a mark is recorded. Delete and re-add if needed.</p>` : ""}
    </form>
  `;
}

function openMarkForm(markId = null) {
  const isEdit = markId !== null;
  const existing = isEdit ? allMarksCache.find((m) => m.mark_id === markId) : {};

  const overlay = openModal({
    title: isEdit ? "Edit Marks" : "Add Marks",
    bodyHtml: markFormTemplate(existing || {}, isEdit),
    footerHtml: `
      <button type="button" class="btn btn-secondary" data-close-modal>Cancel</button>
      <button type="button" class="btn btn-primary" id="save-mark-btn">${isEdit ? "Save Changes" : "Add Marks"}</button>
    `,
  });

  overlay.querySelector("#save-mark-btn").addEventListener("click", async () => {
    const form = overlay.querySelector("#mark-form");
    const formData = new FormData(form);
    const payload = Object.fromEntries(formData.entries());

    if (payload.student_id) payload.student_id = Number(payload.student_id);
    if (payload.subject_id) payload.subject_id = Number(payload.subject_id);
    if (payload.marks_obtained) payload.marks_obtained = Number(payload.marks_obtained);

    const saveBtn = overlay.querySelector("#save-mark-btn");
    saveBtn.disabled = true;
    saveBtn.textContent = "Saving...";

    try {
      if (isEdit) {
        // student_id/subject_id are disabled inputs -> not included in FormData
        await api.marks.update(markId, {
          marks_obtained: payload.marks_obtained,
          exam_type: payload.exam_type,
        });
        toastSuccess("Marks updated successfully.");
      } else {
        await api.marks.create(payload);
        toastSuccess("Marks added successfully.");
      }
      closeModal();
      await loadMarks(document.getElementById("marks-search")?.value.trim() || "");
    } catch (err) {
      renderFormErrors(overlay.querySelector("#mark-form-error"), err);
      saveBtn.disabled = false;
      saveBtn.textContent = isEdit ? "Save Changes" : "Add Marks";
    }
  });
}

async function deleteMark(id) {
  const m = allMarksCache.find((x) => x.mark_id === id);
  const label = m ? `${m.first_name} ${m.last_name}'s ${m.subject_name} marks` : "this record";
  const confirmed = await confirmDialog("Delete Marks", `Are you sure you want to delete ${label}? This cannot be undone.`);
  if (!confirmed) return;

  try {
    await api.marks.remove(id);
    toastSuccess("Marks deleted successfully.");
    await loadMarks(document.getElementById("marks-search")?.value.trim() || "");
  } catch (err) {
    toastError(err.message || "Failed to delete marks.");
  }
}
