# Dựng nhân vật và chuyển động đã áp dụng

Ngày đọc: 21/11/2026. Các skill dưới đây được đọc từ kho của tác giả để tham khảo kỹ thuật. Không cài script/toolchain của tác giả vào project; giữ Three.js r180 và vòng lặp game hiện tại.

| Skill / nguồn                                                                                                                             | Phần đã đọc                                                                                                  | Cách áp dụng trong Saltline                                                                                                                                                                       |
| ----------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [blender-topology-and-retopology](https://github.com/ProkStudio/skills/blob/main/skills/blender/blender-topology-and-retopology/SKILL.md) | Topology cho biến dạng, edge loops ở vai/khuỷu/gối, lỗi khớp tách hoặc kẹp                                   | Bỏ thân ghép primitive gắn cứng từng đoạn; dùng mesh đã rig với weights phân bố qua các khớp                                                                                                      |
| [blender-rigging-and-animation](https://github.com/ProkStudio/skills/blob/main/skills/blender/blender-rigging-and-animation/SKILL.md)     | Skin weights chuẩn hóa, giới hạn ảnh hưởng xương; references `animation-craft.md`, `game-rigs-and-export.md` | Kiểm tra weights trên model thật, dùng chu kỳ contact/down/passing/up đã có trong clip, giữ physics điều khiển vị trí và kiểm tra trong engine                                                    |
| [threejs-animation](https://github.com/CloudAI-X/threejs-skills/blob/main/skills/threejs-animation/SKILL.md)                              | Mixer/action, glTF, weighted blending, procedural overlays sau mixer, SkeletonUtils.clone, resource cleanup  | Mỗi lính có mixer/skeleton riêng; chia sẻ clips/geometry/texture; blend Idle/Walk/Run bằng tốc độ; pose ngắm/IK sau mixer; uncache khi đóng phiên                                                 |
| [threejs-fbx-mixamo](https://github.com/komogortev/threejs-skills/blob/master/skills/threejs-fbx-mixamo/SKILL.md)                         | Clip resolution, root drift, pre-register actions, locomotion weights và overlay                             | Dùng các clip Idle/Walk/Run từ glTF cùng skeleton; cố định hai trục ngang của hips, giữ nhún dọc; đăng ký action một lần; không nhập package `@base/player-three` hay retarget sang skeleton khác |

Đối chiếu với [ví dụ skeletal blending chính thức của Three.js](https://threejs.org/examples/webgl_animation_skinning_blending.html), `GLTFLoader`, `SkeletonUtils`, `AnimationMixer` trong dependency r180 đã cài. Skill Three.js mới hơn r180 có API Timer/TSL không dùng trong project này.

## Model và quyền sử dụng

Model Soldier/Vanguard và các clip có sẵn được lấy từ ví dụ Three.js r180, nguồn gốc Mixamo. Không phải model tự sculpt trong phiên làm việc này. Quyền dùng trong video game được đối chiếu [FAQ chính thức Adobe](https://helpx.adobe.com/creative-cloud/faq/mixamo-faq.html); ghi nguồn, hash và phạm vi dùng trong `public/assets/characters/NOTICE.md`.

Model có **11.376 triangle**, **52 xương** và texture màu/normal đi kèm. Hơn 6.000 vertex có ảnh hưởng từ nhiều xương, thay cho cách gắn cứng từng khối ở bản trước. Nạp asset cục bộ một lần mỗi phiên, không tải từ dịch vụ bên ngoài lúc chơi.

## Chuyển động trong game

- `createSoldierModel.js`: nạp GLB, chuẩn hóa 1,82 m, đổi trục nhìn, vật liệu tuyết, clone skeleton, dựng súng từ model kit hiện có và ghép mesh tĩnh theo vật liệu.
- `createSoldierAnimation.js`: blend đứng/đi/chạy có damping; đồng bộ pha walk/run và tiến pha theo quãng đường, dùng nhún hông/đổi trọng tâm từ clip.
- Thân dưới đi theo hướng di chuyển thực; thân trên có lớp xoay ngắm riêng. Hai tay giải IK đến điểm cầm súng, với các xương ngón tay đóng quanh điểm cầm. Khi nạp, tay trái chuyển về băng và súng hạ nhẹ.
- `twoBoneIK.js`: giải hai đoạn theo chiều dài xương; xoay khớp bằng quaternion, không scale hoặc kéo dài cánh tay/cẳng chân.
- Chân trụ giữ vị trí thế giới trong pha tiếp đất, nhả khi bước sang pha nâng chân. Có kiểm tra độ cao nền; bỏ khóa chân ở bước thời gian xa để tránh giật ở NPC cập nhật thưa.
- Giữ AI, combat, số lính, wave và cơ chế đổi/nạp sáu khẩu của người chơi. Di chuyển sống vẫn dùng animation trên physics capsule. Phản ứng trúng đạn và ngã khi chết đã được bổ sung bằng mô phỏng khớp nhẹ; xem [impact animation](impact-animation.md) để phân biệt phần cosmetic với physics gameplay. Chưa dùng motion matching.

## Kiểm tra

- Unit đọc chính mesh/skeleton/clip trong GLB: weights, chiều cao, skeleton độc lập, root drift, chuẩn hóa trọng số blend, tiếp xúc tay, chiều dài các đoạn xương, chân trụ và nhịp bước ở các timestep.
- Browser nạp GLB/texture thật và chạy combat, headshot, vật cản, tiếp viện, đổi map/chơi lại. Bộ kiểm tra Node bỏ image binding vì không có bộ giải mã ảnh; browser vẫn dùng GLB nguyên bản.
- `tools/qa/character-studio.html`, `capture-character.mjs` và `record-character-motion.mjs` giúp xem toàn thân, đi/chạy và nạp. `artifacts/character-motion.mp4` là video canvas render thật, không phải video tạo sinh.
