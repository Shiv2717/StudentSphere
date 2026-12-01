document.querySelectorAll('details').forEach(detail => {
  detail.addEventListener('toggle', () => {
    if (detail.open) window.StudentUI?.animateIn?.(detail.querySelector('ul') || detail);
  });
});
