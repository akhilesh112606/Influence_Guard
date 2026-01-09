// content_script.js (updated for always-show overlay on the left)

// Config
const LOCAL_API = "http://127.0.0.1:8000/analyze";
const ALERT_COOLDOWN_MS = 6000; // minimum time between visible alerts
const OVERLAY_ID = "influenceguard-overlay";

// internal state
let lastSentText = "";
let lastAlertTime = 0;
let videoRiskStatus = {
  level: "Safe", // "Safe", "Risky", "Misleading"
  sentence: "", // The sentence that triggered the risk
  persistent: false // Whether to keep showing this status
};

// Settings (loaded from chrome.storage)
let settings = {
  enableProtection: true
};

// Statistics
let stats = {
  analysisCount: 0,
  riskCount: 0
};

// Load settings from storage
function loadSettings() {
  if (typeof chrome !== 'undefined' && chrome.storage) {
    chrome.storage.sync.get({
      enableProtection: true
    }, (loadedSettings) => {
      settings = loadedSettings;
      console.log('InfluenceGuard: Settings loaded:', settings);
    });
    
    // Load statistics
    chrome.storage.local.get(['analysisCount', 'riskCount'], (data) => {
      stats.analysisCount = data.analysisCount || 0;
      stats.riskCount = data.riskCount || 0;
    });
  }
}

// Save statistics
function saveStatistics() {
  if (typeof chrome !== 'undefined' && chrome.storage) {
    chrome.storage.local.set({
      analysisCount: stats.analysisCount,
      riskCount: stats.riskCount
    });
  }
}

// Listen for settings updates from popup
if (typeof chrome !== 'undefined' && chrome.runtime) {
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.action === 'updateSettings') {
      settings = message.settings;
      console.log('InfluenceGuard: Settings updated:', settings);
    }
  });
}

// create (or ensure) overlay element
function makeOverlay() {
  if (document.getElementById(OVERLAY_ID)) return;
  const ov = document.createElement("div");
  ov.id = OVERLAY_ID;
  Object.assign(ov.style, {
    position: "fixed",
    left: "20px",   // overlay on left
    bottom: "20px",
    zIndex: 2147483647,
    minWidth: "180px",
    maxWidth: "300px",
    minHeight: "60px",
    display: "flex",
    flexDirection: "column",
    alignItems: "flex-start",
    justifyContent: "center",
    gap: "8px",
    padding: "12px 16px",
    borderRadius: "12px",
    boxShadow: "0 8px 24px rgba(0,0,0,0.35)",
    backgroundColor: "rgba(255,255,255,0.95)",
    color: "#111",
    fontFamily: "Arial, sans-serif",
    fontSize: "12px",
    fontWeight: "700",
    letterSpacing: "0.3px",
    transition: "all 0.3s ease",
    opacity: "0",
    pointerEvents: "none",
    border: "2px solid transparent",
    wordWrap: "break-word"
  });

  // Status line with badge and label
  const statusLine = document.createElement("div");
  Object.assign(statusLine.style, {
    display: "flex",
    alignItems: "center",
    gap: "10px",
    width: "100%"
  });

  // small badge
  const badge = document.createElement("div");
  Object.assign(badge.style, {
    width: "10px",
    height: "10px",
    borderRadius: "50%",
    backgroundColor: "#d9534f",
    boxShadow: "0 0 6px rgba(217,83,79,0.6)",
    flexShrink: "0"
  });
  badge.id = `${OVERLAY_ID}-badge`;

  const label = document.createElement("div");
  label.id = `${OVERLAY_ID}-label`;
  label.textContent = ""; // filled by showOverlay
  Object.assign(label.style, {
    fontSize: "14px",
    fontWeight: "700"
  });

  statusLine.appendChild(badge);
  statusLine.appendChild(label);

  // Sentence display (initially hidden)
  const sentence = document.createElement("div");
  sentence.id = `${OVERLAY_ID}-sentence`;
  Object.assign(sentence.style, {
    fontSize: "11px",
    fontWeight: "400",
    color: "#555",
    fontStyle: "italic",
    marginTop: "4px",
    lineHeight: "1.3",
    display: "none"
  });

  ov.appendChild(statusLine);
  ov.appendChild(sentence);
  document.body.appendChild(ov);
}

