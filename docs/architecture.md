# Kiến trúc và vòng đời

## Ranh giới trách nhiệm

```mermaid
flowchart LR
  App[React App] --> Runtime[GameRuntime]
  Runtime --> Session[GameSession]
  Registry[Map Registry] --> Runtime
  Session --> Engine[Render / Physics / Input / Audio]
  Session --> Gameplay[Player / Weapon / Enemies / Mission]
  Session --> World[Map / Prefabs / Weather]
  Gameplay --> Bridge[UI Bridge]
  Bridge --> Stores[Shell Store + HUD Store]
  Stores --> React[React Menu / HUD]
  World --> Builder[World Builder + Material Library]
```

`App` sở hữu node canvas và hai store. `GameRuntime` tuần tự hóa việc mở/đóng phiên, dùng AbortController để hủy lần khởi động đã lỗi thời. Cách này xử lý cả React StrictMode và các lần chọn map nhanh.

`GameSession` dựng hệ thống theo thứ tự phụ thuộc: renderer → vật liệu → physics/input/props → map/backdrop/ground → effects/audio → player/combat/weapon/enemies → HUD/mission → biên dịch shader → animation loop.

`context` truyền tham chiếu tới các hệ thống thuộc cùng phiên. Nó là đối tượng của một phiên, không phải biến toàn cục bắt buộc. Đối tượng debug trên window chỉ được bật ở môi trường dev hoặc khi có `debug=1`.

Trong chơi đơn, campaign được dựng trước trạm tiếp tế để kiểm tra khoảng cách tới các vật thể nhiệm vụ. Trạm tiếp tế bổ sung collider rồi kiểm tra lại đường đi; tactical map được tạo sau đó để lấy đủ vật cản. Quy tắc kho đạn nằm riêng trong `supplies/supplyRules.js`, UI kho dùng bridge/store và không sở hữu vật thể Three.js. Chi tiết tại [trạm tiếp tế](supply-stations.md).

## Luồng cập nhật

Mỗi khung hình, input được đọc trước. Mission quyết định trạng thái chơi; player, weapon, enemies được cập nhật khi có gameplay. Effects, thời tiết, cảnh động và vật liệu chạy khi không tạm dừng. Audio, HUD và renderer cập nhật sau cùng, rồi xóa các phím vừa nhấn của khung hình.

HUD có store riêng và lấy mẫu khoảng 20 Hz. Thay đổi máu/đạn không render lại menu và App. Vị trí vật thể, vector và ma trận được giữ trong engine.

## Dọn phiên

1. Dừng `setAnimationLoop` và gameplay input, nhả pointer lock.
2. Xóa callback của event bus và các enemy đang hoạt động.
3. Giải phóng render target, geometry, material, texture của scene; tài nguyên dùng chung trong scene được gom vào Set trước khi dispose.
4. `Lifetime` hủy timer, gỡ listener và đóng renderer/WebGL context, audio context.
5. Xóa touch controls và các lớp CSS thuộc phiên.
6. Phiên mới dùng canvas mới và chỉ được khởi tạo khi phiên trước kết thúc.

Listener/timer mới phải đi qua `context.lifecycle.listen(...)` và `context.lifecycle.timeout(...)`. Tài nguyên riêng không nằm trong scene cần đăng ký `lifecycle.defer(cleanup)` hoặc được giải phóng trong hàm `dispose` của hệ thống. Nếu một system dùng `dispose`, nối hàm đó vào `GameSession.dispose`.

`disposeScene` xử lý texture ở thuộc tính material và uniforms của ShaderMaterial. Texture nằm trong closure của `onBeforeCompile` hoặc render target riêng phải được giải phóng bởi chủ sở hữu. Frostline ground tự giải phóng texture vệt bánh xe; rain ground tự giải phóng planar reflection target.

## Map và prefab

Map registry chứa metadata cho UI, factory dựng cảnh, ground/backdrop, cấu hình physics/navigation và phạm vi bóng đổ. Physics không nhập trực tiếp Frostline. Renderer nhận phạm vi bóng từ định nghĩa map.

Prefab là hàm dựng hình/collider dùng lại. Những prefab tĩnh được ghép mesh theo quy trình của map để giảm draw call; sau khi ghép, không quản lý chúng như một object độc lập nữa. Player, enemy, relay động và bộ phận có animation phải được giữ ở nhánh dynamic thích hợp.

B4/B7 dùng industrial level builder và prop library. Frostline còn có world builder và bảy prefab riêng, cùng bảng màu và module district. Đây là tái sử dụng theo nhóm vật thể phù hợp với cảnh; chưa ép mọi vật thể cũ vào một schema mới.

## NPC lính và cấu hình giao tranh

`missions/encounters.js` cấu hình mật độ theo map. `entities/enemies.js` giữ pool và chia sẻ cảm nhận, cảnh báo và lượt tấn công giữa lính, Gull và Hound. Model/AI lính nằm riêng trong `entities/soldiers/`; lính dùng GLTFLoader/SkeletonUtils và mixer riêng; Gull/Hound giữ builder procedural trong `entities/rigging/`. Mỗi phiên chia sẻ geometry/vật liệu giữa các lính, còn skeleton thuộc từng actor. `disposeScene` giải phóng cả bone texture khi đóng phiên. Xem [kẻ địch](enemies.md).

## Giới hạn hiện tại

Game là FPS một người chơi, dùng collider hộp và navigation grid. Chưa có multiplayer, backend hoặc editor kéo thả. Map/súng còn procedural; lính dùng asset glTF có skinning và clip animation, với nguồn và kiểm tra ghi tại `docs/character-skill-research.md`. `entities/propLibrary.js`, `rendering/renderer.js`, `audio/audio.js` và weapon còn khá lớn vì giữ nguyên các thuật toán và shader của game gốc. Có thể tiếp tục tách theo loại asset hoặc render pass khi cần sửa những phần đó.

### Enemy archetypes

`entities/soldiers/archetypes.js` supplies five immutable role profiles. A session loads the humanoid GLB once, shares the weighted body geometry/clips/textures, and builds five material/equipment/weapon templates. `createSoldierEquipment` fits metre-scale details onto the authored skeleton before cloning. Each of the 32 pooled actors has one stable role, independent skeleton/mixer, and per-role combat parameters; initial patrols and reinforcements use this mixed pool. Soldier type remains `soldier` for perception, attack tokens, audio routing, collision and mission accounting; `archetype` and `label` identify the role. All templates remain in hidden scene ownership and use the same disposal path as actor meshes.
