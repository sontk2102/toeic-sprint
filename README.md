# TOEIC Sprint — Luyện TOEIC 650

Bản clone **chức năng/trải nghiệm** của một web luyện thi TOEIC (thi thử, luyện Part,
từ vựng SRS, nghe chép, Speaking/Writing). Toàn bộ câu hỏi, từ vựng và bài viết mẫu
**tự viết mới** — không sao chép nội dung, hình ảnh hay thương hiệu của trang gốc.
Không liên kết với ETS; điểm hiển thị là **điểm ước lượng** thang 990.

## Chạy trên Windows (bấm đúp)

1. Giải nén file zip.
2. Bấm đúp **`CHAY-TOEIC-SPRINT.bat`**.
3. Trình duyệt tự mở `http://127.0.0.1:8765`. Nếu chưa mở, tự vào địa chỉ đó.
4. Muốn dừng: đóng cửa sổ đen (console) hoặc nhấn `Ctrl+C` trong cửa sổ đó.

Yêu cầu: Python 3 (khi cài nhớ tick *Add python.exe to PATH*). Không cần cài thêm thư viện.

## Chạy thủ công (macOS/Linux)

```bash
python3 server.py
# mở http://127.0.0.1:8765
```

Đổi cổng: `PORT=9000 python3 server.py`.

## Tính năng

- **Thi thử**: 2 đề mini đủ 7 Part (35 câu/đề), chế độ Full / riêng Listening /
  riêng Reading / theo Part / Luyện tập xem giải thích ngay. Đồng hồ đếm ngược,
  điều hướng câu, đánh dấu câu, tự lưu bài dở, hết giờ tự nộp.
- **Chấm điểm ước lượng thang 990** tách Listening/Reading, tỷ lệ đúng từng Part,
  chữa từng câu kèm dịch + giải thích + transcript, thêm từ vào giỏ từ.
- **Luyện từng Part 1–7** (58 câu), ngữ pháp theo chủ điểm, mốc qua Part khi
  30 câu gần nhất đúng ≥ 67%.
- **Từ vựng SRS**: 74 từ theo chủ đề, giỏ từ, 20 từ mới/ngày (chỉnh được),
  học Anh–Việt và Việt–Anh, lịch ôn giãn cách, từ hay quên.
- **Nghe chép chính tả**: 18 câu, TTS chỉnh tốc độ, ẩn 30%/50%/cả câu, chấm từng chữ.
- **Speaking Part 1–5 / Writing Part 1–3**: 10 + 9 đề, ghi âm/nghe lại nếu trình duyệt
  hỗ trợ, chấm **mô phỏng rule-based** (không phải AI thật).
- **Dashboard**: streak, lịch sử điểm, độ chính xác theo Part, mục tiêu điểm/ngày thi.
- **Blog lộ trình**: 6 bài tự viết.
- **Admin local**: thống kê, export JSON, import từ vựng JSON/CSV có xem trước, audit log.

Tiến độ lưu trong `localStorage` của trình duyệt trên máy bạn.

## Cấu trúc

```
toeic-sprint/
├── CHAY-TOEIC-SPRINT.bat   # bấm đúp chạy trên Windows
├── server.py               # server Python stdlib + API /api/health, /api/info, /api/score
├── frontend/
│   ├── index.html
│   ├── styles.css
│   ├── content.js          # toàn bộ dữ liệu mẫu tự viết
│   └── app.js              # logic giao diện
└── tests/test_server.py
```

## Test

```bash
python3 -m unittest discover -s tests -v
node --check frontend/app.js && node --check frontend/content.js
```

## Giới hạn bản v1

- Audio Part nghe dùng giọng đọc TTS của trình duyệt, chưa có file audio thu sẵn.
- Chấm Speaking/Writing là mô phỏng rule-based tại máy, không phải AI thật.
- Đề là đề mini rút gọn; chưa có ngân hàng 200 câu/đề như thi thật.
- Chưa có tài khoản/đồng bộ đa thiết bị/thanh toán (gói PRO chỉ mô phỏng hiển thị).
