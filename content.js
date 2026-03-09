(() => {
  let isRunning = false;
  let sessionCount = 0;
  let settings = {};
  let stopRequested = false;

  // Remove old listener if re-injected
  if (window.__lacListener) {
    chrome.runtime.onMessage.removeListener(window.__lacListener);
  }

  window.__lacListener = (msg) => {
    if (msg.action === "start") {
      stopRequested = true; // stop any previous run
      setTimeout(() => {
        settings = msg.settings;
        stopRequested = false;
        sessionCount = 0;
        isRunning = true;
        startConnecting();
      }, 200);
    } else if (msg.action === "stop") {
      stopRequested = true;
      isRunning = false;
    }
  };

  chrome.runtime.onMessage.addListener(window.__lacListener);

  // Check for pending start
  chrome.storage.local.get(["pendingStart"], (data) => {
    if (data.pendingStart && !isRunning) {
      chrome.storage.local.remove("pendingStart");
      setTimeout(() => {
        settings = data.pendingStart.settings;
        stopRequested = false;
        sessionCount = 0;
        isRunning = true;
        startConnecting();
      }, 3000);
    }
  });

  async function startConnecting() {
    log("Starting auto-connect...", "");
    await sleep(settings.noDelay ? 300 : 2000);
    if (settings.mode === "network") {
      await connectFromNetwork();
    } else {
      await connectFromSearch();
    }
  }

  // ── My Network Mode ──────────────────────────────────────────────────

  async function connectFromNetwork() {
    while (isRunning && !stopRequested && sessionCount < settings.maxConnections) {
      const connectButtons = findConnectButtons();

      if (connectButtons.length === 0) {
        window.scrollTo({ top: document.body.scrollHeight, behavior: "smooth" });
        await sleep(2000);
        const newButtons = findConnectButtons();
        if (newButtons.length === 0) {
          notifyStopped("No more connect buttons found", "");
          return;
        }
        continue;
      }

      for (const btn of connectButtons) {
        if (stopRequested || sessionCount >= settings.maxConnections) break;
        const name = getPersonName(btn);
        btn.scrollIntoView({ block: "center" });
        await sleep(settings.noDelay ? 50 : 500);
        btn.click();
        await sleep(settings.noDelay ? 200 : 1500);
        await handleModal();
        sessionCount++;
        await updateWeeklyCount(name);

        // If LinkedIn redirected us away, go back
        if (!window.location.href.includes("/mynetwork")) {
          log("Redirected, navigating back...", "");
          chrome.storage.local.set({ pendingStart: { settings } });
          window.location.href = "https://www.linkedin.com/mynetwork/grow/";
          return;
        }

        if (!settings.noDelay) {
          const delay = randomDelay(settings.delayMin, settings.delayMax);
          await sleep(delay);
        }
      }
    }
    if (sessionCount >= settings.maxConnections) {
      notifyStopped(`Session limit reached (${sessionCount})`, "");
    }
  }

  // ── Search Mode ───────────────────────────────────────────────────────

  async function connectFromSearch() {
    let pageProcessed = true;

    while (isRunning && !stopRequested && sessionCount < settings.maxConnections) {
      const connectButtons = findSearchConnectButtons();

      if (connectButtons.length === 0) {
        const nextPage = Array.from(document.querySelectorAll("button")).find(
          (b) => b.innerText.trim().toLowerCase() === "next" && !b.disabled
        );
        if (nextPage) {
          log("Moving to next page...", "");
          nextPage.click();
          await sleep(3000);
          window.scrollTo({ top: 0, behavior: "smooth" });
          await sleep(1000);
          continue;
        }
        if (pageProcessed) {
          window.scrollTo({ top: document.body.scrollHeight, behavior: "smooth" });
          await sleep(2000);
          pageProcessed = false;
          continue;
        }
        notifyStopped("No more connect buttons found", "");
        return;
      }

      pageProcessed = true;

      for (const btn of connectButtons) {
        if (stopRequested || sessionCount >= settings.maxConnections) break;

        const name = getSearchPersonName(btn);
        const ariaLabel = btn.getAttribute("aria-label") || "";
        btn.scrollIntoView({ block: "center" });
        await sleep(settings.noDelay ? 50 : 500);
        log(`Connecting: ${name}`, "");

        // Click connect in MAIN world so LinkedIn's SPA handlers fire
        await new Promise((resolve) => {
          chrome.runtime.sendMessage(
            { action: "clickConnectButton", ariaLabel },
            () => resolve()
          );
        });
        await sleep(settings.noDelay ? 300 : 2000);

        // Handle the "Send without a note" modal/popup
        await handleModal();

        sessionCount++;
        await updateWeeklyCount(name);

        if (!settings.noDelay) {
          const delay = randomDelay(settings.delayMin, settings.delayMax);
          await sleep(delay);
        }
      }
    }
    if (sessionCount >= settings.maxConnections) {
      notifyStopped(`Session limit reached (${sessionCount})`, "");
    }
  }

  // ── Button Finders ────────────────────────────────────────────────────

  function findConnectButtons() {
    const buttons = [];
    document.querySelectorAll("button").forEach((btn) => {
      const text = btn.textContent.trim().toLowerCase();
      const ariaLabel = (btn.getAttribute("aria-label") || "").toLowerCase();
      if (
        (text === "connect" || ariaLabel.includes("connect")) &&
        !ariaLabel.includes("disconnect") &&
        !btn.disabled && btn.offsetParent !== null &&
        !btn.closest('[role="dialog"]')
      ) {
        if (text === "connect" || ariaLabel.startsWith("invite")) {
          buttons.push(btn);
        }
      }
    });
    return buttons;
  }

  function findSearchConnectButtons() {
    const buttons = [];
    document.querySelectorAll("a, button").forEach((el) => {
      if (el.offsetParent === null) return;
      if (el.closest('[role="dialog"]')) return;
      if (el.tagName === "BUTTON" && el.disabled) return;
      const ariaLabel = (el.getAttribute("aria-label") || "").toLowerCase();
      const innerText = el.innerText.trim().toLowerCase();
      const isConnect =
        (ariaLabel.includes("invite") && ariaLabel.includes("to connect")) ||
        (innerText === "connect" && ariaLabel.includes("invite")) ||
        (innerText === "connect" && !ariaLabel.includes("disconnect")) ||
        (ariaLabel.includes("connect") && !ariaLabel.includes("disconnect") && !ariaLabel.includes("connected"));
      if (isConnect) {
        buttons.push(el);
      }
    });
    return buttons;
  }

  // ── Name Extraction ───────────────────────────────────────────────────

  function getPersonName(btn) {
    const ariaLabel = btn.getAttribute("aria-label") || "";
    const match = ariaLabel.match(/invite\s+(.+?)\s+to connect/i);
    if (match) return match[1];
    const card = btn.closest("li") || btn.parentElement?.parentElement;
    if (card) {
      const nameEl = card.querySelector("strong") || card.querySelector("span[dir='ltr']");
      if (nameEl) return nameEl.textContent.trim();
    }
    return "Unknown";
  }

  function getSearchPersonName(el) {
    const ariaLabel = el.getAttribute("aria-label") || "";
    const match = ariaLabel.match(/invite\s+(.+?)\s+to connect/i);
    if (match) return match[1];
    const container = el.closest('[role="listitem"]') || el.closest("li");
    if (container) {
      const nameEl = container.querySelector("span[dir='ltr']") || container.querySelector("strong");
      if (nameEl) return nameEl.textContent.trim().split("\n")[0].trim();
    }
    return "Unknown";
  }

  // ── Modal Handling ────────────────────────────────────────────────────

  function tryClickSendInDoc(doc) {
    const selectors = [
      'button[aria-label="Send without a note"]',
      'button[aria-label="Send now"]',
      'button[aria-label="Send invitation"]',
      'button[aria-label="Send"]',
    ];
    for (const sel of selectors) {
      const btn = doc.querySelector(sel);
      if (btn && !btn.disabled) {
        btn.click();
        return "send";
      }
    }
    // Fallback: any button with "send" text
    const buttons = doc.querySelectorAll("button");
    for (const btn of buttons) {
      if (!btn.disabled) {
        const btnText = btn.textContent.trim().toLowerCase();
        if ((btnText === "send without a note" || btnText === "send now" || btnText === "send") && !btnText.includes("cancel")) {
          btn.click();
          return "send";
        }
      }
    }
    return "none";
  }

  function tryClickSendInModal() {
    // Check for invitation limit
    const bodyText = document.body.textContent.toLowerCase();
    if (bodyText.includes("invitation limit") || bodyText.includes("can't send more") || bodyText.includes("cannot send")) {
      const dismiss = document.querySelector('button[aria-label="Dismiss"], button[aria-label="Got it"]');
      if (dismiss) dismiss.click();
      return "limit";
    }

    // Search main document first
    const mainResult = tryClickSendInDoc(document);
    if (mainResult !== "none") return mainResult;

    // Search inside same-origin iframes
    const iframes = document.querySelectorAll("iframe");
    for (const iframe of iframes) {
      try {
        const iframeDoc = iframe.contentDocument;
        if (iframeDoc) {
          const iframeResult = tryClickSendInDoc(iframeDoc);
          if (iframeResult !== "none") return iframeResult;
        }
      } catch (e) {
        // Cross-origin iframe, skip
      }
    }

    return "none";
  }

  async function handleModal() {
    const pollInterval = settings.noDelay ? 100 : 500;
    const maxAttempts = settings.noDelay ? 6 : 30;

    for (let i = 0; i < maxAttempts; i++) {
      await sleep(pollInterval);

      // Try directly from content script first (ISOLATED world can see DOM)
      const directResult = tryClickSendInModal();
      if (directResult === "send") {
        await sleep(settings.noDelay ? 50 : 500);
        return;
      }
      if (directResult === "limit") {
        chrome.runtime.sendMessage({ type: "weeklyLimitHit" });
        isRunning = false;
        return;
      }

      // Fallback: try via background script in MAIN world
      const bgResult = await new Promise((resolve) => {
        chrome.runtime.sendMessage({ action: "clickModalButton" }, (response) => {
          resolve(response || "none");
        });
      });

      if (bgResult === "send") {
        await sleep(settings.noDelay ? 50 : 500);
        return;
      }
      if (bgResult === "limit") {
        chrome.runtime.sendMessage({ type: "weeklyLimitHit" });
        isRunning = false;
        return;
      }
    }

    return;
  }

  // ── Helpers ───────────────────────────────────────────────────────────

  async function updateWeeklyCount(name) {
    return new Promise((resolve) => {
      chrome.storage.local.get(["weeklyCount"], (data) => {
        const wc = (data.weeklyCount || 0) + 1;
        chrome.storage.local.set({ weeklyCount: wc }, () => {
          try {
            chrome.runtime.sendMessage({
              type: "connectionSent", name, sessionCount, weeklyCount: wc,
            });
          } catch (e) {}
          resolve();
        });
      });
    });
  }

  function log(text, level) {
    try { chrome.runtime.sendMessage({ type: "log", text, level }); } catch (e) {}
  }

  function notifyStopped(reason, level) {
    isRunning = false;
    try { chrome.runtime.sendMessage({ type: "stopped", reason, level }); } catch (e) {}
  }

  function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  function randomDelay(minSec, maxSec) {
    const min = minSec * 1000;
    const max = maxSec * 1000;
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }
})();
