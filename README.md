# Saltline Game

Project game FPS chạy trên trình duyệt, dùng **React + TypeScript cho giao diện**, **Tailwind CSS 4 cho bố cục**, **Three.js r180 cho thế giới 3D** và **Vite 8** để chạy/build.

Có chiến dịch **Đường Dây Bắc** gồm **3 chương / 18 chặng nhiệm vụ** ở **Cảng Saltline**, **Đê Chắn Sóng** và **Tiền Đồn Băng Giá**: điều tra chuyến hàng mất tích, chặn tàu Hải Âu và ngăn mạng gây nhiễu tại Bắc Cực. Có hộp hồ sơ, bảng điều khiển, truyền dữ liệu, giữ khu vực trước các đợt phản kích, lời thoại bộ đàm và **nhật ký J**. **Chốt lưu tự động** cho phép tiếp tục sau khi chết hoặc tải lại trang; qua màn có nút sang chương tiếp. Xem [chiến dịch, cách chơi và tài liệu/skill đã áp dụng](docs/campaign-design.md). Frostline gồm bảy khu vực, nhà có nội thất, prefab dùng chung và bốn lớp tuyết rơi. Hai map cảng giữ hiệu ứng mưa và mặt đường ướt.

Có **6 khẩu súng** với model và thông số riêng: PAC-9, VEX-45 SMG, M12 shotgun, HMR-7 DMR, K9 pistol và ARC-6 coil carbine. Đổi bằng **1–6 / con lăn / Q / nút HUD**, mỗi khẩu giữ đạn riêng. Xem [kho vũ khí](docs/arsenal.md) và [skill đã tham khảo](docs/weapon-skill-research.md).

Có thêm **lính NPC hình người**: 10 lính ở B4, 14 ở B7, 24 ở P3, ngoài drone/robot cũ. Lính tuần tra, truy đuổi, bắn theo loạt và có tiếp viện khi cắt relay. Xem [hệ thống kẻ địch](docs/enemies.md).

Có **profile khách và Team Deathmatch 5v5**: 10 người thật, đội Xanh/Cam, đấu trường Crosswind Dockyard, scoreboard, hồi sinh và lưu kết quả/XP bằng SQLite. Xem [hướng dẫn multiplayer và LAN](docs/multiplayer.md).

## Chạy project

Yêu cầu Node.js **22.20 trở lên**. Trong thư mục project:

```bash
npm ci
npm run dev          # khởi động game :5181 và multiplayer server :5182
```

Mở http://127.0.0.1:5181. Chọn map rồi bấm **Vào nhiệm vụ**; để đi theo cốt truyện, bắt đầu ở **Cảng Saltline / B4**. Cài đặt được lưu trong trình duyệt. Lần đầu dựng vật liệu và biên dịch shader có thể mất một lúc, nhất là máy dùng phần mềm thay GPU.

```bash
npm run build       # kiểm tra TypeScript và tạo dist/
npm run preview     # phục vụ bản production đã build
npm test            # kiểm tra các thành phần nền
npm run test:e2e    # kiểm tra trình duyệt; chạy build trước
npm run typecheck
npm run server     # chạy riêng multiplayer server
npm start          # phục vụ dist/ + API + WebSocket cùng cổng :5182
```

Playwright dùng Google Chrome tại `/usr/bin/google-chrome` nếu có. Máy khác có thể đặt biến `CHROME_BIN`, hoặc cài Chromium bằng `npx playwright install chromium`.

## Cấu trúc

```text
server/                     Profile/SQLite, matchmaking và mô phỏng trận
shared/                     Luật và layout đấu trường dùng chung
src/
  app/                      App React, canvas, vòng đời phiên chơi
  ui/
    components/             ActionButton, Modal dùng lại
    screens/                Menu nhiệm vụ, cài đặt, hướng dẫn
    hud/                    Máu, đạn, mục tiêu, tâm ngắm, radio
    hooks/                  Đọc store bằng useSyncExternalStore
    createUiBridge.js       Cầu nối engine ↔ React
    state.ts                Shell store và HUD store riêng
  game/
    core/                   Runtime, session, event bus, lifetime, cấu hình
    rendering/              Renderer, bóng đổ, hậu kỳ, ánh sáng
    materials/              Vật liệu PBR và texture tạo bằng mã
    physics/                Va chạm, raycast và tìm đường
    input/                  Chuột, phím, gamepad, touch
    entities/               Player, enemies, soldier model/AI, rigging, đồ vật
    weapons/                Arsenal, mechanics, model kit, muzzle shader
    systems/                Combat, effects, rain, snow
    audio/                  Âm thanh Web Audio tạo bằng mã
    missions/               Luồng title → intro → playing → kết quả
    adapters/               UI adapter, lưu/kiểm tra cài đặt
    world/
      mapRegistry.js        Đăng ký map và tham số vật lý/ánh sáng
      maps/                 Harbour, Breakwater, Frostline
      prefabs/              Các mẫu công trình/vật thể dùng chung
      builders/             Dựng mesh, collider, nhãn và cấu kiện
      materials/            Bảng màu và texture riêng cho cảnh
  styles/                   Tailwind/theme; CSS riêng cho touch input
public/                     Asset tĩnh
tests/                      Unit và E2E
 docs/                      Kiến trúc và hướng dẫn mở rộng
 tools/migration/           Script lịch sử của lần tách HTML ban đầu
```

