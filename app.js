// =========================================================================
// OPTIONAL: GOOGLE SHEETS / APPS SCRIPT ENDPOINT FOR AUTOMATIC CLOUD SAVE
// Paste your deployed Google Apps Script Web App URL inside the quotes below
// to automatically send student responses to a spreadsheet on submit:
const GOOGLE_SHEETS_WEBHOOK_URL = "";
// =========================================================================

const STORAGE_PREFIX = "swl_a2_booklet_v2_";

function showSavedBadge() {
  const badge = document.getElementById("save-status");
  if (!badge) return;
  badge.textContent = "✓ Saved on device";
  badge.style.opacity = "1";
}

function initAutoSave() {
  // Restore global student profile fields across all pages
  ["student_name", "student_group", "student_date"].forEach((id) => {
    const el = document.getElementById(id);
    if (!el) return;
    const saved = localStorage.getItem(STORAGE_PREFIX + id);
    if (saved) el.value = saved;
    else if (id === "student_date" && !el.value) {
      el.value = new Date().toISOString().split("T")[0];
    }
    el.addEventListener("input", () => {
      localStorage.setItem(STORAGE_PREFIX + id, el.value);
      showSavedBadge();
    });
  });

  // Restore all unit inputs, textareas, checkboxes, and radios
  document.querySelectorAll("[data-save]").forEach((el) => {
    const key = STORAGE_PREFIX + el.getAttribute("data-save");
    const saved = localStorage.getItem(key);

    if (el.type === "checkbox") {
      if (saved === "true") el.checked = true;
      el.addEventListener("change", () => {
        localStorage.setItem(key, el.checked ? "true" : "false");
        showSavedBadge();
      });
    } else if (el.type === "radio") {
      if (saved === el.value) el.checked = true;
      el.addEventListener("change", () => {
        if (el.checked) {
          localStorage.setItem(key, el.value);
          showSavedBadge();
        }
      });
    } else {
      if (saved !== null) el.value = saved;
      el.addEventListener("input", () => {
        localStorage.setItem(key, el.value);
        showSavedBadge();
      });
    }
  });

  // Interactive vocabulary chips
  document.querySelectorAll(".vocab-chip").forEach((chip) => {
    const key = STORAGE_PREFIX + "chip_" + chip.textContent.trim();
    if (localStorage.getItem(key) === "1") chip.classList.add("known");
    chip.addEventListener("click", () => {
      chip.classList.toggle("known");
      localStorage.setItem(key, chip.classList.contains("known") ? "1" : "0");
      showSavedBadge();
    });
  });
}

// Drawing Pad for Unit 1
function initDrawingPad() {
  const canvas = document.getElementById("familyCanvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");

  function resizeCanvas() {
    const rect = canvas.getBoundingClientRect();
    const savedData = localStorage.getItem(STORAGE_PREFIX + "unit1_drawing");
    canvas.width = rect.width;
    canvas.height = 240;
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    if (savedData) {
      const img = new Image();
      img.onload = () => ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      img.src = savedData;
    }
  }
  resizeCanvas();

  let drawing = false;
  let currentColor = "#14213D";

  document.querySelectorAll(".color-dot").forEach((dot) => {
    dot.addEventListener("click", () => {
      document.querySelectorAll(".color-dot").forEach((d) => d.classList.remove("selected"));
      dot.classList.add("selected");
      currentColor = dot.getAttribute("data-color");
    });
  });

  const clearBtn = document.getElementById("clearCanvasBtn");
  if (clearBtn) {
    clearBtn.addEventListener("click", () => {
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      localStorage.removeItem(STORAGE_PREFIX + "unit1_drawing");
      showSavedBadge();
    });
  }

  function getPos(e) {
    const rect = canvas.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    return { x: clientX - rect.left, y: clientY - rect.top };
  }

  function startDraw(e) {
    drawing = true;
    const pos = getPos(e);
    ctx.beginPath();
    ctx.moveTo(pos.x, pos.y);
  }

  function moveDraw(e) {
    if (!drawing) return;
    if (e.touches) e.preventDefault();
    const pos = getPos(e);
    ctx.lineWidth = currentColor === "#FFFFFF" ? 16 : 3;
    ctx.lineCap = "round";
    ctx.strokeStyle = currentColor;
    ctx.lineTo(pos.x, pos.y);
    ctx.stroke();
  }

  function endDraw() {
    if (!drawing) return;
    drawing = false;
    localStorage.setItem(STORAGE_PREFIX + "unit1_drawing", canvas.toDataURL("image/png"));
    showSavedBadge();
  }

  canvas.addEventListener("mousedown", startDraw);
  canvas.addEventListener("mousemove", moveDraw);
  window.addEventListener("mouseup", endDraw);
  canvas.addEventListener("touchstart", startDraw, { passive: false });
  canvas.addEventListener("touchmove", moveDraw, { passive: false });
  canvas.addEventListener("touchend", endDraw);
}

