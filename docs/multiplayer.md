# Profile và ghép trận 5v5

## Chạy

Cần Node 22.20 trở lên (đã kiểm tra bằng 22.20). `npm ci` rồi `npm run dev` mở cả hai tiến trình:

- Game/Vite: http://127.0.0.1:5181
- HTTP/WebSocket server: http://127.0.0.1:5182

Vite proxy `/api` và `/socket` sang server, giữ Host để kiểm tra Origin. Chạy riêng bằng `npm run server` và `npm run dev:client -- --port 5181`. Nếu port đã được dùng, tắt tiến trình cũ trước khi mở bản mới.

Chạy bản production trên một cổng:

```bash
npm run build
npm start
```

Mở http://127.0.0.1:5182. Với máy trong cùng LAN:

```bash
HOST=0.0.0.0 npm start
```

Những máy khác mở `http://<IP-LAN-của-server>:5182`, dùng cùng server. Cho phép cổng 5182 qua firewall của máy chủ nếu cần. Mỗi người dùng một hồ sơ riêng; các tab cùng trình duyệt dùng cùng token nên không thể chiếm nhiều vị trí. Có thể dùng các browser context/profile khác nhau khi kiểm tra trên một máy. Không có bot tự lấp hàng chờ.

Đây là triển khai local/LAN, chưa được xuất bản ra Internet. Muốn phục vụ Internet cần host tiến trình Node lâu dài, volume dữ liệu và reverse proxy HTTPS hỗ trợ WebSocket. Không đưa database hoặc token vào thư mục `dist/`. `ALLOWED_ORIGINS` là danh sách origin bổ sung, phân cách bằng dấu phẩy; mặc định chỉ nhận request cùng origin. Không cần biến này khi server tự phục vụ game production.

## Hồ sơ

Menu **Hồ sơ người chơi** cho phép sửa tên (2–20 ký tự) và chọn một trong sáu biểu tượng. SQLite lưu tên, avatar, XP, cấp độ, số trận/thắng, kill/death và 10 kết quả gần nhất. Cấp độ tăng mỗi 500 XP.

Hồ sơ là **guest identity**, không có mật khẩu/email hoặc đăng nhập đa thiết bị. Trình duyệt giữ một token ngẫu nhiên trong localStorage, server chỉ lưu SHA-256 của token. Xóa dữ liệu trình duyệt làm mất liên kết với guest profile; hiện chưa có luồng khôi phục tài khoản. Không tạo hồ sơ mới khi server tạm thời mất kết nối; chỉ tạo lại khi token bị server xác nhận không hợp lệ.

Database mặc định: `data/saltline.sqlite` cùng các tệp WAL/SHM, đã đưa vào `.gitignore`. Có thể đặt `DATABASE_PATH`; `:memory:` dành cho kiểm thử. Dữ liệu hồ sơ/kết quả còn sau khi restart, còn hàng chờ/trận đang diễn ra nằm trong bộ nhớ và không sống qua lần restart server.

## Luật trận

- Team Deathmatch, 10 người thật, đội Xanh và Cam mỗi đội 5 người. Xếp đội có giới hạn 5 chỗ và phân bố theo XP; chưa phải hệ thống rank/MMR.
- Một hàng chờ chung trên server, một đấu trường **Crosswind Dockyard**, kích thước 68 × 48 m, layout đối xứng. Các vật cản và điểm spawn dùng chung giữa server/client.
- Đủ 10 kết nối hợp lệ mới tạo phòng. Chờ cả 10 client tải xong map, rồi đếm ngược 5 giây. Hết 150 giây chờ hoặc có người rời/mất kết nối trong lúc chuẩn bị thì hủy phòng, người còn lại trở về sảnh để tìm lại.
- 40 điểm hoặc 6 phút. Mỗi lần hạ đối phương được 1 điểm. Không gây sát thương đồng đội; đồng đội vẫn chặn đường đạn. Hết giờ bằng điểm là hòa.
- Hồi sinh sau 5 giây, khôi phục máu/đạn/loadout về PAC-9; bảo vệ spawn 2 giây và hết bảo vệ ngay khi bắn. Khi không nhận sát thương 4 giây, hồi 25 HP/giây, tối đa 100.
- Sáu khẩu súng cũ giữ thao tác đổi/nạp; server kiểm tra súng đang cầm, nhịp bắn, clip/reserve, nạp đạn, pellet, trúng đầu và vật cản. Client không được gửi vị trí hoặc chỉ định người bị trúng/sát thương.
- Client gửi ý định di chuyển, server mô phỏng ở 20 Hz với va chạm capsule; client dự đoán chuyển động rồi điều chỉnh theo snapshot, nhân vật khác được nội suy và dùng model skinned/IK.
- Tab/nút **Bảng điểm** xem K/D của cả hai đội. Esc/nút **Menu** mở điều khiển; trận online vẫn chạy. **Rời trận** không nhận XP và được tính thua ở kết quả cuối.
- Mất mạng được giữ slot 25 giây để kết nối lại; nhân vật đứng tại chỗ và vẫn có thể bị bắn. Hết hạn thì rời trận. Nếu cả đội đã rời, đội còn lại thắng do forfeit.
- Kết quả: 100 XP hoàn thành + 20 XP/kill + 150 XP nếu thắng; người rời trận nhận 0 XP. Kết quả lưu trong transaction với match ID duy nhất để không cộng trùng.

