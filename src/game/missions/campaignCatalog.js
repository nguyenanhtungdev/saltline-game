/** Authored campaign data. World positions are resolved against each map's navmesh. */
export const CAMPAIGN_ID = "duong-day-bac";
export const CAMPAIGN_TITLE = "ĐƯỜNG DÂY BẮC";
export const CAMPAIGN_VERSION = 1;
export const CAMPAIGN_ORDER = ["berth4", "breakwater", "polar"];
export const CAMPAIGN_CHAPTERS = {
  berth4: {
    id: "berth4",
    chapter: 1,
    title: "Vận đơn mất tích",
    next: "breakwater",
    brief:
      "Một chuyến hàng cứu trợ biến mất tại cảng Saltline. Đặc nhiệm Lam được cử tìm vận đơn. Dấu vết đầu tiên dẫn tới một mạng lưới vận chuyển thiết bị quân sự về phương Bắc.",
    ending:
      "Hộp dữ liệu ghi lại mã B7 và tên tàu Hải Âu. Kho nhiên liệu ở Đê Chắn Sóng là điểm trung chuyển tiếp theo.",
    intel: {
      title: "Bức điện bị bỏ lại",
      text: "“Hàng không đến bệnh viện. Chuyển sang B7 trước bình minh. Đừng bật thiết bị bên trong thùng.” — Người gửi không xác định.",
      anchor: "relay1",
      offset: [5, 3],
    },
    stages: [
      {
        id: "entry",
        kind: "reach",
        anchor: "entry",
        title: "Tiếp cận bãi hàng",
        hint: "Đi đến điểm trinh sát được đánh dấu.",
        radius: 3,
        radio:
          "Sở chỉ huy: Lam, xác nhận chuyến hàng ở bãi phía đông. Chưa cần gây báo động.",
      },
      {
        id: "manifest",
        kind: "interact",
        anchor: "relay0",
        offset: [-4, 3],
        model: "case",
        title: "Thu hồi vận đơn",
        action: "Thu hồi vận đơn",
        seconds: 2,
        hint: "Tìm hộp hồ sơ màu vàng; giữ E để thu hồi.",
        radio:
          "Lam: Đây không phải hàng cứu trợ. Vận đơn đã bị thay. Tôi sẽ gửi bản gốc về.",
      },
      {
        id: "relays",
        kind: "relays",
        title: "Vô hiệu hóa liên lạc cảng",
        hint: "Ngắt ba trạm A, B, C theo thứ tự bạn chọn.",
        radio:
          "Sở chỉ huy: Địch đã phát hiện xâm nhập. Ngắt mạng liên lạc trước khi chúng chuyển dữ liệu đi.",
      },
      {
        id: "recorder",
        kind: "interact",
        anchor: "relay1",
        offset: [-4, -3],
        model: "case",
        title: "Lấy hộp dữ liệu chuyến hàng",
        action: "Lấy hộp dữ liệu",
        seconds: 2.5,
        hint: "Hộp dữ liệu nằm cạnh nhà kho, không phải trên trạm liên lạc.",
        radio:
          "Lam: Tìm thấy hộp hành trình. Có một điểm dừng đã bị xóa khỏi vận đơn: Đê Chắn Sóng.",
      },
      {
        id: "signal",
        kind: "defend",
        anchor: "relay2",
        offset: [-4, 3],
        model: "beacon",
        title: "Giữ tín hiệu rút quân",
        seconds: 22,
        radius: 9,
        hint: "Ở trong vòng vàng đến khi thuyền nhận được tín hiệu. Có thể bắn và di chuyển trong vùng.",
        radio:
          "Thuyền trưởng: Tôi đang vào bến. Giữ đèn hiệu; đừng để chúng ép cậu ra khỏi cầu cảng.",
      },
      {
        id: "extract",
        kind: "extract",
        title: "Mang dữ liệu lên thuyền",
        hint: "Theo dấu RÚT tới thuyền. Dữ liệu mở đường sang chương 2.",
        radio:
          "Sở chỉ huy: Đã xác nhận đường vận chuyển tới B7. Rút quân cùng hộp dữ liệu.",
      },
    ],
  },
  breakwater: {
    id: "breakwater",
    chapter: 2,
    title: "Chuyến tàu không số",
    next: "polar",
    brief:
      "Dữ liệu từ Saltline dẫn Lam đến tàu Hải Âu ở B7. Con tàu sắp rời bến cùng thiết bị gây nhiễu. Chặn nguồn nhiên liệu, lấy mã nhận dạng và tìm tọa độ đích đến.",
    ending:
      "Tọa độ cuối cùng chỉ đến tiền đồn P3 ở Bắc Cực. Một trạm phát ở đó đang chuẩn bị gây nhiễu toàn bộ tuyến cứu hộ.",
    intel: {
      title: "Nhật ký của kỹ thuật viên",
      text: "“Máy phát trên tàu chỉ là bộ thử nghiệm. Hệ thống chính ở P3. Họ nói mất liên lạc sẽ che được mọi dấu vết.”",
      anchor: "relay0",
      offset: [5, -3],
    },
    stages: [
      {
        id: "fuel",
        kind: "interact",
        anchor: "relay0",
        offset: [-4, 3],
        model: "terminal",
        title: "Khóa tuyến cấp nhiên liệu",
        action: "Khóa van nhiên liệu",
        seconds: 3,
        hint: "Giữ E tại bảng điều khiển van; khóa nguồn cấp để tàu không thể rời cảng.",
        radio:
          "Sở chỉ huy: Hải Âu đang tiếp nhiên liệu. Khóa tuyến cấp trước, sau đó tìm bộ nhận dạng tàu.",
      },
      {
        id: "transponder",
        kind: "interact",
        anchor: "relay1",
        offset: [4, 3],
        model: "case",
        title: "Thu hồi bộ nhận dạng tàu",
        action: "Lấy bộ nhận dạng",
        seconds: 2.5,
        hint: "Tìm hộp nhận dạng ở khu bảo trì.",
        radio:
          "Lam: Van đã khóa. Tôi đang tiếp cận bộ nhận dạng; con tàu dùng nhiều số hiệu giả.",
      },
      {
        id: "relays",
        kind: "relays",
        title: "Cắt mạng gây nhiễu B7",
        hint: "Ngắt ba trạm A, B, C để mở kênh truyền an toàn.",
        radio:
          "Sở chỉ huy: Chúng đang gây nhiễu. Cắt cả ba trạm, rồi dùng bộ nhận dạng để truy tọa độ cuối.",
      },
      {
        id: "upload",
        kind: "upload",
        anchor: "relay1",
        offset: [-4, -3],
        model: "terminal",
        title: "Giải mã hành trình Hải Âu",
        action: "Bắt đầu giải mã",
        seconds: 18,
        radius: 8,
        hint: "Giữ E để bắt đầu. Sau đó ở trong vòng truyền tin; rời vùng sẽ tạm dừng tiến độ.",
        radio:
          "Sở chỉ huy: Kết nối đã mở. Bảo vệ đường truyền trong lúc chúng tôi giải mã hành trình.",
      },
      {
        id: "defense",
        kind: "defend",
        anchor: "relay2",
        offset: [-4, 3],
        model: "beacon",
        title: "Giữ bến trước đợt phản kích",
        seconds: 26,
        radius: 10,
        hint: "Giữ vị trí trong vòng vàng. Hai đợt tiếp viện hữu hạn sẽ tiến vào bến.",
        radio:
          "Lam: Tọa độ P3 đã hiện lên. Địch đang kéo về bến nhiên liệu; tôi sẽ giữ đường rút.",
      },
      {
        id: "extract",
        kind: "extract",
        title: "Rút khỏi Đê Chắn Sóng",
        hint: "Đến thuyền cùng tọa độ Bắc Cực.",
        radio:
          "Thuyền trưởng: Đường rút đã mở. Mang tọa độ P3 về, chúng ta còn một chặng nữa.",
      },
    ],
  },
  polar: {
    id: "polar",
    chapter: 3,
    title: "Tín hiệu cuối cùng",
    next: null,
    brief:
      "Tiền đồn P3 đã im lặng suốt 48 giờ. Trạm gây nhiễu ở đây sẽ cô lập các đoàn cứu hộ. Lam phải khôi phục nguồn điện, lấy hồ sơ nghiên cứu và phát bằng chứng ra ngoài trước khi rời căn cứ.",
    ending:
      "Bằng chứng đã đến các trạm cứu hộ. Mạng gây nhiễu tê liệt, những con tàu mất tích được định vị. Đường Dây Bắc khép lại; Lam trở về trên chuyến trực thăng cuối cùng.",
    intel: {
      title: "Tin nhắn chưa gửi",
      text: "“Nếu ai tìm được bản ghi này, hãy bật lại trạm phát. Ngoài biển còn người đang chờ tín hiệu của chúng ta.” — Trưởng trạm P3.",
      anchor: "relay1",
      offset: [5, -3],
    },
    stages: [
      {
        id: "power",
        kind: "interact",
        anchor: "relay0",
        offset: [4, 3],
        model: "terminal",
        title: "Khôi phục điện dự phòng",
        action: "Khởi động nguồn dự phòng",
        seconds: 3,
        hint: "Tìm bảng điện ở khu máy phát; giữ E để cấp nguồn cho hệ thống lưu trữ.",
        radio:
          "Sở chỉ huy: P3 mất điện lưới. Nguồn dự phòng ở trạm phía tây bắc. Cấp điện trước khi truy xuất hồ sơ.",
      },
      {
        id: "archive",
        kind: "interact",
        anchor: "relay1",
        offset: [-4, 3],
        model: "case",
        title: "Lấy hồ sơ nghiên cứu P3",
        action: "Thu hồi hồ sơ nghiên cứu",
        seconds: 3,
        hint: "Hộp lưu trữ ở khu điều khiển trung tâm.",
        radio:
          "Lam: Nguồn đã lên. Hồ sơ cho thấy trạm phát đang nhắm vào các tuyến cứu hộ dân sự.",
      },
      {
        id: "relays",
        kind: "relays",
        title: "Vô hiệu hóa mạng gây nhiễu",
        hint: "Ngắt trạm điện A, điều khiển B và vệ tinh C.",
        radio:
          "Sở chỉ huy: Không thể gửi bằng chứng khi ba bộ gây nhiễu còn hoạt động. Ngắt chúng theo đường tiếp cận của cậu.",
      },
      {
        id: "broadcast",
        kind: "upload",
        anchor: "relay2",
        offset: [-4, 3],
        model: "terminal",
        title: "Phát bằng chứng qua vệ tinh",
        action: "Mở kênh phát bằng chứng",
        seconds: 24,
        radius: 9,
        hint: "Giữ E để mở kênh. Ở trong vòng truyền tin; vẫn có thể chiến đấu trong lúc phát.",
        radio:
          "Lam: Tôi đang phát toàn bộ hồ sơ. Nếu mất đường truyền, các đoàn cứu hộ sẽ không biết chuyện gì xảy ra.",
      },
      {
        id: "rescue",
        kind: "defend",
        anchor: "extract",
        offset: [-6, -4],
        model: "beacon",
        title: "Bảo vệ điểm đón trực thăng",
        seconds: 32,
        radius: 10,
        hint: "Giữ vòng đèn hiệu đến khi đội cứu hộ xác nhận hạ cánh.",
        radio:
          "Phi công: Đã bắt được đèn hiệu. Giữ bãi đáp, tôi đang hạ độ cao giữa bão tuyết.",
      },
      {
        id: "extract",
        kind: "extract",
        title: "Lên trực thăng cứu hộ",
        hint: "Bằng chứng đã gửi. Theo dấu RÚT để hoàn tất chiến dịch.",
        radio:
          "Sở chỉ huy: Các tàu cứu hộ đã nhận lại tín hiệu. Lam, nhiệm vụ hoàn thành. Về nhà thôi.",
      },
    ],
  },
};
export const getCampaignChapter = (id) => CAMPAIGN_CHAPTERS[id] || null;
