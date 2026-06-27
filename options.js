document.addEventListener('DOMContentLoaded', () => {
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
      
      const loadSchedule = (type, data) => {
        if (!data) return;
        let arr = Array.isArray(data) ? data : (data.start && data.end ? [data] : []);
        arr.forEach(session => {
          if (session.start || session.end) {
            addSessionToUI(type, session.start, session.end);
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
          }
        });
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

    if (typeof chrome !== 'undefined' && chrome.storage) {
      chrome.storage.sync.set({ 
        scheduleWeekday, 
        scheduleWeekend, 
        scheduleHoliday, 
        features 
      }, () => {
        showStatus('Settings saved successfully!');
        chrome.runtime.sendMessage({ action: 'scheduleUpdated' });
      });
    } else {
      console.log('Saved:', { scheduleWeekday, scheduleWeekend, scheduleHoliday, features });
      showStatus('Settings saved (mocked context)!');
    }
  });
});
