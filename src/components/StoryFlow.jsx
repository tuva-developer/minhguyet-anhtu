import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useMotionValue, useScroll, useTransform } from 'framer-motion';
import { useMedia } from './Media';
import { usePresentation, useSoftScroll } from './Scene';
import ThreadCat from './ThreadCat';
import { placeHeartThread } from '../lib/threadHeart';
import { createThreadTrack } from '../lib/threadTrack';
import useLetterTransfer from '../lib/useLetterTransfer';

const clamp = value => Math.max(0, Math.min(1, value));
const mix = (a, b, p) => a + (b - a) * p;
const smooth = value => { const p = clamp(value); return p * p * p * (p * (p * 6 - 15) + 10); };
const StoryFlowContext = createContext(null);
export const useStoryFlow = () => useContext(StoryFlowContext);

// The letter stays in its native mount while reading; its whole paper frame
// transfers to the album only at the end of the page.
export function StoryFlow({ children }) {
  const ref = useRef(null);
  const { couple, albumLead, photos } = useMedia();
  const { compact, reduced, ready } = usePresentation();
  useLetterTransfer(ref, Boolean(ready && !compact && !reduced && couple && albumLead), `${couple?.src}|${albumLead?.src}`);
  const { scrollY } = useScroll();
  const softY = useSoftScroll(scrollY, window.innerHeight * .85, .1);
  const [album, setAlbum] = useState(null);
  const albumPhotoOpacity = useMotionValue(1);
  useEffect(() => {
    if (compact || reduced) { setAlbum(null); return; }
    const root = ref.current;
    const measure = () => {
      const el = root.querySelector('.reel-film');
      const next = el ? { top: el.getBoundingClientRect().top + window.scrollY, travel: Math.max(1, el.offsetHeight - innerHeight) } : null;
      setAlbum(previous => previous?.top === next?.top && previous?.travel === next?.travel ? previous : next);
    };
    const observer = new ResizeObserver(measure);
    observer.observe(root);
    window.addEventListener('resize', measure);
    measure();
    return () => { observer.disconnect(); window.removeEventListener('resize', measure); };
  }, [photos.length, compact, reduced]);
  const albumProgress = useTransform(softY, value => album ? clamp((value - album.top) / album.travel) : 0);
  return <StoryFlowContext.Provider value={compact || reduced ? null : { albumProgress, albumPhotoOpacity, leadSrc: albumLead?.src }}>
    <div ref={ref} className="story-flow">{children}</div>
  </StoryFlowContext.Provider>;
}