## Thành phần

- `shared/arena.js`: luật, layout collider, spawn cho cả hai phía.
- `server/profileStore.js`: identity, token hash, SQLite và ghi kết quả.
- `server/matchmaker.js`: queue/room, đội, physics, ammunition/combat, respawn và kết quả.
- `server/index.js`: HTTP API, WebSocket, giới hạn payload/tần suất, xác thực và heartbeat; phục vụ `dist/` production.
- `src/network/MultiplayerClient.js`: profile API, kết nối, queue, snapshot, reconnect và store giao diện.
- `src/game/network/`: adapter nối mạng vào vòng đời engine, avatar từ model dùng chung, tư thế đứng/chạy/ngắm/nạp/ngồi.
- `src/ui/screens/OnlinePanel.tsx`: hồ sơ và hàng chờ; `src/ui/hud/MultiplayerHud.tsx`: đội, tỉ số, respawn, scoreboard/kết quả.
- `src/game/world/maps/arena/createArena.js`: dựng đấu trường bằng thư viện material/prop hiện có.

Các mode solo và PvP có mission flow riêng; menu đổi map solo vẫn gồm ba map cũ. Không gửi sự kiện PvE hoặc spawn địch AI trong trận PvP.

## Kiểm tra và giới hạn

`tests/unit/multiplayer.test.mjs` kiểm tra lưu profile qua lần restart, xác thực, đủ 10 người, đội 5–5, overflow/cancel/loading, input/va chạm, tốc độ bắn, clip/reload, cover/friendly fire, kill/respawn, disconnect/reconnect và kết quả không ghi trùng. Có kiểm tra HTTP/WebSocket với 10 kết nối riêng.

Dừng dev server trước khi chạy toàn bộ E2E để cổng 5182 trống cho backend kiểm thử dùng SQLite in-memory; không ghi kết quả QA vào database người chơi.

`tests/e2e/online.spec.ts` chạy trình duyệt với một người điều khiển UI và chín client protocol làm fixture. Fixture không tồn tại trong giao diện hoặc server production. Bài này kiểm tra profile, reload trang, hàng chờ, tải đấu trường, 9 avatar từ snapshot, input di chuyển, 6 súng, combat, respawn, menu, kết quả và về sảnh. Sau ảnh kiểm tra WebGL, bài test tạm dừng draw call khi kiểm tra nhịp input/mạng để phần mềm SwiftShader không làm chậm đồng hồ mô phỏng so với server; renderer được gọi lại để chụp kết quả. Các bộ arsenal/reload riêng vẫn kiểm tra render/animation vũ khí. Đây không thay cho thử nghiệm 10 người trên nhiều thiết bị hoặc benchmark latency/Internet. Chưa có lag compensation, spectator, party/invite hay hệ thống chống gian lận hoàn chỉnh.

Tài liệu API tham khảo: [ws chính thức](https://github.com/websockets/ws/blob/master/README.md), [Node 22.20 SQLite](https://nodejs.org/download/release/v22.20.0/docs/api/sqlite.html).
