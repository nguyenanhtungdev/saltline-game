# Kiểm tra bản React

Ngày: 21/11/2026. Môi trường: Node.js 22.20, Google Chrome headless, WebGL qua SwiftShader, chất lượng low.

- Build production và kiểm tra TypeScript thành công.
- Khởi động bản dev với React StrictMode thành công: một canvas, một subscriber cho mỗi store, không lỗi JavaScript; đối tượng debug trỏ đúng runtime đang hoạt động.
- 25 unit test: listener/timer lifecycle, store snapshot/subscription, event bus, random theo seed, prefab registry, settings/URL input, map contract, dispose tài nguyên dùng chung.
- E2E trên browser dùng Web Audio thật: nạp Frostline, đổi FOV/tuyết, mở/đóng panel, deploy, nhận bàn phím để di chuyển, chuột để bắn, nạp đạn, giữ E cắt ba relay, extraction, redeploy, pause/resume, chết và retry.
- Chuyển P3 → B4 → B7 → P3 không tải lại trang; kiểm tra phiên cũ hết listener/timer/event callback, audio context đóng, scene được xóa, chỉ còn một canvas. Kiểm tra container có geometry chi tiết và hai map cảng có rain instances.
- Menu và settings kiểm tra tại 1280×800 và 390×844, không tràn ngang.

E2E dừng animation loop sau khi nạp scene và bước simulation theo thời gian cố định cho các đoạn input/nhiệm vụ; các thao tác vẫn đi qua input, physics, weapon và mission thực. Vì vậy kết quả này xác nhận hành vi và vòng đời, không phải benchmark FPS. Screenshot gameplay có render WebGL thật.

Ảnh chạy thực nằm trong `artifacts/` sau khi chạy E2E; báo cáo Playwright ở `playwright-report/`. Hai thư mục này được bỏ qua bởi git. Chạy lại bằng:

```bash
npm run build
npm test
npm run test:e2e
```

## Mở rộng kho vũ khí

- Bổ sung unit test cho 6 slot, auto/semi, nhịp bắn ở bước 10/50 ms, đạn độc lập, hủy nạp trước/sau lúc lắp băng, chống bắn khi đổi, và thống kê pellet.
- Kiểm tra browser cả 6 khẩu: chọn bằng 1–6, bắn, nạp, đổi lại vẫn giữ đạn, hủy reload, wheel/Q, LB/RB với gamepad ảo, nhả gamepad rồi dùng lại bàn phím, nút HUD và bố cục 390 px.
- Kiểm tra DMR bằng chuột phải, FOV thật về gần 32 độ; chụp qua scope. Vật liệu và muzzle shader được render bằng WebGL thật trên từng model.
- Ảnh lưu ở `artifacts/weapon-pac9.png`, `weapon-vex45.png`, `weapon-m12.png`, `weapon-hmr7.png`, `weapon-hmr7-ads.png`, `weapon-k9.png`, `weapon-arc6.png`, `armory-mobile.png`.

## Tinh chỉnh model súng

- Kiểm tra hình học của năm model mới: dựng được đầy đủ, position/normal/UV hữu hạn, bounds trong kích thước viewmodel dự kiến. Kiểm tra fill light chỉ bật layer súng và không tạo shadow map.
- E2E kiểm tra thêm tâm reticle DMR sau khi thu nhỏ model (sai số dưới 0,006 NDC) và tọa độ muzzle hữu hạn; vẫn chạy đổi/bắn/nạp cả sáu khẩu, ADS, gamepad và mobile.
- Đã kiểm tra ảnh từng model sau lượt render WebGL: màu, viền bo, tỷ lệ khung hình và scope. Không dùng kết quả chạy headless để suy ra FPS trên máy người chơi.

- Chụp bổ sung sáu khẩu ở quality High, 1440×900, đứng nghỉ trên P3; không lỗi JavaScript/shader. Script QA chờ cả trạng thái actor và nút HUD khớp slot trước khi chụp.

## Animation nạp các khẩu 2–6

- Unit: giữ cố định quan hệ tay–băng khi rút/lắp, reset đúng vị trí/quaternion, mỗi viên shotgun chuyển đúng một lần (kể cả bước thời gian lớn), hủy nạp giữ đạn đã lắp, mốc âm thanh chỉ phát một lần, slide pistol giữ mở khi hết đạn, tay đi theo pump, sleeve không biến dạng tích lũy.
- E2E riêng: bắn và nạp năm khẩu bằng input thật, rút/lắp/kéo khóa, quan hệ tay–băng giữ sai số dưới 10⁻⁶, tay phải tiếp tục giữ súng, shotgun tăng từng viên, pistol nạp từ băng rỗng, quay lại tư thế cầm bình thường và bảo toàn tổng đạn.
- Đã xem các ảnh render thực để sửa tay áo che camera và giữ thao tác trong khung hình. Ảnh từng giai đoạn nằm trong `artifacts/reload-*.png`.