// show overlay with a short label and optional sentence
function showOverlay(labelText = "Safe", misleadingSentence = "", isPersistent = false) {
  makeOverlay();
  const ov = document.getElementById(OVERLAY_ID);
  const label = document.getElementById(`${OVERLAY_ID}-label`);
  const badge = document.getElementById(`${OVERLAY_ID}-badge`);
  const sentence = document.getElementById(`${OVERLAY_ID}-sentence`);
  if (!ov || !label || !badge || !sentence) return;

  // If we have a persistent risky/misleading status, don't show safe overlays
  if (videoRiskStatus.persistent && videoRiskStatus.level !== "Safe" && labelText.includes("SAFE")) {
    return;
  }

  const now = Date.now();
  if (!isPersistent && now - lastAlertTime < ALERT_COOLDOWN_MS) {
    return; // cooldown active
  }
  if (!isPersistent) {
    lastAlertTime = now;
  }

  label.textContent = labelText;
  
  // Show/hide sentence based on whether we have misleading content
  if (misleadingSentence && misleadingSentence.trim()) {
    sentence.textContent = `"${misleadingSentence.trim()}"`;
    sentence.style.display = "block";
  } else {
    sentence.style.display = "none";
  }
  
  // Set colors based on risk level
  if (labelText.includes("MISLEADING")) {
    ov.style.backgroundColor = "rgba(220, 53, 69, 0.95)"; // Red background
    ov.style.color = "white";
    badge.style.backgroundColor = "#ffffff";
    badge.style.boxShadow = "0 0 8px rgba(255,255,255,0.8)";
    ov.style.border = "2px solid #dc3545";
    sentence.style.color = "#ffcccc";
  } else if (labelText.includes("RISKY")) {
    ov.style.backgroundColor = "rgba(255, 193, 7, 0.95)"; // Yellow background
    ov.style.color = "#212529";
    badge.style.backgroundColor = "#dc3545";
    badge.style.boxShadow = "0 0 6px rgba(220, 53, 69, 0.6)";
    ov.style.border = "2px solid #ffc107";
    sentence.style.color = "#996633";
  } else {
    ov.style.backgroundColor = "rgba(40, 167, 69, 0.95)"; // Green background
    ov.style.color = "white";
    badge.style.backgroundColor = "#ffffff";
    ov.style.boxShadow = "0 0 6px rgba(255,255,255,0.6)";
    ov.style.border = "2px solid #28a745";
    sentence.style.color = "#ccffcc";
  }
  
  ov.style.opacity = "1";

  // For persistent overlays (risky/misleading), don't auto-hide
  if (!isPersistent) {
    setTimeout(() => {
      // Only hide if we're not in persistent mode or if this is still the current status
      if (!videoRiskStatus.persistent || videoRiskStatus.level === "Safe") {
        ov.style.opacity = "0";
      }
    }, 4000); // Show for 4 seconds
  }
}

// call backend to classify text via background script
async function callAnalyze(text, source = "youtube") {
  console.log("InfluenceGuard: Calling backend via background script with text:", text);
  
  return new Promise((resolve) => {
    try {
      if (!chrome?.runtime?.sendMessage) {
        console.error("InfluenceGuard: Chrome runtime not available");
        resolve(null);
        return;
      }

      chrome.runtime.sendMessage({
        action: 'analyzeText',
        text: text,
        source: source
      }, (response) => {
        try {
          if (chrome.runtime.lastError) {
            console.error("InfluenceGuard: Runtime error:", chrome.runtime.lastError.message);
            resolve(null);
            return;
          }
          
          if (response && response.success) {
            console.log("InfluenceGuard: Background response success:", response.data);
            console.log("InfluenceGuard: Response data type:", typeof response.data);
            console.log("InfluenceGuard: Response data success:", response.data?.success);
            resolve(response.data);
          } else {
            console.error("InfluenceGuard: Background response error:", response?.error || "Unknown error");
            console.error("InfluenceGuard: Full response:", response);
            resolve(null);
          }
        } catch (callbackError) {
          console.error("InfluenceGuard: Error in message callback:", callbackError);
          resolve(null);
        }
      });
    } catch (sendError) {
      console.error("InfluenceGuard: Error sending message:", sendError);
      resolve(null);
    }
  });
}

// extract captions from YouTube
function getYoutubeCaptions() {
  // Try multiple selectors for captions
  const selectors = [
    '.ytp-caption-segment',
    '.captions-text',
    '.ytp-caption-window-container',
    '.caption-window',
    '[role="status"]',
    '.ytp-caption-window-rollup',
    '.ytp-caption-window-bottom'
  ];
  
  // First try getting individual caption segments
  const segs = document.querySelectorAll('.ytp-caption-segment');
  if (segs && segs.length) {
    let t = "";
    segs.forEach(s => { t += " " + (s.innerText || s.textContent || ""); });
    return t.trim();
  }
  
  // Try other selectors
  for (const selector of selectors.slice(1)) {
    const element = document.querySelector(selector);
    if (element && element.innerText && element.innerText.trim()) {
      return element.innerText.trim();
    }
  }
  
  return "";
}

