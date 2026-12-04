# Trạm tiếp tế

Mỗi map chiến dịch B4, B7 và P3 có **4 trạm tiếp tế**. Trạm đầu gần khu vực triển khai, ba trạm còn lại nằm gần các tuyến đi tới mục tiêu. Đây là tính năng chơi đơn; đấu 5v5 tiếp tục dùng kho đạn do máy chủ quản lý.

- Đi tới thùng đạn có giá súng và bảng **TIẾP TẾ**, nhìn về trạm, giữ **E** trong 0,65 giây để mở kho. Có nút tương tác cảm ứng như các mục tiêu nhiệm vụ.
- **Nhận đạn** bù đầy đạn dự trữ cho cả 6 khẩu, theo định mức của từng súng. Không thay đổi đạn trong băng, không giảm đạn thưởng vượt định mức. Nhấn **R** sau khi trở lại để nạp băng đạn.
- Chọn một trong 6 khẩu để đóng kho, trở lại trận và chạy animation đổi súng hiện có. Các khẩu vốn đã có trên thanh vũ khí; đây không phải hệ thống mở khóa hoặc mua súng.
- Mỗi trạm chỉ chờ **60 giây chiến đấu** sau một lần nhận đạn thành công. Các trạm có kho riêng. Xem kho hoặc đổi súng không tiêu hao lượt tiếp đạn; bấm khi đạn đã đầy cũng không tiêu hao.
- Thời gian nhiệm vụ và thời gian chờ tạm dừng khi mở kho. **Esc**, nút đóng hoặc **Trở lại chiến đấu** đều quay về chơi ngay.
- Bản đồ nhỏ và bản đồ mở rộng **M** hiển thị ô tiếp tế xanh lá khi sẵn sàng, vàng nâu khi đang bổ sung đạn.

Trạm không hồi máu hoặc bổ sung lựu đạn, không thay đổi chặng nhiệm vụ, hồ sơ phụ hoặc chốt lưu. Không mở kho trong lúc đang đổi súng hoặc tay đang thao tác trang bị chiến thuật. Trạng thái kho thuộc phiên chơi; chơi lại hoặc hồi từ chốt lưu khởi tạo lại kho cùng kho đạn của người chơi.

## Cấu trúc

`src/game/supplies/supplyRules.js` quản lý kho và tính lượng đạn thiếu, độc lập với Three.js. `createSupplies.js` điều phối giữ E, khoảng cách, hướng nhìn, đường nhìn, giao tiếp kho và arsenal. `createSupplyWorld.js` dựng thùng, khóa, giá súng, băng đạn, biển và đèn báo; dùng lại world builder, vật liệu kim loại và thuật toán gộp mesh hiện có. Không thêm ánh sáng động hoặc texture ngoài.

Vị trí được tìm theo các điểm ưu tiên trên map. Mỗi trạm có collider thật, lối tiếp cận phía trước và khoảng cách tối thiểu với vật thể nhiệm vụ. Sau khi thêm collider, hệ thống kiểm tra đường đi từ điểm triển khai tới các mục tiêu, lối rút và trạm; vị trí không đạt sẽ bị loại. Bản đồ chiến thuật được khởi tạo sau lượt này để có đủ vật cản.

Arsenal thêm `resupply()` nhưng không gọi `reset()` và không phát sinh đạn ở multiplayer. Giao diện `SupplyPanel` dùng lại Modal, ActionButton và biểu tượng vũ khí. Đóng kho xóa dữ liệu panel và phục hồi điều khiển qua luồng resume hiện có; chọn súng dùng đúng animation equip đang có. Tài nguyên của trạm nằm trong scene để được giải phóng cùng phiên.

Đã kế thừa quy trình local preview và kiểm tra gameplay thật đang dùng của dự án; không cài thêm skill hoặc thư viện cho thay đổi này.
