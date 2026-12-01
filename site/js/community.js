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
    await posts.push({tags,recruiting,content,purpose:compose.elements.purpose.value,authorUid:member.uid,authorName:(await studentRecord(member.uid).get()).data()?.name || member.displayName || 'Student',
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
const drafts = new Map();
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
  const focused = document.activeElement;
  const focusedKey = focused?.dataset.commentKey;
  const cursor = focusedKey ? [focused.selectionStart,focused.selectionEnd] : null;
  let restoreFocus;
  const rows = [];
  currentFeed.forEach(child => {
    const post = child.val();
    const tags = Array.isArray(post.tags) ? post.tags.filter(tag => typeof tag === 'string') : [];
    const recruiting = post.recruiting || post.purpose === 'Find a teammate';
    if ((teammateFilter.checked && !recruiting) || (skill && !tags.some(tag => tag.toLowerCase().includes(skill)))) return;
    const row = document.createElement('article');
    const heading = textNode('h3',post.purpose || 'Campus update');
    if (post.authorUid) {
      const author = textNode('a',post.authorName || 'Student profile');
      author.className = 'post-author';
      author.href = 'member.html?id=' + encodeURIComponent(post.authorUid);
      row.append(author);
    }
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
    const liked = !!post.reactions?.[member?.uid];
    const like = action((liked ? 'Unlike' : 'Like') + ' (' + ((Number(post.likes) || 0) + reactions) + ')',
      () => child.ref.child('reactions').child(member.uid).set(liked ? null : true));
    like.setAttribute('aria-pressed',String(liked));
    row.append(like);
    if (member?.uid === post.authorUid) row.append(action('Delete post',async () => {
      if (confirm('Delete this post and its comments?')) await child.ref.remove();
    }));
    else if (member) row.append(action('Report post',async () => {
      const reason = prompt('What should the moderator review?')?.trim();
      if (!reason) return;
      await accountApp.database().ref('postReports').child(child.key).child(member.uid).set({reason:reason.slice(0,1000)});
      notice.textContent = 'Report received.';
    }));
    for (const comment of Object.values(post.comments || {})) {
      const line = textNode('p','');
      if (typeof comment === 'string') line.textContent = comment;
      else if (comment?.uid) {
        const author = textNode('a',comment.author || 'Student');
        author.href = 'member.html?id=' + encodeURIComponent(comment.uid);
        line.append(author, ' · ', String(comment.text || ''));
      }
      row.append(line);
    }
    if (member) {
      const form = document.createElement('form');
      form.className = 'comment-form';
      const input = document.createElement('input');
      input.dataset.commentKey = child.key;
      input.value = drafts.get(child.key) || '';
      input.oninput = () => drafts.set(child.key,input.value);
      if (child.key === focusedKey) restoreFocus = input;
      input.required = true; input.maxLength = 3000;
      input.placeholder = 'Write a comment'; input.setAttribute('aria-label','Write a comment');
      const send = textNode('button','Comment');
      form.append(input,send);
      form.onsubmit = async event => {
        event.preventDefault();
        if (!input.value.trim()) return;
        send.disabled = true;
        try {
          const text = input.value.trim();
          const author = (await studentRecord(member.uid).get()).data()?.name || member.displayName || 'Student';
          await child.ref.child('comments').push({uid:member.uid,author,text});
          if (drafts.get(child.key)?.trim() === text) {
            drafts.delete(child.key);
            renderFeed();
          }
        } catch (error) { report(error); } finally { send.disabled = false; }
      };
      row.append(form);
    }
    rows.unshift(row);
  });
  feed.replaceChildren(...(rows.length ? rows : [textNode('p',skill || teammateFilter.checked ? 'No matching posts.' : 'No posts yet.')]));
  if (restoreFocus) {
    restoreFocus.focus({preventScroll:true});
    restoreFocus.setSelectionRange(...cursor);
  }
}
