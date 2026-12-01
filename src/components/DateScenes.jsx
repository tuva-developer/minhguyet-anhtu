import { useEffect, useRef, useState } from 'react';
import { motion, useMotionValueEvent, useTransform } from 'framer-motion';
import { ArrowUpRight } from 'lucide-react';
import { Photo, useMedia } from './Media';
import { useEnterProgress, usePresentation, useScene, SceneHUD, seekScene } from './Scene';
import { goTo } from '../lib/motion';
import { story } from '../data/story';

function InvitationReveal({ as = 'div', index, progress, reduced, className, children }) {
  const start = index * .12;
  const opacity = useTransform(progress, [start, start + .64], [0, 1]);
  const y = useTransform(progress, [start, start + .64], [18, 0]);
  const Tag = as === 'header' ? motion.header : as === 'dl' ? motion.dl : motion.div;
  return <Tag className={className} style={reduced ? undefined : { opacity, y }}>{children}</Tag>;
}

function DatePanel({ event, index, count, progress, reduced, active }) {
  const { eventPhotos, site } = useMedia();
  const { compact } = usePresentation();
  const ref = useRef(null);
  const copyRef = useRef(null);
  const paperProgress = useEnterProgress(ref, { duration: .8 });
  // Desktop cards share a sticky viewport: wait for this card to become active
  // so its copy cannot finish revealing behind a different invitation.
  const copyProgress = useEnterProgress(copyRef, { duration: 1, enabled: compact || active });
  const photo = eventPhotos[event.id];
  const start = index / count;
  const fold = useTransform(progress, value => {
    const eased = x => { const p = Math.max(0, Math.min(1, x)); return p * p * p * (p * (p * 6 - 15) + 10); };
    const incoming = index === 0 ? 1 : eased((value - (index - .32) / count) / (.48 / count));
    const outgoing = index === count - 1 ? 0 : eased((value - (index + .68) / count) / (.48 / count));
    return { rotation: 12 * (1 - incoming) - 108 * outgoing, opacity: outgoing >= .99 ? 0 : 1, shade: Math.sin(outgoing * Math.PI) * .55, scale: .96 + .04 * incoming };
  });
  const rotateY = useTransform(fold, value => value.rotation);
  const opacity = useTransform(fold, value => value.opacity);
  const scale = useTransform(fold, value => value.scale);
  const shade = useTransform(fold, value => value.shade);
  const imageScale = useTransform(progress, [start, Math.min(1, start + 1 / count)], [1.06, 1]);
  const paperScale = useTransform(paperProgress, [0, 1], [1.07, 1]);
  const paperRotate = useTransform(paperProgress, [0, 1], [-8, 0]);
  const [day, month, year] = event.date.split('.');
  return <motion.article id={`event-${event.id}`} data-scene-mode={reduced ? 'static' : compact ? 'enter' : 'scroll'} data-event-id={event.id} data-photo-id={photo?.id} className={`date-panel invitation-scene date-theme-${index % 3} ${active || compact ? 'is-active' : ''}`} style={{ '--date-photo-position': photo?.position || '50% 37%', ...(reduced || compact ? {} : { rotateY, opacity, scale, zIndex: count - index }) }} aria-hidden={!compact && !reduced && !active} inert={!compact && !reduced && !active ? '' : undefined}>
    {photo && <motion.div ref={ref} className="date-backdrop" style={reduced ? undefined : compact ? { scale: paperScale, rotateY: paperRotate } : { scale: imageScale }} aria-hidden="true"><Photo photo={photo} sizes="100vmax" alt="" /></motion.div>}<div className="date-backdrop-shade" />
    <span className="date-scene-number">0{index + 1} / {story.schedule.stamp}</span>
    <div ref={copyRef} className="invitation-copy">
      <InvitationReveal as="header" index={0} progress={copyProgress} reduced={reduced} className="invitation-heading"><span>{story.schedule.invitation}</span><h2>{event.name}</h2></InvitationReveal>
      <InvitationReveal index={1} progress={copyProgress} reduced={reduced} className="invitation-calendar">
        <time dateTime={event.dateTime} aria-label={event.date}><span>{day}</span><i aria-hidden="true">.</i><span>{month}</span><span className="invitation-date-year">{year}</span></time>
        <span className="invitation-weekday">{event.weekday}</span>
      </InvitationReveal>
      <InvitationReveal index={2} progress={copyProgress} reduced={reduced} className="invitation-location">
        <span className="invitation-detail-label">{event.locationLabel || 'Địa điểm'}</span>
        <p>{event.title}</p>
        {event.hall && <span className="invitation-hall">{event.hall}</span>}
        {event.address && <span className="invitation-address">{event.address}</span>}
      </InvitationReveal>
      <InvitationReveal as="dl" index={3} progress={copyProgress} reduced={reduced} className="invitation-times">
        <div><dt>{event.receptionTime ? 'Hôn lễ' : 'Bắt đầu tiệc'}</dt><dd>{event.time}</dd></div>
        {event.receptionTime && <div><dt>Đãi tiệc</dt><dd>{event.receptionTime}</dd></div>}
      </InvitationReveal>
    </div>
    {!reduced && !compact && <motion.div className="paper-fold-shade" style={{ opacity: shade }} aria-hidden="true" />}<span className="paper-fold-spine" aria-hidden="true" />
    {compact && <SceneHUD number={story.chapters.event} label={event.name.toUpperCase()} progress={paperProgress}><button className="hud-scroll" onClick={() => goTo(index < count - 1 ? `event-${site.events[index + 1].id}` : 'wishes')}>{index < count - 1 ? story.schedule.next : story.schedule.wishes} <ArrowUpRight size={14} /></button></SceneHUD>}
  </motion.article>;
}

