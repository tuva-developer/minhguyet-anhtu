import LoveMark from './LoveMark';
import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowUpRight, Menu, Music2, Pause } from 'lucide-react';
import { useMedia } from './Media';
import { Modal } from './Dialogs';
import { goTo } from '../lib/motion';
import { LanguageSwitch, useLanguage } from './Language';

export default function Header({ playing, loading, onMusic }) {
  const { story, ui } = useLanguage();
  const { photos, site } = useMedia();
  const [open, setOpen] = useState(false);
  const [pendingPage, setPendingPage] = useState(null);
  const links = story.navigation.filter(link => link.id !== 'story' || photos.length > 0);
  function navigate(id) { setPendingPage(id); setOpen(false); }
  function afterClose() {
    if (pendingPage) goTo(pendingPage);
    setPendingPage(null);
  }
  return <>
    <header className="masthead">
      <button className="brand" onClick={() => goTo('home')} aria-label={ui.home}><span>{site.groom} <i><LoveMark /></i> {site.bride}</span><small>{story.brand}</small></button>
      <nav className="desktop-contents" aria-label={ui.contents}>{links.map(({ id, label }) => <button key={id} onClick={() => goTo(id)}>{label}</button>)}</nav>
      <div className="header-actions">
        <LanguageSwitch />
        <button className={`sound-button ${playing ? 'playing' : ''}`} onClick={onMusic} disabled={loading || !site.musicUrl} aria-label={playing ? ui.pauseMusic : ui.playMusic} aria-pressed={playing}>
          {playing ? <Pause size={15} /> : <Music2 size={16} />}<span>{loading ? ui.loadingMusic : playing ? ui.playingMusic : ui.music}</span><span className="sound-bars" aria-hidden="true"><i /><i /><i /></span>
        </button>
        <button className="contents-toggle" onClick={() => setOpen(true)} aria-label={ui.openMenu} aria-expanded={open} aria-haspopup="dialog"><Menu size={21} /></button>
      </div>
    </header>
    <AnimatePresence onExitComplete={afterClose}>{open && <Modal label={ui.contents} onClose={() => setOpen(false)} className="contents-dialog"><span className="eyebrow">{ui.contentsHint}</span><h2>{ui.contentsTitle}</h2><nav aria-label={ui.mobileContents}>{links.map(({ id, label }, i) => <motion.button key={id} initial={{ x: -15, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ delay: i * .05 }} onClick={() => navigate(id)}><small>{story.chapters[id]}</small>{label}<ArrowUpRight size={20} /></motion.button>)}</nav></Modal>}</AnimatePresence>
  </>;
}
