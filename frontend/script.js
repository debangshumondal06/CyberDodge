const statusEl = document.getElementById("status");
const actionBtn = document.getElementById("action-btn");

let clickCount = 0;

actionBtn.addEventListener("click", () => {
  clickCount += 1;
  statusEl.textContent = `Button clicked ${clickCount} ${clickCount === 1 ? "time" : "times"}.`;
});