export default function Schedule() {
  const { site } = useMedia();
  const { ref, progress, reduced, compact } = useScene({ mobileMode: 'enter' });
  const [active, setActive] = useState(0);
  const navTouch = useRef(null);
  const count = site.events.length;
  function startTabTouch(event) {
    const touch = event.touches[0], button = event.target.closest('button');
    navTouch.current = event.touches.length === 1 && button ? { x: touch.clientX, y: touch.clientY, button } : null;
  }
  function endTabTouch(event) {
    const start = navTouch.current, end = event.changedTouches[0];
    navTouch.current = null;
    if (!start || !end || event.touches.length || Math.hypot(end.clientX - start.x, end.clientY - start.y) > 10) return;
    // A tab tap should work immediately after a swipe, even when the browser
    // consumes its synthetic click to stop an outstanding scroll animation.
    event.preventDefault();
    start.button.focus({ preventScroll: true });
    requestAnimationFrame(() => goTo(start.button.getAttribute('aria-controls')));
  }
  useMotionValueEvent(progress, 'change', value => { if (!compact) setActive(Math.min(count - 1, Math.floor(value * count))); });
  useEffect(() => {
    if (!compact) return;
    const root = ref.current;
    const panels = [...root.querySelectorAll('.date-panel')];
    let frame;
    const update = () => {
      const edge = (document.querySelector('.masthead')?.getBoundingClientRect().bottom || 0) + 1;
      let current = 0;
      panels.forEach((panel, index) => { if (panel.getBoundingClientRect().top <= edge) current = index; });
      setActive(current);
    };
    const schedule = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(update); };
    const measure = () => {
      panels.forEach(panel => {
        panel.dataset.freeScroll = String(panel.offsetHeight > parseFloat(getComputedStyle(panel).minHeight) + 2);
      });
      schedule();
    };
    const observer = new ResizeObserver(measure);
    observer.observe(root);
    let navigationFrame = 0;
    let gesture = null;
    const touchStart = event => {
      cancelAnimationFrame(navigationFrame);
      if (event.touches.length !== 1 || event.target.closest('input, textarea, select, [role="dialog"], .mobile-date-nav, [data-free-scroll="true"]')) { gesture = null; return; }
      const header = document.querySelector('.masthead')?.getBoundingClientRect().bottom || 0;
      let index = 0, nearest = Infinity;
      panels.forEach((panel, candidate) => {
        const distance = Math.abs(panel.getBoundingClientRect().top - header);
        if (distance < nearest) { nearest = distance; index = candidate; }
      });
      gesture = {
        x: event.touches[0].clientX,
        y: event.touches[0].clientY,
        index,
        entering: root.getBoundingClientRect().top > header + 8,
        maxDrag: panels[index].offsetHeight * .8,
        scrollStart: null,
      };
    };
    const touchMove = event => {
      if (!gesture || event.touches.length !== 1) return;
      const touch = event.touches[0];
      const dy = gesture.y - touch.clientY, dx = gesture.x - touch.clientX;
      if (gesture.scrollStart === null) {
        if (Math.abs(dy) < 8 || Math.abs(dy) < Math.abs(dx) * 1.3) return;
        gesture.scrollStart = window.scrollY;
      }
      // Follow the finger during the swipe, then travel only the remaining distance on release.
      const drag = Math.max(-gesture.maxDrag, Math.min(gesture.maxDrag, dy));
      window.scrollTo({ top: gesture.scrollStart + drag, behavior: 'instant' });
    };
    const touchEnd = event => {
      const start = gesture;
      gesture = null;
      const end = event.changedTouches[0];
      if (!start || !end || event.touches.length || document.body.style.overflow === 'hidden') return;
      const dy = start.y - end.clientY, dx = start.x - end.clientX;
      if (Math.abs(dy) < 40 || Math.abs(dy) < Math.abs(dx) * 1.3) {
        if (start.scrollStart !== null) {
          window.scrollTo({ top: start.scrollStart, behavior: reduced ? 'instant' : 'smooth' });
        }
        return;
      }
      const next = start.entering && dy > 0 ? 0 : start.index + (dy > 0 ? 1 : -1);
      const target = next < 0 ? 'promise' : next >= panels.length ? 'wishes' : panels[next].id;
      // Let the browser finish the touch sequence before starting a scroll.
      navigationFrame = requestAnimationFrame(() => goTo(target));
    };
    const cancelGesture = () => { gesture = null; };
    measure();
    // Fullscreen cards settle one at a time. Oversized content scrolls natively.
    root.addEventListener('touchstart', touchStart, { passive: true });
    root.addEventListener('touchmove', touchMove, { passive: true });
    root.addEventListener('touchend', touchEnd, { passive: true });
    root.addEventListener('touchcancel', cancelGesture, { passive: true });
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', measure);
    return () => {
      cancelAnimationFrame(frame);
      cancelAnimationFrame(navigationFrame);
      observer.disconnect();
      root.removeEventListener('touchstart', touchStart);
      root.removeEventListener('touchmove', touchMove);
      root.removeEventListener('touchend', touchEnd);
      root.removeEventListener('touchcancel', cancelGesture);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', measure);
    };
  }, [compact, ref, count, reduced]);
  return <section id="event" className="film-scene dates-film" ref={ref} style={{ height: reduced || compact ? 'auto' : `${count * 88 + 100}svh` }} aria-label="Ba cuộc hẹn ngày cưới"><div className="film-stage dates-stage" data-active={active}>
    {site.events.map((event, index) => <DatePanel key={event.id} event={event} index={index} count={count} progress={progress} reduced={reduced} active={active === index} />)}
    {compact && <nav className="mobile-date-nav date-tabs" aria-label="Chọn lịch cưới" onTouchStart={startTabTouch} onTouchEnd={endTabTouch} onTouchCancel={() => { navTouch.current = null; }}>{site.events.map((event, index) => <button key={event.id} aria-current={active === index ? 'location' : undefined} aria-controls={`event-${event.id}`} onClick={() => goTo(`event-${event.id}`)}>{event.name}</button>)}</nav>}
    {!compact && <SceneHUD number={story.chapters.event} label={story.schedule.chapter} progress={progress}><div className="scene-tabs date-tabs">{site.events.map((event, index) => <button key={event.id} aria-pressed={active === index} onClick={() => seekScene(ref, (index + .5) / count)}>{event.name}</button>)}</div></SceneHUD>}
    </div></section>;
}