export function RedThread({ target }) {
  const { compact, reduced } = usePresentation();
  const path = useRef(null);
  const leadPath = useRef(null);
  const edge = useRef(null);
  const threadGroup = useRef(null);
  const viewport = useRef(null);
  const [track, setTrack] = useState(null);
  const [size, setSize] = useState({ w: 1000, h: 1000, viewH: innerHeight, paths: '', lead: '', origin: 0, lanes: [], endY: 0 });
  const scrollPosition = useMotionValue(0);
  const position = useMotionValue({ distance: 0, offset: 0 });
  useEffect(() => {
    if (reduced) return;
    const root = target.current;
    let disposed = false;
    function measure() {
      const w = root.clientWidth, h = root.offsetHeight;
      const origin = root.getBoundingClientRect().top + window.scrollY;
      const scenes = [...root.querySelectorAll('.film-scene, #wishes, #closing')];
      const lanes = scenes.map(el => {
        const lane = parseFloat(getComputedStyle(el).getPropertyValue('--thread-cat-lane'));
        return { top: el.getBoundingClientRect().top + window.scrollY, lane: Number.isFinite(lane) ? lane : .74 };
      });
      let paths = `M ${w * .53} 90`;
      let closingLead = '';
      let previousY = 90;
      scenes.forEach((el, index) => {
        const top = el.getBoundingClientRect().top + window.scrollY - origin;
        const bottom = top + el.offsetHeight;
        const side = index % 2 ? .035 : .965;
        if (el.id === 'closing') {
          const bounds = el.querySelector('.closing-heart').getBoundingClientRect();
          const heart = placeHeartThread(bounds.left, bounds.top + window.scrollY - origin, bounds.width, side > .5);
          const [x, y] = heart.start;
          closingLead = paths;
          paths += ` C ${w * side} ${mix(previousY, y, .64)}, ${mix(w * side, x, .6)} ${y}, ${x} ${y}${heart.curves}`;
          return;
        }
        const height = el.offsetHeight;
        const lead = Math.min(350, height * .36);
        const startY = Math.max(previousY, top + Math.min(110, lead * .34));
        // Every control point advances down the document, even in short mobile
        // scenes. Backtracking in Y makes inversion skip entire curve segments.
        paths += ` C ${w * side} ${startY}, ${w * side} ${top + Math.min(240, lead * .7)}, ${w * side} ${top + lead}`;
        paths += ` C ${w * side} ${top + height * .45}, ${w * side} ${bottom - Math.min(450, height * .4)}, ${w * side} ${bottom - Math.min(300, height * .3)}`;
        paths += ` C ${w * side} ${bottom - Math.min(210, height * .18)}, ${w * (1 - side)} ${bottom - Math.min(110, height * .09)}, ${w * (1 - side)} ${bottom - Math.min(30, height * .025)}`;
        previousY = bottom - Math.min(30, height * .025);
      });
      const viewH = viewport.current?.clientHeight || innerHeight;
      const scrolling = document.scrollingElement;
      const endY = scrolling.scrollHeight - scrolling.clientHeight + viewH * (lanes.at(-1)?.lane ?? .74) - origin;
      setSize(current => current.w === w && current.h === h && current.viewH === viewH && current.paths === paths && current.lead === closingLead && current.origin === origin && current.endY === endY && JSON.stringify(current.lanes) === JSON.stringify(lanes) ? current : { w, h, viewH, paths, lead: closingLead, origin, lanes, endY });
    }
    const observer = new ResizeObserver(measure); observer.observe(root);
    window.addEventListener('resize', measure); measure();
    document.fonts.ready.then(() => { if (!disposed) measure(); });
    return () => { disposed = true; observer.disconnect(); window.removeEventListener('resize', measure); };
  }, [target, reduced]);
  useLayoutEffect(() => {
    if (!path.current || !size.paths || reduced) return;
    setTrack(createThreadTrack(path.current, leadPath.current?.getTotalLength()));
  }, [size.paths, size.lead, compact, reduced]);
  // Desktop shares one viewport layer; mobile lets the browser scroll the
  // document path natively. Both use the same position for the line and cat,
  // with follow-through reserved for the cat's tilt/trot.
  const locate = scroll => {
    if (!track) return 0;
    // Match the path to a visible document position instead of equating its arc
    // length to page height. Wide curves would otherwise send the cat offscreen.
    let lane = .74;
    for (const next of size.lanes) {
      const start = next.top - size.viewH * .45;
      if (scroll < start) break;
      lane = mix(lane, next.lane, smooth((scroll - start) / (size.viewH * .6)));
    }
    const targetY = scroll + size.viewH * lane - size.origin;
    const { points, leadEnd } = track;
    if (targetY <= points[0].y) return 0;
    const handoff = points[leadEnd];
    if (targetY >= handoff.y) {
      // The closing curve loops back up. Follow its length from the handoff
      // so reversing the scroll unwinds the same line under the cat.
      const progress = clamp((targetY - handoff.y) / Math.max(1, size.endY - handoff.y));
      return mix(handoff.length, track.total, progress);
    }
    let low = 0, high = leadEnd;
    while (high - low > 1) {
      const middle = (low + high) >> 1;
      if (points[middle].y < targetY) low = middle;
      else high = middle;
    }
    const ratio = clamp((targetY - points[low].y) / Math.max(.0001, points[high].y - points[low].y));
    return mix(points[low].length, points[high].length, ratio);
  };
  useLayoutEffect(() => {
    if (reduced) return;
    const update = () => {
      const scroll = window.scrollY;
      const distance = locate(scroll);
      const offset = compact ? 0 : size.origin - scroll;
      scrollPosition.set(scroll);
      position.set({ distance, offset });
      threadGroup.current?.setAttribute('transform', `translate(0 ${offset})`);
      const dash = `${track?.total ? distance / track.total : 0}px 1px`;
      if (path.current) path.current.style.strokeDasharray = dash;
      if (edge.current) edge.current.style.strokeDasharray = dash;
    };
    // Update the tip and the cat in the same scroll event. The desktop path
    // stays in SVG coordinates so its stroke remains sharp during translation.
    window.addEventListener('scroll', update, { passive: true });
    update();
    return () => window.removeEventListener('scroll', update);
  }, [compact, reduced, track, size, position, scrollPosition]);
  if (reduced) return null;
  return <>
    <div ref={viewport} aria-hidden="true" style={{ position: 'fixed', width: 0, height: '100svh', visibility: 'hidden', pointerEvents: 'none' }} />
    <svg className="red-thread" viewBox={`0 0 ${size.w} ${compact ? size.h : size.viewH}`} width={size.w} height={compact ? size.h : size.viewH} style={compact ? undefined : { position: 'fixed' }} aria-hidden="true">
      {size.lead && <path ref={leadPath} d={size.lead} visibility="hidden" />}
      <g ref={threadGroup}>
        <path className="thread-shadow" d={size.paths} />
        <path ref={edge} className="thread-edge" d={size.paths} pathLength="1" strokeDasharray="0 1" />
        <path ref={path} d={size.paths} pathLength="1" strokeDasharray="0 1" />
      </g>
    </svg>
    <ThreadCat movement={scrollPosition} position={position} fixed={!compact} track={track} width={size.w} />
  </>;
}
