const posts = accountApp.database().ref('posts');
const compose = document.getElementById('compose');
const feed = document.getElementById('feed');
const notice = document.getElementById('status');
let member;
let saved = new Map();
function report(error) { notice.textContent = error.message; }
function textNode(tag, value) {
  const node = document.createElement(tag);
  node.textContent = value;
  return node;
}
accountAuth.onAuthStateChanged(async user => {
  if (member && user?.uid !== member.uid) { location.reload(); return; }
  member = user && !user.isAnonymous ? user : null;
  compose.hidden = !member;
  document.getElementById('guest').hidden = !!member;
  subscribeToFeed();
  if (!member) return;
  try {
    const snapshot = await studentRecord(member.uid).collection('projects').get();
    saved = new Map(snapshot.docs.map(doc => [doc.id,doc.data()]));
    for (const [id,project] of saved) compose.elements.project.add(new Option(project.title,id));
  } catch (error) { report(error); }
});
function readImage(file) {
  if (!file) return Promise.resolve(null);
  if (file.size > 1024 * 1024 || !['image/jpeg','image/png','image/webp'].includes(file.type)) throw Error('Choose a PNG, JPEG or WebP up to 1 MB.');
  return new Promise((resolve,reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(Error('Could not read image.'));
    reader.readAsDataURL(file);
  });
}
compose.onsubmit = async event => {
  event.preventDefault();
  if (!member) return;
  const submit = compose.querySelector('button');
  submit.disabled = true;
  try {
    const project = saved.get(compose.elements.project.value);
    const content = compose.elements.message.value.trim();
    if (!content) throw Error('Enter a message.');
    const tags = [...new Set([...(project?.tags || []),project?.skill || '',...compose.elements.tags.value.split(',')]
      .map(tag => tag.trim().toLowerCase()).filter(Boolean))];
    const recruiting = compose.elements.recruiting.checked || compose.elements.purpose.value === 'Find a teammate';
    await posts.push({tags,recruiting,content,purpose:compose.elements.purpose.value,authorUid:member.uid,
      project:project ? {title:project.title,url:project.url || ''} : null,
      imageUrl:await readImage(compose.elements.image.files[0]),likes:0});
    compose.reset();
    notice.textContent = 'Post published.';
  } catch (error) { report(error); }
  finally { submit.disabled = false; }
};
function action(label, perform) {
  const btn = textNode('button',label);
  btn.onclick = async () => {
    if (!member) { notice.textContent = 'Sign in to participate.'; return; }
    btn.disabled = true;
    try { await perform(); } catch (error) { report(error); }
    finally { btn.disabled = false; }
  };
  return btn;
}
let currentFeed;
let stopFeed;
const skillFilter = document.getElementById('skill-filter');
const teammateFilter = document.getElementById('teammate-filter');
skillFilter.oninput = renderFeed;
teammateFilter.onchange = renderFeed;
function showFeedStatus(message) {
  const status = textNode('p',message);
  status.setAttribute('role','status');
  feed.replaceChildren(status);
}

function subscribeToFeed() {
  stopFeed?.();
  currentFeed = null;
  showFeedStatus('Loading community posts…');
  const query = posts.limitToLast(100);
  const timeout = window.setTimeout(() => {
    showFeedStatus(member ? 'Still connecting to the community feed.' : 'Still connecting. If the feed stays unavailable, sign in and try again.');
  },8000);
  const receive = snapshot => {
    window.clearTimeout(timeout);
    currentFeed = snapshot;
    renderFeed();
  };
  stopFeed = () => {
    window.clearTimeout(timeout);
    query.off('value',receive);
  };
  query.on('value',receive,() => {
    window.clearTimeout(timeout);
    showFeedStatus(member ? 'The community feed is unavailable for this account.' : 'Sign in to view the community feed.');
  });
}
function renderFeed() {
  if (!currentFeed) return;
  const skill = skillFilter.value.trim().toLowerCase();
  const rows = [];
  currentFeed.forEach(child => {
    const post = child.val();
    const tags = Array.isArray(post.tags) ? post.tags.filter(tag => typeof tag === 'string') : [];
    const recruiting = post.recruiting || post.purpose === 'Find a teammate';
    if ((teammateFilter.checked && !recruiting) || (skill && !tags.some(tag => tag.toLowerCase().includes(skill)))) return;
    const row = document.createElement('article');
    const heading = textNode('h3',post.purpose || 'Campus update');
    row.append(heading,textNode('p',post.content));
    if (tags.length) row.append(textNode('p',tags.join(' · ')));
    if (recruiting && post.purpose !== 'Find a teammate') row.append(textNode('p','Looking for teammates'));
    if (post.project) {
      const project = textNode('span',post.project.title);
      if (/^https?:\/\//i.test(post.project.url)) {
        const anchor = textNode('a',post.project.title);
        anchor.href = post.project.url;
        row.append(anchor);
      } else row.append(project);
    }
    if (/^(data:image\/(jpeg|png|webp);base64,|https?:\/\/)/i.test(post.imageUrl || '')) {
      const img = document.createElement('img');
      img.src = post.imageUrl;
      img.alt = 'Post attachment';
      img.style.maxWidth = '100%';
      row.append(img);
    }
    const reactions = Object.keys(post.reactions || {}).length;
    row.append(action('Like (' + ((Number(post.likes) || 0) + reactions) + ')',() => child.ref.child('reactions').child(member.uid).set(true)));
    row.append(action('Comment',async () => {
      const content = prompt('Write a comment')?.trim();
      if (content) await child.ref.child('comments').push(content);
    }));
    for (const comment of Object.values(post.comments || {})) row.append(textNode('p',comment));
    rows.unshift(row);
  });
  feed.replaceChildren(...(rows.length ? rows : [textNode('p',skill || teammateFilter.checked ? 'No matching posts.' : 'No posts yet.')]));
}
