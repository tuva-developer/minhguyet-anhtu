import { motion, useTransform } from 'framer-motion';
import { useRef } from 'react';
import { ArrowDown, ArrowUpRight } from 'lucide-react';
import { CinemaPhoto, Photo, PaperMonogram, useMedia } from './Media';
import { useScene, useEnterProgress, usePresentation, SceneHUD } from './Scene';
import { goTo } from '../lib/motion';
import { interval, OPENING_TIMELINE } from '../lib/openingTimeline';
import CoverCamera from './CoverCamera';
import { useLanguage } from './Language';

export function Cover({ openingProgress }) {
  const { story, ui } = useLanguage();
  const { site, cover, mobileCover } = useMedia();
  const { ref, progress, reduced, compact } = useScene({ mobileMode: 'static' });
  const coverPhoto = compact ? mobileCover : cover;
  const scrollMotion = !compact && !reduced;
  const revelationRef = useRef(null);
  const revelationEntry = useEnterProgress(revelationRef, { duration: 1.1, enabled: compact });
  const revelationCatX = useTransform(revelationEntry, [0, .56], [-22, 0]);
  const revelationCatRotate = useTransform(revelationEntry, [0, .36, .64], [-9, 2, 0]);
  const revelationCatOpacity = useTransform(revelationEntry, [0, .28], [0, 1]);
  const revelationTextY = useTransform(revelationEntry, [.12, .68], [14, 0]);
  const revelationTextOpacity = useTransform(revelationEntry, [.12, .54], [0, 1]);
  const revelationBodyY = useTransform(revelationEntry, [.28, .79], [10, 0]);
  const revelationBodyOpacity = useTransform(revelationEntry, [.28, .68], [0, 1]);
  const revelationPhotoY = useTransform(revelationEntry, [.38, 1], [24, 0]);
  const revelationPhotoScale = useTransform(revelationEntry, [.38, 1], [.96, 1]);
  const revelationPhotoRotate = useTransform(revelationEntry, [.38, 1], [-6, 0]);
  const revelationPhotoOpacity = useTransform(revelationEntry, [.38, .92], [0, 1]);
  const animateRevelation = compact && !reduced;
  const revelationTextStyle = animateRevelation ? { opacity: revelationTextOpacity, y: revelationTextY } : undefined;
  const upperX = useTransform(progress, [0, .12, .55], ['0%', '-2%', '-110%']);
  const lowerX = useTransform(progress, [0, .12, .55], ['0%', '2%', '110%']);
  const namesOpacity = useTransform(progress, [.18, .5], [1, 0]);
  const quoteOpacity = useTransform(progress, [.48, .7], [0, 1]);
  const quoteY = useTransform(progress, [.48, .8], [60, 0]);
  const entry = useTransform(openingProgress, value => 1 - Math.pow(1 - interval(value, OPENING_TIMELINE.namesStart, OPENING_TIMELINE.namesEnd), 3));
  const entryUpperX = useTransform(entry, [0, 1], ['-60vw', '0vw']);
  const entryLowerX = useTransform(entry, [0, 1], ['60vw', '0vw']);
  const entryOpacity = useTransform(openingProgress, [.04, .25], [0, 1]);
  // Complete the cover's own gesture before the profile page arrives.
  const retreat = useTransform(progress, p => {
    const t = Math.max(0, Math.min(1, (p - .28) / .62));
    return t * t * t * (t * (t * 6 - 15) + 10);
  });
  const photoLeft = useTransform(retreat, [0, 1], ['0%', '50%']);
  // A landscape keeps both people in the cover photograph. CSS viewport units
  // resize the end frame without changing the crop mode halfway through.
  const photoTop = useTransform(retreat, t => `calc(${t * 50}% - min(${t * 31}svh, ${t * 14.6667}vw))`);
  const photoWidth = useTransform(retreat, [0, 1], ['100%', '44%']);
  const photoHeight = useTransform(retreat, t => `calc(${(1 - t) * 100}% + min(${t * 62}svh, ${t * 29.3333}vw))`);
  const photoRotate = useTransform(retreat, [0, 1], [0, 4]);
  const revelation = <>
    <motion.span className="cinema-kicker" style={revelationTextStyle}>{story.cover.kicker}</motion.span>
    <motion.p style={revelationTextStyle}>{story.cover.title[0]}<br /><em>{story.cover.title[1]}</em></motion.p>
    <motion.span className="hero-promise" style={animateRevelation ? { opacity: revelationBodyOpacity, y: revelationBodyY } : undefined}>{story.cover.body}</motion.span>
    <motion.span className="hero-revelation-cat" aria-hidden="true" style={animateRevelation ? { opacity: revelationCatOpacity, x: revelationCatX, rotate: revelationCatRotate } : undefined}>
      <img src="/images/banhbao/banhbao-yawn-sticker.webp" width="384" height="512" alt="" loading="lazy" decoding="async" />
    </motion.span>
  </>;
  return <section id="home" className="film-scene hero-film" ref={ref} aria-label={story.cover.prelude}>
    <div className="film-stage hero-stage">
      <div className="hero-aura" /><span className="hero-year" aria-hidden="true">20<br />27</span>
      <motion.div className="hero-window" style={reduced || compact ? { left: '0%', top: '0%', width: '100%', height: '100%', rotate: 0 } : { left: photoLeft, top: photoTop, width: photoWidth, height: photoHeight, rotate: photoRotate }}>{coverPhoto ? reduced ? <CinemaPhoto photo={coverPhoto} priority /> : <CoverCamera photo={coverPhoto} progress={openingProgress} scroll={progress} compact={compact} /> : <PaperMonogram />}<div className="hero-window-shade" /></motion.div>
      <motion.div className="cinema-names" style={{ opacity: scrollMotion ? namesOpacity : 1 }}>
        <h1 aria-label={`${site.groomFull} ${ui.and} ${site.brideFull}`}>
          <motion.span className="name-upper" style={{ x: scrollMotion ? upperX : 0 }}><motion.span className="name-enter" style={reduced ? { x: 0, opacity: 1 } : { x: entryUpperX, opacity: entryOpacity }}>{site.groom}</motion.span></motion.span>
          {compact && <motion.span className="name-connector" aria-hidden="true" style={reduced ? undefined : { opacity: entryOpacity }}>and</motion.span>}
          <motion.span className="name-lower" style={{ x: scrollMotion ? lowerX : 0 }}><motion.span className="name-enter" style={reduced ? { x: 0, opacity: 1 } : { x: entryLowerX, opacity: entryOpacity }}>{site.bride}</motion.span></motion.span>
        </h1>
      </motion.div>
      {scrollMotion && <motion.div className="hero-revelation" style={{ opacity: quoteOpacity, y: quoteY }}>{revelation}</motion.div>}
      <div className="hero-meta">
        <motion.span className="hero-prelude" style={{ opacity: scrollMotion ? namesOpacity : 1 }}>{story.cover.prelude}</motion.span>
        <button className="cinema-quick-date" onClick={() => goTo('event')}><span className="cover-date-range">26.12.2026 — 30.01.2027</span><span className="cover-date-action">{story.actions.calendar} <ArrowUpRight size={15} /></span></button>
      </div>
      <SceneHUD number={story.chapters.home} label={story.cover.chapter} progress={progress}><button className="hud-scroll" onClick={() => goTo(compact ? 'cover-revelation' : 'couple')}>{story.cover.next} <ArrowDown size={14} /></button></SceneHUD>
    </div>
    {compact && <div id="cover-revelation" className="film-stage hero-revelation-stage">
      <div ref={revelationRef} className="hero-revelation">{revelation}</div>
      <motion.div className="hero-revelation-photo" style={animateRevelation ? { opacity: revelationPhotoOpacity, y: revelationPhotoY, scale: revelationPhotoScale, rotate: revelationPhotoRotate } : undefined}>
        {cover ? <Photo photo={cover} /> : <PaperMonogram />}
      </motion.div>
      <SceneHUD number={story.chapters.home} label={story.cover.chapter}><button className="hud-scroll" onClick={() => goTo('couple')}>{story.cover.next} <ArrowDown size={14} /></button></SceneHUD>
    </div>}
  </section>;
}