Kết quả lượt nạp đạn trước: build production/TypeScript thành công, 24 unit test và cả 3 E2E (arsenal, gameplay/đổi map/lifecycle, reload animation) đều qua.

## Sửa tỷ lệ tay súng 2–6

- Bổ sung kiểm tra khoảng cách đỉnh sleeve–cổ tay không đổi khi uốn, chống kéo dài sleeve; kiểm tra scale bàn tay đều cả ba trục và điểm tiếp xúc hai tay vẫn khớp support/grip.
- Chụp cả sáu khẩu ở cùng viewport 1280×1080 để đối chiếu PAC-9 với các khẩu mới. Ảnh ở `artifacts/refined-polar-low-<id>.png`.
- Build và 25 unit test qua; chạy lại hai bộ E2E liên quan arsenal và reload sau khi chỉnh tỷ lệ.

Kết quả lượt tỷ lệ tay: build thành công, 25 unit test và 2 E2E liên quan (arsenal/reload) đều qua; không lỗi JavaScript/shader trong bộ ảnh sáu khẩu.

## Lính NPC và mật độ kẻ địch

- Build production/TypeScript thành công; **29 unit test và cả 4 E2E** (arsenal, enemies, game/lifecycle, reload) đều qua.
- Xác nhận 24/14/10 lính lần lượt ở P3/B7/B4, ngoài drone/robot cũ. Mỗi điểm lính khởi đầu đi được và cách điểm vào ít nhất 14 m; đổi map/chơi lại dọn và khôi phục đúng số lượng.
- Chạy AI thật: tuần tra di chuyển, phát hiện, bắn loạt, gây sát thương và nạp đạn; tường chặn sight/raycast; headshot gây sát thương 2,2 lần, thống kê kill đúng một lần, xác ngã rồi được thu hồi.
- Gọi tiếp viện bằng relay: không vượt 32 địch trên P3, chờ khi đã đầy và bổ sung sau khi một địch bị hạ, không xuất hiện trong phạm vi 18 m quanh người chơi.
- Unit kiểm tra hình học hữu hạn, tỷ lệ người, skeleton độc lập trên geometry dùng chung, hit volume, reset pool, vị trí tuần tra và giải phóng bone texture.
- QA ảnh WebGL thật: `node tools/qa/capture-enemies.mjs polar high` hoặc `berth4 high`. Script dừng loop, chạy AI, tìm góc nhìn không bị vật cản che và chờ lịch sử camera ổn định sau khi đổi vị trí. Không dùng số liệu chạy headless làm benchmark FPS.

## Thay thân lính bằng mesh skinned và animation

- Build production/TypeScript qua; **33 unit test** qua. E2E arsenal, game/lifecycle và reload qua trong lượt toàn bộ; E2E enemies qua khi chạy lại sau khi sửa điểm nhắm của bài headshot từ gốc xương cổ sang tâm vùng đầu của rig mới.
- Unit nạp mesh/skeleton/clip thật trong GLB: kiểm tra trọng số skin chuẩn hóa, hơn 2.000 vertex chịu ảnh hưởng nhiều xương, chiều cao, dữ liệu hữu hạn và skeleton riêng.
- Blend Idle/Walk/Run có tổng weight bằng 1; hai tay giữ điểm cầm với sai số dưới 1,5 cm trong các mẫu đi/chạy/ngắm kiểm tra; chiều dài các đoạn tay/chân không thay đổi.
- Chân trụ giữ vị trí thế giới rồi nhả cho pha vung; kiểm tra trượt chân, độ cao mắt cá và nhịp animation theo quãng đường ở timestep 10/50 ms.
- Combat/AI/tiếp viện và headshot vẫn hoạt động; đổi P3/B4/B7 và dọn listener/timer/audio/scene vẫn qua.
- Đã xem ảnh studio đứng/đi, ảnh từ video ở pha chạy/nạp, và ảnh game P3 high. Video `artifacts/character-motion.mp4` dài khoảng 7 giây được ghi từ canvas WebGL, không phải ảnh/video tạo sinh. Nguồn và phạm vi dùng model ở `docs/character-skill-research.md` và `public/assets/characters/NOTICE.md`.
- Kiểm tra bổ sung bản production: mở B4 trực tiếp ở quality High, 10 lính/13 địch tổng cộng, render ảnh thành công và không lỗi JavaScript/shader. Dùng `vite preview` để ảnh QA không bị dev HMR tải lại khi Playwright ghi báo cáo.

## Năm vai trò lính

