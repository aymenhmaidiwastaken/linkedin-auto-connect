document.addEventListener("DOMContentLoaded", () => {
  const modeTabs = document.querySelectorAll(".mode-tab");
  const networkPanel = document.getElementById("networkPanel");
  const searchPanel = document.getElementById("searchPanel");
  const startBtn = document.getElementById("startBtn");
  const stopBtn = document.getElementById("stopBtn");
  const resetBtn = document.getElementById("resetBtn");
  const sentCount = document.getElementById("sentCount");
  const weeklyCount = document.getElementById("weeklyCount");
  const statusText = document.getElementById("statusText");
  const logContainer = document.getElementById("logContainer");
  const delayMin = document.getElementById("delayMin");
  const delayMax = document.getElementById("delayMax");
  const maxConnections = document.getElementById("maxConnections");
  const noDelay = document.getElementById("noDelay");
  const delayRow = document.getElementById("delayRow");

  let currentMode = "network";

  // Toggle delay row visibility
  noDelay.addEventListener("change", () => {
    delayRow.style.display = noDelay.checked ? "none" : "flex";
  });

  // Load saved state
  chrome.storage.local.get(
    ["weeklyCount", "weeklyResetDate", "settings", "isRunning"],
    (data) => {
      // Check weekly reset
      const now = new Date();
      const resetDate = data.weeklyResetDate
        ? new Date(data.weeklyResetDate)
        : null;
      if (!resetDate || now - resetDate > 7 * 24 * 60 * 60 * 1000) {
        chrome.storage.local.set({
          weeklyCount: 0,
          weeklyResetDate: now.toISOString(),
        });
        weeklyCount.textContent = "0";
      } else {
        weeklyCount.textContent = data.weeklyCount || 0;
      }

      if (data.settings) {
        delayMin.value = data.settings.delayMin || 3;
        delayMax.value = data.settings.delayMax || 7;
        maxConnections.value = data.settings.maxConnections || 50;
        if (data.settings.noDelay) {
          noDelay.checked = true;
          delayRow.style.display = "none";
        }
      }

      if (data.isRunning) {
        showRunningState();
      }
    }
  );

  // Mode tabs
  modeTabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      modeTabs.forEach((t) => t.classList.remove("active"));
      tab.classList.add("active");
      currentMode = tab.dataset.mode;

      networkPanel.classList.toggle("hidden", currentMode !== "network");
      searchPanel.classList.toggle("hidden", currentMode !== "search");
    });
  });

  // Start
  startBtn.addEventListener("click", async () => {
    const settings = {
      mode: currentMode,
      noDelay: noDelay.checked,
      delayMin: parseInt(delayMin.value) || 3,
      delayMax: parseInt(delayMax.value) || 7,
      maxConnections: parseInt(maxConnections.value) || 50,
    };

    // Validate delay
    if (settings.delayMin >= settings.delayMax) {
      settings.delayMax = settings.delayMin + 2;
      delayMax.value = settings.delayMax;
    }

    chrome.storage.local.set({ settings, isRunning: true });

    // Delegate everything to the background script (it stays alive after popup closes)
    chrome.runtime.sendMessage({ action: "startFromPopup", settings });

    showRunningState();
    addLog(`Started in ${currentMode} mode`, "success");
  });

  // Stop
  stopBtn.addEventListener("click", async () => {
    chrome.runtime.sendMessage({ action: "stopFromPopup" });

    showIdleState();
    addLog("Stopped by user", "error");
  });

  // Reset weekly
  resetBtn.addEventListener("click", () => {
    chrome.storage.local.set({
      weeklyCount: 0,
      weeklyResetDate: new Date().toISOString(),
    });
    weeklyCount.textContent = "0";
    addLog("Weekly count reset", "");
  });

  // Listen for updates from content script
  chrome.runtime.onMessage.addListener((msg) => {
    if (msg.type === "connectionSent") {
      sentCount.textContent = msg.sessionCount;
      weeklyCount.textContent = msg.weeklyCount;
      addLog(`Connected: ${msg.name}`, "success");
    } else if (msg.type === "log") {
      addLog(msg.text, msg.level || "");
    } else if (msg.type === "stopped") {
      showIdleState();
      addLog(msg.reason || "Stopped", msg.level || "error");
      chrome.storage.local.set({ isRunning: false });
    } else if (msg.type === "weeklyLimitHit") {
      showIdleState();
      statusText.textContent = "Limit";
      statusText.className = "stat-value status-limit";
      addLog("Weekly connection limit reached!", "error");
      chrome.storage.local.set({ isRunning: false });
    }
  });

  function showRunningState() {
    startBtn.classList.add("hidden");
    stopBtn.classList.remove("hidden");
    statusText.textContent = "Running";
    statusText.className = "stat-value status-running";
    sentCount.textContent = "0";
  }

  function showIdleState() {
    stopBtn.classList.add("hidden");
    startBtn.classList.remove("hidden");
    statusText.textContent = "Idle";
    statusText.className = "stat-value";
  }

  function addLog(text, level) {
    const emptyMsg = logContainer.querySelector(".log-empty");
    if (emptyMsg) emptyMsg.remove();

    const entry = document.createElement("div");
    entry.className = `log-entry ${level}`;

    const now = new Date();
    const time = now.toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    });

    entry.innerHTML = `<span class="log-time">${time}</span>${escapeHtml(text)}`;
    logContainer.appendChild(entry);
    logContainer.scrollTop = logContainer.scrollHeight;
  }

  function escapeHtml(str) {
    const div = document.createElement("div");
    div.textContent = str;
    return div.innerHTML;
  }
});
