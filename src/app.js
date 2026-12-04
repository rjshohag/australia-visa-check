import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";
import { escapeHTML, formatDate, isConfirmedMutationRow, normalizeLookupResult, toRecordPayload } from "./record-utils.js";

// These are browser-safe Supabase project settings. Never place a service-role
// key, secret API key, database password, or privileged token in this file.
const SUPABASE_URL = "https://avwmayqvpnhxhixwmynp.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_7xaXdpYiG_dRNiYSv0gAPg_yecEpC8_";
const PAGE_SIZE = 20;
const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
const $ = (id) => document.getElementById(id);

let currentUser = null;
let isAuthorizedAdmin = false;
let authRevision = 0;
let currentPage = 0;
let totalRecords = 0;
let isLoadingRecords = false;

function showMessage(id, message, type = "info") {
  const element = $(id);
  element.textContent = message;
  element.className = "message " + type;
}
function clearMessage(id) {
  $(id).textContent = "";
  $(id).className = "message";
}
function setButtonBusy(id, busy, busyText, idleText) {
  const button = $(id);
  button.disabled = busy;
  button.textContent = busy ? busyText : idleText;
}
function safeErrorCode(error) {
  // Avoid printing credentials, tokens, or raw request payloads to the console.
  return error && typeof error.code === "string" ? error.code : "unknown";
}
function renderLookup(record) {
  $("searchResult").innerHTML = `
    <article class="result">
      <h3>Demonstration Record Found</h3>
      <div class="notice">SAMPLE RESULT ONLY — This is not proof of a real visa, visa grant, application, or government decision.</div>
      <div class="result-row"><strong>Demo Reference:</strong> ${escapeHTML(record.reference_number)}</div>
      <div class="result-row"><strong>Demo Category:</strong> ${escapeHTML(record.visa_category)}</div>
      <div class="result-row"><strong>Sample Status:</strong> <span class="badge">${escapeHTML(record.status)}</span></div>
      <div class="result-row"><strong>Demo Notes:</strong> ${escapeHTML(record.notes || "No sample notes provided")}</div>
      <div class="result-row"><strong>Record Created:</strong> ${escapeHTML(formatDate(record.created_at))}</div>
    </article>`;
}

$("searchForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  clearMessage("searchMessage");
  $("searchResult").replaceChildren();
  const reference = $("referenceNumber").value.trim();
  if (!reference) {
    showMessage("searchMessage", "Enter a demonstration reference number.", "error");
    return;
  }
  setButtonBusy("searchButton", true, "Searching…", "Search Demo Record");
  showMessage("searchMessage", "Searching demonstration records…", "info");
  try {
    // This RPC must return at most one public-safe record and must not expose
    // the base table. Its reviewed SQL is intentionally pending schema checks.
    const { data, error } = await supabase.rpc("lookup_visa_demo_record", {
      p_reference_number: reference
    });
    if (error) throw error;
    const record = normalizeLookupResult(data);
    if (!record) {
      showMessage("searchMessage", "No matching demonstration record was found. This says nothing about a real visa or application.", "info");
      return;
    }
    clearMessage("searchMessage");
    renderLookup(record);
  } catch (error) {
    console.error("Demo lookup failed. Error code:", safeErrorCode(error));
    showMessage("searchMessage", "Public demonstration lookup is not configured or is temporarily unavailable. No base-table access was attempted.", "error");
  } finally {
    setButtonBusy("searchButton", false, "Searching…", "Search Demo Record");
  }
});

async function updateAdminUI(user) {
  const revision = ++authRevision;
  currentUser = user || null;
  isAuthorizedAdmin = false;
  $("adminPanel").classList.add("hidden");
  $("adminIdentity").textContent = "";
  $("loginForm").classList.toggle("hidden", Boolean(user));
  $("recordsPagination").classList.add("hidden");
  if (!user) {
    $("recordsList").textContent = "Sign in as an authorized administrator to load records.";
    return;
  }
  $("recordsList").textContent = "Verifying administrator access…";
  showMessage("loginMessage", "Verifying administrator access…", "info");
  try {
    const { data, error } = await supabase.rpc("is_visa_admin");
    if (error) throw error;
    if (revision !== authRevision || currentUser?.id !== user.id) return;
    if (data !== true) {
      showMessage("loginMessage", "This account is signed in but is not authorized to manage demonstration records.", "error");
      $("loginForm").classList.remove("hidden");
      $("recordsList").textContent = "Administrator authorization is required.";
      return;
    }
    isAuthorizedAdmin = true;
    $("adminPanel").classList.remove("hidden");
    $("adminIdentity").textContent = "Signed in as authorized administrator: " + (user.email || "account");
    clearMessage("loginMessage");
    await loadRecords(0);
  } catch (error) {
    if (revision !== authRevision) return;
    console.error("Administrator verification failed. Error code:", safeErrorCode(error));
    $("loginForm").classList.remove("hidden");
    $("recordsList").textContent = "Administrator access could not be verified.";
    showMessage("loginMessage", "Could not verify administrator access. The dashboard remains locked.", "error");
  }
}

