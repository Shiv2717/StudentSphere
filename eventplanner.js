const calendar = document.getElementById("calendar");
const monthSelect = document.getElementById("monthSelect");
const yearSelect = document.getElementById("yearSelect");

let eventKey;
let cloudEvents;
function redraw() {
  renderCalendar(+monthSelect.value,+yearSelect.value);
  renderUpcomingEvents();
}
async function changeEvent(id, values) {
  try {
    if (cloudEvents) {
      if (!id) await cloudEvents.add(values);
      else if (values) await cloudEvents.doc(id).update(values);
      else await cloudEvents.doc(id).delete();
    } else {
      if (!id) events.push({...values,id:crypto.randomUUID()});
      else if (values) Object.assign(events.find(event => event.id === id),values);
      else events = events.filter(event => event.id !== id);
      localStorage.setItem(eventKey, JSON.stringify(events));
      redraw();
    }
  } catch (error) { document.getElementById('calendar-status').textContent = error.message; }
}
let events = [];
let current = new Date();
let selectedTag = "all"; 

function init() {
  for (let m = 0; m < 12; m++) {
    const opt = document.createElement("option");
    opt.value = m;
    opt.textContent = new Date(0, m).toLocaleString("default", { month: "long" });
    monthSelect.appendChild(opt);
  }

  const currentYear = current.getFullYear();
  for (let y = currentYear - 5; y <= currentYear + 5; y++) {
    const opt = document.createElement("option");
    opt.value = y;
    opt.textContent = y;
    yearSelect.appendChild(opt);
  }
  const currentMonth = current.getMonth();
  const currentYearValue = current.getFullYear();
  monthSelect.value = currentMonth;
  yearSelect.value = currentYearValue;
  monthSelect.onchange = () => renderCalendar(+monthSelect.value, +yearSelect.value);
  yearSelect.onchange = () => renderCalendar(+monthSelect.value, +yearSelect.value);

  renderCalendar(currentMonth, currentYearValue);
  startReminderChecker();
}

function renderCalendar(month, year) {
  calendar.innerHTML = "";

  ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].forEach(day => {
    const d = document.createElement("div");
    d.className = "day-name";
    d.textContent = day;
    calendar.appendChild(d);
  });

  const firstDay = new Date(year, month, 1).getDay();
  const totalDays = new Date(year, month + 1, 0).getDate();

  for (let i = 0; i < firstDay; i++) {
    calendar.appendChild(document.createElement("div"));
  }

  for (let day = 1; day <= totalDays; day++) {
    const cell = document.createElement("div");
    cell.className = "cell";

    const dateStr = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    const todayEvents = events.filter(e => e.date === dateStr && (selectedTag === "all" || e.tags.includes(selectedTag)));

    const date = new Date(year, month, day);
    const strong = document.createElement("button");
    strong.type = "button";
    strong.className = "day-add";
    strong.setAttribute("aria-label", "Add event on " + date.toLocaleDateString(undefined,{dateStyle:"full"}));
    if (date.toDateString() === new Date().toDateString()) strong.setAttribute("aria-current","date");
    strong.textContent = day;
    cell.appendChild(strong);

    todayEvents.forEach(ev => {
      const evDiv = document.createElement("div");
      evDiv.className = "event";

      const titleSpan = document.createElement("span");
      titleSpan.textContent = `${ev.title} - ${ev.description || ""}`;
      evDiv.appendChild(titleSpan);

      const deleteBtn = document.createElement("button");
      deleteBtn.type = "button";
      deleteBtn.setAttribute("aria-label","Delete " + ev.title);
      deleteBtn.textContent = "×";
      deleteBtn.className = "delete-icon";
      deleteBtn.title = "Delete";

      deleteBtn.onclick = (e) => {
        e.stopPropagation();
        if (confirm(`Delete event "${ev.title}"?`)) {
          changeEvent(ev.id,null);
        }
      };

      evDiv.appendChild(deleteBtn);
      cell.appendChild(evDiv);
    });

    cell.addEventListener("click", () => {
      const title = prompt(`Add title for ${dateStr}:`);
      if (!title) return;
      const description = prompt("Add description (optional):");
      const tags = (prompt("Add tags (comma-separated, e.g., tech,cultural):") || "").split(",").map(tag => tag.trim());

      changeEvent(null,{date:dateStr,title,description:description || '',tags});
    });

    calendar.appendChild(cell);
  }
}

