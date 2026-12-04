Original prompt: đọc các document và các skill, tôi cần các map có thêm nhiệm vụ, vượt ải kiểu v, hoặc cốt truyện làm cho game hay hơn

- Đã đọc README, kiến trúc, hướng dẫn mở rộng, enemies/tactical kit/UI và luồng missionFlow. Ba map hiện cùng vòng cắt 3 relay/rút lui.
- Tham khảo skill develop-web-game ở commit OpenAI 30444aed500c00c85294d12074f6e3ee794f808a, tài liệu AI Systems of Left 4 Dead của Valve. Giữ bộ Playwright hiện có; bổ sung công cụ của skill khi có thể dùng với Chrome hệ thống.
- Thiết kế: chiến dịch Đường Dây Bắc, ba chương, sáu chặng/chương; thu hồi tài liệu, phá thiết bị, relay, truyền tin, phòng thủ, rút quân. Có vật thể thực, chỉ đường, nhật ký, chốt lưu và chuyển chương. Chơi trực tuyến giữ luật 5v5.
- Đã thêm catalog cốt truyện Đường Dây Bắc: ba chương/sáu chặng với lời thoại và tài liệu phụ riêng. Tách bộ đếm mục tiêu và bộ lưu tiến trình khỏi Three.js để kiểm tra điều kiện thắng, tạm dừng vùng truyền tin và dữ liệu hỏng.
- Đã nối campaign vào missionFlow, giữ relay/AI/weapons cũ làm các hệ thống con. Có nhật ký J (tạm dừng chơi đơn), UI chọn/chuyển chương, chốt lưu qua localStorage, hồ sơ phụ hồi máu/đạn.
- Build qua. 69 unit test qua, gồm 8 bài mới cho chặng, timer, dữ liệu hỏng/quota và lưu tiến trình. Đã chạy client gốc của skill bằng wrapper Chrome hệ thống; state-0.json và screenshot thật ở artifacts/campaign-skill, không có lỗi console.
- Lượt E2E đầu: equipment qua; campaign tìm thấy một trường hợp tuần tra xuất hiện quá gần chốt lưu. Đang kiểm tra chốt lưu và luồng hoàn thành ba chương; chưa đánh dấu xong.
- Hoàn tất campaign. Sửa fallback spawn để không đưa robot sát chốt hồi lại; đã qua lại campaign/death/reload, toàn bộ ba chương và đấu 5v5.
- Kết quả: build cuối qua, 69 unit qua; 4 luồng E2E riêng biệt qua (equipment; campaign; game/all maps; online). Bộ solo cuối 4,1 phút, online 4,3 phút. Đã xem ảnh gameplay/nhật ký/nhiệm vụ/phòng thủ và kiểm tra layout menu ở desktop/mobile.
- Client skill cuối chạy ở production preview tách biệt để tránh HMR, qua không lỗi; JSON xác nhận URL mặc định mở B4/chương 1. Các hook QA chỉ dev/debug, không tua nhanh multiplayer.
- Nguồn/chỉ dẫn mở rộng/cách lưu chốt: docs/campaign-design.md. Tiến trình lưu local, chưa co-op/campaign cloud save. Chưa playtest cân bằng độ khó bằng người chơi hoặc cảm ứng vật lý; đây là các hướng xác minh tiếp theo nếu mở rộng thêm.

## Yêu cầu tiếp theo: thêm các trạm tiếp tế để lấy thêm đạn, súng

