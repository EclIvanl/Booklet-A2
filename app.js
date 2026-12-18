// =========================================================================
const GOOGLE_SHEETS_WEBHOOK_URL = "https://script.google.com/macros/s/AKfycbyo05LKj4RQenteEUaCixxBTCzaKQ0RAi-p9QnHeBXeiKFdmegFHq6UjeItZ9dExKaw/exec";
// =========================================================================

// Limpia cualquier dato antiguo del navegador al cargar la página
window.addEventListener("DOMContentLoaded", () => {
  // Asegura que cada recarga empiece en blanco para el siguiente estudiante
  document.querySelectorAll("input, textarea").forEach((el) => {
    if (el.type === "checkbox" || el.type === "radio") el.checked = false;
    else if (el.type === "date") el.value = new Date().toISOString().split("T")[0];
    else el.value = "";
  });

  // Chips de vocabulario interactivos (solo en memoria mientras se usa)
  document.querySelectorAll(".vocab-chip").forEach((chip) => {
    chip.addEventListener("click", () => chip.classList.toggle("known"));
  });
});

function startActivity() {
  const name = document.getElementById("student_name").value.trim();
  const group = document.getElementById("student_group").value.trim();

  if (!name || !group) {
    alert("Please enter your full name and class/group before starting.");
    return;
  }

  document.getElementById("display_name").textContent = name;
  document.getElementById("display_group").textContent = group;

  document.getElementById("coverSection").style.display = "none";
  document.getElementById("activitySection").style.display = "block";
  window.scrollTo({ top: 0, behavior: "smooth" });
}

async function submitUnit(unitTitle) {
  const btn = document.getElementById("submitBtn");
  const name = document.getElementById("student_name").value.trim();
  const group = document.getElementById("student_group").value.trim();
  const date = document.getElementById("student_date").value;

  const responses = {};
  document.querySelectorAll("[data-q]").forEach((el) => {
    const label = el.getAttribute("data-q");
    if (el.type === "checkbox") {
      responses[label] = el.checked ? "Yes" : "No";
    } else if (el.type === "radio") {
      if (el.checked) responses[label] = el.value;
    } else {
      responses[label] = el.value.trim() || "(Empty)";
    }
  });

  // Also capture selected vocab chips
  const knownWords = Array.from(document.querySelectorAll(".vocab-chip.known"))
    .map((c) => c.textContent.trim());
  responses["Known Vocab Words"] = knownWords.length ? knownWords.join(", ") : "None selected";

  const payload = {
    unit: unitTitle,
    student_name: name,
    student_group: group,
    date: date,
    submitted_at: new Date().toLocaleString(),
    responses: responses
  };

  btn.disabled = true;
  btn.textContent = "Sending responses...";

  if (!GOOGLE_SHEETS_WEBHOOK_URL) {
    // Preview message if teacher hasn't pasted URL yet
    alert("Demo mode: Paste your Google Apps Script URL in app.js to enable automatic saving to Google Sheets.");
    document.getElementById("activitySection").style.display = "none";
    document.getElementById("doneSection").style.display = "block";
    window.scrollTo({ top: 0, behavior: "smooth" });
    return;
  }

  try {
    await fetch(GOOGLE_SHEETS_WEBHOOK_URL, {
      method: "POST",
      mode: "no-cors",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });

    document.getElementById("activitySection").style.display = "none";
    document.getElementById("doneSection").style.display = "block";
    window.scrollTo({ top: 0, behavior: "smooth" });
  } catch (err) {
    alert("Connection error. Please check your internet and try again.");
    btn.disabled = false;
    btn.textContent = "Submit My Answers";
  }
}