- Build production/TypeScript và 36 unit test qua. Bài mới nạp mesh thực, kiểm tra năm bộ trang bị gắn xương, chia sẻ geometry nhưng tách vật liệu/skeleton, điểm cầm trên SMG/shotgun/DMR/energy khi đứng/đi/chạy/nạp, các thông số sát thương/pellet thực, magazine/reload và reset khi tái sử dụng actor.
- Studio WebGL `tools/qa/enemy-lineup.html` render đủ Assault/Scout/Breacher/Marksman/Heavy, không lỗi JavaScript/shader. Ảnh `artifacts/enemy-lineup.png`; cùng một body skinned, mỗi loại có trang bị và bảng vật liệu riêng, không kéo giãn xương để thay tỷ lệ.
- Bốn luồng E2E đã qua trên cùng bản build: arsenal, game/ba map/lifecycle và reload qua trong lượt toàn bộ; enemies qua khi chạy lại sau khi cập nhật nhãn `ASSAULT` và chọn góc bắn headshot có line-of-sight. Trước đó bài kiểm tra ngắm từ điểm xuất phát sau 30 giây AI có thể bị prop che; bài mới xác nhận góc nhìn thông thoáng trước khi kiểm tra sát thương đầu, vẫn kiểm tra tường chặn đạn riêng.
- Ảnh game production P3 quality High của Heavy: `artifacts/enemies-heavy-polar-high.png`, 24 lính/27 địch, đủ năm vai trò, không lỗi JavaScript/shader. Đây là kiểm tra render, không phải benchmark GPU.

## Profile và Team Deathmatch 5v5

- Build production/TypeScript qua. **46 unit test** qua; sau khi làm shutdown server idempotent, chạy lại riêng 9 bài multiplayer và đều qua. Dependency production audit không phát hiện vulnerability ở lượt kiểm tra này.
- E2E online qua (2,2 phút): tạo/sửa/khôi phục guest profile, hàng chờ một người không tự bắt đầu, hủy/tìm lại, 10 kết nối tạo đúng đội 5–5, chờ tải map/đếm ngược, 9 avatar nhận snapshot, input di chuyển, bắn/nạp 6 khẩu, hạ đối phương/hồi sinh, người chơi cục bộ bị hạ/hồi sinh, mở menu không dừng trận, kết quả/XP/history và quay về sảnh.
- Một client là trình duyệt điều khiển UI; 9 client WebSocket còn lại là fixture kiểm thử. Không thêm bot hoặc số người giả vào production. Renderer thật được kiểm tra/chụp ảnh trước phần timing mạng; draw call tạm dừng trong phần timing để SwiftShader không làm chậm đồng hồ client so với server, rồi render lại ảnh kết quả. Chưa thử với 10 người trên nhiều thiết bị/Internet.
- Các E2E cũ arsenal, enemies, game/ba map/lifecycle và reload đều qua trong lượt hồi quy riêng (2,8 phút). Tổng cộng cả 5 luồng E2E qua trên bản client cuối cùng.
- Tìm và sửa trường hợp snapshot đang trên đường truyền mở lại trận đã rời: client ghi nhớ match ID đã rời, bỏ snapshot cũ và giữ panel sảnh sau idle; unit kiểm tra cả việc nhận trận mới và tự trở về sảnh. Tín hiệu ready trùng được bỏ qua để không tạo vòng broadcast.
- Kiểm tra launcher `npm run dev` với HTTP profile và WebSocket xác thực đi qua proxy Vite thành công; khi dừng, các cổng của tiến trình kiểm tra được giải phóng. Backend QA dùng SQLite in-memory, không ghi tài khoản QA vào database người dùng.
- Ảnh đã xem: `artifacts/online-profile.png`, `online-queue.png`, `online-arena.png`, `online-results.png`. Hướng dẫn chạy local/LAN, dữ liệu và các giới hạn hiện tại ở `docs/multiplayer.md`.

## Dao găm, lựu đạn, bom khói và minimap

