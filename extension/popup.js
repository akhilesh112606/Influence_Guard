// popup.js - Settings and statistics for InfluenceGuard

// Default settings
const DEFAULT_SETTINGS = {
  enableProtection: true
};

// Load settings from storage
function loadSettings() {
  chrome.storage.sync.get(DEFAULT_SETTINGS, (settings) => {
    document.getElementById('enableProtection').checked = settings.enableProtection;
    updateStatus(settings.enableProtection);
  });
}

// Save settings to storage
function saveSettings() {
  const settings = {
    enableProtection: document.getElementById('enableProtection').checked
  };
  
  chrome.storage.sync.set(settings, () => {
    console.log('Settings saved:', settings);
    
    // Notify content script about settings change
    chrome.tabs.query({active: true, currentWindow: true}, (tabs) => {
      if (tabs[0]) {
        chrome.tabs.sendMessage(tabs[0].id, {
          action: 'updateSettings',
          settings: settings
        }).catch(() => {
          // Ignore errors if content script is not loaded
        });
      }
    });
  });
}

// Update status indicator
function updateStatus(isActive) {
  const statusIndicator = document.getElementById('statusIndicator');
  const statusText = document.getElementById('statusText');
  
  if (isActive) {
    statusIndicator.classList.remove('inactive');
    statusIndicator.classList.add('active');
    statusText.textContent = 'Protection Active';
  } else {
    statusIndicator.classList.remove('active');
    statusIndicator.classList.add('inactive');
    statusText.textContent = 'Protection Disabled';
  }
}

// Load statistics
function loadStatistics() {
  chrome.storage.local.get(['analysisCount', 'riskCount'], (data) => {
    document.getElementById('analysisCount').textContent = data.analysisCount || 0;
    document.getElementById('riskCount').textContent = data.riskCount || 0;
  });
}

// Clear statistics
function clearStatistics() {
  chrome.storage.local.set({
    analysisCount: 0,
    riskCount: 0
  }, () => {
    loadStatistics();
    showNotification('Statistics cleared!');
  });
}

// Show temporary notification
function showNotification(message) {
  const footer = document.querySelector('.footer');
  const notification = document.createElement('div');
  notification.textContent = message;
  notification.style.cssText = `
    position: absolute;
    bottom: 60px;
    left: 50%;
    transform: translateX(-50%);
    background: #28a745;
    color: white;
    padding: 8px 16px;
    border-radius: 6px;
    font-size: 12px;
    font-weight: 600;
    box-shadow: 0 4px 12px rgba(0,0,0,0.2);
    animation: slideUp 0.3s ease;
  `;
  
  document.body.appendChild(notification);
  
  setTimeout(() => {
    notification.style.opacity = '0';
    notification.style.transition = 'opacity 0.3s';
    setTimeout(() => notification.remove(), 300);
  }, 2000);
}

// Event listeners
document.addEventListener('DOMContentLoaded', () => {
  // Load initial settings and statistics
  loadSettings();
  loadStatistics();
  
  // Add change listeners to all settings
  document.getElementById('enableProtection').addEventListener('change', (e) => {
    updateStatus(e.target.checked);
    saveSettings();
  });
  
  // Clear statistics button
  document.getElementById('clearDataBtn').addEventListener('click', () => {
    if (confirm('Are you sure you want to clear all statistics?')) {
      clearStatistics();
    }
  });
});

// Refresh statistics every 2 seconds when popup is open
setInterval(loadStatistics, 2000);
