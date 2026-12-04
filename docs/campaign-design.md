# Chiến dịch Đường Dây Bắc

Ba chương nối tiếp một cuộc điều tra về chuyến hàng cứu trợ bị đánh tráo và mạng gây nhiễu các tuyến cứu hộ. Người chơi là đặc nhiệm Lam; lời thoại qua bộ đàm dẫn dắt trong lúc chơi. Cốt truyện và tên chương được viết riêng cho Saltline.

| Chương                   | Nội dung                                  | Chuỗi nhiệm vụ                                                                               |
| ------------------------ | ----------------------------------------- | -------------------------------------------------------------------------------------------- |
| B4 — Vận đơn mất tích    | Tìm dấu vết hàng hóa bị đánh tráo         | Trinh sát → vận đơn → cắt mạng liên lạc → hộp dữ liệu → giữ đèn hiệu → lên thuyền            |
| B7 — Chuyến tàu không số | Ngăn tàu Hải Âu rời cảng và truy đích đến | Khóa van nhiên liệu → bộ nhận dạng → cắt gây nhiễu → giải mã hành trình → giữ bến → rút quân |
| P3 — Tín hiệu cuối cùng  | Khôi phục liên lạc và công bố bằng chứng  | Cấp điện → hồ sơ nghiên cứu → cắt gây nhiễu → phát vệ tinh → giữ bãi đáp → lên trực thăng    |

## Cách chơi

Giữ **E** trước vật thể được đánh dấu để thao tác. Các bước giải mã/phát dữ liệu cần giữ E để khởi động, rồi truyền tự động khi đứng trong vòng vàng; người chơi vẫn bắn và dùng trang bị được. Ra ngoài vòng thì tiến độ dừng và tiếp tục khi quay lại. Phòng thủ cũng cần giữ vùng; đợt tiếp viện hữu hạn, không bắt buộc săn hết lính lạc ở góc map để được qua chặng.

Mỗi chương có một hộp hồ sơ phụ, chỉ hiện dấu **HS** khi ở gần. Giữ E để đọc thêm câu chuyện và nhận 35 máu/60 đạn dự trữ cho súng đang dùng; không cần tìm hộp này để hoàn thành chương. **J / Nhật ký** mở lời dẫn, sáu chặng và hồ sơ đã tìm; chơi đơn tạm dừng khi đọc.

Hết mỗi chặng tạo chốt lưu ở đầu chặng tiếp theo. Chết có thể chọn **Tiếp tục từ chốt lưu** hoặc **Thử lại nhiệm vụ** từ đầu. Ở sảnh có chốt lưu, nút **Chơi lại từ đầu** xóa chốt của chương đó để mở lượt chơi mới. Tải lại trang có nút **Chơi tiếp chốt lưu**. Khi phục hồi, trạng thái relay, hồ sơ và thời gian nhiệm vụ được giữ; bộ đếm truyền/phòng thủ bắt đầu lại từ đầu chặng, máu/đạn được cấp lại, tuần tra được bố trí lại và có ba giây bảo vệ. Đây không phải bản chụp toàn bộ đạn bay, vị trí từng lính hoặc animation tại thời điểm chết.

Hoàn thành chương lưu thành tích thời gian tốt nhất và hồ sơ phụ. Nút **Sang chương** mở bản đồ tiếp theo; người chơi vẫn có thể chọn từng map độc lập để luyện tập. Hoàn thành P3 khép lại câu chuyện. Tiến trình chiến dịch thuộc trình duyệt này, độc lập hồ sơ/XP đấu 5v5; chưa đồng bộ tài khoản hoặc co-op cốt truyện.

## Cấu trúc để mở rộng

- `campaignCatalog.js`: dữ liệu chương, loại chặng, hướng dẫn, hội thoại, hồ sơ phụ, liên kết chương kế tiếp. Các vị trí dùng mốc của map và offset; không chứa scene hay React.
- `campaignState.js`: điều kiện tiến độ và lưu/kiểm tra schema. Định dạng `saltline.campaign.v1`; dữ liệu lỗi hoặc checkpoint không phù hợp bị bỏ qua, storage bị chặn không làm game ngừng chạy.
- `campaignWorld.js`: hộp tài liệu, bảng điều khiển, đèn hiệu và vòng khu vực. Vị trí phải nằm trên navmesh và có đường đi từ điểm bắt đầu; vật thể nhiệm vụ không thêm chướng ngại vào lối đi. Hệ thống dùng chung vật liệu/mesh bo góc, không nạp thêm model nhân vật hoặc scene WebGL.
- `createCampaign.js`: tương tác không xuyên tường, chạy chặng, chỉ đường lên HUD/minimap, checkpoint, bộ đàm và thưởng phụ. `missionFlow.js` tiếp tục quản lý nhịp game, relay, địch/tiếp viện, tạm dừng, chết và kết quả.
- `MissionJournal.tsx`, `campaign.css`: nhật ký và phần chỉ dẫn gọn trên giao diện game hiện có.

Thêm map chơi đơn cần cập nhật cả `CAMPAIGN_ORDER` và catalog chương; mốc đặt vật thể hiện có `entry`, `relay0`–`relay2`, `extract`. Loại `relays` hiện dùng ba trạm của level contract. Thêm loại chặng phải thêm điều kiện trong `tickStage`, hành vi vật thể/tương tác và kiểm tra trình duyệt. Tránh chỉ đổi nhãn một relay rồi gọi đó là cơ chế mới. Khi thay thứ tự các chặng đang lưu, tăng phiên bản campaign để chốt cũ không trỏ nhầm nhiệm vụ.

## Tài liệu/skill đã đọc và cách áp dụng

- [Kiến trúc dự án](architecture.md), [hướng dẫn map/prefab](extending.md), [NPC](enemies.md), [trang bị/minimap](tactical-equipment.md), [giao diện game](game-interface.md): giữ đúng ranh giới vòng lặp Three.js, React, navmesh và vòng đời phiên chơi.
- [OpenAI develop-web-game, commit 30444ae](https://github.com/openai/skills/blob/30444aed500c00c85294d12074f6e3ee794f808a/skills/.curated/develop-web-game/SKILL.md): thử bằng chuỗi thao tác, tiến thời gian có kiểm soát, xem ảnh thật, đọc trạng thái và lỗi console. Bản ở nhánh main không còn tại đường dẫn cũ; dùng commit cố định. Không cài package skill hoặc dependency mới. Giữ F là dao theo điều khiển đang dùng; không áp dụng gợi ý F toàn màn hình của skill.
- [Michael Booth/Valve, The AI Systems of Left 4 Dead, 2009](https://cdn.akamai.steamstatic.com/apps/valve/2009/ai_systems_of_l4d_mike_booth.pdf): tham khảo cách xen kẽ căng thẳng và hồi phục. Ở Saltline áp dụng bằng mục tiêu thu thập, đoạn di chuyển, đợt phòng thủ hữu hạn và checkpoint; không tuyên bố đã làm lại AI Director hoặc độ khó thích nghi của Left 4 Dead.

Các hook `render_game_to_text` và `advanceTime` chỉ có ở dev hoặc URL `debug=1`. Tiến thời gian dùng đúng vòng cập nhật của session, tự dừng animation loop để không chạy hai lần; không dùng để tua nhanh trận trực tuyến. `tools/qa/run-game-skill.mjs` chạy client gốc đã lưu trong artifacts/skill-research với Chrome hệ thống và chờ scene thực sự tải xong.