- Build production/TypeScript và **54 unit test** qua. Tám bài mới kiểm tra quỹ đạo/nảy/fuse, ném sát tường, blast falloff/cover, thể tích khói, dao trên server, inventory/replay/refill, friendly/self damage/điểm hạ và minimap/visibility.
- **6 luồng E2E qua**: 4 bài hồi quy arsenal/enemies/game/reload (4,1 phút), bài equipment solo (1,2 phút), bài online 10 kết nối có thêm trang bị (lượt cuối 2,5 phút). Kiểm tra cuối của online gồm cả bố cục minimap/nút menu/bảng điểm/belt không chồng nhau ở 1100×760 và 390×844.
- Solo dùng phím thật F/G/H/M, đâm lính hai lần gây sát thương/hạ mục tiêu, không bắn súng đồng thời, grenade thực sự bay/nổ, khói xuất hiện/che màn hình khi đi vào, inventory reset và session disposal. Đã xem lại ảnh WebGL dao, lựu đạn, khói, minimap mở rộng, cụm service mới và mobile.
- Online dùng một trình duyệt và chín fixture WebSocket: server nhận dao (65 damage), trừ inventory, tạo projectile, đồng bộ smoke, mở bản đồ; sáu khẩu súng/nạp, kills/respawn/results vẫn qua. Chưa thử 10 thiết bị vật lý hoặc đường truyền Internet. Một lượt trước có log proxy ECONNRESET khi kết thúc socket QA; lượt cuối qua sạch các assertion gameplay và lỗi trình duyệt.
- Tư thế dao được sửa sau QA để ống tay không che màn hình. Va chạm dao dùng bụi/âm chạm nhẹ riêng, không phát tia lửa kiểu đạn. Địch trên minimap phải ở trong khung nhìn, trong cự ly và không bị vật cản/khói che.
- Art pass dùng prop/PBR hiện có, thêm cụm service/vạch nền/rãnh thoát nước/conduit ở solo; 5v5 có bốn container tầng hai, gantry ống, supply bay đối xứng, biển cảnh báo và jersey barrier. Collision mới của arena nằm trong shared layout cho server/client.
- Nguồn skill và module/rules ở `docs/tactical-equipment.md`. QA preview trên các cổng 5183–5186 đã tự dừng; giữ nguyên server người dùng trên 5181/5182.

## Phản ứng trúng đạn và ngã khi bị hạ

- Build production/TypeScript và **59 unit test** qua. Kiểm tra phản ứng theo hướng/vùng trúng đạn, giới hạn khi trúng liên tiếp, hồi phục, chiều dài đoạn xương, ba hướng ngã, tiếp xúc sàn/tường, bước thời gian, thả/khôi phục súng và camera người chơi.
- **5 E2E liên quan qua**: impacts và enemies (1,5 phút), online (3,6 phút), game/ba map/lifecycle và reload (2,9 phút). Solo bắn thật vào thân/đầu, hạ lính, kiểm tra xác ngã/thả súng/reset; online kiểm tra impact do server tạo, avatar ngã, camera chết và hồi sinh. Online vẫn dùng một trình duyệt cùng chín fixture WebSocket, chưa kiểm thử 10 thiết bị qua Internet.
- Đã xem ảnh studio và ảnh WebGL trong map solo/5v5. Video canvas thực `artifacts/impact-motion.mp4` dài 11,7 giây; bộ ghi không báo lỗi JavaScript/shader. Ảnh trong game ở `artifacts/impact-game-*.png` và `artifacts/online-impact-fallen.png`.
- Ragdoll dùng khớp và collider đơn giản cho hiệu ứng hình ảnh; không thay hitbox sống hay logic sát thương. Unit lấy mẫu vertex của mesh thật, kiểm tra xuyên sàn trong ngưỡng 4 cm; giáp/quần áo và vật thể nhỏ vẫn có thể giao nhau nhẹ. Không dùng QA headless để kết luận FPS.
- Preview QA 5183–5186 đã dừng, giữ server người dùng 5181/5182. Frontend nhận thay đổi qua HMR; backend đang chạy cần khởi động lại để 5v5 nhận metadata hướng/vị trí trúng đạn mới. Chi tiết ở `docs/impact-animation.md`.

## Việt hóa nội dung trong game

- Build production/TypeScript và **59 unit test** qua. **4 E2E liên quan qua**: arsenal/enemies/game (3,3 phút) và online (3,1 phút). Các bài dùng nhãn tiếng Việt thực để thao tác chọn bản đồ, cài đặt/điều khiển, đổi súng, thông báo hạ địch, hồ sơ/hàng chờ/bảng điểm/kết quả.
- Đã rà chữ trong component React, HUD, thông báo nhiệm vụ/chiến đấu, trạng thái tải/lỗi, điều khiển cảm ứng và canvas texture của biển báo/nhãn vật thể. Giữ tên thương hiệu, mã súng, mã khu vực, đơn vị đo và ID/giao thức nội bộ.
- Đã xem 7 ảnh QA desktop/mobile của menu, điều khiển, cài đặt, HUD và màn hình bị hạ; bộ chụp không phát hiện lỗi JavaScript, chữ tiếng Anh phổ biến còn sót trong DOM hay tràn ngang trang. Ảnh `artifacts/vi-*.png`; hồ sơ/ghép trận có ảnh `artifacts/online-profile.png` và `online-queue.png`.
- Font có bộ ký tự tiếng Việt được tải trước khi dựng chữ canvas. Rút gọn nhãn máu/bản đồ và dời nhãn Bắc vào trong SVG để tránh cắt chữ trên điện thoại. Hướng dẫn/thuật ngữ ở `docs/vietnamese-copy.md`.
- Preview QA 5183–5186 đã dừng. Server local 5181/5182 từng ngừng phản hồi trước lượt đo RAM, đã mở lại bằng `npm run dev` với code frontend/backend mới.

