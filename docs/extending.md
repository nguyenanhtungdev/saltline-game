# Thêm prefab và map

## Dùng lại prefab có sẵn

Trong Frostline, `createPrefabLibrary(context, kit)` được tạo một lần, sau đó đặt nhiều phiên bản:

```js
prefabs.create("insulated-case", { x: 8, z: 12, w: 2.4, h: 1.1 });
prefabs.create("insulated-case", { x: 14, z: 12, w: 1.6, h: 0.8 });

prefabs.create("research-module", {
  x0: -20,
  x1: -8,
  z0: -16,
  z1: -6,
  h: 4.4,
  name: "FIELD LAB",
  accent: palette.blue,
  through: true,
  furnish: true,
});
```

Xem `world/maps/frostline/createFrostline.js` để biết cách tạo `kit`: bảng màu, builder, root, dynamic, interiors, updaters và các hàm tiện ích. Các prefab Frostline sử dụng kit này; nếu dùng ở map khác, cung cấp đúng các trường mà prefab cần.

## Tạo prefab mới

Ví dụ một trụ cổng có hai kích thước khác nhau:

```js
// src/game/world/prefabs/GatePillar.js
export function createGatePillar(
  context,
  kit,
  { x, z, height = 2.8, material = kit.dark },
) {
  return kit.box(material, 0.45, height, 0.45, x, 0, z);
}
```

Đăng ký trong `world/prefabs/index.js`:

```js
import { createGatePillar } from "./GatePillar.js";
// Bên trong createPrefabLibrary:
registry.register("gate-pillar", createGatePillar);
```

Dùng trong map:

```js
prefabs.create("gate-pillar", { x: 4, z: 8 });
prefabs.create("gate-pillar", { x: 10, z: 8, height: 3.4 });
```

`box` nhận tọa độ Y tại chân khối, còn `add` nhận tọa độ tâm mesh. Đơn vị là mét; Y hướng lên. `box` tạo collider mặc định, nên những chi tiết trang trí không chắn đường cần truyền `false` ở đối số cuối. Builder còn có API tên trường:

```js
builder.createBox({
  material: palette.dark,
  size: [2, 1, 1.2],
  position: [8, 0, 12],
  collision: true,
});
```

Collider của `box` hiện đánh dấu bề mặt là metal. Với bê tông, đất hoặc loại bề mặt khác, dùng `collision:false` rồi `context.physics.addBox(min,max,{surface:'concrete'})` để âm thanh/impact đúng.

Với các prop công nghiệp cũ, dùng `context.props.build('barrel', options)` hoặc `createLevelBuilder(context).place(...)`. Prop library tạo model và dữ liệu collider; khi đặt trực tiếp vào scene cần đưa các collider đã biến đổi sang physics, hoặc dùng industrial level builder để làm việc này.

## Thêm map

1. Tạo `src/game/world/maps/<ten-map>/createLevel.js`. Dựng cảnh bằng builder và prefab; thêm root vào `context.scene`.
2. Trả về level contract có tối thiểu `root`, `playerStart`, ba `objectives`, `extraction`, `enemySpawns`, `interiorBoxes`, `cinematicPath`. Tham khảo giá trị thật trong Frostline/B4.
3. Thêm entry vào `world/mapRegistry.js`: id/tag/name/subtitle/theme/description; factory `createLevel`, `createGround`, `createBackdrop`; `physics` và `shadow`; tùy chọn `configure(context)` cho ánh sáng.
4. Bổ sung id vào `MapId` trong `core/contracts.ts`. Menu tự hiển thị entry của registry.
5. Đăng ký chương cho map chơi đơn trong `missions/campaignCatalog.js`: sáu chặng (hoặc số chặng phù hợp), loại hành vi, mục tiêu, lời thoại, mốc đặt vật thể và chương tiếp theo. Xem [thiết kế chiến dịch](campaign-design.md). Map đấu 5v5 không dùng campaign.
6. Kiểm tra lối đi, cửa, điểm xuất hiện, điểm cắt relay và vùng thoát. Các vùng đi được cần nằm trong cả bounds vật lý lẫn navigation grid.

Cấu trúc metadata mẫu:

```js
{
  id: 'new-map', tag: 'N1', name: 'New Operation',
  subtitle: 'Industrial station', theme: 'harbour',
  description: 'Cut the uplinks and extract.',
  physics: {
    nav: {minX: -40, maxX: 40, minZ: -40, maxZ: 40},
    bounds: {min: [-40, 0, -40], max: [40, 30, 40]},
    coastlineX: 1e6, pathBudget: 12000,
  },
  // Hai cặp min/max phục vụ bộ dựng shadow frustum.
  shadow: [[-44, -1, -44], [44, 32, 44], [-50, -3, -50], [50, 40, 50]],
  createLevel, createGround, createBackdrop,
}
```

Đây là ví dụ metadata, cần cung cấp các factory thực tế trước khi đăng ký. Rain ground của cảng chứa bố cục bờ biển và mặt nước riêng; map ngoài cảng nên có ground riêng hoặc dùng lại snow ground khi phù hợp.

`objectives` có `id`, `pos` và `object.userData.setState('live' | 'cutting' | 'cut')`; dùng prop `relay_node` và cách đặt relay của map sẵn có. Tránh chỉ thêm marker mà thiếu vật thể/collider hoặc logic trạng thái.

## Thành phần giao diện

Thêm component React vào `ui/`. Menu dùng shell store, HUD dùng HUD store. Engine phát sự kiện hoặc gọi adapter, không gọi trực tiếp React. Các setting mới cần bổ sung đồng thời vào `Settings`, `DEFAULT_SETTINGS`, `validateSettings`, UI và `applySettings`.

Không tạo timer/listener toàn cục trong prefab. Chi tiết chuyển động đăng ký callback trong `updaters` của map, hoặc là entity có `update(dt)` và quy trình dispose riêng.
