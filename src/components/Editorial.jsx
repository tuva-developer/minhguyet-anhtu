import LoveMark from './LoveMark';
import { ArrowUp } from 'lucide-react';
import Reveal from './Reveal';
import { goTo } from '../lib/motion';
import { usePresentation } from './Scene';
import { heartThreadPath, heartThreadViewBox } from '../lib/threadHeart';
import { story } from '../data/story';

export function PageLabel({ number, children, light = false }) {
  return <div className={`page-label ${light ? 'on-dark' : ''}`}><span>CHƯƠNG {number}</span><span className="label-rule" /><span>{children}</span></div>;
}

export function Colophon() {
  const { reduced } = usePresentation();
  return <footer className="colophon" id="closing" data-scene-mode={reduced ? 'static' : 'enter'} aria-label="Lời cảm ơn">
    <span className="eyebrow">{story.closing.kicker}</span>
    <svg className="closing-heart" viewBox={heartThreadViewBox} aria-hidden="true">
      {reduced && <path d={heartThreadPath} vectorEffect="non-scaling-stroke" />}
    </svg>
    <Reveal className="closing-copy">
      <h2>{story.closing.title[0]}<br /><em>{story.closing.title[1]}</em></h2>
      {story.closing.paragraphs.map(paragraph => <p key={paragraph}>{paragraph}</p>)}
    </Reveal>
    <div className="colophon-bottom"><span>{story.closing.signature} <LoveMark decorative /></span><button onClick={() => goTo('home')}>{story.actions.backTop} <ArrowUp size={14} /></button></div>
  </footer>;
}
