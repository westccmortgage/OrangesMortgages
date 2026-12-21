const views = JSON.parse(document.getElementById('episodes').textContent);
const canonicalPages = Object.fromEntries(['ru', 'en'].map(lang =>
  [lang, document.querySelector('link[hreflang="' + lang + '"]').href]));
const languageForm = document.getElementById('language');
const film = document.getElementById('film');

function selectLanguage(language) {
  if (document.documentElement.lang === language) return;
  const next = views[language];
  const playing = !film.paused && !film.ended;
  document.documentElement.lang = language;
  document.title = 'Orange Video · ' + next.title;
  document.getElementById('canonical').href = canonicalPages[language];
  document.querySelector('meta[name="description"]').content = next.synopsis;
  document.querySelectorAll('[data-copy]').forEach(node => { node.textContent = next[node.dataset.copy]; });
  document.querySelectorAll('[data-link]').forEach(link => { link.href = next[link.dataset.link]; });
  document.querySelectorAll('[data-image]').forEach(node => { node.src = next[node.dataset.image]; });
  document.querySelectorAll('[data-label]').forEach(node => { node.setAttribute('aria-label', next[node.dataset.label]); });
  languageForm.setAttribute('aria-label', next.toggle_label);
  for (const button of languageForm.querySelectorAll('button')) {
    button.setAttribute('aria-pressed', String(button.value === language));
  }
  const position = film.ended ? 0 : film.currentTime;
  film.pause();
  film.poster = next.poster_url;
  film.setAttribute('aria-label', next.video_label);
  film.src = next.video_url;
  film.load();
  if (position > 0) film.currentTime = position;
  if (playing) film.play().catch(() => {});
}

function languageFromLocation() {
  const query = new URLSearchParams(location.search).get('lang');
  if (query === 'en' || query === 'ru') return query;
  return location.pathname.split('/').includes('en') ? 'en' : 'ru';
}
selectLanguage(languageFromLocation());

languageForm.addEventListener('submit', event => {
  const language = event.submitter && event.submitter.value;
  if (!views[language]) return;
  event.preventDefault();
  if (document.documentElement.lang === language) return;
  selectLanguage(language);
  history.pushState(null, '', new URL(views[language].page_url, document.baseURI));
});

window.addEventListener('popstate', () => {
  selectLanguage(languageFromLocation());
});
