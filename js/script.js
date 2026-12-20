/* FixIt - Mission X.
   Front-end demonstration only: no Council connection or real authentication. */

const page = document.body.dataset.page;
const draftKey = "fixit-draft";
const reportKey = "fixit-reports";
const accountKey = "fixit-demo-accounts";
const loginKey = "fixit-demo-login";
const lastReportKey = "fixit-last-report";

function get(id) {
  return document.getElementById(id);
}

// Web Storage API: sessionStorage holds the unfinished report during navigation.
// localStorage stores only demo account identifiers and non-sensitive report summaries.
function read(storage, key, fallback) {
  try {
    return JSON.parse(storage.getItem(key)) ?? fallback;
  } catch (error) {
    return fallback;
  }
}

function save(storage, key, value) {
  storage.setItem(key, JSON.stringify(value));
}

let draft = read(sessionStorage, draftKey, {});
let account = read(sessionStorage, loginKey, "");
const types = {
  pothole: "Pothole",
  graffiti: "Graffiti",
  streetlight: "Broken streetlight",
  dumping: "Illegal rubbish dumping",
  other: "Other / not sure"
};

function issueName() {
  return types[draft.issue] || "Unknown issue";
}

function saveDraft() {
  try {
    save(sessionStorage, draftKey, draft);
    return true;
  } catch (error) {
    showError("Browser storage is unavailable. Enable it and try again.");
    return false;
  }
}

function showError(message, field) {
  const error = get("form-error");
  if (!error) return;
  error.textContent = message;
  error.hidden = false;
  if (field) {
    field.setAttribute("aria-invalid", "true");
    field.focus();
  }
}

function clearError() {
  const error = get("form-error");
  if (error) {
    error.textContent = "";
    error.hidden = true;
  }
  document.querySelectorAll('[aria-invalid="true"]').forEach(function (field) {
    field.removeAttribute("aria-invalid");
  });
}

function go(file) {
  window.location.href = file;
}

// Prevent users from skipping required steps by opening a page directly.
function checkSteps(step) {
  if (step > 1 && (!types[draft.issue] || (draft.issue === "other" && !draft.other))) {
    go("issue-type.html");
    return false;
  }
  if (step > 2 && !draft.description) {
    go("issue-details.html");
    return false;
  }
  if (step > 3 && !draft.address) {
    go("location.html");
    return false;
  }
  return true;
}

function updateNavigation() {
  const accountPage = account ? "my-reports.html" : "login.html";
  get("account-link").href = accountPage;
  if (get("home-account")) {
    get("home-account").href = accountPage;
    if (account) get("home-account").textContent = "My Reports";
  }

  // Starting a new report explicitly clears the previous unfinished draft.
  if (get("start-report")) {
    get("start-report").addEventListener("click", function () {
      sessionStorage.removeItem(draftKey);
      sessionStorage.removeItem(lastReportKey);
    });
  }
}

function issueTypePage() {
  const form = get("step-form");
  const other = get("other");
  const options = document.querySelectorAll('input[name="issue"]');

  function updateOther() {
    const chosen = form.querySelector('input[name="issue"]:checked');
    const isOther = chosen && chosen.value === "other";
    get("other-field").hidden = !isOther;
    other.disabled = !isOther;
    other.required = Boolean(isOther);
  }

  options.forEach(function (option) {
    option.checked = option.value === draft.issue;
    option.addEventListener("change", function () {
      clearError();
      updateOther();
    });
  });
  other.value = draft.other || "";
  updateOther();

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    clearError();
    const chosen = form.querySelector('input[name="issue"]:checked');
    if (!chosen) {
      showError("Please choose an issue type.", options[0]);
      return;
    }
    if (chosen.value === "other" && !other.value.trim()) {
      showError("Please describe the issue type.", other);
      return;
    }
    draft.issue = chosen.value;
    draft.other = chosen.value === "other" ? other.value.trim() : "";
    if (saveDraft()) go("issue-details.html");
  });
}

