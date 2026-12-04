# Skill đã đọc và phần áp dụng

Ngày tra cứu: 21/11/2026. Đã tra cứu catalog curated bằng `skill-installer`, rồi đọc các tài liệu Three.js dưới đây từ kho của tác giả. Các tài liệu được dùng làm hướng dẫn kỹ thuật; không cài hay chạy script bên ngoài vào project.

| Skill             | Nguồn                                                                                               | Phần áp dụng                                                                                         |
| ----------------- | --------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| threejs-geometry  | [SKILL.md](https://github.com/CloudAI-X/threejs-skills/blob/main/skills/threejs-geometry/SKILL.md)  | Dựng hình từ geometry, chia sẻ cấu kiện, quản lý geometry/material khi đóng scene                    |
| threejs-materials | [SKILL.md](https://github.com/CloudAI-X/threejs-skills/blob/main/skills/threejs-materials/SKILL.md) | MeshStandardMaterial, roughness/metalness, màu trong không gian tuyến tính, bảng vật liệu dùng chung |
| threejs-animation | [SKILL.md](https://github.com/CloudAI-X/threejs-skills/blob/main/skills/threejs-animation/SKILL.md) | Procedural motion, nội suy theo delta time, damping cho ADS/recoil/đổi súng                          |
| threejs-shaders   | [SKILL.md](https://github.com/CloudAI-X/threejs-skills/blob/main/skills/threejs-shaders/SKILL.md)   | Uniform được giữ ổn định, shader ánh sáng đầu nòng, additive blending và chuyển màu đầu ra           |

Các skill hiện hướng đến phiên bản Three.js mới hơn r180. Phần triển khai ở đây dùng API có trong dependency r180 của game, giữ vòng lặp hiện có và WebGLRenderer; không sao chép các ví dụ WebGPU/Timer/API mới vào engine. Shader vi bề mặt và độ ướt PAC-9 được tái sử dụng, còn model mới, mechanics, kho vũ khí và muzzle shader được viết trong project.

Tài liệu và ảnh kiểm tra đã đọc trước khi chốt: phần procedural motion/performance của animation; built-in geometry/buffer/disposal của geometry; PBR/runtime sharing của materials; uniforms/output color và các mẫu hiệu ứng của shaders. Bộ test trình duyệt kiểm tra shader thực tế trong pipeline hậu kỳ của Saltline.

## Lượt chỉnh hình dáng, tỷ lệ và ánh sáng

Đã đọc lại geometry/materials và bổ sung [threejs-lighting](https://github.com/CloudAI-X/threejs-skills/blob/main/skills/threejs-lighting/SKILL.md), đối chiếu [RoundedBoxGeometry](https://threejs.org/docs/pages/RoundedBoxGeometry.html) và [MeshStandardMaterial](https://threejs.org/docs/pages/MeshStandardMaterial.html) với mã addon r180 đang cài.

- Thay hộp vát cạnh một đoạn bằng RoundedBoxGeometry, profile Shape/ExtrudeGeometry có đường cong và bevel 3 đoạn. Báng có lỗ xuyên, ốp nòng có khe thoáng xuyên thật; giảm thanh, ốp bơm và thân scope dùng LatheGeometry với vai thuôn.
- Thu hẹp receiver, làm mỏng rail/optic, thêm panel gia công, pin và cần chọn chế độ; giữ các bộ phận trượt/băng đạn tách riêng cho animation.
- Scale viewmodel PAC-9 0,90, pistol 0,90 và các khẩu mới còn lại 0,88; đưa vị trí cầm xa camera hơn, điều chỉnh vị trí ADS theo scale. Đây là tỷ lệ trình bày FPS, không phải tuyên bố kích thước của một mẫu súng thật.
- Tăng albedo, phân biệt độ nhám kim loại/polymer/cao su. Lượt render world dùng layer 0, súng dùng layer 1 nên đèn mặt trời không đi vào lượt súng. Thêm rig hemisphere + hai directional nhẹ ở layer súng để tạo phản sáng cạnh; không tăng exposure toàn cảnh.
- Scope dùng FOV của camera chính để phóng đại. Khi ADS gần hoàn tất, ẩn các bộ phận trong đường quang phía sau viền thị kính để tránh hiệu ứng nhìn qua lỗ kim; giữ lens/reticle và viền sau. Đây là mô phỏng scope cho gameplay, không phải mô phỏng quang học vật lý.
- Không thêm texture/model tải từ bên ngoài, không nâng Three.js; tất cả hình học vẫn được dựng bằng các module dùng chung trong project.
