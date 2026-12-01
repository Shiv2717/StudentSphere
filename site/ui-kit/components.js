/* Local DOM ports. Upstream components and licenses are documented in SOURCES.md. */
(() => {
  'use strict';

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  let nextId = 0;
  const uid = name => 'student-' + name + '-' + (++nextId);

  function make(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  // Magic UI BlurFade: use native keyframes so a failed or skipped animation leaves content visible.
  function animateIn(node) {
    if (reduced.matches || !node.animate) return;
    return node.animate([
      {opacity: 0.6, transform: 'translateY(3px)'},
      {opacity: 1, transform: 'translateY(0)'}
    ], {duration: 180, easing: 'cubic-bezier(.16,1,.3,1)'});
  }

  function command({trigger, items}) {
    const dialog = make('dialog', 'ui-command');
    dialog.setAttribute('aria-label', 'Command palette');
    const head = make('div','ui-command-head');
    const icon = make('span','ui-search-mark');
    icon.setAttribute('aria-hidden','true');
    const input = make('input','ui-command-input');
    input.type = 'text';
    input.placeholder = 'Search pages and commands…';
    input.autocomplete = 'off';
    input.spellcheck = false;
    input.setAttribute('role','combobox');
    input.setAttribute('aria-label','Search pages and commands');
    input.setAttribute('aria-autocomplete','list');
    input.setAttribute('aria-expanded','false');
    const closeButton = make('button','ui-command-close','Close');
    closeButton.type = 'button';
    head.append(icon,input,closeButton);
    const list = make('div','ui-command-list');
    list.id = uid('results');
    list.setAttribute('role','listbox');
    list.setAttribute('aria-label','Matching commands');
    input.setAttribute('aria-controls',list.id);
    const empty = make('p','ui-command-empty','No matches. Try a different search.');
    const count = make('span','ui-sr-only');
    count.setAttribute('role','status');
    const footer = make('div','ui-command-footer');
    footer.setAttribute('aria-hidden','true');
    for (const [key, text] of [['↑ ↓','Navigate'],['Enter','Select'],['Esc','Close']]) {
      const pair = make('span');
      pair.append(make('kbd','ui-kbd',key),document.createTextNode(text));
      footer.append(pair);
    }
    dialog.append(head,list,empty,count,footer);
    document.body.append(dialog);
    let matches = [];
    let selected = -1;
    let returnFocus;

    function highlight(index, scroll = false) {
      if (selected >= 0) list.children[selected]?.setAttribute('aria-selected','false');
      selected = index;
      const row = list.children[index];
      if (!row) {
        input.removeAttribute('aria-activedescendant');
        return;
      }
      row.setAttribute('aria-selected','true');
      input.setAttribute('aria-activedescendant',row.id);
      if (scroll) row.scrollIntoView({block:'nearest'});
    }

    function search() {
      const terms = input.value.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
      const available = typeof items === 'function' ? items() : items;
      matches = available.filter(item => {
        const haystack = [item.label,item.description,item.group].filter(Boolean).join(' ').toLocaleLowerCase();
        return terms.every(term => haystack.includes(term));
      });
      list.replaceChildren();
      selected = -1;
      matches.forEach((item,index) => {
        const row = make('div','ui-command-option');
        row.id = list.id + '-' + index;
        row.setAttribute('role','option');
        row.setAttribute('aria-selected','false');
        row.append(make('span','ui-command-label',item.label));
        if (item.description || item.group) row.append(make('small','ui-command-meta',item.description || item.group));
        row.addEventListener('pointermove',() => highlight(index));
        row.addEventListener('mousedown',event => event.preventDefault());
        row.addEventListener('click',() => choose(index));
        list.append(row);
      });
      empty.hidden = matches.length !== 0;
      count.textContent = matches.length + (matches.length === 1 ? ' result' : ' results');
      highlight(matches.length ? 0 : -1);
    }

    function choose(index) {
      const item = matches[index];
      if (!item) return;
      dialog.close();
      if (item.action) item.action();
      else if (item.href) window.location.assign(item.href);
    }

    function open() {
      if (dialog.open) {input.focus(); return;}
      returnFocus = document.activeElement;
      input.value = '';
      search();
      dialog.showModal();
      input.setAttribute('aria-expanded','true');
      input.focus();
      animateIn(dialog);
    }

    dialog.addEventListener('close',() => {
      input.setAttribute('aria-expanded','false');
      if ((document.activeElement === document.body || dialog.contains(document.activeElement)) && returnFocus?.isConnected) returnFocus.focus();
    });
    closeButton.addEventListener('click',() => dialog.close());
    dialog.addEventListener('click',event => {
      if (event.target !== dialog) return;
      const rect = dialog.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
    });
    input.addEventListener('input',search);
    input.addEventListener('keydown',event => {
      if (event.isComposing || !matches.length) return;
      switch(event.key) {
        case 'ArrowDown': case 'ArrowUp':
          event.preventDefault();
          highlight((selected + (event.key === 'ArrowDown' ? 1 : -1) + matches.length) % matches.length, true);
          break;
        case 'Enter': event.preventDefault(); choose(selected); break;
      }
    });
    document.addEventListener('keydown',event => {
      if (event.key.toLowerCase() === 'k' && (event.ctrlKey || event.metaKey) && !event.altKey && !event.isComposing) {
        if (!dialog.open && document.querySelector('dialog[open]')) return;
        event.preventDefault();
        if (dialog.open) dialog.close(); else open();
      }
    });
    trigger?.addEventListener('click',open);
    return {open,close:() => dialog.close()};
  }

  // Port Animate UI's trigger/content lifecycle and Motion Primitives' shared-trigger geometry.
  function popover(trigger,panel) {
    if (!panel.id) panel.id = uid('popover');
    panel.classList.add('ui-popover');
    panel.hidden = true;
    trigger.setAttribute('aria-controls',panel.id);
    trigger.setAttribute('aria-expanded','false');
    const topLayer = typeof panel.showPopover === 'function';
    if (topLayer) panel.setAttribute('popover','manual');
    let active = false;
    let animation;
    const exitFocus = () => trigger.focus();

    function position() {
      const anchor = trigger.getBoundingClientRect();
      const rect = panel.getBoundingClientRect();
      const vw = document.documentElement.clientWidth;
      const vh = window.innerHeight;
      const left = Math.max(8,Math.min(anchor.right - rect.width, vw - rect.width - 8));
      const fitsBelow = anchor.bottom + 6 + rect.height <= vh - 8;
      const top = fitsBelow ? anchor.bottom + 6 : Math.max(8,Math.min(anchor.top - 6 - rect.height, vh - 8 - rect.height));
      panel.style.left = left + 'px';
      panel.style.top = top + 'px';
      return anchor;
    }

    function open() {
      if (active) return;
      active = true;
      animation?.cancel();
      panel.hidden = false;
      if (topLayer) panel.showPopover();
      const anchor = position();
      const rect = panel.getBoundingClientRect();
      if (!reduced.matches && panel.animate && rect.width && rect.height) {
        const dx = anchor.left + anchor.width / 2 - rect.left - rect.width / 2;
        const dy = anchor.top + anchor.height / 2 - rect.top - rect.height / 2;
        const from = 'translate(' + dx + 'px,' + dy + 'px) scale(' + Math.min(1,anchor.width / rect.width) + ',' + Math.min(1,anchor.height / rect.height) + ')';
        animation = panel.animate([{transform:from,opacity:.3},{transform:'none',opacity:1}],
          {duration:190,easing:'cubic-bezier(.16,1,.3,1)'});
      }
      trigger.setAttribute('aria-expanded','true');
      const focusable = panel.querySelector('button:not([disabled]), a[href], input:not([disabled]), [tabindex="0"]');
      focusable?.focus({preventScroll:true});
    }

    function close(restore = true) {
      if (!active) return;
      active = false;
      animation?.cancel();
      if (topLayer) panel.hidePopover();
      panel.hidden = true;
      trigger.setAttribute('aria-expanded','false');
      if (restore) exitFocus();
    }

    function toggle() { if (active) close(); else open(); }
    trigger.addEventListener('click',toggle);
    document.addEventListener('pointerdown',event => {
      if (active && !panel.contains(event.target) && !trigger.contains(event.target)) close(false);
    });
    document.addEventListener('focusin',event => {
      if (active && !panel.contains(event.target) && !trigger.contains(event.target)) close(false);
    });
    document.addEventListener('keydown',event => {
      if (active && event.key === 'Escape') { event.preventDefault(); close(); }
    });
    window.addEventListener('resize',() => { if (active) position(); });
    window.addEventListener('scroll',() => { if (active) position(); },{capture:true,passive:true});
    return {open,close,toggle};
  }

  window.StudentUI = Object.freeze({command,popover,animateIn});
})();
