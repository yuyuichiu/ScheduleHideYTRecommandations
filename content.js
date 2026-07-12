const STYLE_ID = 'yt-focus-blocker-style';
let autoplayInterval = null;

function disableAutoplay() {
  const toggleBtn = document.querySelector('.ytp-autonav-toggle-button[aria-checked="true"]');
  if (toggleBtn) {
    toggleBtn.click();
  }
}

function applyBlockState(isBlocked, features = {}) {
  let styleEl = document.getElementById(STYLE_ID);
  
  if (isBlocked) {
    let cssRules = [];
    
    if (features.f_hideHomePage) {
      cssRules.push(`ytd-browse[page-subtype="home"], ytm-browse { display: none !important; }`);
    }
    if (features.f_hideShorts) {
      cssRules.push(`
        ytd-rich-shelf-renderer[is-shorts], 
        ytd-mini-guide-entry-renderer[aria-label="Shorts"], 
        ytd-guide-entry-renderer:has(a[title="Shorts"]), 
        a[title="Shorts"], 
        ytd-reel-shelf-renderer,
        ytm-reel-shelf-renderer { 
          display: none !important; 
        }
      `);
    }
    if (features.f_hideComments) {
      cssRules.push(`ytd-comments, ytm-comments-entry-point-header-renderer { display: none !important; }`);
    }
    if (features.f_hideRecommendedVideos) {
      cssRules.push(`
        ytd-watch-next-secondary-results-renderer, 
        #related, 
        .ytp-pause-overlay-container, 
        ytm-item-section-renderer[section-identifier="related-items"] { 
          display: none !important; 
        }
      `);
    }
    if (features.f_hideThumbnails) {
      cssRules.push(`ytd-thumbnail, ytm-thumbnail { display: none !important; }`);
    }
    if (features.f_blurThumbnails) {
      cssRules.push(`ytd-thumbnail, ytm-thumbnail { filter: blur(10px) !important; }`);
    }
    if (features.f_hideSubscriptions) {
      cssRules.push(`
        ytd-guide-entry-renderer:has(a[title="Subscriptions"]), 
        ytd-mini-guide-entry-renderer[aria-label="Subscriptions"], 
        ytd-browse[page-subtype="subscriptions"] { 
          display: none !important; 
        }
      `);
    }
    if (features.f_hideExplore) {
      cssRules.push(`
        ytd-guide-entry-renderer:has(a[title="Explore"]),
        ytd-guide-entry-renderer:has(a[href^="/feed/explore"]),
        ytd-guide-entry-renderer:has(a[href^="/feed/trending"]) { 
          display: none !important; 
        }
      `);
    }
    if (features.f_hideTopBar) {
      cssRules.push(`ytd-masthead, #masthead-container, ytm-header-bar { display: none !important; }`);
    }
    if (features.f_disableEndCards) {
      cssRules.push(`.ytp-ce-element, .ytp-endscreen-content, .ytp-iv-video-content, .ytp-fullscreen-grid-main-content, .ytp-modern-videowall-still { display: none !important; }`);
    }
    if (features.f_blackAndWhite) {
      cssRules.push(`html { filter: grayscale(100%) !important; }`);
    }

    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = STYLE_ID;
      (document.head || document.documentElement).appendChild(styleEl);
    }
    styleEl.textContent = cssRules.join('\n');
    
    // Autoplay disabling logic
    if (features.f_disableAutoplay) {
      disableAutoplay();
      // Setup interval to continuously turn it off if it appears later
      if (!autoplayInterval) {
        autoplayInterval = setInterval(() => {
          disableAutoplay();
        }, 1000);
      }
    } else {
      if (autoplayInterval) {
        clearInterval(autoplayInterval);
        autoplayInterval = null;
      }
    }
    
  } else {
    if (styleEl) {
      styleEl.remove();
    }
    if (autoplayInterval) {
      clearInterval(autoplayInterval);
      autoplayInterval = null;
    }
  }
}

async function updateState() {
  try {
    const [localResult, syncResult] = await Promise.all([
      chrome.storage.local.get(['isBlocked']),
      chrome.storage.sync.get(['features'])
    ]);
    applyBlockState(!!localResult.isBlocked, syncResult.features || {});
  } catch (err) {
    console.error('Failed to read storage', err);
  }
}

// 1. Initial check when content script runs
updateState();

// 2. Listen for state changes dispatched from the background script or options page
chrome.storage.onChanged.addListener((changes, namespace) => {
  if (changes.isBlocked || changes.features) {
    updateState();
  }
});

// 3. Re-apply on YouTube SPA navigations to ensure styles persist
window.addEventListener('yt-navigate-finish', () => {
  updateState();
});
window.addEventListener('spfdone', () => { // For older YouTube SPA
  updateState();
});

