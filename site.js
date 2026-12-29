(() => {
  'use strict';
  const page = document.body.dataset.page;
  const getHash = () => { try { return decodeURIComponent(location.hash.slice(1)); } catch { return ''; } };
  // Preserve all previously shared one-page anchors, including articles added later.
  const hash = getHash();
  if (page === 'index.html' && hash && !document.getElementById(hash)) {
    const target = hash === 'news' || hash === 'official-updates' ? 'newsroom.html'
      : hash === 'leadership' ? 'leadership.html'
      : hash === 'media' ? 'media-contacts.html'
      : hash === 'research' || hash === 'frontier' || hash.startsWith('project-') ? 'research.html'
      : 'newsroom.html';
    const dest = new URL(target, location.href);
    dest.search = location.search;
    dest.hash = hash;
    location.replace(dest.href);
    return;
  }
  // Existing bilingual content, with language preference preserved between pages.
  let lang = 'en';
  try { if (localStorage.getItem('gj917-language') === 'it') lang = 'it'; } catch {}
  const langButton = document.getElementById('lang');
  function translate(root = document) {
    root.querySelectorAll('[data-en][data-it]').forEach(el => { el.textContent = el.dataset[lang]; });
  }
  function applyLanguage() {
    document.documentElement.lang = lang;
    translate();
    langButton.textContent = lang === 'en' ? 'IT' : 'EN';
    langButton.setAttribute('aria-label',lang === 'en' ? 'Passa all’italiano' : 'Switch to English');
  }
  langButton.addEventListener('click', () => {
    lang = lang === 'en' ? 'it' : 'en';
    try { localStorage.setItem('gj917-language',lang); } catch {}
    applyLanguage();
  });
  applyLanguage();
  const header = document.querySelector('header');
  const updateOffset = () => document.documentElement.style.setProperty('--header-offset',(header.offsetHeight + 16) + 'px');
  updateOffset();
  if ('ResizeObserver' in window) new ResizeObserver(updateOffset).observe(header);
  else window.addEventListener('resize',updateOffset);
  // Scoped filters: archive categories and research topics are independent.
  const filterGroups = [...document.querySelectorAll('[data-filter-group]')];
  function filter(group, category) {
    const scope = group.dataset.filterGroup === 'news' ? document.getElementById('official-updates') : group.nextElementSibling;
    if (!scope) return;
    group.querySelectorAll('[data-filter]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.filter===category)));
    scope.querySelectorAll(':scope > [data-category]').forEach(a=>a.hidden=category!=='all' && a.dataset.category!==category);
  }
  filterGroups.forEach(group => group.querySelectorAll('[data-filter]').forEach(b=>b.addEventListener('click',()=>filter(group,b.dataset.filter))));
  function revealAnchor() {
    const target = document.getElementById(getHash());
    if (!target) return;
    if (target.closest('#official-updates') && target.hidden) {
      const group = document.querySelector('[data-filter-group="news"]');
      if (group) filter(group,'all');
    }
    if (target.matches('#official-updates article, article[id^="project-"]')) {
      target.querySelectorAll('details').forEach(d=>d.open=true);
    }
    if (location.hash) target.scrollIntoView({block:'start',behavior:'instant'});
  }
  window.addEventListener('hashchange',revealAnchor);
  if (location.hash) requestAnimationFrame(revealAnchor);
  // Project news is progressively refreshed from the single official archive.
  // Static copies remain available when fetching is not possible.
  const feeds = [...document.querySelectorAll('[data-project-feed]')];
  if (feeds.length && location.protocol !== 'file:') {
    fetch('newsroom.html').then(res => {if(!res.ok) throw Error('archive unavailable'); return res.text();})
      .then(source => {
        const archive = new DOMParser().parseFromString(source,'text/html');
        const entries = [...archive.querySelectorAll('#official-updates article[data-project]')];
        feeds.forEach(feed=>{
          const matches = entries.filter(a=>a.dataset.project.split(/\s+/).includes(feed.dataset.projectFeed));
          if (!matches.length) return;
          const clones = matches.map(a=>{
            const clone = document.importNode(a,true);
            clone.removeAttribute('id');
            clone.querySelectorAll('[id]').forEach(e=>e.removeAttribute('id'));
            clone.querySelectorAll('h2,h3').forEach(h=>{
              const heading=document.createElement('h4');
              for(const attr of h.attributes) if(attr.name!=='class') heading.setAttribute(attr.name,attr.value);
              heading.append(...h.childNodes);
              h.replaceWith(heading);
            });
            clone.querySelectorAll('a[href^="#"]').forEach(a=>a.setAttribute('href','newsroom.html'+a.getAttribute('href')));
            return clone;
          });
          feed.replaceChildren(...clones);
          translate(feed);
        });
      }).catch(()=>{});
  }

  // Verified public release checksum: copy exact text, never claim success before clipboard resolves.
  document.querySelectorAll('[data-copy-target]').forEach(button => button.addEventListener('click', async () => {
    const target = document.getElementById(button.dataset.copyTarget);
    const status = document.getElementById('copy-status');
    if (!target || !status) return;
    try {
      if (!navigator.clipboard || !navigator.clipboard.writeText) throw Error('Clipboard unavailable');
      await navigator.clipboard.writeText(target.textContent.trim());
      status.textContent = lang === 'it' ? 'SHA-256 copiato.' : 'SHA-256 copied.';
    } catch {
      const selection = window.getSelection();
      if (selection) {
        const range = document.createRange();
        range.selectNodeContents(target);
        selection.removeAllRanges();
        selection.addRange(range);
      }
      status.textContent = lang === 'it' ? 'Checksum selezionato: copia manualmente.' : 'Checksum selected: copy manually.';
    }
  }));
  document.querySelectorAll('.share-project').forEach(b=>b.addEventListener('click',async()=>{
    const url=new URL('research.html',location.href);
    url.hash='project-'+b.dataset.project;
    const status=b.nextElementSibling;
    try{
      if(navigator.share){await navigator.share({title:b.closest('article').querySelector('h3').textContent,url:url.href});}
      else{await navigator.clipboard.writeText(url.href); status.textContent=lang==='it'?'Link copiato':'Link copied';}
    }catch{status.textContent=url.href;}
  }));
})();
