# Hiệu năng trình duyệt

Game có thể tối ưu thêm. Cần phân biệt FPS thấp liên tục (chi phí dựng hình/CPU) với các khựng ngắn (cấp phát, thu gom bộ nhớ, biên dịch shader hoặc tải tài nguyên). Mục tiêu đánh giá nên gồm thời gian khung hình trung vị, p95/p99 và số khung chậm, không chỉ FPS trung bình. Mốc tham chiếu: 60 FPS tương đương khoảng 16,7 ms/khung; 30 FPS khoảng 33,3 ms/khung. Đây là mục tiêu, không phải kết quả đã đo trên GPU thật.

## Những gì đang có

- `renderer.js`: độ phân giải thích ứng, giới hạn tổng pixel theo mức đồ họa, bốn mức low/medium/high/ultra, giảm mức chất lượng khi duy trì tốc độ thấp; shader được chuẩn bị khi tải map. Bóng ở các mức thông thường cập nhật cách khung hình, ultra cập nhật mỗi khung.
- Cảnh tĩnh được gộp mesh; vật liệu và tài nguyên nhân vật được dùng chung; hiệu ứng có pooling/instancing ở các hệ hiện có.
- NPC ở ngoài 65 m được cập nhật theo bước 0,2 giây. Lính ở gần vẫn cần chuyển động, bộ xương, nhận biết và chiến đấu đầy đủ.
- HUD lấy mẫu trạng thái khoảng 20 Hz; campaign khoảng 10 Hz. Tài nguyên scene được giải phóng khi chuyển phiên.

Tuy nhiên, preset thấp vẫn có bóng 2048, bóng mềm, bloom và ánh sáng thể tích; đây không phải chế độ tối thiểu cho mọi máy yếu. Đổi mức đồ họa và độ phân giải trước khi tăng thêm số NPC/chi tiết.

## Thay đổi ngày 22/11/2026

1. Các hệ nhiệm vụ/trạm tiếp tế có thể ghi đè lời nhắc trong cùng một khung. HUD giờ chỉ công bố lời nhắc cuối cùng ở lượt cập nhật HUD, và chỉ đổi trạng thái nút tương tác cảm ứng khi có thay đổi. Không còn phát chuỗi xóa/ghi lại lời nhắc liên tục khi đứng yên cạnh trạm. Tiến độ giữ E vẫn cập nhật từng khung.
2. Bản đồ nhỏ chỉ chuyển các vật cản quanh vùng nhìn sang React. Danh sách được cache theo ô 8 m, có phần đệm và tính cả hình chữ nhật cắt qua mép vùng nhìn. Lớp cảnh tĩnh của SVG được ghi nhớ; thay đổi máu, đạn hoặc hướng nhìn không dựng lại hàng trăm hình. Bản đồ mở rộng vẫn dùng toàn bộ vật cản. Thay đổi này không cắt vật thể trong thế giới 3D và không đổi hệ phát hiện địch.

## Đo trước/sau

Script: `tools/qa/measure-game-performance.mjs`. Chạy cùng map polar, seed mặc định, low, 1280×800, 27 NPC; mỗi pha bước 180 khung cố định và nhường RAF để React xử lý. Dừng phần vẽ 3D trong lúc lấy mẫu HUD/logic rồi vẽ ảnh kiểm tra ở cuối. Chrome headless dùng SwiftShader.

| Chỉ số | Trước | Sau |
| --- | ---: | ---: |
| Lần HUD phát cập nhật trong 180 khung đứng cạnh trạm | 444 | 86 |
| Lần HUD phát cập nhật trong 180 khung ở điểm xuất phát | 86 | 86 |
| Vật cản SVG đưa vào bản đồ nhỏ tại điểm xuất phát | 475 | 34 |
| DOM node tại điểm xuất phát trong mẫu | 912 | 471 |

Giảm khoảng **81% thông báo cập nhật HUD** ở pha đứng cạnh trạm. Đây không phải số lần React commit, cũng không có nghĩa FPS tăng 81%. Phép đo không xác nhận FPS của game trên GPU thật. Mẫu sau có chạy QA khác đồng thời; thời gian CPU, heap và tài nguyên ở hai JSON không dùng làm so sánh tốc độ/RAM. Không thực hiện ép GC. Các con số thông báo và vật cản là số đếm trực tiếp của luồng UI.

Kết quả/ảnh: `artifacts/perf-before.json`, `perf-after.json`, `perf-before.png`, `perf-after.png`. Hai lượt không có page error. Muốn đo lại, phục vụ build bằng preview ở 5187 rồi chạy `node tools/qa/measure-game-performance.mjs <tên-mẫu>`. Không chạy QA/tải nền khác nếu muốn so sánh thời gian CPU; FPS thực cần đo riêng với animation loop và GPU thật.

## Các ưu tiên tiếp theo

1. **GPU:** profile riêng từng pass bóng, phản xạ nước, ánh sáng thể tích và hậu kỳ; điều chỉnh chi phí theo phần cứng. Giới hạn mật độ pixel quan trọng trên màn hình độ phân giải cao. Trong một ảnh cuối của mẫu polar/low, renderer báo khoảng 1.200 draw call và 2,65 triệu tam giác cộng qua các pass; đây không phải số đối tượng hay tam giác duy nhất của map.
2. **Cảnh và NPC:** chia nhóm mesh tĩnh theo khu vực để tăng hiệu quả culling, dùng instancing cho vật lặp phù hợp; thêm LOD cho mesh, trang bị, bộ xương và bóng của NPC theo khoảng cách/khả năng xuất hiện. Cần giữ hình dạng và chuyển động ở gần; chưa áp dụng các thay đổi này trong lượt sửa HUD.
3. **Khựng khi chơi lâu hoặc phát nổ:** thu profile cấp phát và long task; tái sử dụng vector, mảng, vật thể hiệu ứng tại các điểm nóng đã đo được. Chỉ cân nhắc worker cho các việc CPU có thể tách độc lập sau khi xác định nút thắt.
4. **Tài nguyên:** đo texture/GPU memory và thời điểm tải; cân nhắc texture nén, mipmap và tải theo nhu cầu khi có asset ngoài lớn hơn. Tránh coi bundle JS nhỏ hơn là đủ để tăng FPS dựng cảnh.

Để chơi ngay trên máy yếu, chọn **Cài đặt → Chất lượng hình ảnh → Thấp** hoặc **Tự động**. URL người chơi bình thường đã bật độ phân giải thích ứng; `dynres=0` chỉ dùng trong QA so sánh cố định. RAM hệ thống, JS heap và GPU memory là các phép đo khác nhau; chưa có kết luận lượng RAM giảm từ lượt sửa này.

## Tài liệu gốc

- [Three.js: Responsive Design](https://threejs.org/manual/pages/responsive.html): mật độ điểm ảnh và chi phí dựng hình.
- [Three.js: InstancedMesh](https://threejs.org/docs/pages/InstancedMesh.html): giảm draw call cho các vật dùng chung geometry/material.
- [Three.js: WebGLRenderer](https://threejs.org/docs/pages/WebGLRenderer): thống kê renderer và compileAsync. Mã thực tế được đối chiếu với Three.js r180 đang cài trong dự án; không nâng phiên bản thư viện.
