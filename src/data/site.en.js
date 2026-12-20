import selection from './prewedding-selection.json';

const captions = {
  BAO_4610: 'My love',
  BAO_4848: 'A kiss',
  BAO_5529: 'Sharing a life',
  BAO_5922: 'In step together',
  BAO_6038: 'A word of love',
  BAO_6272: 'The day we became one',
  BAO_5613: 'Peace is being together',
  BAO_5191: 'Hand in hand',
};

const albumCopy = Object.fromEntries(selection.concepts.flatMap((concept, set) => concept.photos.map((id, index) => {
  const subject = id === 'BAO_4610' || id === 'BAO_4674' ? 'Minh Nguyệt in her wedding dress' : 'Anh Tú and Minh Nguyệt';
  const collection = `Set ${set + 1}`;
  return [id, {
    alt: `${subject} — ${collection}, photo ${index + 1}`,
    caption: captions[id] || `${collection} · Moment ${String(index + 1).padStart(2, '0')}`,
    conceptLabel: collection,
  }];
})));

const eventCopy = {
  'vu-quy': {
    name: 'Bride’s Wedding Ceremony',
    shortName: 'Bride’s ceremony',
    title: 'Bến Xuân Dining and Resort Complex',
    weekday: 'Saturday',
    ceremonyAddress: '86 Tân Bình Hamlet, Tân Hội Commune, Lâm Đồng Province',
    address: 'Tân Trung Hamlet, Tân Hội Commune, Lâm Đồng Province',
    lunarDate: '18th day of the 11th lunar month, 2026',
  },
  'tan-hon': {
    name: 'Groom’s Wedding Ceremony',
    shortName: 'Groom’s ceremony',
    title: 'Hamlet 6B Community Hall',
    weekday: 'Sunday',
    ceremonyAddress: 'Hamlet 6B, Lộc Tấn Commune, Đồng Nai Province',
    address: 'Lộc Tấn Commune, Đồng Nai Province',
    lunarDate: '26th day of the 11th lunar month, 2026',
  },
  'bao-hy': {
    name: 'Wedding Reception',
    shortName: 'Reception',
    title: 'Hương Phố Restaurant',
    weekday: 'Saturday',
    hall: 'Hall A (Paradise)',
    address: 'A12 Phan Văn Trị Street, Hạnh Thông Ward, Ho Chi Minh City',
    lunarDate: '23rd day of the 12th lunar month, 2026',
  },
};

const portraits = {
  heroPhoto: { alt: 'Anh Tú and Minh Nguyệt on the garden steps', caption: 'Peace is being together' },
  mobileHeroPhoto: { alt: 'Anh Tú lifting Minh Nguyệt’s hand on a garden path framed by a stone arch', caption: 'A moment beneath the arch' },
  couplePhoto: { alt: 'Anh Tú and Minh Nguyệt beneath the bridal veil', caption: 'In step together' },
  bridePortrait: { alt: 'The bride, Lương Hoàng Minh Nguyệt' },
  groomPortrait: { alt: 'The groom, Võ Anh Tú' },
};

export function localizeWedding(site) {
  const localized = { ...site };
  for (const [role, copy] of Object.entries(portraits)) {
    if (site[role]) localized[role] = { ...site[role], ...copy };
  }
  if (Array.isArray(site.photos)) {
    localized.photos = site.photos.map(photo => albumCopy[photo?.id] ? { ...photo, ...albumCopy[photo.id] } : photo);
  }
  localized.events = site.events.map(event => ({ ...event, ...eventCopy[event.id] }));
  return localized;
}
