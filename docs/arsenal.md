# Kho vũ khí

Dùng phím **1–6**, **con lăn chuột**, **Q** quay về khẩu trước, **LB/RB** trên gamepad, hoặc bấm ô súng trong HUD. Mỗi khẩu giữ băng đạn và đạn dự trữ riêng. Đổi súng có thời gian hạ/nâng 0,36 giây; trong đoạn này không bắn được. Đổi giữa lúc nạp sẽ hủy phần animation còn lại; đạn chỉ chuyển một lần khi băng mới được lắp.

| Phím | Vũ khí          | Kiểu          | Băng | Cách dùng                                             |
| ---- | --------------- | ------------- | ---- | ----------------------------------------------------- |
| 1    | PAC-9 Longshore | Assault rifle | 30   | Tự động, cân bằng                                     |
| 2    | VEX-45 Undertow | SMG           | 40   | Tự động nhanh, có giảm thanh                          |
| 3    | M12 Breacher    | Shotgun       | 8    | Bấm từng phát, 8 viên ghém mỗi phát                   |
| 4    | HMR-7 Longwatch | DMR           | 10   | Bấm từng phát, scope và FOV ngắm riêng                |
| 5    | K9 Kestrel      | Pistol        | 15   | Bấm từng phát, nạp nhanh                              |
| 6    | ARC-6 Aurora    | Coil carbine  | 24   | Tự động, vệt năng lượng xanh, coil sáng và âm điện tử |

Đây là vũ khí hư cấu trong game. M12 nạp từng viên vào ống; thời gian nạp phụ thuộc số viên còn thiếu (0,28 giây mở thao tác + 0,42 giây mỗi viên + 0,50 giây bơm/kết thúc). Khi đổi súng giữa chừng, các viên đã nạp vẫn được giữ lại. Các đường bắn dùng raycast như hệ combat hiện có; vệt đạn là phần hình ảnh.

## Module

- `game/weapons/weaponCatalog.js`: thông số bất biến, danh tính, màu, loại model, mode bắn, lượng đạn, recoil, pellet, FOV và profile âm thanh.
- `createArsenal.js`: quản lý actor đang cầm, animation đổi súng, input chọn slot. Mỗi actor dựng một lần trong phiên, giữ lại khi đổi, được dọn cùng scene.
- `WeaponMechanics.js`: trạng thái đạn/cooldown/reload của các khẩu mới; giữ phần lẻ cooldown để nhịp bắn không phụ thuộc nhịp khung hình.
- `createFirearm.js`: nối mechanics với raycast, recoil, ADS, animation tay/băng đạn/slide/pump, tracer, khói và ánh sáng đầu nòng.
- `animation/createReloadAnimation.js`: timeline tiếp xúc tay–băng đạn, tháo/lắp, kéo khóa nòng, nạp từng viên và bơm shotgun; lấy thời gian trực tiếp từ mechanics.
- `animation/createSleeveDeformer.js`: giữ phần cổ tay theo bàn tay, chỉ xoay/uốn sleeve quanh cổ tay; không kéo dài sleeve để đuổi theo khuỷu ngoài khung hình.
- `models/createWeaponKit.js`: các cấu kiện dùng chung như rail, scope, grip, stock, magazine, barrel, bolt và bảng vật liệu PBR.
- `createWeaponLighting.js`: đèn fill/key/edge trên layer súng, dùng chung cho sáu actor, theo camera và không chiếu lên map.
- `models/buildWeaponModel.js`: các cách ghép cấu kiện khác nhau cho SMG, shotgun, DMR, pistol và energy carbine.
- `effects/createMuzzleEffect.js`: mesh và ShaderMaterial tồn tại suốt phiên; khi bắn chỉ cập nhật uniform/visibility.
- `entities/weapon.js`: model và animation PAC-9 gốc; xuất thêm glove geometry và shader vật liệu để dùng lại.
- `ui/hud/WeaponBelt.tsx`, `WeaponIcon.tsx`: thanh chọn vũ khí và silhouette React.

## Mở rộng

Để tạo một biến thể của khẩu có sẵn, thêm entry vào `WEAPON_CATALOG`, dùng một `kind` hiện có và các thông số mới. Để thêm hình dáng hoàn toàn mới, bổ sung nhánh dựng tương ứng trong model builder. Vật thể của viewmodel hướng nòng theo trục -Z, kích thước theo mét, gắn vào camera trên `WEAPON_LAYER`.

