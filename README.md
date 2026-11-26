# Thẻ Nhớ

Ứng dụng học bằng thẻ ghi nhớ (flashcard) chạy trên trình duyệt, cài được ra màn hình chính điện thoại và dùng **không cần mạng**.

👉 Mở app: **https://khanhnn02.github.io/the-nho/**

## Tính năng
- Thẻ ghi nhớ: duyệt, phân loại, **lặp lại ngắt quãng** 4 mức (Xem lại / Khó / Ổn / Dễ)
- Chế độ **Học** thích ứng (trắc nghiệm → tự luận), 3 mức chấm, bắt gõ lại khi sai
- **Kiểm tra** (Đúng/Sai, trắc nghiệm, tự luận), hiển thị đáp án ngay
- Trò chơi: Ghép thẻ, Lật cặp, Leo tháp
- Ảnh trên thẻ, học phần **sơ đồ**, quét tài liệu (nhận dạng chữ), gợi ý định nghĩa
- Thư mục, kéo thả đổi thứ tự, tự lưu bản nháp
- Câu đố mỗi ngày, gợi ý học, chuỗi ngày học, nhắc học, âm thanh hiệu ứng

## Dữ liệu
Toàn bộ dữ liệu học **chỉ lưu trên thiết bị** (localStorage + IndexedDB), có bản dự phòng và
bản sao lưu tự động 7 ngày. Dùng *Thư viện → Xuất* để sao lưu ra file.

**iPhone:** mở link bằng Safari → nút Chia sẻ → **Thêm vào MH chính**, rồi luôn mở từ biểu tượng đó.

## Chạy trên máy tính
```
node server.js 8080
```
Mở http://localhost:8080