## Đo RAM trình duyệt

- Chạy `node tools/qa/measure-browser-memory.mjs` với bản dev trên 5181, Chrome 150 riêng, một tab 1280×800, DPR 1, có hệ thống âm thanh. Chrome dùng ANGLE/SwiftShader nên đây là số đo dựng hình bằng phần mềm, không đại diện chính xác cho thiết bị dùng GPU thật; không dùng FPS của lượt này làm benchmark hiệu năng.
- Cộng PSS từ `/proc/<pid>/smaps_rollup` của các tiến trình Chrome/CDP cùng các tiến trình con (gồm zygote), tránh cộng RSS trùng bộ nhớ chia sẻ. Mỗi mốc lấy trung vị ba mẫu cách nhau một giây, không ép thu gom rác. Tổng đã gồm trình duyệt trống khoảng 209 MiB; không gồm Node/Vite/backend hay ứng dụng Codex.
- Đê Chắn Sóng / Thấp: menu **1058,6 MiB**, đang chơi với 17 địch **1207,6 MiB**. Đổi sang Tiền Đồn Băng Giá / Thấp, đang chơi với 27 địch: **1480,8 MiB**. Quay lại menu Đê Chắn Sóng sau 15 giây: **1632,7 MiB**. Đây là quan sát giữ bộ nhớ sau một chu kỳ đổi map, chưa đủ kết luận rò rỉ.
- Một phiên Chrome mới / Cao: menu Đê Chắn Sóng **1384,9 MiB**, đang chơi **1494,9 MiB**. Đỉnh PSS ghi nhận định kỳ trong hai lượt lần lượt **1634,7** và **1515,1 MiB**. JS heap đang dùng khoảng **55,5–113,3 MiB** ở các mốc trong game; heap không bao gồm mọi tài nguyên/native memory của renderer.
- Báo cáo có cấu hình, khoảng dao động, breakdown theo tiến trình, số texture/geometry và trạng thái game ở `artifacts/browser-memory.json`; cả hai lượt không có lỗi trang. Các phiên Chrome đo RAM đã đóng; giữ server dev 5181/5182 để người dùng tiếp tục chơi.

## Giữ bom sau khi rút chốt, ném bằng thao tác riêng

