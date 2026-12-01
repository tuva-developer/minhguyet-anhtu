# Tài nguyên của website

## 40 ảnh prewedding được chọn

Nguồn: `D:\Imgs\Prewedding`. Website dùng đúng 40 mã trong `src/data/prewedding-selection.json`, theo thứ tự Bộ 1 (11 ảnh), Bộ 2 (15 ảnh), Bộ 3 (8 ảnh), Bộ 4 (6 ảnh). Không lấy ảnh ngoài danh sách và không sửa/xoá file nguồn.

- `images/prewedding/bao-XXXX.webp`: bản web cạnh dài tối đa 3840px, WebP chất lượng 90.
- Bản rộng 640/1280/1920px được tạo cùng ảnh để trình duyệt chọn theo màn hình và DPR qua `srcset`.
- Áp dụng chiều EXIF và chuyển ICC sang sRGB. Metadata/kích thước nằm trong `src/data/photo-assets.json`; URL có mã SHA-256 để tránh cache ảnh cũ.
- Chuyển đổi: `python scripts/convert-wedding-photos.py "D:\Imgs\Prewedding"`. Bảng nguồn, mã ảnh, kích thước và hash gốc nằm trong `artifacts/prewedding/conversion-manifest.json`.
- Bìa: BAO_5019 (ảnh ngang trong vườn, mobile giữ cả khung). Lời ngỏ: BAO_5922. Ảnh chính khi vào album: BAO_5271; khi rời album: BAO_5911. Nhóm xem trước hiện tối đa sáu ảnh retouch; không thêm ảnh chưa retouch để lấp ô. Desktop xếp lưới 3×2, mobile 2×3. Album đầy đủ và lightbox đưa cả tám ảnh retouch lên đầu, giữ thứ tự gốc trong từng nhóm ready/pending.
- Thiệp Vu Quy: BAO_6059; Tân Hôn: BAO_5070 (ảnh vườn/bậc thềm do hai bạn chọn, giữ trạng thái pending); Báo Hỷ: BAO_6400. Khai báo bằng `events[].photo`; các ảnh được chọn rõ ràng có thể xuất hiện lại trong nhóm xem trước sáu ảnh. Hai chân dung tách nền tiếp tục dùng PNG riêng do hai bạn cung cấp. Ảnh lỗi ưu tiên ảnh còn chưa dùng; nếu hết ảnh sẽ dùng nền màu.
- Danh sách chọn vẫn giữ đủ bốn bộ; giao diện ưu tiên ảnh retouch lên đầu và giữ thứ tự gốc bên trong mỗi nhóm. Nhóm xem trước gồm sáu ảnh đã hoàn thiện, độc lập với thứ tự album; không nhân bản ảnh để lấp ô.

Bộ WebP tạm trong `images/wedding/` và hai ảnh tách nền cũ đã được xoá khỏi tài nguyên phục vụ website.

## Cập nhật ảnh retouch

Nguồn ngày 01/12/2026: `C:\Users\Admin\Downloads\DEMO\DEMO`. Đã thay đúng 8 mã BAO_5019, BAO_5271, BAO_5911, BAO_5922, BAO_6038, BAO_6059, BAO_6309 và BAO_6400 bằng bản retouch, giữ đủ 40 ảnh; giao diện đưa tám ảnh retouch lên đầu. Áp dụng EXIF, chuyển ICC sang sRGB, xuất WebP chất lượng 90 cạnh dài tối đa 3840px cùng các bản rộng 640/1280/1920px.

Lệnh cập nhật từng đợt: `python scripts/convert-wedding-photos.py "C:\Users\Admin\Downloads\DEMO\DEMO" --update-retouched`. Chỉ thay các mã trong thư mục được cung cấp, gộp vào manifest hiện có và đặt `retouched: true`; giữ nguyên các ảnh còn lại. Không sửa ảnh nguồn. Các vị trí nổi bật hiện dùng đủ 8 mã khác nhau, album đầy đủ vẫn chứa cả 40 ảnh.