$("loginForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  clearMessage("loginMessage");
  setButtonBusy("loginButton", true, "Signing in…", "Sign In");
  try {
    const { error } = await supabase.auth.signInWithPassword({
      email: $("adminEmail").value.trim(),
      password: $("adminPassword").value
    });
    if (error) throw error;
    // Auth state listener performs the revision-guarded authorization check.
    showMessage("loginMessage", "Credentials accepted. Verifying administrator permissions…", "info");
  } catch (error) {
    console.error("Sign-in failed. Error code:", safeErrorCode(error));
    showMessage("loginMessage", "Sign-in failed. Check the credentials and Supabase Auth configuration.", "error");
  } finally {
    setButtonBusy("loginButton", false, "Signing in…", "Sign In");
  }
});

$("logoutButton").addEventListener("click", async () => {
  $("logoutButton").disabled = true;
  try {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
    await updateAdminUI(null);
    clearMessage("loginMessage");
    clearMessage("recordMessage");
    showMessage("loginMessage", "You have signed out.", "ok");
  } catch (error) {
    console.error("Sign-out failed. Error code:", safeErrorCode(error));
    showMessage("recordMessage", "Sign-out failed. Please retry; the dashboard will remain unavailable until session state is confirmed.", "error");
  } finally {
    $("logoutButton").disabled = false;
  }
});

function resetRecordForm() {
  $("recordForm").reset();
  $("recordId").value = "";
  $("formTitle").textContent = "Add Demo Record";
  $("saveRecordButton").textContent = "Save Demo Record";
  $("cancelEditButton").classList.add("hidden");
}
$("cancelEditButton").addEventListener("click", () => {
  resetRecordForm();
  clearMessage("recordMessage");
});

$("recordForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  clearMessage("recordMessage");
  if (!currentUser || !isAuthorizedAdmin) {
    showMessage("recordMessage", "Only an authorized administrator can manage records.", "error");
    return;
  }
  const recordId = $("recordId").value;
  const payload = toRecordPayload({
    reference: $("recordReference").value,
    category: $("recordCategory").value,
    status: $("recordStatus").value,
    notes: $("recordNotes").value
  });
  if (!payload.reference_number) {
    showMessage("recordMessage", "Enter a demonstration reference number.", "error");
    return;
  }
  setButtonBusy("saveRecordButton", true, "Saving…", recordId ? "Update Demo Record" : "Save Demo Record");
  try {
    let response;
    if (recordId) {
      response = await supabase.from("visa_demo_records")
        .update(payload).eq("id", recordId).select("id").maybeSingle();
    } else {
      response = await supabase.from("visa_demo_records")
        .insert(payload).select("id").single();
    }
    if (response.error) throw response.error;
    if (!isConfirmedMutationRow(response.data)) {
      throw new Error("No row was returned; the record may not exist or the operation may not be permitted.");
    }
    showMessage("recordMessage", recordId ? "Demonstration record updated." : "Demonstration record created.", "ok");
    resetRecordForm();
    await loadRecords(currentPage);
  } catch (error) {
    console.error("Record save failed. Error code:", safeErrorCode(error));
    showMessage("recordMessage", "The record was not confirmed as saved. Check its existence, database constraints, and administrator permissions.", "error");
  } finally {
    $("saveRecordButton").disabled = false;
  }
});

