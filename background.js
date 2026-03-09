// Service worker - orchestrates navigation and message relay

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  // Handle start request from popup
  if (msg.action === "startFromPopup") {
    handleStart(msg.settings);
    return;
  }

  // Handle stop request from popup
  if (msg.action === "stopFromPopup") {
    handleStop();
    return;
  }

  // Handle connect button click in MAIN world (needed for SPA event handlers)
  if (msg.action === "clickConnectButton") {
    handleClickConnect(sender.tab.id, msg.ariaLabel).then((result) => {
      sendResponse(result);
    });
    return true;
  }

  // Handle modal button click request from content script
  if (msg.action === "clickModalButton") {
    handleClickModal(sender.tab.id).then((result) => {
      sendResponse(result);
    });
    return true; // keep message channel open for async response
  }

  // Messages from content script — do NOT relay (popup listens directly)
});

async function handleStart(settings) {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

  const targetUrl =
    settings.mode === "network"
      ? "https://www.linkedin.com/mynetwork/grow/"
      : "https://www.linkedin.com/search/results/people/";

  const isOnCorrectPage =
    tab &&
    tab.url &&
    tab.url.includes("linkedin.com") &&
    (settings.mode === "network"
      ? tab.url.includes("/mynetwork")
      : tab.url.includes("/search/results"));

  if (isOnCorrectPage) {
    sendStartToTab(tab.id, settings);
  } else {
    let targetTabId;
    if (tab && tab.url && tab.url.includes("linkedin.com")) {
      await chrome.tabs.update(tab.id, { url: targetUrl });
      targetTabId = tab.id;
    } else {
      const newTab = await chrome.tabs.create({ url: targetUrl });
      targetTabId = newTab.id;
    }

    // Wait for page to finish loading
    chrome.tabs.onUpdated.addListener(function listener(tabId, info) {
      if (tabId === targetTabId && info.status === "complete") {
        chrome.tabs.onUpdated.removeListener(listener);
        setTimeout(() => sendStartToTab(targetTabId, settings), 3000);
      }
    });
  }
}

async function sendStartToTab(tabId, settings) {
  // Store in storage so content script can pick it up
  chrome.storage.local.set({ pendingStart: { settings } });

  // Also try sending directly in case content script is already loaded
  try {
    await chrome.tabs.sendMessage(tabId, { action: "start", settings });
  } catch (e) {
    // Content script will pick up pendingStart from storage
  }
}

async function handleStop() {
  chrome.storage.local.set({ isRunning: false });
  chrome.storage.local.remove("pendingStart");

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab) {
    try {
      await chrome.tabs.sendMessage(tab.id, { action: "stop" });
    } catch (e) {}
  }
}

async function handleClickConnect(tabId, ariaLabel) {
  try {
    const results = await chrome.scripting.executeScript({
      target: { tabId },
      world: "MAIN",
      func: (label) => {
        // Find the connect button by aria-label in the MAIN world
        const btn = document.querySelector(`a[aria-label="${label}"], button[aria-label="${label}"]`);
        if (btn && btn.getAttribute("aria-disabled") !== "true") {
          btn.click();
          return "clicked";
        }
        // Fallback: find any visible connect link/button
        const allBtns = document.querySelectorAll('a[aria-label*="to connect"], button[aria-label*="to connect"]');
        for (const b of allBtns) {
          if (b.getAttribute("aria-disabled") !== "true" && b.offsetParent !== null) {
            b.click();
            return "clicked";
          }
        }
        return "none";
      },
      args: [ariaLabel],
    });
    return results[0]?.result || "none";
  } catch (e) {
    return "error";
  }
}

async function handleClickModal(tabId) {
  try {
    const results = await chrome.scripting.executeScript({
      target: { tabId, allFrames: true },
      world: "MAIN",
      func: () => {
        // Check for invitation limit
        const bodyText = document.body.textContent.toLowerCase();
        if (bodyText.includes("invitation limit") || bodyText.includes("can't send more") || bodyText.includes("cannot send")) {
          const dismiss = document.querySelector('button[aria-label="Dismiss"], button[aria-label="Got it"]');
          if (dismiss) dismiss.click();
          return "limit";
        }

        // Search entire document for send button
        const selectors = [
          'button[aria-label="Send without a note"]',
          'button[aria-label="Send now"]',
          'button[aria-label="Send invitation"]',
          'button[aria-label="Send"]',
        ];

        for (const sel of selectors) {
          const btn = document.querySelector(sel);
          if (btn && !btn.disabled && btn.offsetParent !== null) {
            btn.click();
            return "send";
          }
        }

        // Fallback: any visible button with send text
        const buttons = document.querySelectorAll("button");
        for (const btn of buttons) {
          if (!btn.disabled && btn.offsetParent !== null) {
            const btnText = btn.textContent.trim().toLowerCase();
            if ((btnText === "send without a note" || btnText === "send now" || btnText === "send") && !btnText.includes("cancel")) {
              btn.click();
              return "send";
            }
          }
        }

        return "none";
      },
    });
    // With allFrames, check all frame results for a match
    for (const r of results) {
      if (r.result === "send" || r.result === "limit") return r.result;
    }
    return "none";
  } catch (e) {
    return "none";
  }
}

// Auto-reset weekly count every 7 days
chrome.alarms.create("weeklyReset", { periodInMinutes: 60 });

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === "weeklyReset") {
    chrome.storage.local.get(["weeklyResetDate"], (data) => {
      const now = new Date();
      const resetDate = data.weeklyResetDate
        ? new Date(data.weeklyResetDate)
        : null;
      if (!resetDate || now - resetDate > 7 * 24 * 60 * 60 * 1000) {
        chrome.storage.local.set({
          weeklyCount: 0,
          weeklyResetDate: now.toISOString(),
        });
      }
    });
  }
});