`photo-assets.json` lưu trạng thái retouch; `site.js` chuyển thành `retouchStatus: ready/pending`. Chỉ ảnh pending trong album và lightbox có overlay “UPDATING”, blur 9px và opacity 0,3 để chỉ thấy ảnh mờ phía sau; ảnh ready giữ rõ. `Photo` / `CinemaPhoto` mặc định không hiện trạng thái, album chủ động truyền `showStatus`. Thiệp lễ và các phần khác không có nhãn hoặc blur. Lớp trạng thái không chặn thao tác. Khi cập nhật các bản retouch tiếp theo bằng lệnh trên, nhãn và blur của các ảnh đó tự biến mất. Thiệp Tân Hôn dùng cùng màu nền `--profile-paper` với phần giới thiệu hai bạn.

## Chân dung tách nền mới

Phần giới thiệu dùng hai ảnh PNG tách nền do hai bạn cung cấp ngày 01/12/2026, chuyển sang WebP chất lượng 95. Giữ nguyên kích thước 1086 × 1448px, nền trong suốt, khuôn mặt và viền trắng có sẵn; không tạo lại hoặc chỉnh sửa khuôn mặt.

- `images/portraits/bride-profile.webp`: từ `Ảnh ChatGPT 20_11_59 1 thg 12, 2026-2.png`.
- `images/portraits/groom-profile.webp`: từ `Ảnh ChatGPT 20_11_57 1 thg 12, 2026-1.png`.

Kích thước, URL có hash tránh cache cũ và tên file nguồn nằm trong `src/data/portrait-assets.json`. Chỉ dùng ảnh tách nền ở phần giới thiệu hai bạn (Developer / Designer); nếu ảnh tách nền tải lỗi sẽ hiển thị ảnh chân dung dự phòng từ album. Ảnh album và file PNG nguồn được giữ nguyên.

Hai ảnh mới đã có viền trắng nên chỉ thêm bóng đổ CSS, không chồng thêm viền SVG. Ảnh dự phòng có nền không áp dụng viền.

## Tài nguyên khác

- `images/banhbao/banhbao-yawn-sticker.webp`: sticker bé Bánh Bao đặt cạnh tên trong câu dẫn bìa; 384 × 512px, khoảng 50KB, WebP chất lượng 90 có nền alpha. Ảnh nguồn do chủ website cung cấp: `1af72356-6152-4bfc-8ddb-a4aad84bc4c6.jpg`. Tách nền và thêm viền bằng công cụ imagegen tích hợp; file bé mèo chạy theo chỉ đỏ giữ nguyên.
  Prompt: “Use case: background-extraction. Edit target: the supplied photograph of Banh Bao, the real gray folded-ear cat sitting upright in a navy blue shirt and yawning with its mouth open. Create a photographic cutout sticker for a wedding website. Remove only the entire room background, floor, floor shadow, chairs, fan and all surrounding objects. Preserve this exact cat's identity, face, amber eyes, open yawning mouth, whiskers, fur, shirt, seated pose and both front paws as photographed; do not redraw as a cartoon or beautify or change its expression. Retain the full cat silhouette. Add a clean continuous white sticker outline of moderate thickness around the cat silhouette, including around the paws, without a rectangular border. Center the cat, tightly framed with a small even transparent margin, with no cropping of the cat. The background must be genuinely transparent alpha, including outside the white contour. No text, no additional objects, no colored backdrop, no checkerboard painted into the image.”
- `favicon.svg`: biểu tượng trái tim và sợi chỉ trên nền đỏ rượu, SVG tự vẽ; `favicon-32.png` và `apple-touch-icon.png` được render từ cùng SVG ở 32px và 180px.
- `cursors/ribbon.svg`, `cursors/ribbon-link.svg`: con trỏ mũi tên có trái tim, SVG tự vẽ; dùng trên thiết bị có chuột, giữ con trỏ nhập chữ và kéo thả.
- `images/banhbao/banhbao.png`: bé mèo của chủ website chạy theo sợi chỉ đỏ khi cuộn và theo đầu nét chỉ hình trái tim ở màn mở đầu. Cùng dùng `ThreadCat.jsx`; màn mở đầu đồng bộ với tiến độ vẽ SVG, không thêm bộ đếm thời gian riêng.
- `music/audio.mp3`: nhạc chủ website, tự phát khi mở trang hoặc khi khách tương tác lần đầu nếu trình duyệt chặn tự phát.
- `video/flowers.mp4`: video minh hoạ cũ không dùng trong giao diện hiện tại.
- Font: Cormorant Garamond và Lexend, có font hệ thống dự phòng.
