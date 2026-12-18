// =========================================================================
const GOOGLE_SHEETS_WEBHOOK_URL = "https://script.google.com/macros/s/AKfycbyo05LKj4RQenteEUaCixxBTCzaKQ0RAi-p9QnHeBXeiKFdmegFHq6UjeItZ9dExKaw/exec";
// =========================================================================

// Estado en memoria (se borra automáticamente al recargar para equipos compartidos)
const gameState = {
  triviaScore: 0,
  triviaMax: 30,
  triviaAnswer: "",
  catchScore: 0,
  catchMax: 40,
  catchSummary: "",
  shadowScore: 0,
  shadowMax: 30
};

function updateMissionHUD() {
  const total = gameState.triviaScore + gameState.catchScore + gameState.shadowScore;
  const maxTotal = gameState.triviaMax + gameState.catchMax + gameState.shadowMax;
  const pct = Math.min(100, Math.round((total / maxTotal) * 100));

  const scoreEl = document.getElementById("liveScore");
  const fillEl = document.getElementById("missionFill");
  if (scoreEl) scoreEl.textContent = `${total} / ${maxTotal} pts`;
  if (fillEl) fillEl.style.width = `${pct}%`;
}

function getBadge(score) {
  if (score >= 85) return "Shadowing Pro";
  if (score >= 55) return "Rhythm Explorer";
  return "Listening Starter";
}

// Limpia cualquier dato antiguo del navegador al cargar la página
window.addEventListener("DOMContentLoaded", () => {
  document.querySelectorAll("input, textarea").forEach((el) => {
    if (el.type === "checkbox" || el.type === "radio") el.checked = false;
    else if (el.type === "date") el.value = new Date().toISOString().split("T")[0];
    else el.value = "";
  });

  // Chips de vocabulario interactivos (Before Listening - 5 min)
  document.querySelectorAll(".vocab-chip").forEach((chip) => {
    chip.addEventListener("click", () => chip.classList.toggle("known"));
  });

  // Trivia rápida (While Listening 1)
  document.querySelectorAll(".trivia-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const group = btn.closest(".trivia-options");
      group.querySelectorAll(".trivia-btn").forEach((b) => {
        b.classList.remove("selected", "correct", "wrong");
      });
      btn.classList.add("selected");
    });
  });

  // Tap-to-Catch Word Hunt (While Listening 2)
  document.querySelectorAll(".catch-chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      chip.classList.remove("correct", "wrong");
      chip.classList.toggle("selected");
    });
  });

  // Shadowing Studio cards
  document.querySelectorAll(".btn-shadow-done").forEach((btn) => {
    btn.addEventListener("click", () => {
      btn.classList.toggle("done");
      btn.textContent = btn.classList.contains("done") ? "✓ Practiced" : "Mark Practiced";
      const totalCards = document.querySelectorAll(".btn-shadow-done").length;
      const doneCards = document.querySelectorAll(".btn-shadow-done.done").length;
      gameState.shadowScore = totalCards ? Math.round((doneCards / totalCards) * gameState.shadowMax) : 0;
      updateMissionHUD();
    });
  });

  updateMissionHUD();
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

function checkTrivia(groupId, feedbackId) {
  const group = document.getElementById(groupId);
  const fb = document.getElementById(feedbackId);
  const selected = group.querySelector(".trivia-btn.selected");

  if (!selected) {
    fb.className = "feedback-msg warn";
    fb.textContent = "Pick one option first, then tap Check Answer.";
    return;
  }

  const isCorrect = selected.getAttribute("data-correct") === "true";
  gameState.triviaAnswer = selected.textContent.trim();

  if (isCorrect) {
    selected.classList.remove("selected");
    selected.classList.add("correct");
    gameState.triviaScore = gameState.triviaMax;
    fb.className = "feedback-msg ok";
    fb.textContent = "Spot on! +30 pts — You got the main idea of the song.";
  } else {
    selected.classList.remove("selected");
    selected.classList.add("wrong");
    gameState.triviaScore = 10;
    fb.className = "feedback-msg warn";
    fb.textContent = "Good try! Listen to the chorus again and try another option.";
  }
  updateMissionHUD();
}

function checkCatchGame(gridId, feedbackId) {
  const grid = document.getElementById(gridId);
  const fb = document.getElementById(feedbackId);
  const chips = Array.from(grid.querySelectorAll(".catch-chip"));

  let hits = 0;
  let falseAlarms = 0;
  let totalTargets = 0;
  const picked = [];

  chips.forEach((chip) => {
    const isTarget = chip.getAttribute("data-target") === "true";
    const isSelected = chip.classList.contains("selected");
    if (isTarget) totalTargets++;

    chip.classList.remove("correct", "wrong");
    if (isSelected) {
      picked.push(chip.textContent.trim());
      if (isTarget) {
        hits++;
        chip.classList.add("correct");
      } else {
        falseAlarms++;
        chip.classList.add("wrong");
      }
    }
  });

  const rawPoints = Math.max(0, hits * 10 - falseAlarms * 5);
  gameState.catchScore = Math.min(gameState.catchMax, rawPoints);
  gameState.catchSummary = picked.length ? `${picked.join(", ")} (${hits}/${totalTargets} hits)` : "None selected";

  if (hits === totalTargets && falseAlarms === 0) {
    fb.className = "feedback-msg ok";
    fb.textContent = `Perfect catch! ${hits}/${totalTargets} words found (+${gameState.catchScore} pts).`;
  } else {
    fb.className = "feedback-msg warn";
    fb.textContent = `You caught ${hits}/${totalTargets} target words (${falseAlarms} extra). Red words are distractors — tap again to adjust!`;
  }
  updateMissionHUD();
}

async function submitUnit(unitTitle) {
  const btn = document.getElementById("submitBtn");
  const name = document.getElementById("student_name").value.trim();
  const group = document.getElementById("student_group").value.trim();
  const date = document.getElementById("student_date").value;

  const totalScore = gameState.triviaScore + gameState.catchScore + gameState.shadowScore;
  const maxScore = gameState.triviaMax + gameState.catchMax + gameState.shadowMax;
  const badge = getBadge(totalScore);

  const responses = {};
  responses["Score"] = `${totalScore}`;
  responses["Max Score"] = `${maxScore}`;
  responses["Badge"] = badge;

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

  const knownWords = Array.from(document.querySelectorAll(".vocab-chip.known"))
    .map((c) => c.textContent.trim());
  responses["Known Vocab Words"] = knownWords.length ? knownWords.join(", ") : "None selected";

  if (gameState.triviaAnswer) {
    responses["U1 Trivia Main Idea"] = gameState.triviaAnswer;
  }
  if (gameState.catchSummary) {
    responses["U1 Word Hunt Catch"] = gameState.catchSummary;
  }

  const shadowDone = Array.from(document.querySelectorAll(".btn-shadow-done.done"))
    .map((b) => b.getAttribute("data-phrase"));
  responses["Shadowing Studio Practiced"] = shadowDone.length ? shadowDone.join(" | ") : "None marked";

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

  // Muestra puntaje y medalla en pantalla final
  const finalScoreEl = document.getElementById("finalScoreText");
  const finalBadgeEl = document.getElementById("finalBadgeText");
  if (finalScoreEl) finalScoreEl.textContent = `${totalScore} / ${maxScore} pts`;
  if (finalBadgeEl) finalBadgeEl.textContent = badge;

  if (!GOOGLE_SHEETS_WEBHOOK_URL) {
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
