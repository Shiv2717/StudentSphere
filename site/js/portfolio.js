// Both views render the same public projection.
function showPortfolio(container, portfolio) {
  const make = (tag, text) => {
    const node = document.createElement(tag);
    node.textContent = text;
    return node;
  };
  container.replaceChildren(make('h2',portfolio.name));
  for (const project of portfolio.projects) {
    const article = document.createElement('article');
    article.className = 'portfolio-project';
    article.append(make('h3',project.title));
    if (project.summary) article.append(make('p',project.summary));
    if (project.tags.length) article.append(make('small',project.tags.join(' · ')));
    if (/^https?:\/\//i.test(project.url)) {
      const demo = make('a','Open demo');
      demo.href = project.url;
      article.append(demo);
    }
    container.append(article);
  }
}

let publishedToken;
let savedPublication;
let cancelPublication;
let portfolioChoices;
let selectionDirty = false;
function renderPortfolioSettings() {
  if (!selectionDirty) portfolioChoices = new Set(profile.portfolioSelection || []);
  const container = byId('portfolio-choices');
  container.replaceChildren();
  for (const project of projects) {
    const label = element('label','');
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.checked = portfolioChoices.has(project.id);
    checkbox.onchange = () => {
      selectionDirty = true;
      if (checkbox.checked) portfolioChoices.add(project.id); else portfolioChoices.delete(project.id);
      renderPortfolioSettings();
    };
    label.append(checkbox,document.createTextNode(' ' + project.title));
    container.append(label);
  }
  if (!projects.length) container.append(link('Log your first project','skill-tracker.html#log'));
  const selected = projects.filter(project => portfolioChoices.has(project.id));
  const publication = {
    name:profile.name || account.displayName || 'Student portfolio',
    projects:selected.map(p => ({title:p.title,summary:p.summary || '',url:p.url || '',tags:p.tags || []}))
  };
  showPortfolio(byId('portfolio-preview'),publication);
  const token = profile.portfolioToken;
  if (publishedToken !== token) {
    cancelPublication?.();
    publishedToken = token;
    savedPublication = null;
    if (token) cancelPublication = accountApp.firestore().collection('portfolios').doc(token).onSnapshot(snap => {
      if (publishedToken !== token) return;
      savedPublication = snap.data();
      renderPortfolioSettings();
    },error => { byId('portfolio-status').textContent = error.message; });
  }
  const updated = profile.portfolioPublishedAt?.toDate();
  const sameProject = (p,q) => p.title === q?.title && p.summary === q.summary && p.url === q.url && JSON.stringify(p.tags) === JSON.stringify(q.tags);
  const matches = savedPublication && publication.name === savedPublication.name
    && publication.projects.length === savedPublication.projects.length
    && publication.projects.every((p,i) => sameProject(p,savedPublication.projects[i]));
  byId('portfolio-status').textContent = !token ? 'Private draft' : [
    updated ? 'Published ' + updated.toLocaleString() : 'Published',
    savedPublication ? (matches ? 'Up to date' : 'Changes awaiting publication') : ''
  ].filter(Boolean).join(' · ');
  const publicLink = byId('published-link');
  publicLink.hidden = !token;
  const copy = byId('copy-portfolio');
  copy.hidden = !token;
  copy.onclick = async () => {
    try {
      await navigator.clipboard.writeText(publicLink.href);
      statusLine.textContent = 'Portfolio link copied.';
    } catch {
      publicLink.focus();
      statusLine.textContent = 'Copy the address from the portfolio link.';
    }
  };
  if (token) {
    const url = new URL('portfolio.html',location.href);
    url.searchParams.set('id',token);
    publicLink.href = url.href;
    publicLink.textContent = url.href;
  } else publicLink.removeAttribute('href');
  const publish = byId('publish-portfolio');
  const revoke = byId('revoke-portfolio');
  publish.disabled = !selected.length;
  publish.textContent = token ? 'Publish changes' : 'Publish portfolio';
  revoke.hidden = !token;
  async function save(revoking) {
    const db = accountApp.firestore();
    const nextToken = token || db.collection('portfolios').doc().id;
    await db.runTransaction(async tx => {
      const latest = (await tx.get(student)).data() || {};
      if ((latest.portfolioToken || null) !== (token || null)) throw Error('The portfolio link changed in another window. Review it and try again.');
      const ref = db.collection('portfolios').doc(nextToken);
      if (latest.publicProfile) tx.update(db.collection('members').doc(account.uid),{
        portfolioToken:revoking ? firebase.firestore.FieldValue.delete() : nextToken
      });
      if (revoking) {
        tx.delete(ref);
        tx.set(student,{portfolioToken:firebase.firestore.FieldValue.delete()},{merge:true});
      } else {
        tx.set(ref,{...publication,owner:account.uid});
        tx.set(student,{portfolioToken:nextToken,portfolioPublishedAt:firebase.firestore.FieldValue.serverTimestamp(),portfolioSelection:selected.map(p => p.id)},{merge:true});
      }
    });
    selectionDirty = false;
  }
  publish.onclick = () => perform(publish,() => save(false));
  revoke.onclick = () => perform(revoke,() => save(true));
}

if (document.body.dataset.page === 'public-portfolio') {
  const publicView = document.getElementById('public-portfolio');
  const id = new URLSearchParams(location.search).get('id');
  const unavailable = () => { publicView.textContent = 'This portfolio is unavailable.'; };
  if (!id || !/^[a-zA-Z0-9]{20}$/.test(id)) unavailable();
  else accountApp.firestore().collection('portfolios').doc(id).onSnapshot(snapshot => {
    if (snapshot.exists) showPortfolio(publicView,snapshot.data()); else unavailable();
  },unavailable);
}