function detailsPage() {
  if (!checkSteps(2)) return;
  const description = get("description");
  const photo = get("photo");
  const preview = get("photo-preview");
  const remove = get("remove-photo");
  let photoURL = "";
  let photoInvalid = false;
  let photoName = draft.photoName || "";

  function updateCounter() {
    get("counter").textContent = description.value.length + " / 300 characters";
  }

  description.value = draft.description || "";
  updateCounter();
  description.addEventListener("input", updateCounter);

  // Photo preview is temporary. No photo bytes are saved to browser storage.
  function clearPreview() {
    if (photoURL) URL.revokeObjectURL(photoURL);
    photoURL = "";
    preview.removeAttribute("src");
    preview.hidden = true;
  }

  if (photoName) {
    get("photo-status").textContent = "Previous demo selection: " + photoName + " (preview not retained)";
    remove.hidden = false;
  }

  photo.addEventListener("change", function () {
    clearError();
    clearPreview();
    photoInvalid = false;
    photoName = "";
    photo.setAttribute("aria-invalid", "false");
    get("photo-status").textContent = "";
    const file = photo.files[0];
    if (!file) {
      remove.hidden = true;
      return;
    }
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 2 * 1024 * 1024) {
      photoInvalid = true;
      remove.hidden = false;
      showError("Select a JPG, PNG or WebP image under 2 MB, or remove the photo.", photo);
      return;
    }
    photoName = file.name;
    photoURL = URL.createObjectURL(file);
    preview.src = photoURL;
    preview.hidden = false;
    remove.hidden = false;
    get("photo-status").textContent = "Photo selected: " + file.name;
  });

  preview.addEventListener("error", function () {
    if (!photoURL) return;
    clearPreview();
    photoInvalid = true;
    photoName = "";
    showError("This image could not be opened. Remove it or choose another photo.", photo);
  });

  remove.addEventListener("click", function () {
    photo.value = "";
    photoName = "";
    photoInvalid = false;
    clearPreview();
    clearError();
    remove.hidden = true;
    get("photo-status").textContent = "Photo removed.";
    photo.focus();
  });

  get("step-form").addEventListener("submit", function (event) {
    event.preventDefault();
    clearError();
    if (!description.value.trim()) {
      showError("Please add a description.", description);
      return;
    }
    if (photoInvalid) {
      showError("Remove or replace the invalid photo.", photo);
      return;
    }
    draft.description = description.value.trim();
    // Store a boolean, not the actual filename or image, when changing pages.
    draft.photoName = photoName ? "Photo selected" : "";
    if (saveDraft()) go("location.html");
  });
}

function locationPage() {
  if (!checkSteps(3)) return;
  const address = get("address");
  const locationButton = get("use-location");
  const status = get("location-status");
  address.value = draft.address || "";

  // Geolocation API: only request permission after an explicit click.
  locationButton.addEventListener("click", function () {
    if (!navigator.geolocation) {
      status.textContent = "Location is not available. Enter an address instead.";
      return;
    }
    locationButton.disabled = true;
    status.textContent = "Finding your location...";
    navigator.geolocation.getCurrentPosition(function (position) {
      address.value = position.coords.latitude.toFixed(4) + ", " + position.coords.longitude.toFixed(4);
      clearError();
      status.textContent = "Location added. You can edit it before continuing.";
      locationButton.disabled = false;
    }, function () {
      status.textContent = "Location could not be accessed. You can enter an address instead.";
      locationButton.disabled = false;
    }, { timeout: 10000, maximumAge: 0 });
  });

  get("step-form").addEventListener("submit", function (event) {
    event.preventDefault();
    clearError();
    if (!address.value.trim()) {
      showError("Please enter a location.", address);
      return;
    }
    draft.address = address.value.trim();
    if (saveDraft()) go("contact.html");
  });
}

function contactPage() {
  if (!checkSteps(4)) return;
  const anonymous = get("anonymous");
  const name = get("name");
  const email = get("email");
  const fields = get("contact-fields");
  let submitting = false;

  get("review-type").textContent = issueName() + (draft.other ? ": " + draft.other : "");
  get("review-description").textContent = draft.description;
  get("review-location").textContent = draft.address;
  get("review-photo").textContent = draft.photoName ? "Selected (preview only)" : "No photo selected";

  // Anonymous reporting hides, disables and clears identifiable contact fields.
  anonymous.checked = Boolean(draft.anonymous);
  function updateContact() {
    fields.hidden = anonymous.checked;
    name.disabled = anonymous.checked;
    email.disabled = anonymous.checked;
    if (anonymous.checked) {
      name.value = "";
      email.value = "";
    }
  }
  updateContact();
  anonymous.addEventListener("change", function () {
    clearError();
    updateContact();
    // Keep the privacy choice when navigating back, but never store contact details.
    draft.anonymous = anonymous.checked;
    saveDraft();
  });

  get("step-form").addEventListener("submit", function (event) {
    event.preventDefault();
    if (submitting) return;
    clearError();
    if (!anonymous.checked && email.value && !email.validity.valid) {
      showError("Please enter a valid email address, or leave it blank.", email);
      return;
    }

    // The loading state represents local demo processing, not a network request.
    submitting = true;
    get("continue").disabled = true;
    get("continue").textContent = "Submitting...";
    get("loading").hidden = false;

    setTimeout(function () {
      const record = {
        reference: "FX-" + Date.now().toString(36).toUpperCase() + "-" + Math.random().toString(36).slice(2, 5).toUpperCase(),
        category: issueName(),
        date: new Date().toLocaleDateString("en-NZ"),
        status: "Reported",
        owner: anonymous.checked ? "" : account
      };

      try {
        // Only account-linked, non-anonymous reports persist in My Reports.
        // Names, addresses, descriptions, email contact fields and photos are not saved.
        if (record.owner) {
          const reports = read(localStorage, reportKey, []);
          reports.unshift(record);
          save(localStorage, reportKey, reports);
        }
        save(sessionStorage, lastReportKey, { reference: record.reference, linked: Boolean(record.owner) });
        sessionStorage.removeItem(draftKey);
        go("confirmation.html");
      } catch (error) {
        submitting = false;
        get("loading").hidden = true;
        get("continue").disabled = false;
        get("continue").textContent = "Submit report";
        showError("The demo report could not be saved. Check your browser storage and try again.");
      }
    }, 600);
  });
}

