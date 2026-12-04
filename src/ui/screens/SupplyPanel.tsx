import type { SupplyView } from "../../game/core/contracts";
import { Modal } from "../components/Modal";
import { ActionButton } from "../components/ActionButton";
import { WeaponIcon } from "../hud/WeaponIcon";

export function SupplyPanel({
  supply,
  onClose,
  onRefill,
  onSelect,
}: {
  supply: SupplyView;
  onClose: () => void;
  onRefill: () => void;
  onSelect: (id: string) => void;
}) {
  const missing = supply.slots.reduce(
    (total, slot) => total + Math.max(0, slot.maxReserve - slot.reserve),
    0,
  );
  return (
    <Modal
      title={supply.name}
      onClose={onClose}
      className="supply-panel"
      footerLabel="KHO TIẾP TẾ / CHƠI ĐƠN"
    >
      <div className="supply-status">
        <span>KHO VŨ KHÍ DÃ CHIẾN</span>
        <b>
          {supply.cooldown > 0
            ? `TIẾP ĐẠN SAU ${supply.cooldown}s`
            : "SẴN SÀNG TIẾP TẾ"}
        </b>
      </div>
      <div className="supply-ammo">
        <div>
          <h3>Tiếp đầy đạn dự trữ</h3>
          <p>
            Đạn cho cả 6 khẩu súng. Băng đạn giữ nguyên — nhấn R để nạp khi trở
            lại.
          </p>
        </div>
        <ActionButton
          primary
          onClick={onRefill}
          disabled={supply.cooldown > 0 || !missing}
        >
          {supply.cooldown > 0
            ? "Đang bổ sung đạn"
            : missing
              ? `Nhận ${missing} viên đạn`
              : "Đạn đã đầy"}
        </ActionButton>
      </div>
      <p className="supply-notice" role="status">
        {supply.notice ||
          "Mỗi trạm tiếp đạn lại sau 60 giây chiến đấu. Thời gian tạm dừng khi mở kho."}
      </p>
      <div className="supply-section-heading">
        <h3>Chọn súng mang ra trận</h3>
        <span>6 VŨ KHÍ · ĐỔI TỰ DO</span>
      </div>
      <div className="supply-weapons">
        {supply.slots.map((slot) => (
          <button
            key={slot.id}
            className={`supply-weapon ${slot.id === supply.weaponId ? "equipped" : ""}`}
            onClick={() => onSelect(slot.id)}
            aria-label={`Lấy súng ${slot.shortName}`}
          >
            <span className="supply-weapon-top">
              <kbd>0{slot.slot}</kbd>
              <span>
                {slot.id === supply.weaponId ? "ĐANG CẦM" : "LẤY SÚNG ↗"}
              </span>
            </span>
            <WeaponIcon kind={slot.kind} />
            <strong>{slot.shortName}</strong>
            <span>{slot.role}</span>
            <small>
              {slot.ammo} TRONG BĂNG / {slot.reserve} DỰ TRỮ
            </small>
          </button>
        ))}
      </div>
      <div className="supply-return">
        <p>
          Chọn súng để trở lại chiến đấu. Kho không thay đổi chặng nhiệm vụ.
        </p>
        <ActionButton onClick={onClose}>Trở lại chiến đấu</ActionButton>
      </div>
    </Modal>
  );
}
