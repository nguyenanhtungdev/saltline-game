# Kẻ địch và tuần tra

Game có thêm NPC lính hình người, cùng tồn tại với Gull (drone) và Hound (robot bốn chân).

| Map                  | Lính tuần tra lúc bắt đầu | Drone / Hound | Giới hạn địch còn sống |
| -------------------- | ------------------------: | ------------: | ---------------------: |
| B4 Saltline Terminal |                        10 |         2 / 1 |                     18 |
| B7 Breakwater        |                        14 |         2 / 1 |                     22 |
| P3 Frostline         |                        24 |         2 / 1 |                     32 |

Lính dùng mesh Soldier/Vanguard có skinning, giáp và texture màu/normal, cao chuẩn hóa 1,82 m. Lính Assault ở P3 có màu giáp tuyết, hai map cảng giữ tông giáp cát. Các vai trò khác có bảng màu và trang bị riêng. Asset glTF được phục vụ cục bộ; nguồn Mixamo/Three.js và quyền dùng được ghi trong `public/assets/characters/NOTICE.md`. Xem [skill và chuyển động](character-skill-research.md).

## Năm vai trò lính

| Loại     | Nhận diện                                             | Máu | Cách giao chiến                                                 |
| -------- | ----------------------------------------------------- | --: | --------------------------------------------------------------- |
| Assault  | Giáp tuyết/cát, radio sau lưng, SMG                   |  90 | Giữ khoảng 12 m, loạt 3 viên                                    |
| Scout    | Giáp xanh rêu, kính hai mắt sáng, anten kép           |  65 | Chạy 4,1 m/s, vòng sườn rộng, loạt 4 viên SMG                   |
| Breacher | Giáp cam, giáp vai và bảo vệ mặt, đạn trước ngực      | 120 | Áp sát khoảng 6 m, shotgun 5 pellet, tầm tối đa 18 m            |
| Marksman | Giáp xanh đậm, mũ trùm và áo choàng vai, DMR có scope |  75 | Giữ khoảng 27 m, lấy ngắm lâu, từng phát mạnh ở tầm tối đa 44 m |
| Heavy    | Giáp đỏ sẫm, vai/gối lớn, bộ nguồn đôi sau lưng       | 190 | Chậm hơn, súng năng lượng loạt 5 phát, tracer xanh cyan         |

Đây là năm biến thể dùng chung thân người có skinning; trang bị, vật liệu, súng và hành vi được dựng riêng. Không phải năm model người tải từ các nguồn khác nhau. Trang bị bám xương đầu/ngực/tay/chân nên đi theo chuyển động, không thay đổi chiều dài tay hoặc kéo giãn nhân vật.

Pool phân vai luân phiên từ lúc khởi tạo: cả ba map đều có đủ năm vai trò trong lượt tuần tra đầu. Tiếp viện dùng các actor rảnh hoặc thu hồi xác cũ và giữ vai trò của actor; không tạo thêm skeleton mỗi lần spawn. API `spawn("soldier", position, { archetype: "heavy" })` có thể chọn một vai trò cụ thể, trả `null` nếu không còn actor phù hợp. Không chỉ định thì dùng actor rảnh kế tiếp.

## Hành vi

- Tuần tra quanh vị trí ban đầu, tìm đường trên navigation grid và va chạm với công trình bằng capsule.
- Phát hiện người chơi qua tầm nhìn; tiếng súng đánh động nhóm địch xung quanh. Mất dấu thì tìm ở vị trí nhìn thấy gần nhất.
- Tiến vào tầm súng, đổi vị trí và tránh chồng lên đồng đội. Mỗi vai trò có tầm ưu tiên, tốc độ, độ lệch đạn, nhịp bắn và nạp riêng trong catalog.
- Dùng cùng giới hạn 2–3 lượt tấn công đồng thời với drone/robot. Đạn kiểm tra collider thực, không xuyên tường.
- Trúng đầu nhân sát thương 2,2 lần theo combat system. Có phản ứng trúng đạn, ngã và thu hồi xác; HUD hiện tên vai trò, ví dụ `HEAVY / NEUTRALIZED`.
- Phá relay gọi tiếp viện gồm lính và robot. Địch vào lần lượt, cách người chơi ít nhất 18 m ở thời điểm xuất hiện; hàng đợi chờ khi đã đạt giới hạn địch còn sống.
- Quay về menu/chơi lại xóa toàn bộ địch và đặt lại tuần tra. Đổi map giải phóng skeleton, texture, geometry và vật liệu của phiên cũ.

## Các module

- `src/game/missions/encounters.js`: số lượng theo map, lựa chọn các vị trí tuần tra cách nhau ít nhất 4 m và cách điểm vào ít nhất 14 m. Chỉ dùng ô đi được; điều chỉnh anchor cũ bị vật cản che.
- `src/game/entities/soldiers/archetypes.js`: catalog vai trò, máu/tốc độ, hành vi giao chiến, vũ khí và màu sắc.
- `src/game/entities/soldiers/createSoldierEquipment.js`: trang bị bo cạnh và áo choàng, gắn vào xương theo hệ tọa độ mét.
- `src/game/entities/soldiers/createSoldierModel.js`: nạp GLB và bảng vật liệu dùng chung theo phiên; clone skeleton độc lập.
- `src/game/entities/soldiers/createSoldier.js`: hành vi, tư thế chạy/bắn/ngã, hit volumes và API actor.
- `src/game/entities/soldiers/createSoldierAnimation.js`: blend clip theo tốc độ, lớp ngắm/nạp và khóa chân trụ.
- `src/game/entities/rigging/twoBoneIK.js`: giải tay/chân không kéo dài xương.
- `src/game/entities/rigging/createEnemyRig.js`: builder rig procedural cho Gull và Hound.
- `src/game/entities/enemies.js`: pool, cảm nhận, cảnh báo theo nhóm, phân lượt tấn công và raycast của cả ba loại.

Pool có 32 actor lính, dùng chung mesh/texture/clip nhưng có skeleton và mixer độc lập. Body có 11.376 triangle; từng biến thể có 11.700–18.704 triangle kể cả trang bị, chưa tính súng. SMG, shotgun, DMR và súng năng lượng dùng chung kit súng của project. NPC cách người chơi trên 65 m cập nhật mô phỏng ở 5 Hz. Các con số này là giới hạn thiết kế, không phải kết quả đo FPS trên GPU thật.

Kiểm tra: `tests/unit/enemy-archetypes.test.mjs`, `tests/unit/enemies.test.mjs`, `tests/e2e/enemies.spec.ts` và phần đổi map trong `tests/e2e/game.spec.ts`.