async function loadRecords(page = currentPage) {
  if (!currentUser || !isAuthorizedAdmin || isLoadingRecords) return;
  isLoadingRecords = true;
  currentPage = Math.max(0, page);
  $("recordsList").textContent = "Loading demonstration records…";
  $("refreshButton").disabled = true;
  $("recordsPagination").classList.add("hidden");
  try {
    const from = currentPage * PAGE_SIZE;
    const to = from + PAGE_SIZE - 1;
    const { data, error, count } = await supabase.from("visa_demo_records")
      .select("id, reference_number, visa_category, status, notes, created_at", { count: "exact" })
      .order("created_at", { ascending: false })
      .range(from, to);
    if (error) throw error;
    totalRecords = count ?? (from + (data?.length || 0));
    if (!data || data.length === 0) {
      $("recordsList").textContent = currentPage === 0
        ? "No demonstration records yet. Add your first sample record above."
        : "No records on this page. Return to the previous page.";
      if (currentPage > 0) {
        $("recordsPagination").classList.remove("hidden");
        $("previousPageButton").disabled = false;
        $("nextPageButton").disabled = true;
        $("pageStatus").textContent = "No records on this page";
      }
      return;
    }
    $("recordsList").innerHTML = data.map((record) => `
      <article class="record">
        <strong>${escapeHTML(record.reference_number)}</strong>
        <p class="muted">${escapeHTML(record.visa_category)} · ${escapeHTML(record.status)}</p>
        <p>${escapeHTML(record.notes || "No demo note")}</p>
        <p class="muted">Created: ${escapeHTML(formatDate(record.created_at))}</p>
        <div class="record-buttons">
          <button class="secondary" type="button" data-action="edit" data-id="${escapeHTML(record.id)}">Edit</button>
          <button class="danger" type="button" data-action="delete" data-id="${escapeHTML(record.id)}">Delete</button>
        </div>
      </article>`).join("");
    $("recordsPagination").classList.remove("hidden");
    $("previousPageButton").disabled = currentPage === 0;
    $("nextPageButton").disabled = from + data.length >= totalRecords;
    const lastPage = Math.max(1, Math.ceil(totalRecords / PAGE_SIZE));
    $("pageStatus").textContent = `Page ${currentPage + 1} of ${lastPage} · ${totalRecords} records`;
  } catch (error) {
    console.error("Record loading failed. Error code:", safeErrorCode(error));
    $("recordsList").textContent = "Could not load records. Check the database connection and administrator permissions.";
    showMessage("recordMessage", "Record list could not be refreshed.", "error");
  } finally {
    isLoadingRecords = false;
    $("refreshButton").disabled = false;
  }
}

$("recordsList").addEventListener("click", async (event) => {
  const button = event.target.closest("button[data-action]");
  if (!button || !isAuthorizedAdmin || !currentUser) return;
  const { id: recordId, action } = button.dataset;
  button.disabled = true;
  try {
    if (action === "edit") {
      const { data, error } = await supabase.from("visa_demo_records")
        .select("id, reference_number, visa_category, status, notes")
        .eq("id", recordId).maybeSingle();
      if (error) throw error;
      if (!data) throw new Error("Record was not found or is not accessible.");
      $("recordId").value = data.id;
      $("recordReference").value = data.reference_number;
      $("recordCategory").value = data.visa_category;
      $("recordStatus").value = data.status;
      $("recordNotes").value = data.notes || "";
      $("formTitle").textContent = "Edit Demo Record";
      $("saveRecordButton").textContent = "Update Demo Record";
      $("cancelEditButton").classList.remove("hidden");
      $("recordForm").scrollIntoView({ behavior: "smooth", block: "start" });
    } else if (action === "delete") {
      if (!window.confirm("Delete this demonstration record permanently?")) return;
      const { data, error } = await supabase.from("visa_demo_records")
        .delete().eq("id", recordId).select("id").maybeSingle();
      if (error) throw error;
      if (!isConfirmedMutationRow(data)) throw new Error("No deleted row was returned.");
      showMessage("recordMessage", "Demonstration record deleted.", "ok");
      const pageAfterDelete = currentPage > 0 && $("recordsList").querySelectorAll(".record").length === 1
        ? currentPage - 1 : currentPage;
      await loadRecords(pageAfterDelete);
    }
  } catch (error) {
    console.error("Record action failed. Error code:", safeErrorCode(error));
    showMessage("recordMessage", action === "edit"
      ? "Could not open this record. It may have been removed or access may have changed."
      : "Delete was not confirmed. The record may not exist or permission may be denied.", "error");
  } finally {
    button.disabled = false;
  }
});

$("refreshButton").addEventListener("click", () => loadRecords(currentPage));
$("previousPageButton").addEventListener("click", () => loadRecords(currentPage - 1));
$("nextPageButton").addEventListener("click", () => loadRecords(currentPage + 1));

// Subscribe before reading the initial session so a concurrent auth event wins.
// Supabase callbacks are deferred to avoid making nested auth calls inside them.
supabase.auth.onAuthStateChange((_event, session) => {
  const revision = ++authRevision;
  setTimeout(() => {
    if (revision === authRevision) updateAdminUI(session?.user || null);
  }, 0);
});
try {
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;
  if (authRevision === 0) await updateAdminUI(data.session?.user || null);
} catch (error) {
  console.error("Session restoration failed. Error code:", safeErrorCode(error));
  await updateAdminUI(null);
  showMessage("loginMessage", "Could not restore the previous session. Please sign in again.", "error");
}