- G/H hoặc nút trang bị lấy bom/rút chốt rồi giữ sẵn; chuột trái hoặc nút **Ném** mới bắt đầu quăng. R/**Cất bom** hoàn lại vật phẩm chưa ném. Nhấn ném sớm chờ rút chốt xong; không tự ném theo thời gian, không tính ngòi nổ khi còn giữ cần an toàn. Giữ chuột qua pha hồi tay không làm súng tự bắn; R để cất không đồng thời nạp súng.
- Solo và server dùng chung đồng hồ `priming → holding → throwing`. Server kiểm tra sequence lệnh cùng ID lượt lấy bom, chặn ném không chuẩn bị/nhầm lượt/gửi trùng, hoàn vật phẩm đúng một lần và chặn súng cả khi giữ bom lâu. Snapshot mang phase/released để avatar khác tiếp tục cầm bom đến khi thực sự ném.
- Build production/TypeScript và **61 unit test** qua. Hai bài mới kiểm tra giữ 10 giây ở nhiều timestep, yêu cầu ném sớm, chỉ nhả một lần và các biên xác thực/hoàn đồ/bắn khi giữ lâu; bài inventory server cũ chuyển sang chuẩn bị và ném riêng.
- **3 luồng E2E liên quan qua**: equipment và reload (1,3 phút), online (2,4 phút). Equipment qua lại trên bản UI cuối (38,3 giây): giữ hơn thời gian ngòi nổ vẫn không tạo projectile, tạm dừng/tiếp tục, R hoàn đồ/không nạp đạn, chuột trái ném, giữ chuột không bắn súng, nút ném bom khói, cất bằng HUD trên viewport điện thoại, reset/disposal. Dùng chế độ chuột không khóa được game hỗ trợ để bấm HUD; chưa thử cảm ứng trên thiết bị vật lý.
- Online dùng một trình duyệt và chín fixture WebSocket: giữ cả hai loại bom trên server quá ngòi nổ vẫn chưa ném, R hoàn/lấy lại frag, nút Ném tạo projectile và trừ đồ một lần, khói đồng bộ, sáu súng/nạp/death/respawn/results vẫn qua. Log proxy có ECONNRESET khi đóng socket QA; mọi assertion gameplay và lỗi trang đều qua.
- Đã xem ảnh WebGL giữ bom ở desktop và điện thoại (`artifacts/equipment-grenade-held.png`, `equipment-held-mobile.png`); vị trí tay tự co vào theo tỷ lệ màn hình dọc để bom không nằm ngoài khung. Nút cảm ứng có chiều cao tối thiểu 44 px và hướng dẫn riêng.
- QA preview 5183–5186 đã dừng. Đã khởi động lại launcher local bằng `npm run dev` để 5181/5182 cùng nhận giao thức chuẩn bị/ném/cất mới.

## Giao diện game: sảnh tác chiến, cửa sổ và HUD (22/11/2026)

- Thay menu dạng trang giới thiệu bằng sảnh chọn chế độ, bảng xuất kích và dải nhiệm vụ. Tạm dừng/thất bại/hoàn thành dùng cùng ngôn ngữ giao diện; màu đỏ dành cho thất bại. Profile, ghép trận và bảng điểm dùng khung tác chiến, phù hiệu SVG và trạng thái chọn thống nhất. Thanh trượt, ô đánh dấu và nút đóng hỗ trợ bàn phím; giữ toàn bộ nội dung người chơi bằng tiếng Việt.
- HUD đưa thông tin ra mép màn hình, thu gọn dải sáu súng, làm rõ máu/đạn/mục tiêu và máu thấp. La bàn lấy hướng từ góc nhìn thay cho hai nhãn cố định. Không thay đổi cảnh 3D, model, luật chiến đấu hoặc giao thức mạng.
- Production build/TypeScript qua (`artifacts/build-game-interface.log`). Bộ solo ban đầu qua 3 luồng arsenal/equipment/game trong 3,2 phút. Sau tinh chỉnh thanh trượt, phù hiệu và dải bản đồ điện thoại, chạy lại menu/cài đặt/ba bản đồ và online trên build cuối: **2/2 qua trong 4,4 phút** (`artifacts/e2e-game-interface-final.log`). Tổng cộng 4 luồng E2E riêng biệt đã qua; không thêm unit test mô phỏng CSS.
- Online xác nhận lưu hồ sơ, hủy hàng chờ, ghép đủ 10 client thành hai đội, sáu súng/nạp, dao/lựu đạn/khói, bị hạ/hồi sinh, mở/đóng bảng điểm và trở về sảnh sau kết quả. Dùng 1 trình duyệt và 9 fixture WebSocket, không phải 10 thiết bị thật.
- `tools/qa/capture-game-interface.mjs` chụp **14 ảnh** từ cảnh WebGL thật: menu desktop/điện thoại/ngang, cài đặt desktop/điện thoại, điều khiển, hồ sơ desktop/điện thoại, ghép trận desktop/điện thoại, HUD desktop/điện thoại, tạm dừng và bị hạ. Đã xem ảnh và sửa tràn chiều cao menu desktop, vị trí chọn bản đồ điện thoại, dòng đếm địch và vị trí HUD. Script xác nhận không lỗi trang, tiếng Việt, không tràn ngang, ô bản đồ đang chọn và nút xuất kích cùng nằm trong viewport điện thoại.
- Chrome headless/SwiftShader ở 1280×800, 390×844 và 844×390; chưa kiểm tra cảm ứng trên thiết bị vật lý hay các engine trình duyệt khác. QA preview và trình duyệt tự đóng; giữ dev 5181/5182 để xem giao diện mới.
- Sau khi xem ảnh kết quả, sửa thêm hàng nút bảng điểm: danh sách đội cuộn riêng, hàng nút luôn nằm trong khung. Build lại và chạy lại online cuối **1/1 qua trong 3,0 phút** (`artifacts/e2e-game-interface-scoreboard.log`), thêm assertion nút Về sảnh trong viewport tại 1100×760, 390×844 và 844×390; đã xem cả ba ảnh `online-results*.png`. Proxy ghi ECONNRESET khi đóng fixture WebSocket; các assertion và lỗi trang vẫn qua.
- Thu gọn đầu bảng điểm ở màn hình thấp và đổi font nhãn cột điện thoại để tránh chữ chạm nhau. Kiểm tra riêng component `MultiplayerHud` thật với dữ liệu hiển thị cố định bằng `tools/qa/capture-scoreboard.mjs`: nút Về sảnh nằm trọn khung, không tràn ngang và vùng danh sách còn 371/561/141 px tương ứng desktop/dọc/ngang; đã xem ảnh `interface-scoreboard-*.png`. Đây là fixture giao diện, tách biệt với luồng mạng thật đã qua ở trên. Build cuối qua sau thay đổi CSS này.

## Chiến dịch Đường Dây Bắc: 3 chương / 18 chặng (22/11/2026)

- Đọc tài liệu kiến trúc, mở rộng map/prefab, NPC, trang bị/minimap và giao diện; đọc skill develop-web-game ở commit OpenAI cố định, tài liệu Valve về nhịp chơi. Nguồn và phạm vi áp dụng ở `docs/campaign-design.md`.
- B4/B7/P3 có chuỗi riêng, vật thể tương tác thực, kiểm tra đường đi bằng navmesh, hồ sơ phụ, lời thoại, truyền tin tự động sau khi khởi động, giữ khu vực trước phản kích, chốt lưu, hồi lại sau khi chết/tải lại trang và nút sang chương tiếp. Mở URL không chỉ định map bắt đầu ở B4. Chơi đơn có nhật ký J; 5v5 không dùng campaign.
- **Build cuối/TypeScript qua**, **69/69 unit test qua** (8 bài mới: dữ liệu chương, tương tác/đời sống/phạm vi, upload tạm dừng ngoài vùng, timer theo nhiều timestep, relay/extraction gate, schema/checkpoint hỏng, lưu thành tích và storage bị chặn).
- **4 luồng E2E riêng biệt qua**. Equipment qua ở lượt đầu (39,4 giây). Sau sửa khoảng cách spawn, bộ solo cuối **2/2 qua trong 4,1 phút**: campaign và game/ba map (`artifacts/e2e-campaign-final.log`); mọi chuỗi chương được hoàn thành bằng input E thật và đồng hồ mission, vị trí vật thể có đường đi, di chuyển/bắn/nạp/settings/đổi map/disposal vẫn qua. QA đưa player đến mốc để kiểm tra từng tương tác và timer; đây không phải playtest cân bằng độ khó của người chơi.
- Campaign E2E kiểm tra đi tới vùng rút trước nhiệm vụ không thắng, 6 mục trong nhật ký, thao tác bảng van, chết/khôi phục đúng chặng, không spawn địch sát chốt, J tạm dừng thời gian, thu thập hồ sơ phụ, truyền tin ngừng khi rời vùng, reload giữ relay/hồ sơ/chốt, hoàn thành lưu thành tích/xóa chốt và sang chương P3. Đã xem ảnh WebGL `campaign-lobby/journal/terminal/upload/mobile/defense/complete.png` và chỉnh nhãn gắn lên thiết bị, tránh lời thoại đè lên prompt.
- Lượt đầu phát hiện robot tuần tra có thể dùng mốc fallback quá gần chốt sau khi các mốc xa bị lính chiếm. Sửa bộ chọn spawn áp dụng khoảng cách tối thiểu cả phần jitter; không có mốc hợp lệ thì không sinh thay vì đặt sát người chơi. Campaign chạy lại riêng qua 58 giây, sau đó qua lại cùng bộ solo cuối.
- **Online 1/1 qua trong 4,3 phút** (`artifacts/e2e-campaign-online.log`): profile, hủy hàng chờ, 10 client/2 đội, di chuyển/sáu súng/nạp, knife/grenade/smoke, chết/hồi sinh/bảng điểm/kết quả/về sảnh. Dùng 1 trình duyệt và 9 fixture WebSocket, không phải 10 máy thật. Proxy có ECONNRESET khi đóng fixture; không có assertion hay lỗi trang thất bại.
- Đã chạy client gốc của skill với wrapper `tools/qa/run-game-skill.mjs`. Một lượt dev bị điều hướng lại trong lúc HMR/fixture thay đổi; chạy cuối trên preview production riêng 5187, không có lỗi, `state-0.json` xác nhận map mặc định B4/chương 1/trạng thái chơi/mục tiêu. Đã xem ảnh thật và JSON trong `artifacts/campaign-skill/`. `advanceTime` dùng cùng vòng cập nhật session; chỉ mở qua dev/debug và không tua mạng trực tuyến.
- Sau tinh chỉnh chữ báo cáo và bố cục điện thoại, `capture-campaign-shell.mjs` kiểm tra component menu thật với fixture hiển thị, tách khỏi test gameplay: title 390×844, complete 1280×800/390×844, dead 390×844 đều không tràn ngang và nút chính nằm trọn viewport; đã xem ảnh `campaign-shell-*.png`. Build cuối qua sau các chỉnh sửa này.
- Kiểm tra Chrome headless/SwiftShader; chưa thử thiết bị cảm ứng vật lý hoặc cân bằng thời lượng/độ khó trên GPU thật. Chốt lưu ở trình duyệt, không đồng bộ tài khoản; tải chốt bố trí lại tuần tra và bắt đầu lại bộ đếm của chặng, không khôi phục chính xác từng viên đạn/animation. Các preview QA đã dừng; giữ dev 5181/5182 để tiếp tục chơi.
# Trạm tiếp tế — 2026-11-22

- `npm run build`: qua; cảnh báo kích thước bundle hiện có của Vite vẫn còn.
- `npm test`: **71/71 qua**, gồm kiểm tra mới cho bù đạn dự trữ, giữ nguyên băng/đạn thưởng, không tiêu hao kho khi đạn đầy, thời gian chờ và reset kho.
- Lượt hồi quy `supplies.spec.ts`, `equipment.spec.ts`, `game.spec.ts`: **3/3 qua trong 2,9 phút**. Bao gồm dao/lựu đạn/bom khói, điều khiển súng, hoàn thành ba chương, chuyển map và dọn phiên. Log: `artifacts/e2e-supplies-final.log`.
- E2E tiếp tế xác minh đủ 4 trạm/map, collider thật và đường tới từng lối tiếp cận/vật thể nhiệm vụ; giữ E, nhận đạn cả 6 súng, bảo toàn băng đạn/đạn thưởng/lựu đạn/chốt lưu, tạm dừng đồng hồ, chọn M12 bằng animation equip, Esc trở lại chơi và tiếp đạn lần sau khi đủ 60 giây.
- Đã xem ảnh thực `artifacts/supplies-desktop.png`, `supplies-mobile.png`, `supplies-world.png`. Kho desktop hiển thị đủ 6 khẩu và nút trở lại; mobile dùng vùng cuộn, không tràn ngang. Bảng trong thế giới có nền và chữ phát sáng để đọc khi thiếu ánh sáng; chi tiết tĩnh được gộp mesh, không bổ sung đèn động.
- Phạm vi: 3 map chơi đơn. Không thêm tiếp tế vào đấu 5v5; backend không thay đổi. Chưa playtest bằng thiết bị cảm ứng vật lý hoặc cân bằng lượng đạn với người chơi.
- Lượt xác nhận cuối sau chỉnh biển phát sáng và chặn thao tác khi đang đổi súng: `supplies.spec.ts` qua trong 1 phút; kiểm tra thêm E ở xa, trong lúc đang đổi súng và cầm lựu đạn không mở kho. Log `artifacts/e2e-supplies-confirm.log`; đã xem lại ảnh thế giới sau lượt này.

## Tối ưu HUD và bản đồ nhỏ — 2026-11-22

- Build qua; **73/73 unit qua**, gồm hai bài mới cho lời nhắc cuối khung hình/nút touch/reset và vùng cảnh minimap (hình cắt qua biên, tọa độ âm, cache, bản đồ lớn).
- **2/2 E2E qua** trong 1,8 phút: `equipment.spec.ts`, `supplies.spec.ts`; kiểm tra bản đồ M, dao/bom, thao tác E, kho đạn, đổi súng, cooldown và trạm trên ba map. Log `artifacts/e2e-performance.log`.
- Đo và xem ảnh trước/sau bằng `tools/qa/measure-game-performance.mjs`; 444 → 86 thông báo HUD/180 khung ở trạm, 475 → 34 hình vật cản trên minimap ở điểm xuất phát P3. Không có page error.
- Đây là giảm công việc UI; không đo FPS trên GPU thật, không kết luận giảm RAM. Phương pháp, giới hạn phép đo và ưu tiên GPU tiếp theo ở [hiệu năng](performance.md).

## Rà soát động tác nạp đạn — 2026-11-22

- Build cuối qua, **77/77 unit qua**. Bốn kiểm tra mới xác minh nội suy không dừng tại mốc chuyển động/không vượt mốc, phân biệt nạp bù/hết đạn, cartridge theo hướng bàn tay và trở về điểm cầm trước khung cuối. Các kiểm tra băng/tay, ammo và hình học găng được giữ.
- `reload.spec.ts` và `equipment.spec.ts`: **2/2 qua trong 2 phút**. Lượt xác nhận riêng reload sau chỉnh đường lấy đạn M12: **1/1 qua trong 1,4 phút**. Kiểm tra input R/chuột/đổi slot, nạp bù/hết đạn trên cả sáu khẩu, slide/bolt/pump đúng nhánh, morph găng tồn tại và bảo toàn đạn. Log `artifacts/e2e-reload-review.log`, `artifacts/e2e-reload-final.log`.
- Script `capture-reload-motion.mjs` đã chụp sáu pha × hai trạng thái × sáu khẩu trước/sau; dùng actor, view camera và ánh sáng vũ khí thật với nền kiểm tra riêng. Đã xem các dải ảnh VEX-45, M12, Kestrel, PAC-9; cả 12 lượt chụp cuối không có page error. Các ảnh E2E ở trong map xác nhận shader trong pipeline chính không lỗi.
- Giữ nguyên duration, mốc chuyển ammo và backend; đổi thời điểm/điều kiện âm bolt của các khẩu mới cho khớp pose. Không thực hiện benchmark FPS hoặc tuyên bố chuyển động mocap. Nguồn đối chiếu/giới hạn ở [nạp đạn](reload-motion-review.md).

