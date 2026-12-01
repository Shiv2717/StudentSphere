const shellIcons = {
  search:'M10.5 17a6.5 6.5 0 1 1 0-13 6.5 6.5 0 0 1 0 13z M16 16l5 5',
  sidebar:'M3 4h18v16H3z M9 4v16',
  plus:'M12 5v14 M5 12h14',
  moon:'M19.5 15.8A8.5 8.5 0 0 1 8.2 4.5a8.5 8.5 0 1 0 11.3 11.3z',
  chevron:'M9 5l7 7-7 7',
  sun:'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M12 2v2 M12 20v2 M2 12h2 M20 12h2 M5 5l2 2 M17 17l2 2 M5 19l2-2 M17 7l2-2'
};
function shellIcon(key) {
  const icon = document.createElementNS('http://www.w3.org/2000/svg','svg');
  icon.setAttribute('viewBox','0 0 24 24');
  icon.setAttribute('aria-hidden','true');
  icon.classList.add('shell-icon');
  const path = document.createElementNS(icon.namespaceURI,'path');
  path.setAttribute('d',shellIcons[key]);
  icon.append(path);
  return icon;
}
function shellButton(label,icon,style) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = style;
  button.setAttribute('aria-label',label);
  button.title = label;
  button.append(shellIcon(icon));
  return button;
}
function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  document.body.classList.toggle('light-theme',theme === 'light');
  document.documentElement.classList.toggle('dark',theme === 'dark');
  const toggle = document.querySelector('[data-theme-button]');
  if (toggle) {
    const label = theme === 'dark' ? 'Light mode' : 'Dark mode';
    const text = document.createElement('span');
    text.textContent = label;
    toggle.replaceChildren(shellIcon(theme === 'dark' ? 'sun' : 'moon'),text);
    toggle.setAttribute('aria-label',label);
    toggle.title = label;
  }
}
applyTheme(localStorage.getItem('theme') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
document.querySelector('[data-theme-button]')?.addEventListener('click', () => {
  const theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  localStorage.setItem('theme',theme);
  applyTheme(theme);
});
document.querySelector('[data-signout]')?.addEventListener('click', () => signOutStudent().catch(error => alert(error.message)));

function mountShell() {
  const rail = document.querySelector('.masthead');
  if (!rail || rail.dataset.ready) return;
  rail.dataset.ready = 'true';
  rail.id = 'workspace-navigation';
  const links = [...rail.querySelectorAll('nav a')];
  const routes = links.map(a => ({label:a.textContent.trim(),href:a.getAttribute('href'),description:'Go to page'}));
  for (const a of links) {
    const label = a.textContent.trim();
    a.setAttribute('aria-label',label);
    a.title = label;
    const span = document.createElement('span');
    span.className = 'nav-label';
    span.textContent = label;
    a.replaceChildren(a.querySelector('svg'),span);
  }
  const brand = rail.querySelector('.brand');
  const wordmark = document.createElement('span');
  wordmark.textContent = brand.textContent;
  brand.setAttribute('aria-label','StudentSphere home');
  brand.replaceChildren(wordmark);
  const toolbar = document.createElement('div');
  toolbar.className = 'workspace-toolbar';
  const collapse = shellButton('Collapse sidebar','sidebar','icon-button sidebar-trigger');
  collapse.setAttribute('aria-controls',rail.id);
  collapse.setAttribute('aria-keyshortcuts','Alt+B');
  const small = matchMedia('(max-width: 48rem)');
  function setRail(compact) {
    document.documentElement.classList.toggle('rail-compact',compact);
    const label = compact ? 'Expand sidebar' : 'Collapse sidebar';
    collapse.title = label;
    collapse.setAttribute('aria-label',label);
    collapse.setAttribute('aria-expanded',String(!compact));
  }
  setRail(localStorage.getItem('sidebar-compact') === 'true');
  collapse.onclick = () => {
    const compact = !document.documentElement.classList.contains('rail-compact');
    setRail(compact);
    localStorage.setItem('sidebar-compact',String(compact));
  };
  const crumb = document.createElement('nav');
  crumb.setAttribute('aria-label','Breadcrumb');
  crumb.className='route-crumb';
  const group=document.createElement('a');
  group.href='index.html';
  group.textContent='Workspace';
  const page=document.createElement('strong');
  page.textContent=rail.querySelector('[aria-current="page"]')?.textContent || document.title.split('·')[0].trim();
  page.setAttribute('aria-current','page');
  crumb.append(group,shellIcon('chevron'),page);
  const search=shellButton('Search workspace','search','search-trigger');
  const caption=document.createElement('span');
  caption.textContent='Search workspace';
  const kbd=document.createElement('kbd');
  kbd.className='ui-kbd';
  kbd.textContent=/Mac|iPhone|iPad/.test(navigator.platform) ? '⌘ K' : 'Ctrl K';
  search.append(caption,kbd);
  const create=shellButton('Quick actions','plus','quick-trigger');
  create.append(document.createTextNode('Create'));
  const panel=document.createElement('div');
  panel.hidden=true;
  panel.className='quick-panel';
  panel.id='quick-actions';
  panel.setAttribute('aria-label','Quick actions');
  const actions=[
    {label:'Create a skill goal',href:'skill-tracker.html#goal'},
    {label:'Log a project',href:'skill-tracker.html#log'},
    {label:'Write a post',href:'Post.html#compose'},
    {label:'Build a résumé',href:'resume-builder.html'}
  ];
  for (const item of actions) {
    const a=document.createElement('a');a.href=item.href;a.textContent=item.label;panel.append(a);
  }
  toolbar.append(collapse,crumb,search,create,panel);
  rail.after(toolbar);
  const skip=document.createElement('a');
  skip.className='skip-link';skip.href='#page-content';skip.textContent='Skip to content';
  const content = document.querySelector('main');
  if(content){if(!content.id)content.id='page-content';skip.href='#'+content.id;content.tabIndex=-1;document.body.prepend(skip);}
  const extra=rail.querySelector('.more-nav');
  extra.onclick=()=>{
    const open=extra.getAttribute('aria-expanded')!=='true';
    extra.setAttribute('aria-expanded',String(open));rail.classList.toggle('menu-open',open);
  };
  document.addEventListener('keydown',e=>{
    if(e.altKey && e.code==='KeyB' && !small.matches && !e.repeat){e.preventDefault();collapse.click();}
    if(e.key==='Escape' && small.matches && rail.classList.contains('menu-open')){extra.click();extra.focus();}
  });
  if (window.StudentUI) {
    StudentUI.command({trigger:search,items:()=>[...routes,...actions,...(window.workspaceSearchItems || [])]});
    StudentUI.popover(create,panel);
  }
  const skeleton = document.querySelector('.loading-workspace');
  for (const status of document.querySelectorAll('#status, #formMessage, #resume-status, #chat-status')) {
    function syncStatus() {
      const message=status.textContent.trim();
      if(skeleton && status.id === 'status') skeleton.hidden=message !== 'Loading your workspace…';
      if (!message || /loading|saving|connecting/i.test(message)) return;
      const toast=document.createElement('div');
      toast.className='workspace-toast';
      toast.setAttribute('aria-hidden','true');
      toast.textContent=message;
      document.querySelector('.workspace-toast')?.remove();
      document.body.append(toast);
      window.StudentUI?.animateIn(toast);
      window.setTimeout(()=>toast.remove(),4000);
    }
    new MutationObserver(syncStatus).observe(status,{childList:true,subtree:true,characterData:true});
    syncStatus();
  }
}
if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',mountShell,{once:true});
else mountShell();

function settlePageTransition(event) {
  const transition = event.viewTransition;
  if (!transition) return;
  // Fast redirects and back navigation can cancel the visual transition.
  transition.ready.catch(() => {});
  transition.finished.catch(() => {});
}
window.addEventListener('pageswap',settlePageTransition);
window.addEventListener('pagereveal',settlePageTransition);
