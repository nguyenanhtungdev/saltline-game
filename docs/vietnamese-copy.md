# Nội dung tiếng Việt

Ngôn ngữ mặc định của game là tiếng Việt (`lang="vi"`). Chữ dành cho người chơi nằm trong các component React, định nghĩa bản đồ/vũ khí và thông báo của gameplay/server. Không đổi ID bản đồ, ID vũ khí, tên sự kiện hay giá trị giao thức khi sửa nội dung hiển thị.

- Dùng “Vào nhiệm vụ”, “Ngắt trạm liên lạc”, “Đang nạp đạn”, “Đấu đội”, “Trình đơn”, “Chơi trực tuyến”, “Máy chủ” và “Bản đồ” thống nhất giữa hướng dẫn và gameplay.
- Kinh nghiệm viết tắt là **KN**, được giải thích trong hồ sơ. Bảng điểm dùng “Hạ” và “Chết”. Giữ nguyên thương hiệu Saltline, tên/mã súng, mã khu vực B4/B7/P3 và các ký hiệu phím như Shift, Ctrl, Esc, Tab.
- Tên bản đồ: **Cảng Saltline**, **Đê Chắn Sóng**, **Tiền Đồn Băng Giá**; đấu trường 5v5 là **Cảng Gió Ngang**. URL và dữ liệu lưu vẫn dùng ID cũ.
- Lời thoại sở chỉ huy nêu rõ mục tiêu, nơi cần đến và hành động tiếp theo. Tránh dịch máy các ẩn dụ như “trạm tối” hay dùng từ kỹ thuật không cần thiết với người chơi.
- Biển chỉ đường, cảnh báo, nhãn vật thể, chữ sơn trên mặt đất và nhãn vũ khí được dựng từ canvas cũng dùng tiếng Việt. Tên hãng tàu, mã hàng và đơn vị đo vẫn giữ nguyên.

Các font cài sẵn có bộ ký tự tiếng Việt. `GameSession` chờ tải các bộ chữ trước khi dựng texture chữ; hệ thống vật liệu tiếp tục làm mới nhãn khi font tải xong. Nhãn nhỏ trên HUD ưu tiên ngắn gọn để không tràn trên màn hình điện thoại.

Chụp và rà soát menu, điều khiển, cài đặt, HUD và màn hình bị hạ ở desktop/mobile bằng `node tools/qa/capture-vietnamese.mjs` khi dev server chạy ở cổng 5181. Công cụ dùng một phiên trình duyệt riêng, không sửa hồ sơ người chơi. Các E2E hiện có sử dụng nhãn tiếng Việt thực tế để kiểm tra luồng thao tác.
