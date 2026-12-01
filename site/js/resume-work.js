const resumeStatus = document.getElementById('resume-status');
const projectFields = document.getElementById('included-projects');
const draftFields = ['name','email','education','experience','projects','certifications','extracurriculars','skills-input','gpa','color'];
let resumeUid;
accountAuth.onAuthStateChanged(async user => {
  if (resumeUid && resumeUid !== user?.uid) { location.reload(); return; }
  if (!user || user.isAnonymous) return;
  resumeUid = user.uid;
  const student = studentRecord(user.uid);
  const draftRef = student.collection('drafts').doc('resume');
  try {
    const [profileDoc, savedProjects, draftDoc] = await Promise.all([
      student.get(), student.collection('projects').orderBy('createdAt','desc').get(), draftRef.get()
    ]);
    const profile = profileDoc.data() || {};
    const draft = draftDoc.data() || {};
    const initial = {name:profile.name || user.displayName,email:profile.email || user.email,'skills-input':profile.skills,...draft.fields};
    for (const id of draftFields) {
      const input = document.getElementById(id);
      if (initial[id] != null && (!input.value || id === 'color')) input.value = initial[id];
    }
    for (const doc of savedProjects.docs) {
      const project = doc.data();
      if (!project.onResume) continue;
      const label = document.createElement('label');
      label.textContent = project.title + ' · résumé wording';
      const field = document.createElement('textarea');
      field.dataset.projectCopy = doc.id;
      field.value = draft.wording?.[doc.id] ?? [project.title, project.reflection, project.url].filter(Boolean).join(' — ');
      field.oninput = updateResume;
      label.append(field);
      projectFields.append(label);
    }
    if (draft.template && document.getElementById(draft.template)) selectTemplate(draft.template);
    updateResume();
    const save = document.createElement('button');
    save.type = 'button';
    save.textContent = 'Save résumé draft';
    save.onclick = async () => {
      save.disabled = true;
      try {
        const fields = Object.fromEntries(draftFields.map(id => [id,document.getElementById(id).value]));
        const wording = Object.fromEntries([...projectFields.querySelectorAll('textarea')].map(field => [field.dataset.projectCopy,field.value]));
        await draftRef.set({fields,wording,template:currentTemplate}, {merge:true});
        resumeStatus.textContent = 'Draft saved.';
      } catch (error) { resumeStatus.textContent = error.message; }
      finally { save.disabled = false; }
    };
    resumeStatus.after(save);
  } catch (error) { resumeStatus.textContent = 'Could not load saved work. ' + error.message; }
});
