// The couple narrates. Bánh Bao is mentioned only in the cover's invitation to follow along.
// Keep wedding facts, photos and stored guest responses in their existing data sources.
const catName = 'Bánh Bao';

export const story = {
  catName,
  brand: 'CHUYỆN CHÚNG MÌNH',
  chapters: { home: '01', couple: '02', opening: '03', story: '04', event: '05', wishes: '06' },
  navigation: [
    { id: 'couple', label: 'Hai chúng mình' },
    { id: 'opening', label: 'Lời ngỏ' },
    { id: 'story', label: 'Album' },
    { id: 'event', label: 'Lịch cưới' },
    { id: 'wishes', label: 'Lời chúc' },
  ],
  opening: { title: ['Một sợi duyên,', 'một đời chung đôi.'], action: 'Mở thiệp ngay' },
  actions: { calendar: 'XEM LỊCH CƯỚI', backTop: 'Về đầu trang' },
  cover: {
    chapter: 'CHUYỆN CHÚNG MÌNH',
    prelude: 'CÓ MỘT SỢI DUYÊN, NỐI HAI CUỘC ĐỜI.',
    kicker: 'TỪ NHỮNG ĐIỀU NHỎ',
    title: ['Từ hai đứa,', 'thành một nhà.'],
    body: `Cùng "${catName}", đi tiếp câu chuyện của chúng mình nhé.`,
    next: 'CÙNG CHÚNG MÌNH',
  },
  letter: {
    chapter: 'MỘT CHƯƠNG MỚI',
    kicker: 'LỜI NGỎ CỦA CHÚNG MÌNH',
    title: ['Cho một chương', 'truyện mới'],
    paragraphs: [
      'Chúng mình quen nhau từ năm 2019, rồi dần trở thành một phần cuộc sống của nhau.',
      'Chặng đường ấy cũng có nhiều sóng gió, có lúc chia tay rồi lại tìm về bên nhau. Sau tất cả, hai đứa vẫn chọn cùng nhau đi tiếp, và giờ là chung một nhà.',
      'Chiếc thiệp nhỏ này là lời báo tin vui, cũng là lời mời bạn đến chung vui cùng hai đứa. Cảm ơn bạn đã ghé chơi nhé!',
    ],
  },
  album: {
    chapter: 'NHỮNG KHOẢNH KHẮC BÊN NHAU',
    title: ['Những khoảnh khắc', 'bên nhau.'],
    ending: ['Và chúng mình chuẩn bị', 'về chung một nhà.'],
    endingCaption: 'Giờ thì, mời bạn chung vui với tụi mình nha.',
    viewer: 'NHỮNG KHOẢNH KHẮC BÊN NHAU',
    contact: 'ALBUM CỦA CHÚNG MÌNH',
  },
  profiles: {
    chapter: 'HAI ĐỨA CHÚNG MÌNH',
  },
  schedule: {
    chapter: 'MỜI BẠN CHUNG VUI',
    stamp: 'HẸN NGÀY VUI',
    invitation: 'MỜI BẠN ĐẾN CHUNG VUI',
    caption: 'HÔM ẤY, CÓ BẠN LÀ VUI HƠN RỒI.',
    next: 'LỄ TIẾP THEO',
    wishes: 'GỬI LỜI CHÚC',
  },
  wishes: {
    chapter: 'ĐẾN LƯỢT BẠN KỂ',
    kicker: 'ĐẾN LƯỢT BẠN KỂ MỘT CHÚT',
    title: ['Nhắn hai đứa', 'một câu nhé?'],
    body: 'Nhắn chúng mình biết bạn có đến được không, và để lại một lời chúc nhé.',
    nameLabel: 'TÊN CỦA BẠN',
    messageLabel: 'LỜI CHÚC CỦA BẠN (KHÔNG BẮT BUỘC)',
    placeholder: 'Có điều gì muốn nhắn hai đứa không?',
    submit: 'Gửi lời nhắn',
    success: 'Đã ghim lời chúc của bạn. Cảm ơn nhiều nha!',
    storageError: 'Đã ghim lời chúc. Trình duyệt này chưa cho phép lưu khi tải lại.',
    bottom: 'MỘT CÂU THÔI, VUI THÊM MỘT CHÚT',
    board: 'GÓC LỜI CHÚC',
    empty: 'Chúng mình đang chờ lời chúc đầu tiên của bạn.',
    noteHeading: 'MỘT LỜI CHÚC ĐƯỢC GIỮ LẠI',
    noteFrom: 'LỜI CHÚC TỪ',
  },
  closing: {
    kicker: 'TỪ HAI ĐỨA CHÚNG MÌNH',
    title: ['Cảm ơn bạn', 'đã ở đây.'],
    paragraphs: [
      'Chúng mình còn thật nhiều điều để cùng mong chờ.',
      'Cảm ơn bạn đã ghé qua. Hẹn gặp trong ngày vui của chúng mình nhé!',
    ],
    signature: 'THƯƠNG MẾN, HAI ĐỨA CHÚNG MÌNH',
  },
};