// Build structured report for current page
function buildPageReport(unitTitle) {
  const name = (document.getElementById("student_name")?.value || "Unnamed Student").trim();
  const group = (document.getElementById("student_group")?.value || "No Group").trim();
  const date = (document.getElementById("student_date")?.value || "").trim();

  let lines = [
    "====================================================",
    "SING, WATCH, LISTEN (A2 VIDEO-SONG BOOKLET)",
    "MODULE: " + unitTitle.toUpperCase(),
    "====================================================",
    "Student Name : " + name,
    "Class / Group: " + group,
    "Date         : " + date,
    "----------------------------------------------------",
    ""
  ];

  const payload = {
    module: unitTitle,
    student_name: name,
    student_group: group,
    date: date,
    submitted_at: new Date().toISOString(),
    responses: {}
  };

  // Collect labeled questions on current page
  document.querySelectorAll("[data-q-label]").forEach((el) => {
    const label = el.getAttribute("data-q-label");
    let val = "";
    if (el.type === "checkbox") {
      val = el.checked ? "[X] Yes" : "[ ] No";
    } else if (el.type === "radio") {
      if (!el.checked) return;
      val = el.value + " / 5";
    } else {
      val = el.value.trim() || "(No answer)";
    }
    lines.push("• " + label);
    lines.push("  -> " + val);
    lines.push("");
    payload.responses[label] = val;
  });

  // Include drawing base64 if present on Unit 1
  const drawing = localStorage.getItem(STORAGE_PREFIX + "unit1_drawing");
  if (drawing && document.getElementById("familyCanvas")) {
    payload.drawing_base64 = drawing;
    lines.push("• Family Drawing: [Included in JSON / PDF export]");
  }

  return { text: lines.join("\n"), payload, studentSlug: name.replace(/[^a-z0-9]/gi, "_") || "student" };
}

function previewAndCopyReport(unitTitle) {
  const { text } = buildPageReport(unitTitle);
  const box = document.getElementById("reportPreview");
  if (box) {
    box.style.display = "block";
    box.textContent = text;
  }
  navigator.clipboard?.writeText(text).then(() => {
    alert("Answers copied to clipboard! You can now paste them in WhatsApp, Google Classroom, or Email.");
  }).catch(() => {
    alert("Report generated below. Select and copy the text.");
  });
}

function downloadTxtReport(unitTitle, filePrefix) {
  const { text, studentSlug } = buildPageReport(unitTitle);
  const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `${filePrefix}_${studentSlug}.txt`;
  a.click();
}

function downloadJsonReport(unitTitle, filePrefix) {
  const { payload, studentSlug } = buildPageReport(unitTitle);
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `${filePrefix}_${studentSlug}.json`;
  a.click();
}

async function sendToCloudSheet(unitTitle) {
  const { payload } = buildPageReport(unitTitle);
  if (!GOOGLE_SHEETS_WEBHOOK_URL) {
    alert(
      "Cloud auto-save is ready to connect!\n\n" +
      "To save directly to Google Sheets automatically, paste your Google Apps Script URL into 'GOOGLE_SHEETS_WEBHOOK_URL' inside app.js.\n\n" +
      "For now, click 'Download .TXT' or 'Print / Save PDF' to submit your work."
    );
    return;
  }
  try {
    await fetch(GOOGLE_SHEETS_WEBHOOK_URL, {
      method: "POST",
      mode: "no-cors",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    alert("✓ Submitted! Your responses were sent directly to the teacher's spreadsheet.");
  } catch (err) {
    alert("Network error sending to cloud. Please download your .TXT or PDF backup.");
  }
}

document.addEventListener("DOMContentLoaded", () => {
  initAutoSave();
  initDrawingPad();
});