function confirmationPage() {
  const report = read(sessionStorage, lastReportKey, null);
  if (!report) {
    go("index.html");
    return;
  }
  get("reference").textContent = report.reference;
  get("confirmation-account").textContent = report.linked
    ? "Your report is available in My Reports in this browser."
    : "This guest or anonymous report is not linked to an account. Keep the reference for this demo.";
  get("confirmation-reports").href = account ? "my-reports.html" : "login.html";

  // Clipboard API with a manual-copy fallback if the browser denies access.
  get("copy-reference").addEventListener("click", async function () {
    try {
      await navigator.clipboard.writeText(report.reference);
      get("copy-status").textContent = "Reference copied.";
    } catch (error) {
      const range = document.createRange();
      range.selectNodeContents(get("reference"));
      window.getSelection().removeAllRanges();
      window.getSelection().addRange(range);
      get("copy-status").textContent = "Select Copy in your browser or press Ctrl+C to copy the reference.";
    }
  });
}

function accountPage(registering) {
  const email = get("email");
  const password = get("password");

  get("account-form").addEventListener("submit", function (event) {
    event.preventDefault();
    clearError();
    const demoEmail = email.value.trim().toLowerCase();
    if (registering && !get("name").value.trim()) {
      showError("Please enter a fictional name.", get("name"));
      return;
    }
    if (!email.validity.valid || !demoEmail.endsWith("@example.com")) {
      showError("Please use a fictional @example.com email address.", email);
      return;
    }
    if (password.value !== "fixit-demo") {
      showError("Use the demo password fixit-demo.", password);
      return;
    }
    if (registering && get("confirm").value !== password.value) {
      showError("The test passwords do not match.", get("confirm"));
      return;
    }

    // This is a deliberately fictional account system. No actual credentials are stored.
    const accounts = read(localStorage, accountKey, ["citizen@example.com"]);
    if (registering && accounts.includes(demoEmail)) {
      showError("This demo account already exists. Log in instead.", email);
      return;
    }
    if (!registering && !accounts.includes(demoEmail)) {
      showError("Create this demo account first, or use citizen@example.com.", email);
      return;
    }
    try {
      if (registering) {
        accounts.push(demoEmail);
        save(localStorage, accountKey, accounts);
      }
      save(sessionStorage, loginKey, demoEmail);
      go("my-reports.html");
    } catch (error) {
      showError("Browser storage is unavailable. Enable it and try again.");
    }
  });
}

function reportsPage() {
  if (!account) {
    go("login.html");
    return;
  }
  get("signed-in-as").textContent = "Signed in as " + account + " (demo account)";
  const reports = read(localStorage, reportKey, []).filter(function (report) {
    return report.owner === account;
  });
  const list = get("reports");
  if (!reports.length) {
    const note = document.createElement("p");
    note.className = "notice";
    note.textContent = "No reports yet. Report an issue while signed in to see it here.";
    list.appendChild(note);
  }

  // Use textContent, not innerHTML, so values are displayed as text instead of code.
  reports.forEach(function (report) {
    const card = document.createElement("article");
    card.className = "report-card";
    const heading = document.createElement("h2");
    heading.textContent = report.reference + " | " + report.category;
    const status = document.createElement("p");
    status.className = "status-pill";
    status.textContent = report.status;
    const date = document.createElement("p");
    date.textContent = "Submitted " + report.date + " (demo)";
    card.append(heading, status, date);
    list.appendChild(card);
  });
  get("logout").addEventListener("click", function () {
    sessionStorage.removeItem(loginKey);
    sessionStorage.removeItem(draftKey);
    sessionStorage.removeItem(lastReportKey);
    go("index.html");
  });
}

updateNavigation();
if (page === "issue-type") issueTypePage();
if (page === "issue-details") detailsPage();
if (page === "location") locationPage();
if (page === "contact") contactPage();
if (page === "confirmation") confirmationPage();
if (page === "register") accountPage(true);
if (page === "login") accountPage(false);
if (page === "my-reports") reportsPage();

// Refresh a restored page so back/forward navigation cannot resubmit a completed draft.
window.addEventListener("pageshow", function (event) {
  if (event.persisted) window.location.reload();
});