// observe captions and send to backend
function attachCaptionObserver() {
  const target = document.querySelector('.ytp-caption-window-container') || document.querySelector('#movie_player') || document.body;
  if (!target) return;

  const mo = new MutationObserver(async () => {
    try {
      // Check if protection is enabled
      if (!settings.enableProtection) {
        return;
      }

      const text = getYoutubeCaptions();
      if (!text || text === lastSentText) return;
      lastSentText = text;

      console.log("InfluenceGuard: Analyzing text:", text);

      const res = await callAnalyze(text, "youtube");
      
      // Update statistics
      stats.analysisCount++;
      saveStatistics();
      
      console.log("InfluenceGuard: Backend response:", res);
      console.log("InfluenceGuard: Response type:", typeof res);
      console.log("InfluenceGuard: Response success:", res?.success);
      console.log("InfluenceGuard: Response results:", res?.results);

      // determine overlay label and handle persistence
      let labelText = "Safe"; // default
      let misleadingSentence = "";
      let shouldBePersistent = false;
      
      if (res && res.success && res.results && res.results.length > 0) {
        // Check each result for the highest risk level
        let maxRiskLevel = "Safe";
        let maxScore = 0;
        let riskySentence = "";
        
        for (const result of res.results) {
          const classification = result.classification || result.combined_classification;
          if (classification) {
            if (classification.label === "Misleading" && classification.score > maxScore) {
              maxRiskLevel = "Misleading";
              maxScore = classification.score;
              riskySentence = result.sentence || "";
            } else if (classification.label === "Risky" && maxRiskLevel !== "Misleading" && classification.score > maxScore) {
              maxRiskLevel = "Risky";
              maxScore = classification.score;
              riskySentence = result.sentence || "";
            }
          }
        }
        
        // Set overlay text based on highest risk level found
        if (maxRiskLevel === "Misleading") {
          labelText = "⚠️ MISLEADING";
          misleadingSentence = riskySentence;
          shouldBePersistent = true; // Always persistent for risky content
          
          // Update statistics
          stats.riskCount++;
          saveStatistics();
          
          // Update video risk status
          if (videoRiskStatus.level !== "Misleading") {
            videoRiskStatus.level = "Misleading";
            videoRiskStatus.sentence = riskySentence;
            videoRiskStatus.persistent = true;
          }
        } else if (maxRiskLevel === "Risky") {
          labelText = "⚡ RISKY";
          misleadingSentence = riskySentence;
          shouldBePersistent = true; // Always persistent for risky content
          
          // Update statistics
          stats.riskCount++;
          saveStatistics();
          
          // Update video risk status (only if not already misleading)
          if (videoRiskStatus.level !== "Misleading") {
            videoRiskStatus.level = "Risky";
            videoRiskStatus.sentence = riskySentence;
            videoRiskStatus.persistent = true;
          }
        } else {
          labelText = "✅ SAFE";
          // Don't reset persistent status for safe content
        }
      }

      // Show the overlay
      if (shouldBePersistent) {
        showOverlay(labelText, misleadingSentence, true);
      } else if (!videoRiskStatus.persistent) {
        // Show safe overlays when no persistent risk
        showOverlay(labelText, "", false);
      }
    } catch (e) {
      // ignore errors
    }
  });

  mo.observe(target, { childList: true, subtree: true, characterData: true });
}

// re-attach observer on SPA navigation
function initCaptionWatcher() {
  attachCaptionObserver();
  let lastUrl = location.href;
  setInterval(() => {
    if (location.href !== lastUrl) {
      lastUrl = location.href;
      // Reset video risk status on navigation
      videoRiskStatus = {
        level: "Safe",
        sentence: "",
        persistent: false
      };
      lastSentText = "";
      
      // Hide overlay on navigation
      const ov = document.getElementById(OVERLAY_ID);
      if (ov) {
        ov.style.opacity = "0";
      }
      setTimeout(() => attachCaptionObserver(), 1000);
    }
  }, 1000);
}

// Function to periodically show persistent overlays
function startPersistentOverlayUpdates() {
  setInterval(() => {
    if (videoRiskStatus.persistent && videoRiskStatus.level !== "Safe") {
      let labelText = "";
      if (videoRiskStatus.level === "Misleading") {
        labelText = "⚠️ MISLEADING";
      } else if (videoRiskStatus.level === "Risky") {
        labelText = "⚡ RISKY";
      }
      
      if (labelText) {
        showOverlay(labelText, videoRiskStatus.sentence, true);
      }
    }
  }, 10000); // Update every 10 seconds to ensure visibility
}

// Add a global identifier for debugging
window.InfluenceGuard = {
  version: "1.1.0",
  active: true,
  lastAnalysis: null,
  videoRiskStatus: () => videoRiskStatus,
  getSettings: () => settings,
  getStats: () => stats
};

console.log("InfluenceGuard: Content script loaded");

// Load settings first, then start
loadSettings();

// start after a short delay to ensure settings are loaded
setTimeout(() => {
  initCaptionWatcher();
  startPersistentOverlayUpdates();
  
  // Test the overlay immediately
  setTimeout(() => {
    console.log("InfluenceGuard: Testing overlay...");
    showOverlay("🔍 SCANNING");
    setTimeout(() => showOverlay("✅ SAFE"), 2000);
  }, 1000);
}, 500);
