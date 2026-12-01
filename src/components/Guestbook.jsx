import { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Send } from 'lucide-react';
import Reveal from './Reveal';
import WishWall from './WishWall';
import { PageLabel } from './Editorial';
import { readEntries, writeEntries } from '../lib/storage';
import { normalizeWishes, responseRequest, saveLocalResponse } from '../lib/responses';
import { useMedia } from './Media';
import { story } from '../data/story';

export default function Guestbook() {
  const { site } = useMedia();
  const [messages, setMessages] = useState([]);
  const [boardStatus, setBoardStatus] = useState('loading');
  const boardRequest = useRef(null);
  const [name, setName] = useState(''); const [message, setMessage] = useState('');
  const [attendance, setAttendance] = useState('yes');
  const [events, setEvents] = useState([]); const [guests, setGuests] = useState(1);
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState(() => readEntries('wedding-response-outbox'));
  const sending = useRef(false);
  const [status, setStatus] = useState(''); const [sentId, setSentId] = useState(null);
  const loadWishes = useCallback(async () => {
    boardRequest.current?.abort();
    const controller = new AbortController();
    boardRequest.current = controller;
    setBoardStatus('loading');
    try {
      const { wishes } = await responseRequest(undefined, controller.signal);
      if (controller.signal.aborted) return;
      setMessages(normalizeWishes(wishes));
      setBoardStatus('ready');
    } catch (error) {
      if (!controller.signal.aborted) setBoardStatus(error.code === 'NOT_CONFIGURED' ? 'unconfigured' : 'error');
    }
  }, []);
  useEffect(() => {
    loadWishes();
    return () => boardRequest.current?.abort();
  }, [loadWishes]);
  function queue(entries) { writeEntries('wedding-response-outbox', entries); setPending(entries); }
  async function deliver(entries) {
    if (sending.current) return;
    sending.current = true; setBusy(true); setStatus('Đang gửi lời nhắn…');
    let remaining = [...entries];
    try {
      for (const entry of entries) {
        await responseRequest(entry);
        if (entry.text) setSentId(entry.id);
        remaining = remaining.filter(item => item.id !== entry.id);
        queue(remaining);
      }
      setStatus('Chúng mình đã nhận được phản hồi. Cảm ơn bạn nhiều nha!');
    } catch (error) {
      const saved = writeEntries('wedding-response-outbox', remaining);
      setStatus((error.code === 'NOT_CONFIGURED'
        ? 'Kết nối Google Sheets chưa được bật. '
        : 'Chưa xác nhận được việc gửi. ') + (saved ? 'Phản hồi đã lưu trên trình duyệt; bạn có thể gửi lại.' : 'Bạn giữ trang này để gửi lại nhé, trình duyệt chưa lưu được bản dự phòng.'));
    } finally {
      sending.current = false;
      setBusy(false);
      loadWishes();
    }
  }
  function submit(event) {
    event.preventDefault();
    if (sending.current) return;
    if (!name.trim()) { setStatus('Điền tên của bạn trước khi gửi nhé.'); return; }
    if (attendance === 'yes' && !events.length) { setStatus('Chọn lễ bạn sẽ đến chung vui nhé.'); return; }
    const id = globalThis.crypto?.randomUUID?.() || `local-${Date.now()}-${Math.random().toString(36).slice(2,10)}`;
    const entry = { id, name: name.trim(), attendance, events: attendance === 'yes' ? events : [], guests: attendance === 'yes' ? guests : 0, text: message.trim(), createdAt: new Date().toISOString(), date: new Date().toLocaleDateString('vi-VN') };
    saveLocalResponse(entry);
    const next = [...pending, entry]; queue(next);
    setName(''); setMessage(''); setEvents([]); setGuests(1);
    deliver(next);
  }
  return <section id="wishes" className="guestbook-section section-shell"><PageLabel number={story.chapters.wishes}>{story.wishes.chapter}</PageLabel>
    <div className="guestbook-spread"><div className="letter-form-wrap"><motion.span className="postmark" animate={sentId ? { rotate: [-12, 0, -12], scale: [1, 1.08, 1] } : { rotate: -12 }} key={sentId || 'stamp'} aria-hidden="true"><span className="postmark-copy">GỬI BẰNG<strong>YÊU THƯƠNG</strong></span><span>♡</span></motion.span><Reveal className="letter-form-heading" y={16}><span className="eyebrow">{story.wishes.kicker}</span><h2>{story.wishes.title[0]}<br /><em>{story.wishes.title[1]}</em></h2></Reveal><p>{story.wishes.body}</p>
      <form onSubmit={submit} className="wish-form letter-form" aria-busy={busy}>
        <label htmlFor="wish-name">{story.wishes.nameLabel}</label><input id="wish-name" name="name" autoComplete="name" placeholder="Tên của bạn" required maxLength={80} value={name} onChange={event => setName(event.target.value)} />
        <fieldset className="response-attendance"><legend>BẠN ĐẾN CHUNG VUI CHỨ?</legend><div className="response-choices">{[['yes', 'Có, mình sẽ đến'], ['no', 'Mình gửi lời chúc từ xa']].map(([value, label]) => <label key={value}><input type="radio" name="attendance" value={value} checked={attendance === value} onChange={() => setAttendance(value)} />{label}</label>)}</div></fieldset>
        {attendance === 'yes' && <div className="response-details"><fieldset className="response-events"><legend>MÌNH GẶP NHAU Ở LỄ NÀO?</legend><div className="response-choices">{site.events.map(event => <label key={event.id}><input type="checkbox" name="events" value={event.id} checked={events.includes(event.id)} onChange={e => setEvents(previous => e.target.checked ? [...previous, event.id] : previous.filter(id => id !== event.id))} /><span>{event.name}<small>{event.date}</small></span></label>)}</div></fieldset><div className="response-guests"><label htmlFor="wish-guests">SỐ NGƯỜI (GỒM CẢ BẠN)</label><select id="wish-guests" name="guests" value={guests} onChange={event => setGuests(Number(event.target.value))}>{Array.from({ length: 10 }, (_, index) => <option key={index} value={index + 1}>{index + 1} người</option>)}</select></div></div>}
        <label htmlFor="wish-message">{story.wishes.messageLabel}</label><textarea id="wish-message" name="text" placeholder={story.wishes.placeholder} maxLength={1000} rows={3} value={message} onChange={event => setMessage(event.target.value)} />
        <small className="response-sharing">Tên và lời chúc sẽ được ghim trên bảng. Thông tin tham dự chỉ gửi đến chúng mình.</small>
        <div className="letter-form-bottom"><p className="form-status" role="status">{status}</p>{pending.length > 0 && <button type="button" className="response-retry" disabled={busy} onClick={() => deliver(pending)}>Gửi lại {pending.length} phản hồi</button>}<button type="submit" className="button button-wine" disabled={busy}>{busy ? 'Đang gửi…' : story.wishes.submit} <Send size={15} /></button></div>
      </form></div>
      <WishWall messages={messages} sentId={sentId} status={boardStatus} onReload={loadWishes} />
    </div><div className="section-bottom"><span>{story.wishes.bottom}</span><span>{story.chapters.wishes}</span></div>
  </section>;
}
