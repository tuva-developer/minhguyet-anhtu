import { motion, useTransform } from 'framer-motion';
import { CinemaPhoto } from './Media';
import { usePresentation } from './Scene';
import { interval, smoothOpening } from '../lib/openingTimeline';

const smooth = value => { const p = Math.max(0, Math.min(1, value)); return p * p * p * (p * (p * 6 - 15) + 10); };

// Intro zoom lives inside the cover's local frame and leaves with its page.
export default function CoverCamera({ photo, progress, scroll, compact = false }) {
  const { reduced } = usePresentation();
  const camera = useTransform(progress, value => smoothOpening(interval(value, .025, 1)));

  // On desktop, ease back to the original crop as the cover starts to scroll.
  const gate = useTransform(scroll, value => {
    if (reduced) return 0;
    return compact ? 1 : 1 - smooth(value / .28);
  });
  const strength = useTransform([camera, gate], ([amount, visible]) => amount * visible);
  const zoom = compact ? .18 : .22;
  const scale = useTransform(strength, amount => 1 + amount * zoom);
  const x = useTransform(strength, amount => `${amount * -.8}%`);
  const y = useTransform(strength, amount => `${amount * .7}%`);
  const rotate = useTransform([camera, gate], ([amount, visible]) => Math.sin(amount * Math.PI) * -.45 * visible);
  const lightX = useTransform(camera, [0, 1], ['-90%', '90%']);
  const lightOpacity = useTransform([camera, gate], ([amount, visible]) => !reduced ? Math.sin(amount * Math.PI) * .12 * visible : 0);

  return <motion.div className="cover-camera" style={{ scale, x, y, rotate }}>
    <CinemaPhoto photo={photo} priority decorative sizes={compact ? undefined : `${Math.round((1 + zoom) * 100)}vw`} />
    <motion.div className="cover-camera-light" style={{ x: lightX, opacity: lightOpacity }} aria-hidden="true" />
  </motion.div>;
}