Đọc [kiến trúc](docs/architecture.md), [thêm prefab hoặc map](docs/extending.md) và [kết quả kiểm tra](docs/validation.md) để phát triển tiếp.

## Các phần có thể tái sử dụng

- **PrefabRegistry** quản lý mẫu, phát hiện tên trùng và tên chưa đăng ký.
- **7 prefab Frostline**: research module, service hangar, outcrop, insulated case, snowcat, rescue helipad, wind turbine. Một mẫu research module tạo nhiều nhà có kích thước, tên và màu khác nhau.
- **Prop library** dùng chung model container, pallet, barrier, thùng phuy, xe nâng, máy phát điện và relay giữa các map.
- **World builder** dùng cùng kích thước để dựng mesh và collider; tránh hình vẽ một nơi nhưng va chạm một nẻo.
- **Materials** dùng lại texture/vật liệu procedural; cảnh chỉ cấu hình bảng màu và cách đặt đồ vật.
- **UI components** dùng chung giữa menu đầu, tạm dừng, thất bại và hoàn thành nhiệm vụ.

## Nguyên tắc vận hành

React sở hữu menu và HUD. Engine cập nhật chuyển động, AI, thời tiết và render bằng vòng lặp Three.js riêng. HUD lấy mẫu khoảng 20 lần/giây; không đưa toàn bộ scene hoặc từng hạt tuyết vào React state.

Mỗi phiên chơi có scene, renderer, event bus, listener, timer và audio context riêng. Đổi map dừng vòng lặp, hủy phiên cũ rồi dựng phiên mới. Canvas được thay khi chuyển map để WebGL context đã đóng không bị tái sử dụng. Touch controls do hệ input quản lý trong một node riêng.

Mã nguồn hiện tại trong `src/` là nguồn chính. `npm run dev` và `npm run build` không đọc file HTML cũ hay các file trong Downloads. Game sử dụng các ES module thật; Three.js được cài từ npm.

Phần engine kế thừa vẫn là JavaScript và còn một số tên biến nội bộ ngắn từ bản gốc; UI và hợp đồng dữ liệu ở biên dùng TypeScript. Đây là cấu trúc module để mở rộng tiếp, chưa phải chuyển toàn bộ engine thành TypeScript hay một hệ ECS.

## Điều khiển

WASD di chuyển, chuột trái bắn, chuột phải ngắm, Shift chạy, Ctrl/C ngồi, Space nhảy, R nạp đạn, 1–6/con lăn đổi súng, Q khẩu trước, giữ E tương tác nhiệm vụ/thu hồi hồ sơ/mở trạm tiếp tế, J mở nhật ký nhiệm vụ, Esc/P tạm dừng. Có hỗ trợ gamepad và nút touch. Khi trình duyệt không cho giữ chuột, game tự chuyển chế độ nhìn dự phòng.

Mỗi map chiến dịch có 4 trạm tiếp tế: giữ E tại trạm để nhận đạn dự trữ cho cả 6 khẩu hoặc chọn súng; mỗi trạm bổ sung đạn lại sau 60 giây chiến đấu. Xem [quy tắc và cấu trúc trạm tiếp tế](docs/supply-stations.md).

## URL dành cho phát triển

- `?map=polar` / `?map=berth4` / `?map=breakwater`
- `&q=low` / `medium` / `high` / `ultra`: ép chất lượng cho phiên chạy; ưu tiên hơn cài đặt lưu.
- `&noaudio=1`: tắt Web Audio.
- `&dynres=0`: tắt điều chỉnh độ phân giải tự động.
- `&autostart=1`: vào chơi ngay.
- `&debug=1`: mở `window.__SALTLINE__` để xem runtime, context và store. Bản dev luôn có đối tượng này.

Map, súng và âm thanh được tạo bằng mã. Lính dùng mesh glTF có skinning và các clip animation; xem [model, chuyển động và skill đã áp dụng](docs/character-skill-research.md). Các font được phục vụ cục bộ từ gói Fontsource. Xem [nguồn gốc](docs/provenance.md) cho thông tin di chuyển mã.

Tactical kit: **F/V** knife, **G** frag, **H** smoke, **M** minimap overview.
Frag and smoke each start with two charges per life. The HUD buttons also work on touch screens.
See [equipment, minimap and scenery architecture](docs/tactical-equipment.md) for rules, implementation and the skills consulted.

Humanoid hit/death animation now includes directional body/head/leg reactions, articulated falls, weapon release and grounded settling, plus directional first-person damage/death motion. Details and QA: [impact animation](docs/impact-animation.md).

Động tác nạp đạn góc nhìn thứ nhất có nhánh nạp bù/hết đạn, ngón tay nhả/nắm và đường tay liên tục cho cả sáu khẩu. Xem [rà soát chuyển động nạp đạn](docs/reload-motion-review.md) để biết quy tắc, kiểm tra và giới hạn mô phỏng.
