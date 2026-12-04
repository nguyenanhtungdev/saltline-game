# Giao diện tác chiến

Giao diện React dùng chung bảng màu than xanh, chữ trắng và màu vàng để chỉ thao tác chính hoặc lựa chọn hiện tại. Cảnh 3D đang chạy làm nền sảnh; các biểu tượng nhiệm vụ và phù hiệu đặc nhiệm là SVG, không thêm cảnh WebGL hay thư viện icon.

- `src/ui/screens/MissionMenu.tsx`: chọn chế độ, thông tin nhiệm vụ, xuất kích, tạm dừng và báo cáo thất bại/hoàn thành. Trên màn hình hẹp, dải bản đồ cuộn ngang nằm trước bảng xuất kích; `ResizeObserver` giữ ô đang chọn trong khung khi đổi kích thước và được hủy khi rời menu.
- `src/ui/components/ActionButton.tsx` và `Modal.tsx`: nút chính, đầu/cuối cửa sổ, phím Esc, focus trap và nút đóng dùng lại cho cài đặt, điều khiển, hồ sơ và ghép trận.
- `src/ui/screens/OnlinePanel.tsx`: phù hiệu vector dùng chung ở hồ sơ, hàng chờ và bảng điểm; không thay đổi dữ liệu người chơi hay điều kiện ghép trận.
- `src/ui/hud`: thông tin chiến đấu ở mép màn hình, dải súng gọn, cảnh báo máu thấp và la bàn theo góc nhìn. Các nút trang bị, mở bản đồ, ném/cất bom giữ nguyên hành vi. Bảng điểm cuộn danh sách riêng để hàng nút thao tác luôn ở trong khung.
- `src/styles/game-interface.css`: biến màu `--ui-*`, trạng thái chọn/hover/focus, thanh trượt và ô đánh dấu, bố cục máy tính/điện thoại/màn hình thấp, chế độ giảm chuyển động. Nạp sau CSS nền và CSS cảm ứng.

Khi thêm một cửa sổ, dùng `Modal` để giữ bàn phím và khả năng đóng nhất quán. Dùng `ActionButton primary` cho thao tác chính và tránh nhiều nút vàng cạnh nhau. Nội dung hướng dẫn bằng tiếng Việt; mã súng và mã bản đồ giữ nguyên. Giữ lớp HUD không bắt con trỏ trừ các nút thực sự có thao tác.

Ảnh kiểm tra lấy từ game thật bằng `node tools/qa/capture-game-interface.mjs` khi dev server 5181/5182 đang chạy. Script kiểm tra lỗi trang, tiếng Việt, tràn ngang, ô bản đồ đang chọn và nút xuất kích ở viewport điện thoại. Không dùng ảnh dựng để thay cho kiểm tra WebGL.