Nếu thêm slot sau số 6, bổ sung mapping phím trong `input/input.js`. Con lăn, gamepad và HUD đọc danh sách actor từ catalog. PAC-9 giữ factory riêng để bảo toàn model/animation cũ; các khẩu mới dùng chung factory, kit, physics và effects.

`combat.playerShot(...,{recordStats:false})` cho phép một lần bóp cò bắn nhiều pellet nhưng chỉ ghi một shot vào thống kê accuracy. Các sự kiện hit/impact vẫn được phát cho từng tia trúng.

## Kiểm tra

Unit test kiểm tra đạn riêng từng khẩu, nhịp tự động ở bước 10 ms và 50 ms, bán tự động, hủy reload trước/sau lúc lắp băng và tránh bắn khi đổi. E2E dùng input thật để đổi/bắn/nạp cả 6 khẩu, con lăn, Q, HUD và ngắm DMR; lưu ảnh từng khẩu trong `artifacts/weapon-*.png`.

## Kiểm tra hình ảnh

Bản tinh chỉnh dùng profile cong, lỗ xuyên và cạnh bo nhiều đoạn. Thông số scale/hip pose nằm trong factory, ADS bù chiều cao điểm ngắm theo scale. Các bộ phận di chuyển giữ hệ tọa độ model ban đầu; điểm đầu nòng được chuyển đổi bằng matrix chứa cả scale.

Sau khi chạy server ở cổng 5181, có thể chụp ảnh cả sáu khẩu ở góc cầm nghỉ:

```bash
node tools/qa/capture-weapons.mjs polar high
node tools/qa/capture-weapons.mjs berth4 medium
```

Ảnh nằm trong `artifacts/refined-<map>-<quality>-<id>.png`. Bộ E2E vẫn lưu riêng ảnh bắn, scope ADS và màn hình mobile. Ảnh cũ để đối chiếu ở `artifacts/before-weapon-refinement/`.

## Thao tác nạp đạn

- VEX-45 và HMR-7: tay trái rời ốp nòng, nắm/rút băng cũ, lấy băng mới, đẩy vào giếng băng rồi kéo khóa nòng.
- K9: nghiêng súng, thay băng dưới tay cầm, kéo và thả slide. Khi bắn hết, slide giữ mở cho tới thao tác thả; đầu ruồi và thước ngắm di chuyển cùng slide.
- M12: lấy từng viên từ túi, đưa vào cửa nạp dưới receiver, rồi bơm. Khi bắn bình thường tay trái cũng đi cùng ốp bơm.
- ARC-6: nhả lẫy, rút lõi năng lượng (cả phần phát sáng đi cùng lõi), lắp lõi mới và kích hoạt lại cuộn dây.

Băng đạn được gắn theo hệ tọa độ tiếp xúc của bàn tay trong khoảng 28–72% chu trình; đạn chuyển ở 72%, khóa nòng đóng tại 92,5%. Âm thanh tháo/lắp/kéo khóa được phát đúng mốc, một lần mỗi chu trình. Shotgun dùng mốc riêng cho từng viên và lần bơm cuối. Đổi súng/reset phục hồi vị trí, quaternion và visibility của tay/băng/slide/lẫy để không giữ sót tư thế nạp.

Kiểm tra riêng bằng `npm run test:e2e -- tests/e2e/reload.spec.ts`. Ảnh ba giai đoạn của năm khẩu nằm trong `artifacts/reload-<id>-extract.png`, `-insert.png`, `-chamber.png`.

## Tỷ lệ tay và vũ khí

Găng, ngón tay, cổ tay và sleeve dùng cùng một scale đều theo ba trục (1,40 cho các khẩu dài, 1,12 cho pistol) để cân lại kích thước trong góc cầm của viewmodel. Điểm tiếp xúc tay trái và tay phải được bù theo scale nên tay vẫn nằm trên ốp nòng/tay cầm; tay phải đọc vị trí grip riêng của từng model. M12 đỡ ở phần sau ốp bơm thay vì vươn ra quá xa.

Sleeve chỉ được quay theo hướng cẳng tay, giữ khoảng cách từ mỗi đỉnh tới cổ tay như bind pose. Đã loại bỏ phép kéo dài riêng ống tay tới 2,5 lần. Khi nạp, animation tiếp tục sử dụng điểm tiếp xúc đã bù scale; không phóng to giếng băng hoặc thay đổi đường ngắm.
