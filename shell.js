function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  document.body.classList.toggle('light-theme',theme === 'light');
  document.documentElement.classList.toggle('dark',theme === 'dark');
  const toggle = document.querySelector('[data-theme-button]');
  if (toggle) toggle.textContent = theme === 'dark' ? 'Light mode' : 'Dark mode';
}
applyTheme(localStorage.getItem('theme') || 'light');
document.querySelector('[data-theme-button]')?.addEventListener('click', () => {
  const theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  localStorage.setItem('theme',theme);
  applyTheme(theme);
});
document.querySelector('[data-signout]')?.addEventListener('click', () => signOutStudent().catch(error => alert(error.message)));
const moreNavigation = document.querySelector('.more-nav');
moreNavigation?.addEventListener('click', () => {
  const open = moreNavigation.getAttribute('aria-expanded') !== 'true';
  moreNavigation.setAttribute('aria-expanded', String(open));
  document.querySelector('.masthead').classList.toggle('menu-open', open);
});
