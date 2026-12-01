export const ease = [.22, 1, .36, 1];
export const prefersReduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
export function goTo(id, immediate = false) {
  const target = document.getElementById(id);
  if (!target) return;
  const behavior = immediate || prefersReduced() ? 'instant' : 'smooth';
  const album = target.dataset.albumEnding && target.closest('.montage-film');
  if (album && !matchMedia('(max-width: 700px)').matches && !prefersReduced()) {
    window.scrollTo({ top: album.getBoundingClientRect().top + scrollY + Math.max(0, album.offsetHeight - innerHeight) * .98, behavior });
  } else target.scrollIntoView({ behavior, block: 'start' });
}
