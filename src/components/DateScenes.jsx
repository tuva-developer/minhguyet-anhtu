import { useEffect, useRef, useState } from 'react';
import { motion, useMotionValueEvent, useTransform } from 'framer-motion';
import { ArrowUpRight, MapPin } from 'lucide-react';
import { Photo, useMedia } from './Media';
import { useEnterProgress, usePresentation, useScene, SceneHUD, seekScene } from './Scene';
import { goTo } from '../lib/motion';
import { useLanguage } from './Language';

function InvitationReveal({ as = 'div', index, progress, reduced, className, children }) {
  const start = index * .12;
  const opacity = useTransform(progress, [start, start + .64], [0, 1]);
  const y = useTransform(progress, [start, start + .64], [18, 0]);
  const Tag = as === 'header' ? motion.header : as === 'dl' ? motion.dl : motion.div;
  return <Tag className={className} style={reduced ? undefined : { opacity, y }}>{children}</Tag>;
}

function InvitationAddress({ address, mapQuery, mapUrl }) {
  const { ui } = useLanguage();
  if (!address) return null;
  if (!mapUrl && !mapQuery) return <span className="invitation-address">{address}</span>;

  const href = mapUrl || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapQuery)}`;
  return <a className="invitation-address invitation-map" href={href} target="_blank" rel="noopener noreferrer" aria-label={`${ui.openMap}: ${address}`}>
    <MapPin size={14} aria-hidden="true" />
    <span>{address}</span>
    <ArrowUpRight size={12} aria-hidden="true" />
  </a>;
}

function DatePanel({ event, index, count, progress, reduced, active }) {
  const { story, ui } = useLanguage();
  const { eventPhotos, site } = useMedia();
  const { compact } = usePresentation();
  const copyRef = useRef(null);
  const staticCard = reduced || compact;
  // Desktop cards share a sticky viewport: wait for this card to become active
  // so its copy cannot finish revealing behind a different invitation.
  const copyProgress = useEnterProgress(copyRef, { duration: 1, immediate: compact, enabled: active });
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
  const [day, month, year] = event.date.split('.');
  return <motion.article id={`event-${event.id}`} data-scene-mode={staticCard ? 'static' : 'scroll'} data-event-id={event.id} data-photo-id={photo?.id} className={`date-panel invitation-scene date-theme-${index % 3} ${active || compact ? 'is-active' : ''}`} style={{ '--date-photo-position': photo?.position || '50% 37%', ...(staticCard ? {} : { rotateY, opacity, scale, zIndex: count - index }) }} aria-hidden={!staticCard && !active} inert={!staticCard && !active ? '' : undefined}>
    {photo && <motion.div className="date-backdrop" style={staticCard ? undefined : { scale: imageScale }} aria-hidden="true"><Photo photo={photo} sizes="100vmax" alt="" /></motion.div>}<div className="date-backdrop-shade" />
    <span className="date-scene-number">0{index + 1} / {story.schedule.stamp}</span>
    <div ref={copyRef} className="invitation-copy">
      <InvitationReveal as="header" index={0} progress={copyProgress} reduced={staticCard} className="invitation-heading"><span>{story.schedule.invitation}</span><h2>{event.name}</h2></InvitationReveal>
      <InvitationReveal index={1} progress={copyProgress} reduced={staticCard} className="invitation-calendar">
        <time dateTime={event.dateTime} aria-label={event.date}><span>{day}</span><i aria-hidden="true">.</i><span>{month}</span><i aria-hidden="true">.</i><span>{year}</span></time>
        <span className="invitation-weekday">{event.weekday}</span>
      </InvitationReveal>
      <InvitationReveal index={2} progress={copyProgress} reduced={staticCard} className={event.ceremonyAddress ? 'invitation-location invitation-location-pair' : 'invitation-location'}>
        {event.ceremonyAddress && <div>
          <span className="invitation-detail-label">{ui.ceremonyVenue}</span>
          <p>{ui.familyHome}</p>
          <InvitationAddress address={event.ceremonyAddress} mapQuery={event.ceremonyMapQuery || event.ceremonyAddress} />
        </div>}
        <div>
          <span className="invitation-detail-label">{event.locationLabel || (event.ceremonyAddress ? ui.receptionVenue : ui.venue)}</span>
          <div>
            <p>{event.title}</p>
            {event.hall && <span className="invitation-hall">{event.hall}</span>}
          </div>
          <InvitationAddress address={event.address} mapQuery={event.mapQuery} mapUrl={event.mapUrl} />
        </div>
      </InvitationReveal>
      <InvitationReveal as="dl" index={3} progress={copyProgress} reduced={staticCard} className="invitation-times">
        <div><dt>{event.receptionTime ? ui.ceremony : ui.receptionStarts}</dt><dd>{event.time}</dd></div>
        {event.receptionTime && <div><dt>{ui.reception}</dt><dd>{event.receptionTime}</dd></div>}
      </InvitationReveal>
    </div>
    {!reduced && !compact && <motion.div className="paper-fold-shade" style={{ opacity: shade }} aria-hidden="true" />}<span className="paper-fold-spine" aria-hidden="true" />
    {compact && <SceneHUD number={story.chapters.event} label={event.name.toUpperCase()}><button className="hud-scroll" onClick={() => goTo(index < count - 1 ? `event-${site.events[index + 1].id}` : 'wishes', true)}>{index < count - 1 ? story.schedule.next : story.schedule.wishes} <ArrowUpRight size={14} /></button></SceneHUD>}
  </motion.article>;
}

export default function Schedule() {
  const { story, ui } = useLanguage();
  const { site } = useMedia();
  const { ref, progress, reduced, compact } = useScene({ mobileMode: 'static' });
  const [active, setActive] = useState(0);
  const count = site.events.length;
  useMotionValueEvent(progress, 'change', value => { if (!compact) setActive(Math.min(count - 1, Math.floor(value * count))); });
  useEffect(() => {
    if (!compact) return;
    const root = ref.current;
    const panels = [...root.querySelectorAll('.date-panel')];
    let frame = 0;
    const update = () => {
      frame = 0;
      const edge = (document.querySelector('.masthead')?.getBoundingClientRect().bottom || 0) + 1;
      let current = 0;
      panels.forEach((panel, index) => { if (panel.getBoundingClientRect().top <= edge) current = index; });
      setActive(current);
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(update); };
    const observer = new ResizeObserver(schedule);
    observer.observe(root);
    schedule();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, [compact, ref, count]);
  return <section id="event" className="film-scene dates-film" ref={ref} style={{ height: reduced || compact ? 'auto' : `${count * 88 + 100}svh` }} aria-label={ui.weddingEvents}><div className="film-stage dates-stage" data-active={active}>
    {site.events.map((event, index) => <DatePanel key={event.id} event={event} index={index} count={count} progress={progress} reduced={reduced} active={active === index} />)}
    {compact && <nav className="mobile-date-nav date-tabs" aria-label={ui.chooseEvent}>{site.events.map((event, index) => <button key={event.id} aria-current={active === index ? 'location' : undefined} aria-controls={`event-${event.id}`} onClick={() => goTo(`event-${event.id}`, true)}>{event.shortName || event.name}</button>)}</nav>}
    {!compact && <SceneHUD number={story.chapters.event} label={story.schedule.chapter} progress={progress}><div className="scene-tabs date-tabs">{site.events.map((event, index) => <button key={event.id} aria-pressed={active === index} onClick={() => seekScene(ref, (index + .5) / count)}>{event.name}</button>)}</div></SceneHUD>}
    </div></section>;
}
