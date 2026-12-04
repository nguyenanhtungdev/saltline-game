# Kiểm tra động tác nạp đạn

Ngày 22/11/2026. Phạm vi: sáu khẩu súng góc nhìn thứ nhất, cả nạp bù và nạp khi hết đạn. Không thay thời gian nạp tổng, định mức đạn hoặc luật server.

## Các vấn đề tìm thấy

- Đường tay cũ nội suy smoothstep riêng từng đoạn nên vận tốc về 0 tại hầu hết mốc, tạo nhiều lần khựng ngắn trong một thao tác.
- Tay gần như giữ nguyên một kiểu nắm; cổ tay quay nhưng các ngón không nhả/nắm lại. Góc súng đứng yên trong phần lớn thời gian thay băng.
- Đoạn cuối của các khẩu mới chỉ dành khoảng 5% thời gian để đưa tay từ cần kéo về ốp nòng; đây là một hành trình dài bị nén thành chuyển động rất nhanh.
- Các khẩu 2–6 dùng cùng một kết thúc kéo cụm trượt/cần kéo, kể cả nạp bù. Shotgun bơm sau cả nạp bù dù trò chơi vẫn coi súng còn đạn trong buồng.
- Điểm chạm khi kéo nằm ở vùng lòng bàn tay và hướng cổ tay chưa phù hợp; viên shotgun đi theo vị trí tay nhưng chưa theo đầy đủ hướng xoay của tay. Túi đạn shotgun ở quá thấp, khiến nhiều đoạn lấy đạn khuất dưới khung hình.

## Thay đổi

- `reloadMotion.js`: nội suy cubic giữ hình dạng với tiếp tuyến liên tục ở các mốc chuyển động; không vượt quá vị trí tiếp xúc. Điểm dừng nắm/lắp cần thiết vẫn được giữ. PAC-9 và các khẩu mới dùng chung bộ lấy mẫu này.
- Glove có một morph target mở ngón, giữ nguyên topology, găng, màu và sleeve hiện có. Chỉ tạo dữ liệu khi dựng súng; lúc chơi chỉ thay trọng số, không dựng lại mesh mỗi khung. Có reset khi cất súng/chơi lại.
- Đường tay có xoay cổ tay khi lấy băng ở hông, căn hướng băng vào ổ, nhả tay sau khi lắp và quay lại ốp nòng sớm hơn. Băng đang cầm vẫn đi cùng một hệ tiếp xúc với tay.
- Súng có chuyển động phản lực nhỏ theo lúc rút/lắp băng thay cho giữ nguyên một góc nghiêng phẳng. Tay phải vẫn giữ báng; nó cùng chuyển động với súng.
- VEX-45/HMR-7/Kestrel chỉ có thao tác cần kéo/cụm trượt khi nạp từ trạng thái hết đạn. Kestrel giữ cụm trượt mở trong lúc thay băng khi hết đạn. PAC-9 giữ nhánh nạp bù/hết đạn vốn có. ARC-6 vẫn có pha đóng/chốt và cấp năng lượng do là thiết kế giả tưởng.
- Điểm chạm ở các ngón và hướng cổ tay được chỉnh riêng cho thao tác kéo. Pha kéo của các khẩu mới được bố trí sớm hơn để có thời gian đưa tay về. Âm thanh cơ cấu kết thúc đi theo pha đó; âm rút/lắp băng và các mốc chuyển đạn giữ nguyên.
- M12 theo vòng lấy–đưa–đẩy từng viên, viên đạn xoay theo bàn tay, cửa nạp đóng/mở liền mạch giữa các vòng. Đường lấy được nâng lên và đoạn đưa viên về cửa nạp bắt đầu sớm hơn. Chỉ bơm khi nạp từ trạng thái hết đạn, sau khi tay đã quay về ốp bơm.

## Xác minh và giới hạn

Build qua. **77 unit test qua**, gồm tiếp xúc băng/tay khi xoay, tiếp tuyến qua mốc, không vượt mốc, viên shotgun theo tay, nạp bù không kéo/bơm, nhánh hết đạn có cơ cấu hoạt động, bảo toàn đạn và tay quay về trước khung cuối. Các kiểm tra hình học găng được giữ lại.

`tools/qa/capture-reload-motion.mjs` dựng ảnh sáu pha từ các actor thật, cả hai trạng thái, trên camera và ánh sáng vũ khí đang dùng. Bộ ảnh `artifacts/reload-before-*.png`, `reload-final-*.png` và JSON tương ứng cho phép đối chiếu. Đây là lượt xem vũ khí riêng để dễ quan sát tiếp xúc, không phải benchmark FPS. E2E `reload.spec.ts` dùng chuột/R/đổi slot thực và ảnh trong map; kiểm tra cả nạp bù/hết đạn trên sáu khẩu. Equipment regression kiểm tra việc ngắt nạp khi dùng dao/bom vẫn hoạt động.

Đây vẫn là animation procedural, không phải mocap hay mô phỏng cơ khí chính xác của sáu mẫu súng thật. Game không tách một viên trong buồng khỏi số đạn hiển thị, không mô phỏng thao tác túi/băng dự trữ bằng một cơ thể đầy đủ; băng cũ/mới đổi khi tay xuống vùng túi. Chưa có playtest với người dùng hoặc kiểm tra trên thiết bị cảm ứng vật lý cho lượt chỉnh này.

## Tài liệu tham khảo

- [GLOCK — tài liệu chính thức](https://us.glock.com/en/owners-resources/downloadable-materials), đã mở Owner’s Manual G17–G48 bản 06/2026, phần functioning/loading và hình minh họa vùng cụm trượt. Dùng để đối chiếu sự khác nhau giữa cụm trượt mở khi hết đạn và đóng khi còn đạn; Kestrel không được tuyên bố là bản sao GLOCK.
- [RemArms — Model 870 manual](https://www.remarms.com/sites/default/files/documents/870%20Manual%20Final.pdf), tìm được tài liệu gốc về nạp từng viên; truy cập PDF trực tiếp bị timeout nên không coi là tài liệu đã đọc trọn. Không dùng hình hoặc asset tải ngoài cho game.
- Đã kế thừa workflow local preview/QA của dự án; không cài skill, asset hoặc thư viện mới. Giữ Three.js r180.
