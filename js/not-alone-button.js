/**
 * Not Alone Pre-save/Listen Button
 * Switches from "Pre-save Not Alone" to "Listen to Not Alone" after the release date
 */

// Release date: 2026-12-11 00:00:00 Europe/Lisbon (UTC+0 winter time)
const NOT_ALONE_RELEASE_DATE = new Date("2026-12-11T00:00:00Z");

function getNotAloneButtonText() {
  const now = new Date();
  return now >= NOT_ALONE_RELEASE_DATE ? "Listen to Not Alone" : "Pre-save Not Alone";
}

function initializeNotAloneButtons() {
  const buttons = document.querySelectorAll(".not-alone-btn");

  buttons.forEach(btn => {
    btn.textContent = getNotAloneButtonText();
  });
}

// Initialize when DOM is ready
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initializeNotAloneButtons);
} else {
  initializeNotAloneButtons();
}
