// background.js — API calls and messaging
const LOCAL_API = "http://127.0.0.1:8000/analyze";

chrome.runtime.onInstalled.addListener(() => {
  console.log('InfluenceGuard extension installed');
});

// Handle API calls from content script
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'analyzeText') {
    console.log('InfluenceGuard Background: Analyzing text:', request.text);
    
    // Make API call
    fetch(LOCAL_API, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ 
        text: request.text, 
        source: request.source || "youtube" 
      })
    })
    .then(response => {
      console.log('InfluenceGuard Background: Response status:', response.status);
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }
      return response.json();
    })
    .then(data => {
      console.log('InfluenceGuard Background: Response data:', data);
      sendResponse({ success: true, data: data });
    })
    .catch(error => {
      console.error('InfluenceGuard Background: API call failed:', error);
      sendResponse({ success: false, error: error.message });
    });
    
    // Return true to indicate we'll send a response asynchronously
    return true;
  }
});
