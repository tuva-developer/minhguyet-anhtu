import { useCallback, useEffect, useRef, useState } from 'react';
import { animate, AnimatePresence, LayoutGroup, MotionConfig, useMotionValue } from 'framer-motion';
import { wedding } from './data/site';
import { MediaProvider, useMedia } from './components/Media';
import Header from './components/Header';
import { Colophon } from './components/Editorial';
import { Cover, Letter } from './components/SoiDuyen';
import Families from './components/Families';
import { StoryFlow, RedThread } from './components/StoryFlow';
import Album from './components/Montage';
import Schedule from './components/DateScenes';
import Guestbook from './components/Guestbook';
import { PhotoViewer } from './components/Dialogs';
import OpeningSequence, { shouldPlayOpening } from './components/OpeningSequence';
import { OPENING_TIMELINE } from './lib/openingTimeline';
import { prefersReduced } from './lib/motion';
import { PresentationProvider } from './components/Scene';
import { LanguageProvider, useLanguage } from './components/Language';
import DesktopMotion from './components/DesktopMotion';

function Magazine() {
  const { ui } = useLanguage();
  const { site, photos } = useMedia();
  const [opening, setOpening] = useState(shouldPlayOpening);
  const [coverRevealing, setCoverRevealing] = useState(!opening);
  const openingProgress = useMotionValue(opening ? 0 : 1);
  const openingAnimation = useRef(null);
  const startCoverReveal = useCallback(() => setCoverRevealing(true), []);
  const finishOpening = useCallback(() => { openingAnimation.current?.stop(); openingAnimation.current = null; openingProgress.set(1); setCoverRevealing(true); setOpening(false); }, [openingProgress]);
  useEffect(() => {
    if (!coverRevealing || openingProgress.get() >= 1) return;
    if (prefersReduced()) { finishOpening(); return; }
    let cancelled = false;
    const animation = animate(openingProgress, 1, { duration: OPENING_TIMELINE.duration, ease: 'linear' });
    openingAnimation.current = animation;
    animation.then(() => { if (!cancelled) finishOpening(); });
    return () => { cancelled = true; animation.stop(); if (openingAnimation.current === animation) openingAnimation.current = null; };
  }, [coverRevealing, openingProgress, finishOpening]);
  const [modal, setModal] = useState(null);
  const [selection, setSelection] = useState(null);
  const [playing, setPlaying] = useState(false);
  const [loadingAudio, setLoadingAudio] = useState(false);
  const [audioError, setAudioError] = useState('');
  const audio = useRef(null);
  const main = useRef(null);
  const close = useCallback(() => setModal(null), []);
  const openPhoto = useCallback((id, origin = 'gallery') => {
    setSelection({ id, initialId: id, origin }); setModal('photo');
  }, []);
  const onSelect = useCallback(id => setSelection(previous => ({ ...previous, id })), []);
  useEffect(() => { if (!photos.length && modal === 'photo') setModal(null); }, [photos.length, modal]);
  useEffect(() => {
    const music = audio.current;
    if (!music || !site.musicUrl) return;

    function stopListening() {
      window.removeEventListener('wheel', playOnWheel, true);
      window.removeEventListener('touchend', playAfterGesture, true);
      window.removeEventListener('click', playAfterGesture, true);
      window.removeEventListener('keydown', playAfterGesture, true);
    }
    function playOnWheel(event) {
      if (!event.isTrusted || event.target?.closest?.('.opening-intro') || event.ctrlKey || event.metaKey || event.shiftKey || !event.deltaY || Math.abs(event.deltaX) >= Math.abs(event.deltaY)) return;
      window.removeEventListener('wheel', playOnWheel, true);
      if (music.paused) tryAutoplay();
    }
    function playAfterGesture(event) {
      if (!event.isTrusted || event.target?.closest?.('.sound-button, .opening-intro, .language-switch')) return;
      if (event.type === 'keydown' && (event.repeat || event.ctrlKey || event.metaKey || event.altKey || ['Tab', 'Escape'].includes(event.key))) return;
      if (event.type === 'touchend') window.removeEventListener('touchend', playAfterGesture, true);
      if (music.paused) tryAutoplay();
    }
    function tryAutoplay() {
      music.play().catch(error => {
        if (error.name !== 'NotAllowedError' && error.name !== 'AbortError') stopListening();
      });
    }

    music.volume = .55;
    window.addEventListener('wheel', playOnWheel, { capture: true, passive: true });
    window.addEventListener('touchend', playAfterGesture, { capture: true, passive: true });
    window.addEventListener('click', playAfterGesture, true);
    window.addEventListener('keydown', playAfterGesture, true);
    // If a scroll gesture is blocked by autoplay policy, keep click and keyboard as fallbacks.
    music.addEventListener('play', stopListening, { once: true });
    if (!music.paused) stopListening();
    return () => {
      stopListening();
      music.removeEventListener('play', stopListening);
    };
  }, [site.musicUrl]);
  async function playMusic() {
    const music = audio.current;
    if (!site.musicUrl || !music?.paused) return;
    setAudioError('');
    setLoadingAudio(true);
    try { music.volume = .55; await music.play(); }
    catch { setAudioError('musicRetry'); }
    finally { setLoadingAudio(false); }
  }
  function toggleMusic() {
    if (!audio.current || loadingAudio) return;
    if (!audio.current.paused) { audio.current.pause(); return; }
    playMusic();
  }
  return <PresentationProvider ready={!opening}><LayoutGroup id="wedding-magazine">
    <DesktopMotion />
    <div className="wedding-content" inert={opening ? '' : undefined}>
    <a className="skip-link" href="#couple">{ui.skipContent}</a>
    <Header playing={playing} loading={loadingAudio} onMusic={toggleMusic} />
    <main ref={main} className="soi-duyen">
      <StoryFlow><Cover openingProgress={openingProgress} /><Families /><Letter /><Album onPhoto={openPhoto} /></StoryFlow>
      <Schedule />
      <Guestbook />
      <Colophon />
      <RedThread target={main} />
    </main>
    <audio id="music" ref={audio} src={site.musicUrl || undefined} loop preload="none"
      onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)}
      onError={() => { setPlaying(false); setAudioError('musicUnavailable'); }} />
    {audioError && <div className="audio-notice" role="status"><span>{ui[audioError]}</span><button onClick={() => setAudioError('')} aria-label={ui.dismissMusic}>×</button></div>}
    <AnimatePresence>
      {modal === 'photo' && selection && photos.length > 0 && <PhotoViewer photos={photos} selection={selection} onSelect={onSelect} onClose={close} />}
    </AnimatePresence>
    </div>
    {opening && <OpeningSequence progress={openingProgress} onReveal={startCoverReveal} onComplete={finishOpening} onPlayMusic={playMusic} />}
  </LayoutGroup></PresentationProvider>;
}

export default function App({ site = wedding }) {
  return <LanguageProvider groom={site.groom} bride={site.bride}><MotionConfig reducedMotion="user"><MediaProvider site={site}><Magazine /></MediaProvider></MotionConfig></LanguageProvider>;
}
