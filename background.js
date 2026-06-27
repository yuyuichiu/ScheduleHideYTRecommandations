const ALARM_NAME = 'scheduleCheck';

const HK_HOLIDAYS = [
  // 2026 Public Holidays
  '2026-01-01', '2026-02-17', '2026-02-18', '2026-02-19', '2026-04-03', '2026-04-04', '2026-04-06', '2026-04-07', '2026-05-01', '2026-05-24', '2026-05-25', '2026-06-19', '2026-07-01', '2026-09-26', '2026-10-01', '2026-10-25', '2026-10-26', '2026-12-25', '2026-12-26',
  // 2027 Public Holidays
  '2027-01-01', '2027-02-06', '2027-02-07', '2027-02-08', '2027-03-26', '2027-03-27', '2027-03-29', '2027-04-05', '2027-05-01', '2027-05-13', '2027-06-09', '2027-07-01', '2027-09-16', '2027-10-01', '2027-10-14', '2027-12-25', '2027-12-27'
];

let cachedHolidays = [...HK_HOLIDAYS];

async function fetchHolidays() {
  try {
    const response = await fetch('https://www.1823.gov.hk/common/ical/en.json');
    if (!response.ok) throw new Error('Network response was not ok');
    const data = await response.json();
    if (data && data.vcalendar && data.vcalendar[0] && data.vcalendar[0].vevent) {
      const dates = data.vcalendar[0].vevent.map(e => {
        const d = e.dtstart[0];
        return `${d.substring(0, 4)}-${d.substring(4, 6)}-${d.substring(6, 8)}`;
      });
      cachedHolidays = [...new Set([...HK_HOLIDAYS, ...dates])];
      chrome.storage.local.set({ cachedHolidays });
    }
  } catch (error) {
    console.error('Failed to fetch holidays:', error);
  }
}

chrome.storage.local.get(['cachedHolidays'], (result) => {
  if (result.cachedHolidays && Array.isArray(result.cachedHolidays)) {
    cachedHolidays = result.cachedHolidays;
  }
  fetchHolidays();
});

function isHKHoliday(dateStr) {
  return cachedHolidays.includes(dateStr);
}

// Function to calculate if the current time is within the blocked window
function checkSchedule() {
  chrome.storage.sync.get(['scheduleWeekday', 'scheduleWeekend', 'scheduleHoliday'], (result) => {
    const now = new Date();

    // Format YYYY-MM-DD in local time
    const yyyy = now.getFullYear();
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const dd = String(now.getDate()).padStart(2, '0');
    const dateStr = `${yyyy}-${mm}-${dd}`;

    const dayOfWeek = now.getDay(); // 0 is Sunday, 6 is Saturday

    let currentSchedule = [];

    if (isHKHoliday(dateStr)) {
      currentSchedule = result.scheduleHoliday;
    } else if (dayOfWeek === 0 || dayOfWeek === 6) {
      currentSchedule = result.scheduleWeekend;
    } else {
      currentSchedule = result.scheduleWeekday;
    }

    // Fallback for empty schedules
    if (!currentSchedule) {
      currentSchedule = [];
    }

    // Handle backward compatibility: if it's an object instead of array, wrap it
    if (!Array.isArray(currentSchedule)) {
      if (currentSchedule.start && currentSchedule.end) {
        currentSchedule = [currentSchedule];
      } else {
        currentSchedule = [];
      }
    }

    if (currentSchedule.length === 0) {
      updateBlockState(false);
      return;
    }

    const currentMinutes = now.getHours() * 60 + now.getMinutes();
    let isBlocked = false;

    for (const schedule of currentSchedule) {
      if (!schedule.start || !schedule.end) continue;

      const timeRegex = /^\d{2}:\d{2}$/;
      if (!timeRegex.test(schedule.start) || !timeRegex.test(schedule.end)) continue;

      const [startH, startM] = schedule.start.split(':').map(Number);
      const startMinutes = startH * 60 + startM;

      const [endH, endM] = schedule.end.split(':').map(Number);
      const endMinutes = endH * 60 + endM;

      if (startMinutes < endMinutes) {
        if (currentMinutes >= startMinutes && currentMinutes < endMinutes) {
          isBlocked = true;
          break;
        }
      }
    }

    updateBlockState(isBlocked);
  });
}

function updateBlockState(isBlocked) {
  chrome.storage.local.get(['isBlocked'], (result) => {
    if (result.isBlocked !== isBlocked) {
      // Update state and notify content scripts implicitly via storage.onChanged
      chrome.storage.local.set({ isBlocked });
    }
  });
}

// 1. Setup the alarm on install and startup
chrome.runtime.onInstalled.addListener(() => {
  chrome.alarms.create(ALARM_NAME, { periodInMinutes: 1 });
  // Also fetch holidays daily
  chrome.alarms.create('fetchHolidays', { periodInMinutes: 1440 });
  checkSchedule();
});

chrome.runtime.onStartup.addListener(() => {
  checkSchedule();
  fetchHolidays();
});

// 2. Listen to the alarm to check the schedule every minute
chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === ALARM_NAME) {
    checkSchedule();
  } else if (alarm.name === 'fetchHolidays') {
    fetchHolidays();
  }
});

// 3. Listen for manual updates from the popup to immediately re-evaluate
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'scheduleUpdated') {
    checkSchedule();
    chrome.tabs.query({ url: '*://*.youtube.com/*' }, (tabs) => {
      tabs.forEach(tab => {
        chrome.tabs.reload(tab.id);
      });
    });
    sendResponse({ status: 'ok' });
  }
});

// 4. Open options page when clicking the extension icon
chrome.action.onClicked.addListener(() => {
  chrome.runtime.openOptionsPage();
});
