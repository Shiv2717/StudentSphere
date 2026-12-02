const publicMembers = accountApp.firestore().collection('members');
let pendingResume;
let importVersion = 0;

async function resumeLines(file) {
  if (file.name.toLowerCase().endsWith('.txt')) return (await file.text()).split(/\r?\n/);
  if (!file.name.toLowerCase().endsWith('.pdf')) throw Error('Choose a text file or PDF.');
  const pdfjs = await import('./assets/pdfjs/pdf.min.mjs');
  pdfjs.GlobalWorkerOptions.workerSrc = './assets/pdfjs/pdf.worker.min.mjs';
  const pdf = await pdfjs.getDocument({data:await file.arrayBuffer(),isEvalSupported:false}).promise;
  try {
    const lines = [];
    for (let i = 1; i <= Math.min(pdf.numPages,12); i++) {
      const page = await pdf.getPage(i);
      const content = await page.getTextContent();
      lines.push(...content.items.map(item => (item.str || '') + (item.hasEOL ? '\n' : ' ')).join('').split('\n'));
    }
    return lines;
  } finally { await pdf.destroy(); }
}

document.getElementById('resume-import')?.addEventListener('change',async event => {
  const version = ++importVersion;
  const file = event.target.files[0];
  const status = document.getElementById('import-status');
  const form = document.getElementById('profile-form');
  pendingResume = null;
  if (!file) return;
  const submit = form.querySelector('[type=submit]');
  submit.disabled = true;
  status.textContent = 'Reading résumé…';
  try {
    if (file.size > 700 * 1024) throw Error('Choose a file under 700 KB.');
    const lines = (await resumeLines(file)).map(s => s.trim()).filter(Boolean);
    if (version !== importVersion) return;
    pendingResume = file;
    const sections = {skills:'skills', 'technical skills':'skills', achievements:'achievements', awards:'achievements', summary:'about', profile:'about', 'professional summary':'about'};
    const fields = {};
    let field;
    for (const line of lines) {
      const [heading,...rest] = line.split(':');
      if (sections[heading.toLowerCase()]) {
        field = sections[heading.toLowerCase()];
        fields[field] = rest.join(':').trim();
      } else if (/^(experience|education|employment|projects|certifications)\b/i.test(line)) field = null;
      else if (field) fields[field] = [fields[field],line].filter(Boolean).join('\n');
    }
    if (lines[0] && lines[0].length < 80 && !/[@\d]/.test(lines[0])) fields.name = lines[0];
    const email = lines.join(' ').match(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/i);
    if (email) fields.email = email[0];
    for (const [key,value] of Object.entries(fields)) {
      const input = form.elements.namedItem(key);
      if (value) input.value = value.slice(0,input.maxLength);
    }
    status.textContent = lines.length ? 'Review the extracted fields before saving.' : 'No readable text found. You can enter the details manually.';
  } catch (error) { if (version === importVersion) status.textContent = error.message; }
  finally { if (version === importVersion) submit.disabled = false; }
});

document.getElementById('unpublish')?.addEventListener('click',event => {
  if (!confirm('Unpublish your profile and remove its shared résumé? Your private details will be kept.')) return;
  perform(event.currentTarget,async () => {
    const ref = publicMembers.doc(account.uid);
    const batch = accountApp.firestore().batch();
    batch.delete(ref.collection('files').doc('resume'));
    batch.delete(ref);
    batch.set(student,{publicProfile:false,resumePublished:false},{merge:true});
    await batch.commit();
    document.getElementById('publish-resume').checked = false;
  });
});
async function saveMember(values,mode) {
  if (mode !== 'publish') {
    await student.set(values,{merge:true});
    return;
  }
  const share = document.getElementById('publish-resume').checked;
  const ref = publicMembers.doc(account.uid);
  const batch = accountApp.firestore().batch();
  if (share && !pendingResume && !profile.resumePublished) throw Error('Choose a résumé to share.');
  if (share && pendingResume) {
    const bytes = new Uint8Array(await pendingResume.arrayBuffer());
    batch.set(ref.collection('files').doc('resume'),{bytes:firebase.firestore.Blob.fromUint8Array(bytes),
      type:pendingResume.name.toLowerCase().endsWith('.pdf') ? 'application/pdf' : 'text/plain'});
  }
  if (!share && profile.resumePublished) batch.delete(ref.collection('files').doc('resume'));
  const {name,headline,about,skills,achievements} = values;
  batch.set(ref,{name:name || account.displayName || 'Student',headline,about,skills,achievements,photo:profile.photo || '',resumePublished:share,...(profile.portfolioToken ? {portfolioToken:profile.portfolioToken} : {})});
  batch.set(student,{...values,publicProfile:true,resumePublished:share},{merge:true});
  await batch.commit();
}

async function showMember(container) {
  const uid = new URLSearchParams(location.search).get('id');
  if (!uid || uid.includes('/')) throw Error('Invalid profile link.');
  const ref = publicMembers.doc(uid);
  const snap = await ref.get();
  if (!snap.exists) throw Error('This student hasn’t published a profile yet.');
  const member = snap.data();
  document.querySelector('main h1').textContent = member.name;
  container.replaceChildren();
  if (/^data:image\/(png|jpeg|webp);base64,/.test(member.photo)) {
    const photo = document.createElement('img');
    photo.alt = ''; photo.className = 'member-photo'; photo.src = member.photo; container.append(photo);
  }
  for (const [label,value] of [['Headline',member.headline],['About',member.about],['Skills',member.skills],['Achievements',member.achievements]]) {
    if (!value) continue;
    const title = document.createElement('h2'); title.textContent = label;
    const text = document.createElement('p'); text.textContent = value;
    container.append(title,text);
  }
  if (member.portfolioToken) {
    const work = document.createElement('a');
    work.textContent = 'View published projects';
    work.href = 'portfolio.html?id=' + encodeURIComponent(member.portfolioToken);
    container.append(work);
  }
  if (member.resumePublished) {
    const button = document.createElement('button'); button.textContent = 'Download résumé';
    button.onclick = async () => {
      button.disabled = true;
      try {
        const file = (await ref.collection('files').doc('resume').get()).data();
        const link = document.createElement('a');
        link.href = URL.createObjectURL(new Blob([file.bytes.toUint8Array()],{type:file.type}));
        link.download = file.type === 'application/pdf' ? 'resume.pdf' : 'resume.txt';
        link.click(); setTimeout(() => URL.revokeObjectURL(link.href),60000);
      } catch { button.textContent = 'Résumé unavailable · Try again'; }
      finally { button.disabled = false; }
    };
    container.append(button);
  }
}
const memberCard = document.getElementById('member-card');
if (memberCard) showMember(memberCard).catch(error => { memberCard.textContent = error.message; });
