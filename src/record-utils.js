export function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
}

export function formatDate(value, locale) {
  if (!value) return "Not provided";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Not provided" : date.toLocaleString(locale);
}

export function toRecordPayload({ reference, category, status, notes }) {
  return {
    reference_number: String(reference ?? "").trim(),
    visa_category: String(category ?? ""),
    status: String(status ?? ""),
    notes: String(notes ?? "").trim()
  };
}

export function normalizeLookupResult(data) {
  const record = Array.isArray(data) ? (data.length === 1 ? data[0] : null) : data;
  if (!record || typeof record !== "object") return null;
  if (typeof record.reference_number !== "string" ||
      typeof record.visa_category !== "string" ||
      typeof record.status !== "string") return null;
  return {
    reference_number: record.reference_number,
    visa_category: record.visa_category,
    status: record.status,
    notes: typeof record.notes === "string" ? record.notes : "",
    created_at: record.created_at ?? null
  };
}

export function isConfirmedMutationRow(data) {
  if (Array.isArray(data)) return data.length === 1 && data[0] && data[0].id != null;
  return Boolean(data && typeof data === "object" && data.id != null);
}
