import type { Settings } from "../../game/core/contracts";
import { Modal } from "../components/Modal";
const controls = [
  ["W A S D", "Di chuyển"],
  ["CHUỘT", "Xoay góc nhìn · chuột trái bắn · chuột phải ngắm"],
  ["SHIFT", "Chạy nhanh"],
  ["CTRL / C", "Ngồi thấp"],
  ["PHÍM CÁCH", "Nhảy"],
  ["R", "Nạp đạn / cất bom đang cầm"],
  ["F / V", "Dao găm · đâm cận chiến"],
  ["G / H", "Lấy lựu đạn / bom khói · rút chốt và cầm sẵn"],
  ["CHUỘT TRÁI", "Ném bom đang cầm · 2 quả mỗi loại khi hồi sinh"],
  ["M", "Phóng to / thu nhỏ bản đồ"],
  ["1 – 6 / CUỘN CHUỘT", "Đổi súng"],
  ["Q", "Chuyển về súng trước"],
  ["LB / RB", "Súng trước / súng tiếp theo trên tay cầm"],
  ["GIỮ E", "Tương tác nhiệm vụ · thu hồi hồ sơ · mở trạm tiếp tế"],
  ["J", "Nhật ký nhiệm vụ · chơi đơn tạm dừng khi đọc"],
  ["ESC / P", "Mở trình đơn / tạm dừng chơi đơn"],
  ["TAY CẦM", "Cần trái di chuyển · cần phải xoay góc nhìn"],
];
export function SettingsPanel({
  panel,
  settings,
  polar,
  setSetting,
  onClose,
  onFullscreen,
}: {
  panel: "settings" | "controls";
  settings: Settings;
  polar: boolean;
  setSetting: (key: keyof Settings, value: string | number | boolean) => void;
  onClose: () => void;
  onFullscreen: () => void;
}) {
  return (
    <Modal
      title={panel === "controls" ? "Hướng dẫn điều khiển" : "Cài đặt trò chơi"}
      onClose={onClose}
      className={panel === "controls" ? "controls-panel" : "preferences-panel"}
    >
      {panel === "controls" ? (
        <div className="controls-grid">
          {controls.map(([key, label]) => (
            <div key={key}>
              <kbd>{key}</kbd>
              <span>{label}</span>
            </div>
          ))}
          <p className="text-sm text-stone-400 mt-6">
            Trên điện thoại, dùng các nút cảm ứng để điều khiển. Nếu không khóa
            được chuột, di chuột hoặc dùng phím mũi tên để xoay góc nhìn.
          </p>
        </div>
      ) : (
        <div className="settings-content">
          <label className="setting-row">
            <span>
              Chất lượng hình ảnh
              <small>Chi tiết bề mặt được áp dụng khi tải lại bản đồ.</small>
            </span>
            <select
              aria-label="Chất lượng hình ảnh"
              value={settings.quality}
              onChange={(e) => setSetting("quality", e.target.value)}
            >
              {["auto", "low", "medium", "high", "ultra"].map((q) => (
                <option key={q} value={q}>
                  {
                    {
                      auto: "Tự động",
                      low: "Thấp",
                      medium: "Trung bình",
                      high: "Cao",
                      ultra: "Rất cao",
                    }[q]
                  }
                </option>
              ))}
            </select>
          </label>
          <Range
            label="Độ nhạy chuột"
            value={settings.sens}
            min={0.2}
            max={3}
            step={0.1}
            onChange={(v) => setSetting("sens", v)}
          />
          <Range
            label="Góc nhìn"
            value={settings.fov}
            min={60}
            max={95}
            step={1}
            onChange={(v) => setSetting("fov", v)}
          />
          <Range
            label="Âm lượng tổng"
            value={settings.volume}
            min={0}
            max={1}
            step={0.05}
            percent
            onChange={(v) => setSetting("volume", v)}
          />
          {polar && (
            <Range
              label="Mật độ tuyết rơi"
              value={settings.snow}
              min={0}
              max={1}
              step={0.05}
              percent
              onChange={(v) => setSetting("snow", v)}
            />
          )}
          <label className="setting-row">
            <span>Đảo chiều nhìn lên / xuống</span>
            <input
              type="checkbox"
              checked={settings.invertY}
              onChange={(e) => setSetting("invertY", e.target.checked)}
            />
          </label>
          <button className="small-button w-full" onClick={onFullscreen}>
            Bật / tắt toàn màn hình
          </button>
        </div>
      )}
    </Modal>
  );
}
function Range({
  label,
  value,
  min,
  max,
  step,
  percent = false,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  percent?: boolean;
  onChange: (value: number) => void;
}) {
  return (
    <label className="range-setting">
      <span className="flex justify-between mb-2">
        <span>{label}</span>
        <output className="font-mono text-amber-300">
          {percent
            ? `${Math.round(value * 100)}%`
            : value.toFixed(step < 1 ? 1 : 0)}
        </output>
      </span>
      <input
        className="w-full"
        style={
          {
            "--range-fill": `${((value - min) / (max - min)) * 100}%`,
          } as React.CSSProperties
        }
        aria-label={label}
        type="range"
        value={value}
        min={min}
        max={max}
        step={step}
        onChange={(e) => onChange(+e.target.value)}
      />
    </label>
  );
}
