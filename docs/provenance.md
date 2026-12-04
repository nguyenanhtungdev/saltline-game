# Nguồn gốc mã

Game xuất phát từ file `saltline_1.html` do người dùng cung cấp, sau đó có thêm Breakwater và Frostline trong quá trình làm việc. Project này tách phần game thành ES module, thay thư viện Three.js nhúng bằng dependency npm r180, thay bootstrap/menu/HUD bằng React và bổ sung vòng đời phiên chơi.

`docs/import-manifest.json` lưu danh sách module của lần import đầu. Các lần tách prefab, builder và adapter sau đó được duy trì trực tiếp trong `src/`, nên danh sách này không phải cây nguồn hiện tại.

`tools/migration/` là script lịch sử cho quá trình di chuyển ban đầu; chúng ghi lại cách tách từ standalone và không nằm trong dev/build. Không chạy lại trên project đang phát triển: một số script giả định cấu trúc trung gian trước refactor và sẽ ghi đè mã đã sửa. Nếu cần tái dựng quá trình import, dùng bản sao riêng và nguồn standalone tương ứng.

Project không cần các file gốc nằm trong Downloads hoặc thư mục output để chạy. Giấy phép/quyền phân phối của game gốc chưa được xác định từ file người dùng cung cấp; project không tự gán một giấy phép mới cho mã kế thừa. Three.js và các gói phụ thuộc giữ giấy phép riêng trong các package. Các font Fontsource dùng giấy phép OFL của từng font.

## Model lính có skinning

`public/assets/characters/soldier.glb` lấy từ ví dụ skeletal animation của Three.js r180, credit Mixamo. Model này dùng thay thân NPC procedural cũ; kèm Idle/Walk/Run và texture màu/normal. Xem `public/assets/characters/NOTICE.md` để biết nguồn, hash, FAQ về quyền dùng trong game và các thay đổi ở runtime. Không áp giấy phép MIT của engine lên model này. Các clip được chia sẻ, skeleton được clone riêng cho từng NPC.
