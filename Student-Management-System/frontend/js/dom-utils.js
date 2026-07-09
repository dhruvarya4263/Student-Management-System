/**
 * dom-utils.js
 * ============
 * Small, dependency-free DOM helper functions shared across the
 * whole frontend: toast notifications, confirmation dialogs,
 * generic modal open/close, and an HTML-escaping helper to keep
 * user-entered data safe when injected into innerHTML.
 */

/** Escape a string for safe insertion into innerHTML. */
function escapeHtml(value) {
  if (value === null || value === undefined) return "";
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

/** Show a transient toast notification (success or error). */
function showToast(message, type = "success") {
  let container = document.getElementById("toast-container");
  if (!container) {
    container = document.createElement("div");
    container.id = "toast-container";
    document.body.appendChild(container);
  }

  const toast = document.createElement("div");
  toast.className = `toast toast-${type}`;
  toast.textContent = message;
  container.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = "0";
    toast.style.transition = "opacity 0.25s ease";
    setTimeout(() => toast.remove(), 250);
  }, 3200);
}

const toastSuccess = (msg) => showToast(msg, "success");
const toastError = (msg) => showToast(msg, "error");

/**
 * Open a generic modal dialog. `bodyHtml` is the inner HTML for
 * the modal body. Returns the modal root element so callers can
 * attach listeners to elements inside it.
 */
function openModal({ title, bodyHtml, footerHtml = "" }) {
  closeModal(); // ensure only one modal at a time

  const overlay = document.createElement("div");
  overlay.className = "modal-overlay";
  overlay.id = "active-modal-overlay";
  overlay.innerHTML = `
    <div class="modal-box">
      <div class="modal-header">
        <h3>${escapeHtml(title)}</h3>
        <button type="button" class="modal-close" data-close-modal>&times;</button>
      </div>
      <div class="modal-body">${bodyHtml}</div>
      ${footerHtml ? `<div class="modal-footer">${footerHtml}</div>` : ""}
    </div>
  `;

  document.body.appendChild(overlay);

  overlay.addEventListener("click", (e) => {
    if (e.target === overlay || e.target.hasAttribute("data-close-modal")) {
      closeModal();
    }
  });

  document.addEventListener("keydown", escToClose);

  return overlay;
}

function escToClose(e) {
  if (e.key === "Escape") closeModal();
}

function closeModal() {
  const existing = document.getElementById("active-modal-overlay");
  if (existing) existing.remove();
  document.removeEventListener("keydown", escToClose);
}

/**
 * Show a confirmation dialog and resolve `true`/`false` based on
 * the user's choice. Used before destructive actions (delete).
 *
 * Usage:
 *   const ok = await confirmDialog("Delete this student?", "This cannot be undone.");
 *   if (!ok) return;
 */
function confirmDialog(title, message) {
  return new Promise((resolve) => {
    const overlay = openModal({
      title,
      bodyHtml: `<p class="text-muted">${escapeHtml(message)}</p>`,
      footerHtml: `
        <button type="button" class="btn btn-secondary" data-action="cancel">Cancel</button>
        <button type="button" class="btn btn-danger" data-action="confirm">Delete</button>
      `,
    });

    overlay.querySelector('[data-action="cancel"]').addEventListener("click", () => {
      closeModal();
      resolve(false);
    });
    overlay.querySelector('[data-action="confirm"]').addEventListener("click", () => {
      closeModal();
      resolve(true);
    });
  });
}

/** Build initials (e.g. "Aarav Sharma" -> "AS") for avatar bubbles. */
function initialsOf(first, last) {
  const a = (first || "").trim().charAt(0);
  const b = (last || "").trim().charAt(0);
  return (a + b).toUpperCase() || "?";
}

/** Format an ISO date string ("2005-04-12") to "12 Apr 2005". */
function formatDate(isoDate) {
  if (!isoDate) return "-";
  const d = new Date(isoDate);
  if (isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

/** Debounce helper used for live search inputs. */
function debounce(fn, delay = 300) {
  let timer = null;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
}
