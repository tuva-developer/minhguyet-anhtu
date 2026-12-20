import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowLeft, ArrowRight, Maximize, Minimize, Pause, Play, X } from 'lucide-react';
import { Photo } from './Media';
import { ease } from '../lib/motion';
import { useLanguage } from './Language';

export function Modal({ children, onClose, onEscape = onClose, label, className = '', backdropClassName = '', descriptionId }) {
  const { ui } = useLanguage();
  const dialog = useRef(null);
  useEffect(() => {
    const previous = document.activeElement;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    (dialog.current.querySelector('button') || dialog.current).focus({ preventScroll: true });
    return () => {
      document.body.style.overflow = overflow;
      if (previous?.isConnected) previous.focus({ preventScroll: true });
    };
  }, []);
  useEffect(() => {
    const onKey = event => {
      if (event.key === 'Escape') { event.preventDefault(); onEscape(); }
      if (event.key !== 'Tab') return;
      const nodes = [...dialog.current.querySelectorAll('button, a[href], input, textarea, select, [tabindex="0"]')].filter(el => !el.disabled && el.getClientRects().length);
      const first = nodes[0], last = nodes[nodes.length - 1];
      if (!first) { event.preventDefault(); dialog.current.focus(); }
      else if (event.shiftKey && (document.activeElement === first || document.activeElement === dialog.current)) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onEscape]);
  return <motion.div className={`modal-backdrop ${backdropClassName}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: .25 }} onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
    <motion.div ref={dialog} className={`modal-content ${className}`} role="dialog" aria-modal="true" aria-label={label} aria-describedby={descriptionId} tabIndex={-1} initial={{ y: 24 }} animate={{ y: 0 }} exit={{ y: 16 }} transition={{ duration: .35, ease }}>
      <button className="modal-close" onClick={onClose} aria-label={ui.close}><X size={21} strokeWidth={1.5} /></button>{children}
    </motion.div>
  </motion.div>;
}

// The asset manifest orders its responsive sources from smallest to largest.
function quickPhotoSource(photo) {
  return photo.srcSet?.split(',', 1)[0].trim().split(/\s+/)[0] || photo.src;
}

function FullscreenPhoto({ photo, nextSrc, onReady, initiallyDecoded }) {
  const { ui } = useLanguage();
  const [shown, setShown] = useState(() => initiallyDecoded ? { photo, src: photo.src } : null);
  const [failedSrc, setFailedSrc] = useState(null);
  const previewSrc = quickPhotoSource(photo);
  const loading = shown?.photo.src !== photo.src;
  const startingSrc = failedSrc === previewSrc ? photo.src : previewSrc;
  const detailSrc = failedSrc === photo.src ? shown?.src : photo.src;
  const requestedSrc = loading ? startingSrc : detailSrc;
  const requested = shown?.src === requestedSrc ? null : { photo, src: requestedSrc };
  const frames = [shown, requested].filter(Boolean);

  useEffect(() => {
    const connection = navigator.connection;
    if (loading || !nextSrc || connection?.saveData || ['slow-2g', '2g'].includes(connection?.effectiveType)) return;
    const timer = setTimeout(() => {
      const image = new Image();
      image.fetchPriority = 'low';
      image.src = nextSrc;
    }, 450);
    return () => clearTimeout(timer);
  }, [loading, nextSrc, photo.src]);

  async function showWhenDecoded(event, frame) {
    const image = event.currentTarget;
    try {
      await image.decode();
    } catch {
      // The browser can still paint a successfully loaded image.
    }
    if (!image.isConnected || !image.naturalWidth) return;
    setShown(frame);
    onReady(frame.photo.src);
  }

  return <div className="viewer-surface">
    {frames.map(frame => {
      const pending = frame === requested;
      // A broken preview can fall back to the full file. If the full file
      // fails after a preview is already visible, keep the visible preview.
      const canRecover = pending && (frame.src !== photo.src || !loading);
      return <div className={`fullscreen-photo-frame${pending ? ' is-pending' : ''}`} key={frame.src} aria-hidden={pending || undefined}>
        <Photo photo={frame.photo} source={frame.src} showStatus priority fullResolution
          fetchPriority={pending && !loading ? 'low' : undefined}
          onLoad={pending ? event => showWhenDecoded(event, frame) : undefined}
          onError={canRecover ? () => setFailedSrc(frame.src) : undefined} />
      </div>;
    })}
    {loading && <div className="fullscreen-photo-loading" key={photo.src} role="status">
      <span className="fullscreen-photo-spinner" aria-hidden="true" />
      <span>{ui.loadingPhoto}</span>
    </div>}
  </div>;
}

export function PhotoViewer({ photos, selection, onSelect, onClose }) {
  const { story, ui } = useLanguage();
  const [auto, setAuto] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [readyFullscreenSrc, setReadyFullscreenSrc] = useState(null);
  const viewer = useRef(null);
  const fullscreenInitialSrc = useRef(null);
  const touch = useRef(null);
  const reduced = useReducedMotion();
  const index = Math.max(0, photos.findIndex(photo => photo.id === selection.id));
  const photo = photos[index];
  const hasPhoto = Boolean(photo);
  const many = photos.length > 1;
  const next = useCallback(() => { if (photos.length > 1) onSelect(photos[(index + 1) % photos.length].id); }, [photos, index, onSelect]);
  const prev = useCallback(() => { if (photos.length > 1) onSelect(photos[(index + photos.length - 1) % photos.length].id); }, [photos, index, onSelect]);
  useEffect(() => {
    const key = event => { if (event.key === 'ArrowRight') next(); if (event.key === 'ArrowLeft') prev(); };
    window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key);
  }, [next, prev]);
  const waitingForPhoto = fullscreen && readyFullscreenSrc !== photo?.src;
  useEffect(() => {
    if (!auto || !many || waitingForPhoto) return;
    const timer = setInterval(next, 3500);
    return () => clearInterval(timer);
  }, [auto, many, next, waitingForPhoto]);
  useEffect(() => {
    const dialog = viewer.current?.closest('.photo-dialog');
    if (!dialog) return;
    const syncFullscreen = () => setFullscreen(document.fullscreenElement === dialog);
    document.addEventListener('fullscreenchange', syncFullscreen);
    return () => document.removeEventListener('fullscreenchange', syncFullscreen);
  }, [hasPhoto]);

  async function enterFullscreen() {
    const dialog = viewer.current.closest('.photo-dialog');
    const current = viewer.current.querySelector('.viewer-surface img');
    fullscreenInitialSrc.current = current?.complete && current.naturalWidth ? current.getAttribute('src') : null;
    setReadyFullscreenSrc(fullscreenInitialSrc.current);
    try {
      if (document.fullscreenEnabled && dialog.requestFullscreen) await dialog.requestFullscreen();
    } catch {
      // A browser or embedded frame may deny native fullscreen.
    }
    if (dialog.isConnected) setFullscreen(true);
  }

  function exitFullscreen() {
    if (document.fullscreenElement === viewer.current?.closest('.photo-dialog')) {
      void document.exitFullscreen().catch(() => {});
    } else {
      setFullscreen(false);
    }
  }

  if (!photo) return null;
  const layoutId = !reduced && photo.id === selection.initialId ? `${selection.origin}-${photo.id}` : undefined;
  const fullscreenLabel = fullscreen ? ui.exitFullscreen : ui.enterFullscreen;
  return <Modal label={ui.weddingAlbum} onClose={onClose} onEscape={fullscreen ? exitFullscreen : onClose}
    className={`photo-dialog${fullscreen ? ' is-fullscreen' : ''}`} backdropClassName={fullscreen ? 'photo-fullscreen-backdrop' : ''}>
    <button type="button" className="photo-fullscreen-toggle" onClick={fullscreen ? exitFullscreen : enterFullscreen} aria-label={fullscreenLabel} title={fullscreenLabel}>
      {fullscreen ? <Minimize size={18} /> : <Maximize size={18} />}
    </button>
  <div ref={viewer} className="photo-viewer" onTouchStart={event => { touch.current = event.touches[0]?.clientX ?? null; }} onTouchEnd={event => { const end = event.changedTouches[0]?.clientX; if (touch.current !== null && end !== undefined && Math.abs(end - touch.current) > 50) end < touch.current ? next() : prev(); touch.current = null; }}>
    <div className="viewer-heading"><span>{story.album.viewer}</span><small>{String(index + 1).padStart(2, '0')} / {String(photos.length).padStart(2, '0')}</small></div>
    {fullscreen ? (
      <FullscreenPhoto photo={photo} nextSrc={many ? quickPhotoSource(photos[(index + 1) % photos.length]) : undefined}
        onReady={setReadyFullscreenSrc} initiallyDecoded={fullscreenInitialSrc.current === photo.src} />
    ) : (
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={photo.id} className="viewer-surface" layoutId={layoutId}
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          transition={{ duration: .25, layout: { duration: .45, ease } }}>
          <Photo showStatus photo={photo} priority fullResolution />
        </motion.div>
      </AnimatePresence>
    )}
    {many && <><button className="photo-nav prev" onClick={prev} aria-label={ui.previousPhoto}><ArrowLeft size={23} strokeWidth={1.4} /></button><button className="photo-nav next" onClick={next} aria-label={ui.nextPhoto}><ArrowRight size={23} strokeWidth={1.4} /></button></>}
    <div className="photo-caption">{many && <button className="slideshow-button" onClick={() => setAuto(value => !value)} aria-label={auto ? ui.pauseSlideshow : ui.playSlideshow}>{auto ? <Pause size={15} /> : <Play size={15} />}<span>{auto ? ui.pause : ui.slideshow}</span></button>}<small>{index + 1} / {photos.length}</small></div>
  </div></Modal>;
}
