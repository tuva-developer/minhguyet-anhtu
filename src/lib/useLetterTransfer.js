import { useLayoutEffect } from 'react';

export const ALBUM_DOCK_PROGRESS = .08;

const clamp = value => Math.max(0, Math.min(1, value));
const ease = value => { const p = clamp(value); return p * p * p * (p * (p * 6 - 15) + 10); };

// Move only the photograph. Its paper mount remains in normal document flow
// and provides untransformed measurements. A native scroll
// listener writes the pose and ownership gate together, before the next paint.
export default function useLetterTransfer(rootRef, enabled, photoKey) {
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root || !enabled) return;
    const slot = root.querySelector('.reading-image-slot');
    const figure = slot?.querySelector('.reading-image');
    const image = figure?.querySelector('.reading-photo-window');
    const letter = root.querySelector('.reading-film');
    const album = root.querySelector('.reel-film');
    if (!slot || !figure || !image || !letter || !album) return;
    let geometry, disposed = false, lastPose = '';
    const update = () => {
      if (!geometry || disposed) return;
      const { start, end, top, left, width, height, targetLeft, targetTop, targetWidth, targetHeight } = geometry;
      const scroll = window.scrollY;
      const phase = scroll <= start ? 'reading' : scroll >= end ? 'docked' : 'travelling';
      root.dataset.letterTransfer = phase;
      image.style.visibility = phase === 'docked' ? 'hidden' : '';
      if (phase === 'docked') return;
      const p = ease((scroll - start) / (end - start));
      const pose = [p, scroll > start ? scroll : 0].join(':');
      if (pose === lastPose) return;
      lastPose = pose;
      figure.style.setProperty('--letter-transfer', p);
      image.style.setProperty('--letter-blend', ease((p - .25) / .65));
      if (phase === 'reading') {
        image.style.transform = 'none';
        image.style.width = '100%';
        image.style.height = '100%';
        image.style.willChange = 'auto';
        return;
      }
      const currentMount = figure.getBoundingClientRect();
      const x = left + (targetLeft - left) * p * p - currentMount.left - figure.clientLeft;
      // Compensate native document travel once the photograph leaves its slot.
      // Its viewport path then moves in just one direction toward the album.
      const y = top - start + (targetTop - (top - start)) * p - currentMount.top - figure.clientTop;
      image.style.transform = `translate3d(${x}px, ${y}px, 0) rotate(${-6 * p}deg)`;
      image.style.width = `${width + (targetWidth - width) * p}px`;
      image.style.height = `${height + (targetHeight - height) * p}px`;
      image.style.willChange = 'transform';
    };
    const measure = () => {
      if (disposed) return;
      const r = figure.getBoundingClientRect();
      const letterTop = letter.getBoundingClientRect().top + window.scrollY;
      const albumTop = album.getBoundingClientRect().top + window.scrollY;
      const top = r.top + figure.clientTop + window.scrollY;
      const h = window.innerHeight, w = root.clientWidth;
      const start = letterTop + Math.max(100, Math.min(h * .22, top - letterTop - h * .1));
      const end = albumTop + Math.max(1, album.offsetHeight - h) * ALBUM_DOCK_PROGRESS;
      if (end <= start) return;
      geometry = { start, end, top, left: r.left + figure.clientLeft, width: figure.clientWidth, height: figure.clientHeight,
        targetLeft: root.getBoundingClientRect().left + w * .35,
        targetTop: h * .23, targetWidth: w * .3, targetHeight: h * .59 };
      root.dataset.letterTransferStart = String(start);
      root.dataset.letterTransferEnd = String(end);
      lastPose = '';
      update();
    };
    const observer = new ResizeObserver(measure);
    observer.observe(root);
    observer.observe(slot);
    observer.observe(root.querySelector('.reading-spread'));
    const copy = root.querySelector('.reading-content');
    if (copy) observer.observe(copy);
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', measure);
    document.fonts.addEventListener('loadingdone', measure);
    measure();
    document.fonts.ready.then(measure);
    return () => {
      disposed = true;
      observer.disconnect();
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', measure);
      document.fonts.removeEventListener('loadingdone', measure);
      delete root.dataset.letterTransfer;
      delete root.dataset.letterTransferStart;
      delete root.dataset.letterTransferEnd;
      figure.style.removeProperty('--letter-transfer');
      for (const name of ['transform', 'width', 'height', 'visibility', 'will-change', '--letter-blend']) image.style.removeProperty(name);
    };
  }, [rootRef, enabled, photoKey]);
}
