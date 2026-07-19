document.addEventListener('DOMContentLoaded', () => {
  const unlockOverlay = document.getElementById('unlock-overlay');
  const randomTextDisplay = document.getElementById('random-text-display');
  const unlockInput = document.getElementById('unlock-input');
  const unlockProgress = document.getElementById('unlock-progress');
  const unlockStatus = document.getElementById('unlock-status');
  const unlockCancelBtn = document.getElementById('unlock-cancel-btn');

  let hasExistingSettings = false;
  let originalSettings = {
    scheduleWeekday: [],
    scheduleWeekend: [],
    scheduleHoliday: [],
    features: {}
  };
  let targetString = '';
  let unlockSuccessCallback = null;

  function renderTargetString(typed) {
    randomTextDisplay.innerHTML = '';
    let remaining = '';
    for (let i = 0; i < targetString.length; i++) {
      if (i < typed.length) {
        const span = document.createElement('span');
        span.className = typed[i] === targetString[i] ? 'matched' : 'error';
        span.textContent = targetString[i];
        randomTextDisplay.appendChild(span);
      } else {
        remaining += targetString[i];
      }
    }
    if (remaining) {
      randomTextDisplay.appendChild(document.createTextNode(remaining));
    }
  }

  unlockInput.addEventListener('paste', (e) => {
    e.preventDefault(); // Prevent pasting to ensure typing
  });

  unlockInput.addEventListener('input', (e) => {
    if (!targetString) return;
    
    const typed = e.target.value;
    renderTargetString(typed);
    
    let correctCount = 0;
    let hasError = false;
    for (let i = 0; i < typed.length; i++) {
      if (typed[i] === targetString[i]) {
        correctCount++;
      } else {
        hasError = true;
        break; // Stop counting consecutive correct characters once there's an error
      }
    }
    
    if (hasError) {
      unlockStatus.textContent = 'Typo detected. Please fix it.';
      unlockStatus.style.color = 'var(--error)';
    } else {
      unlockStatus.textContent = '';
    }

    const progress = Math.min((correctCount / targetString.length) * 100, 100);
    unlockProgress.style.width = `${progress}%`;

    if (correctCount === targetString.length && !hasError) {
      targetString = '';
      unlockOverlay.classList.add('hidden');
      unlockInput.blur(); // Remove focus
      if (unlockSuccessCallback) {
        unlockSuccessCallback();
        unlockSuccessCallback = null;
      }
    }
  });

  function showUnlockOverlay(onSuccess) {
    unlockSuccessCallback = onSuccess;
    
    const charset = 'abcdefghijklmnopqrstuvwxyz';
    targetString = '';
    for (let i = 0; i < 300; i++) {
      targetString += charset.charAt(Math.floor(Math.random() * charset.length));
    }
    
    unlockOverlay.classList.remove('hidden');
    unlockInput.value = '';
    unlockProgress.style.width = '0%';
    unlockStatus.textContent = '';
    renderTargetString('');
    
    setTimeout(() => unlockInput.focus(), 50);
  }

  function cancelUnlock() {
    targetString = '';
    unlockOverlay.classList.add('hidden');
    unlockSuccessCallback = null;
  }

  if (unlockCancelBtn) {
    unlockCancelBtn.addEventListener('click', cancelUnlock);
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !unlockOverlay.classList.contains('hidden')) {
      cancelUnlock();
    }
  });

  const saveBtn = document.getElementById('saveBtn');
  const statusDiv = document.getElementById('status');
  
  const template = document.getElementById('session-template');
  
  const containers = {
    weekday: document.getElementById('weekday-sessions'),
    weekend: document.getElementById('weekend-sessions'),
    holiday: document.getElementById('holiday-sessions')
  };

  const featureIds = [
    'f_hideHomePage', 'f_hideShorts', 'f_hideComments', 'f_hideRecommendedVideos',
    'f_hideThumbnails', 'f_blurThumbnails', 'f_hideSubscriptions', 'f_hideExplore',
    'f_hideTopBar', 'f_disableEndCards', 'f_blackAndWhite', 'f_disableAutoplay'
  ];
  
  const featureCheckboxes = {};
  featureIds.forEach(id => {
    featureCheckboxes[id] = document.getElementById(id);
  });

  // Helper to add a session to the UI
  function addSessionToUI(type, start = '', end = '') {
    const container = containers[type];
    const clone = template.content.cloneNode(true);
    const item = clone.querySelector('.session-item');
    const startInput = item.querySelector('.start-time');
    const endInput = item.querySelector('.end-time');
    const removeBtn = item.querySelector('.remove-btn');
    
    startInput.value = start;
    endInput.value = end;
    
    removeBtn.addEventListener('click', () => {
      item.remove();
      updateEmptyStates(type);
    });
    
    container.appendChild(item);
    updateEmptyStates(type);
  }

  function updateEmptyStates(type) {
    const container = containers[type];
    const items = container.querySelectorAll('.session-item');
    let emptyState = container.querySelector('.empty-state');
    
    if (items.length === 0) {
      if (!emptyState) {
        emptyState = document.createElement('div');
        emptyState.className = 'empty-state';
        emptyState.textContent = 'No sessions scheduled. Add one above.';
        container.appendChild(emptyState);
      }
    } else {
      if (emptyState) {
        emptyState.remove();
      }
    }
  }

  // Bind add buttons
  document.getElementById('add-weekday').addEventListener('click', () => addSessionToUI('weekday'));
  document.getElementById('add-weekend').addEventListener('click', () => addSessionToUI('weekend'));
  document.getElementById('add-holiday').addEventListener('click', () => addSessionToUI('holiday'));

  // Load the currently saved schedule and features
  if (typeof chrome !== 'undefined' && chrome.storage) {
    chrome.storage.sync.get(['scheduleWeekday', 'scheduleWeekend', 'scheduleHoliday', 'features'], (result) => {
      let hasData = false;
      
      const loadSchedule = (type, data) => {
        if (!data) return;
        let arr = Array.isArray(data) ? data : (data.start && data.end ? [data] : []);
        arr.forEach(session => {
          if (session.start || session.end) {
            addSessionToUI(type, session.start, session.end);
            hasData = true;
          }
        });
        updateEmptyStates(type);
      };

      loadSchedule('weekday', result.scheduleWeekday);
      loadSchedule('weekend', result.scheduleWeekend);
      loadSchedule('holiday', result.scheduleHoliday);
      
      // If none loaded, show empty states
      ['weekday', 'weekend', 'holiday'].forEach(type => updateEmptyStates(type));

      if (result.features) {
        featureIds.forEach(id => {
          if (result.features[id] && featureCheckboxes[id]) {
            featureCheckboxes[id].checked = true;
            hasData = true;
          }
        });
      }

      if (hasData) {
        hasExistingSettings = true;
        originalSettings.scheduleWeekday = result.scheduleWeekday || [];
        originalSettings.scheduleWeekend = result.scheduleWeekend || [];
        originalSettings.scheduleHoliday = result.scheduleHoliday || [];
        originalSettings.features = result.features || {};
      }
    });
  } else {
    // For local testing without extension context
    ['weekday', 'weekend', 'holiday'].forEach(type => updateEmptyStates(type));
  }

  function showStatus(message, isError = false) {
    statusDiv.textContent = message;
    statusDiv.className = 'status-message visible ' + (isError ? 'error' : 'success');
    setTimeout(() => {
      statusDiv.classList.remove('visible');
    }, 3000);
  }

  // Get current sessions from UI
  function getSessionsFromUI(type) {
    const container = containers[type];
    const items = container.querySelectorAll('.session-item');
    const sessions = [];
    items.forEach(item => {
      const start = item.querySelector('.start-time').value;
      const end = item.querySelector('.end-time').value;
      if (start || end) {
        sessions.push({ start, end });
      }
    });
    return sessions;
  }

  function validateSchedules(scheduleArray, typeName) {
    if (!scheduleArray || scheduleArray.length === 0) return null;
    
    const parsed = scheduleArray.map(s => {
      if (!s.start || !s.end) return { start: -1, end: -1, originalStr: 'Incomplete time' };
      const [sh, sm] = s.start.split(':').map(Number);
      const [eh, em] = s.end.split(':').map(Number);
      return { 
        start: sh * 60 + sm, 
        end: eh * 60 + em,
        originalStr: `${s.start} - ${s.end}`
      };
    });

    for (let i = 0; i < parsed.length; i++) {
      if (parsed[i].start === -1) {
        return `Incomplete time entry in ${typeName}. Both start and end times are required.`;
      }
      if (parsed[i].start >= parsed[i].end) {
        return `Invalid range in ${typeName} (${parsed[i].originalStr}). Start time must be before end time. For overnight, use two entries (e.g. 22:00-23:59 and 00:00-06:00).`;
      }
    }

    parsed.sort((a, b) => a.start - b.start);

    for (let i = 0; i < parsed.length - 1; i++) {
      if (parsed[i].end > parsed[i+1].start) {
        return `Conflicting schedules in ${typeName}: ${parsed[i].originalStr} and ${parsed[i+1].originalStr} overlap.`;
      }
    }
    
    return null;
  }

  function calculateBlockedMinutes(schedule) {
    const mins = new Array(1440).fill(false);
    if (!schedule) return mins;
    schedule.forEach(s => {
      if (!s.start || !s.end) return;
      const [sh, sm] = s.start.split(':').map(Number);
      const [eh, em] = s.end.split(':').map(Number);
      const startMin = sh * 60 + sm;
      const endMin = eh * 60 + em;
      for (let i = startMin; i < endMin; i++) {
        mins[i] = true;
      }
    });
    return mins;
  }

  function isTimeReduced(oldSchedule, newSchedule) {
    const oldMins = calculateBlockedMinutes(oldSchedule);
    const newMins = calculateBlockedMinutes(newSchedule);
    
    for (let i = 0; i < 1440; i++) {
      if (oldMins[i] && !newMins[i]) {
        return true;
      }
    }
    return false;
  }

  function requiresUnlock(newWeekday, newWeekend, newHoliday, newFeatures) {
    if (!hasExistingSettings) return false;

    for (const id of featureIds) {
      if (originalSettings.features[id] === true && newFeatures[id] !== true) {
        return true;
      }
    }

    if (isTimeReduced(originalSettings.scheduleWeekday, newWeekday)) return true;
    if (isTimeReduced(originalSettings.scheduleWeekend, newWeekend)) return true;
    if (isTimeReduced(originalSettings.scheduleHoliday, newHoliday)) return true;

    return false;
  }

  saveBtn.addEventListener('click', () => {
    const scheduleWeekday = getSessionsFromUI('weekday');
    const scheduleWeekend = getSessionsFromUI('weekend');
    const scheduleHoliday = getSessionsFromUI('holiday');

    const errorMsg = validateSchedules(scheduleWeekday, 'Weekday') ||
                     validateSchedules(scheduleWeekend, 'Weekend') ||
                     validateSchedules(scheduleHoliday, 'Holiday');

    if (errorMsg) {
      showStatus(errorMsg, true);
      return;
    }

    const features = {};
    featureIds.forEach(id => {
      if (featureCheckboxes[id]) {
        features[id] = featureCheckboxes[id].checked;
      }
    });

    const performSave = () => {
      if (typeof chrome !== 'undefined' && chrome.storage) {
        chrome.storage.sync.set({ 
          scheduleWeekday, 
          scheduleWeekend, 
          scheduleHoliday, 
          features 
        }, () => {
          hasExistingSettings = true;
          originalSettings = {
            scheduleWeekday: JSON.parse(JSON.stringify(scheduleWeekday)),
            scheduleWeekend: JSON.parse(JSON.stringify(scheduleWeekend)),
            scheduleHoliday: JSON.parse(JSON.stringify(scheduleHoliday)),
            features: JSON.parse(JSON.stringify(features))
          };
          showStatus('Settings saved successfully!');
          chrome.runtime.sendMessage({ action: 'scheduleUpdated' });
        });
      } else {
        console.log('Saved:', { scheduleWeekday, scheduleWeekend, scheduleHoliday, features });
        hasExistingSettings = true;
        originalSettings = {
          scheduleWeekday: JSON.parse(JSON.stringify(scheduleWeekday)),
          scheduleWeekend: JSON.parse(JSON.stringify(scheduleWeekend)),
          scheduleHoliday: JSON.parse(JSON.stringify(scheduleHoliday)),
          features: JSON.parse(JSON.stringify(features))
        };
        showStatus('Settings saved (mocked context)!');
      }
    };

    if (requiresUnlock(scheduleWeekday, scheduleWeekend, scheduleHoliday, features)) {
      showUnlockOverlay(performSave);
    } else {
      performSave();
    }
  });

  const exportBtn = document.getElementById('exportBtn');
  const importBtn = document.getElementById('importBtn');
  const importFile = document.getElementById('importFile');

  if (exportBtn) {
    exportBtn.addEventListener('click', () => {
      const scheduleWeekday = getSessionsFromUI('weekday');
      const scheduleWeekend = getSessionsFromUI('weekend');
      const scheduleHoliday = getSessionsFromUI('holiday');
      const features = {};
      featureIds.forEach(id => {
        if (featureCheckboxes[id]) {
          features[id] = featureCheckboxes[id].checked;
        }
      });

      const settings = { scheduleWeekday, scheduleWeekend, scheduleHoliday, features };
      const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(settings, null, 2));
      const downloadAnchorNode = document.createElement('a');
      downloadAnchorNode.setAttribute("href", dataStr);
      downloadAnchorNode.setAttribute("download", "youtube_focus_settings.json");
      document.body.appendChild(downloadAnchorNode);
      downloadAnchorNode.click();
      downloadAnchorNode.remove();
      showStatus('Settings exported to JSON.');
    });
  }

  if (importBtn && importFile) {
    importBtn.addEventListener('click', () => {
      importFile.click();
    });

    importFile.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = (event) => {
        try {
          const settings = JSON.parse(event.target.result);
          
          const newWeekday = settings.scheduleWeekday || [];
          const newWeekend = settings.scheduleWeekend || [];
          const newHoliday = settings.scheduleHoliday || [];
          const newFeatures = settings.features || {};

          const errorMsg = validateSchedules(newWeekday, 'Weekday') ||
                           validateSchedules(newWeekend, 'Weekend') ||
                           validateSchedules(newHoliday, 'Holiday');

          if (errorMsg) {
            showStatus('Import error: ' + errorMsg, true);
            importFile.value = '';
            return;
          }

          const performImportSave = () => {
            ['weekday', 'weekend', 'holiday'].forEach(type => {
              const container = containers[type];
              const items = container.querySelectorAll('.session-item');
              items.forEach(item => item.remove());
            });
            
            const loadSchedule = (type, data) => {
              if (!data) return;
              let arr = Array.isArray(data) ? data : (data.start && data.end ? [data] : []);
              arr.forEach(session => {
                if (session.start || session.end) {
                  addSessionToUI(type, session.start, session.end);
                }
              });
            };

            loadSchedule('weekday', newWeekday);
            loadSchedule('weekend', newWeekend);
            loadSchedule('holiday', newHoliday);
            ['weekday', 'weekend', 'holiday'].forEach(type => updateEmptyStates(type));

            featureIds.forEach(id => {
              if (featureCheckboxes[id]) {
                featureCheckboxes[id].checked = !!newFeatures[id];
              }
            });

            if (typeof chrome !== 'undefined' && chrome.storage) {
              chrome.storage.sync.set({ 
                scheduleWeekday: newWeekday, 
                scheduleWeekend: newWeekend, 
                scheduleHoliday: newHoliday, 
                features: newFeatures 
              }, () => {
                hasExistingSettings = true;
                originalSettings = {
                  scheduleWeekday: JSON.parse(JSON.stringify(newWeekday)),
                  scheduleWeekend: JSON.parse(JSON.stringify(newWeekend)),
                  scheduleHoliday: JSON.parse(JSON.stringify(newHoliday)),
                  features: JSON.parse(JSON.stringify(newFeatures))
                };
                showStatus('Settings imported and saved successfully!');
                chrome.runtime.sendMessage({ action: 'scheduleUpdated' });
              });
            } else {
              hasExistingSettings = true;
              originalSettings = {
                scheduleWeekday: JSON.parse(JSON.stringify(newWeekday)),
                scheduleWeekend: JSON.parse(JSON.stringify(newWeekend)),
                scheduleHoliday: JSON.parse(JSON.stringify(newHoliday)),
                features: JSON.parse(JSON.stringify(newFeatures))
              };
              showStatus('Settings imported and saved (mocked context)!');
            }
          };

          if (requiresUnlock(newWeekday, newWeekend, newHoliday, newFeatures)) {
            showUnlockOverlay(performImportSave);
          } else {
            performImportSave();
          }

        } catch (err) {
          showStatus('Error parsing JSON file.', true);
        }
        importFile.value = '';
      };
      reader.readAsText(file);
    });
  }
});
