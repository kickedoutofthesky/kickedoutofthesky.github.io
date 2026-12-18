/**
 * Happy Ever After Pre-save/Listen Button
 * Switches from "Pre-save Happy Ever After" to "Listen to Happy Ever After" after the release date
 */

const HAPPY_EVER_AFTER_RELEASE_DATE = new Date("2027-01-15T00:00:00Z");

function getHappyEverAfterButtonText() {
  const now = new Date();
  return now >= HAPPY_EVER_AFTER_RELEASE_DATE ? "Listen to Happy Ever After" : "Pre-save Happy Ever After";
}

function initializeHappyEverAfterButtons() {
  const buttons = document.querySelectorAll(".happy-ever-after-btn");

  buttons.forEach(btn => {
    btn.textContent = getHappyEverAfterButtonText();
  });
}

// Initialize when DOM is ready
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initializeHappyEverAfterButtons);
} else {
  initializeHappyEverAfterButtons();
}