- Thêm 4 trạm thật trên mỗi map chiến dịch, collider/lối tiếp cận được kiểm tra sau khi dựng; giữ E mở kho, bù đạn dự trữ cả 6 khẩu và chọn súng bằng animation equip hiện có.
- Kho riêng từng trạm, chờ 60 giây chiến đấu sau khi nhận đạn; không sửa băng đạn/đạn thưởng, không hồi grenade, không thay đổi nhiệm vụ hoặc chốt lưu. Chơi đơn tạm dừng khi xem kho; đóng/đổi súng trở lại chơi.
- Biểu tượng xanh lá/vàng nâu trên minimap. Dùng lại world builder, vật liệu/biểu tượng/UI hiện có; gộp mesh tĩnh, không thêm đèn động. Arena không có trạm, đạn trực tuyến vẫn do server quản lý.
- Lượt đầu: build qua, 71 unit qua, E2E mới qua trên ba map. Đã xem ảnh kho desktop/mobile và trạm trong thế giới; đang xác minh lượt cuối sau chỉnh độ gọn UI và gộp mesh.
- Hoàn tất: build cuối qua; 71/71 unit qua; 3/3 luồng hồi quy (supplies/equipment/game) qua trong 2,9 phút. Lượt xác nhận tiếp tế cuối qua trong 1 phút, gồm từ chối tương tác ở xa, khi đang đổi súng hoặc cầm lựu đạn. Đã xem ảnh sau khi tăng độ sáng biển tiếp tế; preview 5181 vẫn chạy. Chi tiết và giới hạn trong docs/supply-stations.md và docs/validation.md.

## Yêu cầu tiếp theo: cách tối ưu để chạy mượt trên trình duyệt

- Kiểm tra renderer, auto resolution/presets, vòng lặp, AI, HUD và minimap; tham khảo tài liệu chính thức Three.js về mật độ pixel, instancing và renderer, giữ phiên bản r180 hiện có.
- Sửa lời nhắc HUD chỉ phát giá trị cuối mỗi khung; cache/cắt danh sách cảnh minimap theo viewport và ghi nhớ lớp SVG tĩnh. Không thay đổi hình ảnh thế giới 3D hoặc tần suất phát hiện địch.
- Mẫu polar/low: lời nhắc gần trạm giảm từ 444 còn 86 thông báo HUD/180 khung; vật cản SVG tại điểm xuất phát giảm 475 còn 34. Đây là phép đo logic/UI có tắt vẽ 3D trong lúc lấy mẫu; không phải benchmark FPS GPU thật. Không dùng CPU/heap của mẫu có QA đồng thời để kết luận tốc độ/RAM.
- Build qua, 73 unit qua; đang xác nhận trạm tiếp tế và trang bị trên browser sau thay đổi. Phân tích và thứ tự tối ưu GPU/NPC/tài nguyên: docs/performance.md.
- Hoàn tất xác nhận: 2/2 E2E (equipment/supplies) qua trong 1,8 phút; bao gồm minimap mở rộng, thao tác E, tiếp đạn/đổi súng và ba map. Đã xem ảnh trước/sau, không có page error. Preview chính 5181 vẫn chạy; preview QA 5187 được dừng sau đo.

## Yêu cầu tiếp theo: kiểm tra nạp đạn bị đơ, chưa giống thực tế

- Đối chiếu mã và ảnh sáu pha của cả sáu khẩu, cả nạp bù/hết đạn. Tìm thấy stop-start theo waypoint, găng cố định, đoạn quay tay cuối quá nhanh, góc tiếp xúc khi kéo sai và nhánh lên đạn không phân biệt còn/hết đạn ở súng 2–6.
- Thêm sampler cubic dùng chung/PAC-9, morph mở/nắm găng, quán tính nhỏ của receiver, wrist/contact mới và nhánh tactical/empty; shotgun có cartridge bám tay, gate liên tục, chỉ bơm khi hết đạn. Giữ thời gian/định mức ammo/server.
- Build qua, 77 unit qua. Lượt E2E reload + equipment qua 2/2 trong 2 phút. Chỉnh thêm đường lấy đạn shotgun để dễ quan sát, đang xác nhận cuối riêng reload và bộ ảnh. Chi tiết/giới hạn: docs/reload-motion-review.md.
- Hoàn tất lượt cuối: build qua, 77/77 unit qua, E2E reload cuối qua trong 1,4 phút (cả sáu khẩu/hai trạng thái); đã xem ảnh mới của M12/Kestrel/VEX/PAC-9 và kiểm tra tất cả 12 lượt chụp không có page error. QA preview 5187 dừng, dev 5181 giữ chạy. Không tuyên bố đạt mocap hoặc mô phỏng cơ khí chính xác; giới hạn ghi trong docs.