function LitPhrase({ children, index, progress, reduced }) {
  const start = .08 + index * .12;
  const opacity = useTransform(progress, [start, start + .3], [0, 1]);
  const y = useTransform(progress, [start, start + .6], ['110%', '0%']);
  return <span className="letter-title-line"><motion.span style={reduced ? undefined : { opacity, y }}>{children}</motion.span></span>;
}

function LetterParagraph({ children, index, progress, reduced }) {
  const start = .14 + index * .12;
  const opacity = useTransform(progress, [start, start + .48], [0, 1]);
  const y = useTransform(progress, [start, Math.min(1, start + .55)], [12, 0]);
  return <motion.p className="reading-paragraph" style={reduced ? undefined : { opacity, y }}>{children}</motion.p>;
}

export function Letter() {
  const { story } = useLanguage();
  const { couple, albumLead } = useMedia();
  const { reduced, compact } = usePresentation();
  const textRef = useRef(null), imageRef = useRef(null);
  const textEntry = useEnterProgress(textRef, { duration: 1.2 });
  const imageEntry = useEnterProgress(imageRef, { duration: 1.2 });
  const phrases = story.letter.title;
  const paperY = useTransform(textEntry, [0, .8], [26, 0]);
  const paperOpacity = useTransform(textEntry, [0, .35], [0, 1]);
  const imageOpacity = useTransform(imageEntry, [0, .2], [0, 1]);
  const photoScale = useTransform(imageEntry, [.08, 1], [1.14, 1]);
  const curtain = useTransform(imageEntry, [0, .8], ['0%', '103%']);
  const curtainAccent = useTransform(imageEntry, [.12, .95], ['0%', '103%']);
  return <section id="opening" className="film-scene reading-film" data-scene-mode={reduced ? 'static' : 'enter'}><div className="film-stage reading-stage">
    <div className={`reading-spread ${couple ? '' : 'reading-without-photo'}`}>
    <motion.div ref={textRef} className="reading-content" style={reduced ? undefined : { y: paperY, opacity: paperOpacity }}>
      <div className="letter-dateline"><span className="cinema-kicker">{story.letter.kicker}</span></div>
      <h2>{phrases.map((phrase, index) => <LitPhrase key={index} index={index} progress={textEntry} reduced={reduced}>{phrase}</LitPhrase>)}</h2>
      <motion.div className="reading-rule" style={{ scaleX: reduced ? 1 : textEntry, transformOrigin: 'left' }} />
      {story.letter.paragraphs.map((paragraph, index) => <LetterParagraph key={index} index={index} progress={textEntry} reduced={reduced}>{paragraph}</LetterParagraph>)}
    </motion.div>
    {couple && <div className="reading-image-slot"><motion.figure ref={imageRef} className="reading-image" style={reduced ? undefined : { opacity: imageOpacity }}>
      <div className="reading-photo-window"><motion.div className="letter-photo-intro" style={reduced ? undefined : { scale: photoScale }}><Photo photo={couple} /></motion.div>
        {!compact && !reduced && albumLead && albumLead.src !== couple.src && <div className="letter-album-photo" aria-hidden="true"><CinemaPhoto photo={albumLead} decorative /></div>}
        {!reduced && <><motion.div className="letter-photo-curtain letter-photo-curtain-accent" aria-hidden="true" style={{ x: curtainAccent }} /><motion.div className="letter-photo-curtain" aria-hidden="true" style={{ x: curtain }} /></>}
      </div>
    </motion.figure></div>}
    </div>
    <SceneHUD number={story.chapters.opening} label={story.letter.chapter} showProgress={false} />
  </div></section>;
}
