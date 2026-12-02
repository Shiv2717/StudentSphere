const byId = id => document.getElementById(id);
const page = document.body.dataset.page;
const statusLine = byId('status');
let student;
let account;
let goals = [];
let projects = [];
let calendarEvents = [];
let profile = {};

function element(tag, text, className) {
  const node = document.createElement(tag);
  node.textContent = text;
  if (className) node.className = className;
  return node;
}

function link(label, href, className) {
  const node = element('a', label, className);
  node.href = href;
  return node;
}

function button(label, fn) {
  const node = element('button', label);
  node.type = 'button';
  node.onclick = () => perform(node, fn);
  return node;
}

async function perform(control, task) {
  control.disabled = true;
  statusLine.textContent = 'Saving…';
  try {
    await task();
    statusLine.textContent = 'Saved.';
  } catch (error) {
    statusLine.textContent = 'Could not save. ' + error.message;
  } finally {
    control.disabled = false;
  }
}

function fillList(id, entries, render, empty) {
  const list = byId(id);
  if (list) list.replaceChildren(...(entries.length ? entries.map(render) : [element('p', empty, 'empty')]));
}

function projectRow(project) {
  const row = element('article', '', 'row');
  const details = element('div', '');
  details.append(element('small', project.skill || 'Independent project'), element('h3', project.title), element('p', project.reflection));
  if (/^https?:\/\//i.test(project.url || '')) details.append(link('Open project', project.url));
  row.append(details);
  if (page === 'work') {
    const uses = [project.onProfile && 'Featured on profile',profile.portfolioToken && profile.portfolioSelection?.includes(project.id) && 'In published portfolio',project.onResume && 'Included in résumé'].filter(Boolean);
    details.append(element('small',uses.join(' · ') || 'Private project'));
    const controls = element('div', '', 'project-options');
    for (const [key, label] of [['onProfile','Show on profile'], ['onResume','Include in résumé']]) {
      const field = element('label', '');
      const input = document.createElement('input');
      input.type = 'checkbox';
      input.checked = !!project[key];
      input.onchange = () => perform(input, async () => {
        try { await student.collection('projects').doc(project.id).update({[key]:input.checked}); }
        catch (error) { input.checked = !input.checked; throw error; }
      });
      field.append(input, document.createTextNode(' ' + label));
      controls.append(field);
    }
    const edit = element('button','Edit project');
    edit.type = 'button';
    edit.onclick = () => openProjectEditor(project);
    controls.append(edit);
    if (project.milestones?.length) {
      const timeline = element('ol','','milestone-list');
      for (const step of project.milestones) {
        const entry = element('li','');
        entry.append(element('small',step.date),element('span',step.text));
        timeline.append(entry);
      }
      details.append(element('h4','Milestones'),timeline);
    }
    row.append(controls);
  }
  return row;
}

function openProjectEditor(project) {
  const dialog = byId('edit-project');
  const form = byId('edit-project-form');
  const fields = form.elements;
  const initial = {
    title:project.title, reflection:project.reflection, url:project.url || '',
    summary:project.summary || '', tags:(project.tags || []).join(', ')
  };
  for (const [key,value] of Object.entries(initial)) fields[key].value = value;
  fields.milestone.value = '';
  const status = byId('edit-status');
  status.textContent = '';
  byId('close-editor').onclick = () => dialog.close();
  form.onsubmit = async event => {
    event.preventDefault();
    const save = form.querySelector('[type=submit]');
    save.disabled = true;
    try {
      const changes = {};
      for (const [key,previous] of Object.entries(initial)) {
        const value = fields[key].value.trim();
        if (value !== previous) changes[key] = value;
      }
      if (!fields.title.value.trim() || !fields.reflection.value.trim()) throw Error('Enter a title and reflection.');
      if (changes.url && !/^https?:\/\//i.test(changes.url)) throw Error('Use an HTTP or HTTPS link.');
      if ('tags' in changes) changes.tags = [...new Set(changes.tags.split(',').map(tag => tag.trim().toLowerCase()).filter(Boolean))];
      const text = fields.milestone.value.trim();
      if (text) changes.milestones = firebase.firestore.FieldValue.arrayUnion({
        id:crypto.randomUUID(),date:new Date().toLocaleDateString('en-CA'),text
      });
      if (Object.keys(changes).length) await student.collection('projects').doc(project.id).update(changes);
      dialog.close();
      statusLine.textContent = 'Project updated.';
    } catch (error) { status.textContent = error.message; }
    finally { save.disabled = false; }
  };
  dialog.showModal();
}

function renderActivity() {
  const days = Array.from({length:7}, (_,index) => {
    const date = new Date();
    date.setDate(date.getDate() - 6 + index);
    return {date, key:date.toLocaleDateString('en-CA'),count:0};
  });
  const counts = new Map(days.map(day => [day.key,day]));
  function record(key) { const day = counts.get(key); if (day) day.count++; }
  for (const project of projects) {
    const date = project.createdAt?.toDate?.();
    if (date) record(date.toLocaleDateString('en-CA'));
    for (const milestone of project.milestones || []) record(milestone.date);
  }
  const total = days.reduce((sum,day) => sum + day.count,0);
  byId('activity-total').textContent = total ? total + (total === 1 ? ' update' : ' updates') : 'No updates this week';
  const max = Math.max(1,...days.map(day => day.count));
  byId('activity-chart').replaceChildren(...days.map(day => {
    const label = day.date.toLocaleDateString(undefined,{weekday:'short'});
    const column = element('li','');
    const count = element('span',String(day.count),'activity-value');
    const mark = element('i','','activity-bar');
    mark.style.setProperty('--bar-height',(day.count/max*100)+'%');
    const track = element('span','','activity-track');
    track.append(mark);
    column.append(count,track,element('small',label));
    return column;
  }));
}

function render() {
  window.workspaceSearchItems = [
    ...goals.map(g => ({label:g.target,description:'Goal · ' + g.skill,href:'skill-tracker.html#goals'})),
    ...projects.map(p => ({label:p.title,description:'Project · ' + (p.skill || 'Independent work'),href:'skill-tracker.html#history'}))
  ];
  const active = goals.filter(goal => !goal.completed).sort((a,b) => a.deadline.localeCompare(b.deadline));
  if (page === 'home') {
    renderActivity();
    byId('goal-count').textContent = active.length;
    byId('project-count').textContent = projects.length;
    byId('focus').textContent = active[0]?.target || (projects.length ? projects[0].title : 'Choose your first skill goal');
    byId('focus-detail').textContent = active[0] ? active[0].skill + ' · Due ' + active[0].deadline : (projects.length ? 'Continue your latest project or record a milestone.' : 'Pick a skill and describe what you want to build.');
    byId('next-action').textContent = active.length ? 'Log progress' : projects.length ? 'Open project history' : 'Create a goal';
    byId('next-action').href = active.length ? 'skill-tracker.html#log' : projects.length ? 'skill-tracker.html#history' : 'skill-tracker.html#goal';
    fillList('recent', projects.slice(0,1), projectRow, 'Your latest project will appear here.');
    const today = new Date();
    today.setHours(0,0,0,0);
    const upcoming = calendarEvents
      .filter(event => new Date(event.date + 'T00:00:00') >= today)
      .sort((a,b) => a.date.localeCompare(b.date));
    byId('event').textContent = upcoming.length ? upcoming[0].date + ' · ' + upcoming[0].title : 'No upcoming events.';
  } else if (page === 'work') {
    const select = byId('related-goal');
    const selected = select.value;
    select.replaceChildren(new Option('Independent project', ''), ...active.map(g => new Option(g.skill + ' · ' + g.target,g.id)));
    select.value = active.some(g => g.id === selected) ? selected : '';
    fillList('goals', goals, goal => {
      const row = element('article','','row');
      const detail = element('div','');
      detail.append(element('small',goal.skill),element('h3',goal.target),element('p',(goal.completed ? 'Completed' : 'Due') + ' · ' + goal.deadline));
      row.append(detail);
      const ref = student.collection('goals').doc(goal.id);
      if (!goal.completed) row.append(button('Mark complete', () => ref.update({completed:true})));
      row.append(button('Remove goal', async () => { if (confirm('Remove this goal? Logged projects will be kept.')) await ref.delete(); }));
      return row;
    }, 'Your first goal starts here.');
    fillList('history', projects, projectRow, 'Log a project to start your history.');
  } else if (page === 'profile') {
    renderPortfolioSettings();
    const preview = byId('member-preview');
    preview.hidden = !profile.publicProfile;
    byId('publication-state').textContent = profile.publicProfile ? 'Published' : 'Private';
    byId('unpublish').hidden = !profile.publicProfile;
    preview.href = 'member.html?id=' + encodeURIComponent(account.uid);
    byId('display-name').textContent = profile.name || account.displayName || 'Your profile';
    const avatar = byId('avatar');
    avatar.hidden = !profile.photo;
    if (profile.photo) avatar.src = profile.photo;
    byId('profile-headline').textContent = profile.headline || '';
    byId('bio').textContent = profile.about || '';
    fillList('featured',projects.filter(p => p.onProfile),projectRow,'Choose “Show on profile” on a logged project to feature it here.');
  }
}

function bindForm(id, write) {
  const form = byId(id);
  if (!form) return;
  form.onsubmit = event => {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(form));
    for (const key of Object.keys(values)) values[key] = values[key].trim();
    perform(form.querySelector('[type=submit]'), async () => { await write(values,event.submitter?.value); if (id !== 'profile-form') form.reset(); });
  };
}

bindForm('goal-form', async ({skill,target,deadline}) => {
  if (!skill || !target) throw Error('Enter a skill and a goal.');
  await student.collection('goals').add({skill,target,deadline,completed:false,createdAt:firebase.firestore.FieldValue.serverTimestamp()});
});
bindForm('project-form', async ({title,reflection,url,goalId,onProfile,onResume}) => {
  if (!title || !reflection) throw Error('Enter a project title and reflection.');
  if (url && !/^https?:\/\//i.test(url)) throw Error('Use an http or https project link.');
  const goal = goals.find(g => g.id === goalId);
  await student.collection('projects').add({title,reflection,url,goalId,skill:goal?.skill || '',onProfile:!!onProfile,onResume:!!onResume,createdAt:firebase.firestore.FieldValue.serverTimestamp()});
});
document.querySelectorAll('a[href="#profile-details"]').forEach(anchor => {
  anchor.onclick = () => { byId('profile-editor').open = true; };
});
bindForm('profile-form', async (values,mode) => {
  await saveMember(values,mode);
  byId('profile-editor').open = false;
  byId('display-name').scrollIntoView({block:'center'});
});

let initializedUid;
accountAuth.onAuthStateChanged(user => {
  if (initializedUid && user?.uid !== initializedUid) {
    byId('workspace').hidden = true;
    if (user) location.reload(); else location.replace('login.html');
    return;
  }
  if (!user || user.isAnonymous) {
    byId('guest').hidden = false;
    statusLine.textContent = '';
    return;
  }
  byId('guest').hidden = true;
  initializedUid = user.uid;
  account = user;
  student = studentRecord(user.uid);
  const failed = error => { statusLine.textContent = 'Workspace unavailable. ' + error.message; };
  if (page === 'home') {
    student.collection('events').where('date','>=',calendarDateKey(new Date()))
      .orderBy('date').limit(1).onSnapshot(snapshot => {
      calendarEvents = snapshot.docs.map(doc => doc.data());
      if (!byId('workspace').hidden) render();
    },failed);
    importDeviceEvents(student).catch(failed);
  }
  let ready = new Set();
  function loaded(key) {
    ready.add(key);
    if (ready.size === 3) {
      byId('workspace').hidden = false;
      if (statusLine.textContent === 'Loading your workspace…') statusLine.textContent = '';
      render();
    }
  }
  student.onSnapshot(snapshot => {
    profile = snapshot.data() || {};
    const form = byId('profile-form');
    if (form && !ready.has('profile')) {
      byId('profile-editor').open = !profile.name || location.hash === '#profile-details';
      byId('publish-resume').checked = !!profile.resumePublished;
      for (const field of form.querySelectorAll('[name]')) field.value = profile[field.name] || (field.name === 'email' ? user.email || '' : '');
    }
    loaded('profile');
  }, failed);
  for (const name of ['goals','projects']) {
    student.collection(name).orderBy('createdAt','desc').onSnapshot(snapshot => {
      const items = snapshot.docs.map(doc => ({...doc.data(),id:doc.id}));
      if (name === 'goals') goals = items; else projects = items;
      loaded(name);
    }, failed);
  }
});


byId('avatar-file')?.addEventListener('change', event => {
  const input = event.target;
  const file = input.files[0];
  if (!file) return;
  perform(input, async () => {
    if (file.size > 400 * 1024 || !['image/png','image/jpeg','image/webp'].includes(file.type)) throw Error('Choose a PNG, JPEG or WebP up to 400 KB.');
    const photo = await new Promise((resolve,reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(Error('Could not read photo.'));
      reader.readAsDataURL(file);
    });
    await student.set({photo},{merge:true});
  });
});