function changeMonth(offset) {
  let m = +monthSelect.value + offset;
  let y = +yearSelect.value;

  if (m < 0) {
    m = 11;
    y--;
  } else if (m > 11) {
    m = 0;
    y++;
  }

  monthSelect.value = m;
  yearSelect.value = y;
  renderCalendar(m, y);
}

function renderUpcomingEvents() {
  const upcomingList = document.getElementById("upcomingEventsList");

  const today = new Date();
  today.setHours(0,0,0,0);
  const upcoming = events
    .filter(e => (selectedTag === "all" || e.tags.includes(selectedTag)) && new Date(e.date + 'T00:00:00') >= today)
    .sort((a, b) => new Date(a.date) - new Date(b.date))
    .slice(0, 5);

  upcomingList.innerHTML = "";

  if (upcoming.length === 0) {
    upcomingList.innerHTML = "<li>No upcoming events</li>";
    return;
  }

  upcoming.forEach(e => {
    const li = document.createElement("li");
    for (const [tag, text] of [['strong',e.title],['span',e.date],['small',e.description || 'No description'],['small',e.tags.join(', ')]]) {
      const field = document.createElement(tag);
      field.textContent = text;
      li.append(field);
    }
    for (const label of ['Edit','Delete']) {
      const button = document.createElement('button');
      button.className = label.toLowerCase() + '-btn';
      button.textContent = label;
      li.append(button);
    }

    li.querySelector(".edit-btn").onclick = () => {
      const newTitle = prompt("Edit title:", e.title);
      if (!newTitle) return;
      const newDescription = prompt("Edit description:", e.description || "");
      const newTags = (prompt("Edit tags (comma-separated):", e.tags.join(",")) ?? e.tags.join(",")).split(",").map(tag => tag.trim());
      changeEvent(e.id,{title:newTitle,description:newDescription || '',tags:newTags});
    };

    li.querySelector(".delete-btn").onclick = () => {
      if (confirm(`Delete event "${e.title}"?`)) {
        changeEvent(e.id,null);
      }
    };

    upcomingList.appendChild(li);
  });
}

function startReminderChecker() {
  setInterval(() => {
    const now = new Date();
    events.forEach(e => {
      const eventTime = new Date(e.date);
      const oneHourBefore = new Date(eventTime.getTime() - 60 * 60 * 1000);
      const oneDayBefore = new Date(eventTime.getTime() - 24 * 60 * 60 * 1000);

      if (
        Math.abs(now - oneHourBefore) < 60000 ||
        Math.abs(now - oneDayBefore) < 60000
      ) {
        showNotification(`Reminder: "${e.title}" is coming up on ${e.date}`);
      }
    });
  }, 60000); 
}

function showNotification(message) {
  const notif = document.createElement("div");
  notif.className = "toast";
  notif.textContent = message;
  document.body.appendChild(notif);

  setTimeout(() => notif.remove(), 4000);
}

(function applySavedTheme() {
  const savedTheme = localStorage.getItem("theme") || "dark";
  if (savedTheme === "light") {
    document.body.classList.add("light-theme");
  }
})();

function filterByTag(tag) {
  selectedTag = tag;
  document.querySelectorAll(".tag-filters [data-tag]").forEach(button => {
    button.setAttribute("aria-pressed", String(button.dataset.tag === tag));
  });
  renderCalendar(+monthSelect.value, +yearSelect.value);
  renderUpcomingEvents();
}

accountAuth.onAuthStateChanged(async user => {
  const key = user && !user.isAnonymous ? 'events:' + user.uid : 'events';
  if (eventKey && key !== eventKey) { location.reload(); return; }
  eventKey = key;
  const status = document.getElementById('calendar-status');
  if (key === 'events') {
    events = JSON.parse(localStorage.getItem(key) || '[]').map(e => ({...e,id:e.id || crypto.randomUUID()}));
    status.textContent = 'Guest calendar · saved on this device';
    init();
    renderUpcomingEvents();
    return;
  }
  const student = studentRecord(user.uid);
  cloudEvents = student.collection('events');
  status.textContent = 'Account calendar';
  init();
  cloudEvents.onSnapshot(snapshot => {
    events = snapshot.docs.map(doc => ({...doc.data(),id:doc.id}));
    redraw();
  }, error => {status.textContent = error.message;});
  try { await importDeviceEvents(student); }
  catch (error) { status.textContent = 'Device calendar import pending. ' + error.message; }
});
