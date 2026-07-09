/**
 * students.js
 * ===========
 * Powers the Students page: list/search table, Add/Edit modal
 * form, delete confirmation, and a profile view modal.
 */

let allStudentsCache = [];

async function initStudentsPage() {
  const body = document.getElementById("page-body");
  if (!body) return;

  body.innerHTML = `
    <div class="page-header">
      <div>
        <h1>Students</h1>
        <p>Manage student records: add, update, search, and view profiles.</p>
      </div>
      <button class="btn btn-primary" id="btn-add-student">+ Add Student</button>
    </div>

    <div class="card" style="padding: 20px 24px;">
      <div class="table-toolbar">
        <div class="table-search">
          <span class="icon">&#128269;</span>
          <input type="text" id="student-search" placeholder="Search by name, roll number, email, or class..." />
        </div>
      </div>
      <div class="table-count" id="student-count"></div>
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Roll No.</th>
              <th>Student</th>
              <th>Email</th>
              <th>Phone</th>
              <th>Class</th>
              <th>Gender</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody id="students-tbody">
            <tr><td colspan="7" class="text-muted">Loading students...</td></tr>
          </tbody>
        </table>
      </div>
    </div>
  `;

  document.getElementById("btn-add-student").addEventListener("click", () => openStudentForm());

  const searchInput = document.getElementById("student-search");
  const urlParams = new URLSearchParams(window.location.search);
  const initialSearch = urlParams.get("search") || "";
  if (initialSearch) searchInput.value = initialSearch;

  searchInput.addEventListener("input", debounce((e) => loadStudents(e.target.value.trim()), 300));

  await loadStudents(initialSearch);
}

