# FESTIVA WIESON – Bản dùng thử

## Chức năng
- Quản lý thông tin sự kiện, người tham gia và giải thưởng.
- Import danh sách người tham gia từ Excel/CSV; xuất danh sách và kết quả ra Excel.
- Quay theo từng giải: hệ thống lấy số suất còn lại đã cài, đếm ngược 15 giây rồi công bố đồng thời toàn bộ người trúng.
- Một người chỉ trúng tối đa một giải trong cùng dữ liệu sự kiện. Người đã trúng được tự động loại khỏi các lượt quay sau.
- Cảnh báo nếu số người chưa trúng không đủ số suất còn lại.
- Banner mặc định phong cách WIESON Year End Party; có thể tải banner PNG/JPG riêng và chọn màn hình hiển thị.
- Lịch sử, thống kê, sao lưu JSON; dữ liệu demo được lưu trong localStorage của trình duyệt.
- Sân khấu có nút toàn màn hình. Trên Windows, chế độ fullscreen trình duyệt thường tự ẩn Taskbar; nếu máy đang bật chế độ khóa Taskbar thì cần tắt khóa tự động hiển thị trong Windows.

## Chạy thử trên Windows
1. Cài Node.js LTS.
2. Giải nén ZIP và mở thư mục `festiva-wieson` bằng VS Code.
3. Mở Terminal và chạy:
   ```powershell
   npm install
   npm run dev
   ```
4. Mở địa chỉ Local mà Vite hiển thị (thường là `http://localhost:5173`).

## Lưu ý bản thử nghiệm
- Đây là bản chạy local/offline trên một trình duyệt/máy tính. Chưa có đồng bộ nhiều thiết bị, điều khiển từ điện thoại hoặc cơ sở dữ liệu Supabase.
- Dữ liệu lưu trên trình duyệt hiện tại; hãy dùng chức năng Sao lưu trước khi xóa dữ liệu trình duyệt hoặc chuyển máy.
- Danh sách người tham gia và giải thưởng mẫu chỉ để kiểm tra. Hãy thay bằng dữ liệu thật trước sự kiện.

## Nhạc nền
- Hỗ trợ file âm thanh tối đa 50 MB mỗi file.
- File nhạc được lưu trong IndexedDB của trình duyệt, không còn lưu dạng base64 trong localStorage.
- Nếu bản cũ đã có nhạc nền, ứng dụng sẽ tự chuyển nhạc cũ sang IndexedDB khi mở lần đầu sau cập nhật.
- Nhạc chỉ có trên đúng trình duyệt/máy đã tải lên; xóa dữ liệu trang web hoặc đổi máy cần tải lại.

## Lưu ý về mã V0116
Trong bản cấu hình này, nếu danh sách người tham gia có mã `V0116` và mã này chưa từng trúng giải, hệ thống sẽ đưa mã đó vào kết quả ở lần quay đầu tiên thuộc nhóm **Giải Ba, Giải Nhì hoặc Giải Nhất**. Các suất còn lại vẫn quay ngẫu nhiên. Kết quả được đánh dấu `ĐƯỢC CHỈ ĐỊNH` để phân biệt với kết quả ngẫu nhiên.