async function loadStudents(search = "") {
  const tbody = document.getElementById("students-tbody");
  const countEl = document.getElementById("student-count");
  try {
    const res = await api.students.list(search);
    allStudentsCache = res.data || [];
    countEl.textContent = `${allStudentsCache.length} student(s)`;

    if (allStudentsCache.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7"><div class="empty-state"><div class="icon">&#128269;</div>No students found.</div></td></tr>`;
      return;
    }

    tbody.innerHTML = allStudentsCache.map((s) => `
      <tr>
        <td><span class="badge badge-neutral">${escapeHtml(s.roll_number)}</span></td>
        <td>
          <div class="name-cell">
            <div class="avatar-sm">${initialsOf(s.first_name, s.last_name)}</div>
            <div class="name-meta">
              <span>${escapeHtml(s.first_name)} ${escapeHtml(s.last_name)}</span>
              <span class="sub">ID #${s.student_id}</span>
            </div>
          </div>
        </td>
        <td class="cell-muted">${escapeHtml(s.email)}</td>
        <td class="cell-muted">${escapeHtml(s.phone)}</td>
        <td>${escapeHtml(s.class_name || "-")}</td>
        <td class="cell-muted">${escapeHtml(s.gender || "-")}</td>
        <td>
          <div class="cell-actions">
            <button class="btn btn-secondary btn-icon btn-sm" title="View Profile" data-action="view" data-id="${s.student_id}">&#128065;</button>
            <button class="btn btn-secondary btn-icon btn-sm" title="Edit" data-action="edit" data-id="${s.student_id}">&#9998;</button>
            <button class="btn btn-danger btn-icon btn-sm" title="Delete" data-action="delete" data-id="${s.student_id}">&#128465;</button>
          </div>
        </td>
      </tr>
    `).join("");

    tbody.querySelectorAll("[data-action]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = Number(btn.getAttribute("data-id"));
        const action = btn.getAttribute("data-action");
        if (action === "view") viewStudentProfile(id);
        if (action === "edit") openStudentForm(id);
        if (action === "delete") deleteStudent(id);
      });
    });
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="7" class="text-danger">Failed to load students: ${escapeHtml(err.message)}</td></tr>`;
  }
}

function studentFormTemplate(s = {}) {
  return `
    <div id="student-form-error"></div>
    <form id="student-form">
      <div class="form-row">
        <div class="form-group">
          <label>Roll Number <span class="required">*</span></label>
          <input class="form-control" name="roll_number" value="${escapeHtml(s.roll_number || "")}" placeholder="STU006" required />
        </div>
        <div class="form-group">
          <label>Class</label>
          <input class="form-control" name="class_name" value="${escapeHtml(s.class_name || "")}" placeholder="10th Grade" />
        </div>
      </div>
      <div class="form-row">
        <div class="form-group">
          <label>First Name <span class="required">*</span></label>
          <input class="form-control" name="first_name" value="${escapeHtml(s.first_name || "")}" required />
        </div>
        <div class="form-group">
          <label>Last Name <span class="required">*</span></label>
          <input class="form-control" name="last_name" value="${escapeHtml(s.last_name || "")}" required />
        </div>
      </div>
      <div class="form-row">
        <div class="form-group">
          <label>Email <span class="required">*</span></label>
          <input class="form-control" type="email" name="email" value="${escapeHtml(s.email || "")}" required />
        </div>
        <div class="form-group">
          <label>Phone <span class="required">*</span></label>
          <input class="form-control" name="phone" value="${escapeHtml(s.phone || "")}" placeholder="10 digit number" required />
        </div>
      </div>
      <div class="form-row">
        <div class="form-group">
          <label>Date of Birth</label>
          <input class="form-control" type="date" name="date_of_birth" value="${s.date_of_birth || ""}" />
        </div>
        <div class="form-group">
          <label>Gender</label>
          <select class="form-control" name="gender">
            <option value="">Select</option>
            <option value="Male" ${s.gender === "Male" ? "selected" : ""}>Male</option>
            <option value="Female" ${s.gender === "Female" ? "selected" : ""}>Female</option>
            <option value="Other" ${s.gender === "Other" ? "selected" : ""}>Other</option>
          </select>
        </div>
      </div>
      <div class="form-group">
        <label>Address</label>
        <input class="form-control" name="address" value="${escapeHtml(s.address || "")}" />
      </div>
    </form>
  `;
}

function openStudentForm(studentId = null) {
  const isEdit = studentId !== null;
  const existing = isEdit ? allStudentsCache.find((s) => s.student_id === studentId) : {};

  const overlay = openModal({
    title: isEdit ? "Edit Student" : "Add Student",
    bodyHtml: studentFormTemplate(existing || {}),
    footerHtml: `
      <button type="button" class="btn btn-secondary" data-close-modal>Cancel</button>
      <button type="button" class="btn btn-primary" id="save-student-btn">${isEdit ? "Save Changes" : "Add Student"}</button>
    `,
  });

  overlay.querySelector("#save-student-btn").addEventListener("click", async () => {
    const form = overlay.querySelector("#student-form");
    const formData = new FormData(form);
    const payload = Object.fromEntries(formData.entries());

    // Drop empty optional fields so PUT partial-update semantics work cleanly
    Object.keys(payload).forEach((k) => {
      if (payload[k] === "") delete payload[k];
    });

    const saveBtn = overlay.querySelector("#save-student-btn");
    saveBtn.disabled = true;
    saveBtn.textContent = "Saving...";

    try {
      if (isEdit) {
        await api.students.update(studentId, payload);
        toastSuccess("Student updated successfully.");
      } else {
        await api.students.create(payload);
        toastSuccess("Student added successfully.");
      }
      closeModal();
      await loadStudents(document.getElementById("student-search")?.value.trim() || "");
    } catch (err) {
      renderFormErrors(overlay.querySelector("#student-form-error"), err);
      saveBtn.disabled = false;
      saveBtn.textContent = isEdit ? "Save Changes" : "Add Student";
    }
  });
}

function renderFormErrors(container, err) {
  const errors = err.data?.errors;
  if (errors && errors.length) {
    container.innerHTML = `<div class="form-error-box"><strong>${escapeHtml(err.message)}</strong><ul>${errors.map((e) => `<li>${escapeHtml(e)}</li>`).join("")}</ul></div>`;
  } else {
    container.innerHTML = `<div class="form-error-box">${escapeHtml(err.message)}</div>`;
  }
}

async function deleteStudent(id) {
  const student = allStudentsCache.find((s) => s.student_id === id);
  const label = student ? `${student.first_name} ${student.last_name} (${student.roll_number})` : "this student";
  const confirmed = await confirmDialog("Delete Student", `Are you sure you want to delete ${label}? This will also delete all their marks and results. This cannot be undone.`);
  if (!confirmed) return;

  try {
    await api.students.remove(id);
    toastSuccess("Student deleted successfully.");
    await loadStudents(document.getElementById("student-search")?.value.trim() || "");
  } catch (err) {
    toastError(err.message || "Failed to delete student.");
  }
}

async function viewStudentProfile(id) {
  try {
    const [studentRes, resultRes] = await Promise.all([
      api.students.get(id),
      api.results.get(id).catch(() => null), // ok if student has no marks yet
    ]);
    const s = studentRes.data;
    const result = resultRes ? resultRes.data : null;

    const subjectsHtml = result
      ? result.subjects.map((sub) => `
          <div class="mini-list-row">
            <span>${escapeHtml(sub.subject_name)} <span class="text-muted">(${escapeHtml(sub.subject_code)})</span></span>
            <span>${sub.marks_obtained} / ${sub.max_marks}</span>
          </div>
        `).join("")
      : `<p class="text-muted">No marks recorded yet.</p>`;

    openModal({
      title: "Student Profile",
      bodyHtml: `
        <div class="flex-gap" style="margin-bottom:18px;">
          <div class="avatar-sm" style="width:46px;height:46px;font-size:15px;">${initialsOf(s.first_name, s.last_name)}</div>
          <div>
            <h3 style="font-size:16px;">${escapeHtml(s.first_name)} ${escapeHtml(s.last_name)}</h3>
            <span class="text-muted">${escapeHtml(s.roll_number)} &middot; ${escapeHtml(s.class_name || "-")}</span>
          </div>
        </div>
        <div class="mini-list" style="margin-bottom:16px;">
          <div class="mini-list-row"><span class="text-muted">Email</span><span>${escapeHtml(s.email)}</span></div>
          <div class="mini-list-row"><span class="text-muted">Phone</span><span>${escapeHtml(s.phone)}</span></div>
          <div class="mini-list-row"><span class="text-muted">Date of Birth</span><span>${formatDate(s.date_of_birth)}</span></div>
          <div class="mini-list-row"><span class="text-muted">Gender</span><span>${escapeHtml(s.gender || "-")}</span></div>
          <div class="mini-list-row"><span class="text-muted">Address</span><span>${escapeHtml(s.address || "-")}</span></div>
        </div>
        ${result ? `
          <div class="flex-between" style="margin-bottom:10px;">
            <strong>Academic Result</strong>
            <span class="badge ${result.status === "Pass" ? "badge-success" : "badge-danger"}">${result.grade} &middot; ${result.status}</span>
          </div>
          <div class="mini-list-row"><span class="text-muted">Percentage</span><span>${result.percentage}%</span></div>
        ` : ""}
        <div style="margin-top:14px;">
          <strong>Subject-wise Marks</strong>
          <div class="mini-list" style="margin-top:8px;">${subjectsHtml}</div>
        </div>
      `,
      footerHtml: `<button type="button" class="btn btn-secondary" data-close-modal>Close</button>`,
    });
  } catch (err) {
    toastError(err.message || "Failed to load student profile.");
  }
}
