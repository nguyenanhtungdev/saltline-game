import { TacticalKit } from "./TacticalKit";
import { WeaponBelt } from "./WeaponBelt";
import type { GameStores } from "../state";
import { useGameStore } from "../hooks/useGameStore";
export function GameHud({
  store,
  onSelect,
  onUtility,
  onMap,
  onJournal,
}: {
  store: GameStores["hud"];
  onSelect: (id: string) => void;
  onUtility: (kind: string) => void;
  onMap: () => void;
  onJournal: () => void;
}) {
  const h = useGameStore(store);
  const hostiles = h.hostiles ?? 0;
  const bearings = [
    "BẮC",
    "ĐÔNG BẮC",
    "ĐÔNG",
    "ĐÔNG NAM",
    "NAM",
    "TÂY NAM",
    "TÂY",
    "TÂY BẮC",
  ];
  const bearing = Math.round(h.heading / 45) % 8;
  return (
    <div
      data-game-hud
      className={`game-hud ${h.visible ? "on" : ""}`}
      aria-hidden={!h.visible}
    >
      <div
        className="smoke-obscuration"
        style={{ opacity: h.equipment.obscured }}
        aria-hidden="true"
      />
      <TacticalKit hud={h} onUtility={onUtility} onMap={onMap} />
      <div className="hud-objective">
        <small>
          {h.campaign
            ? `CHƯƠNG ${h.campaign.chapter} · CHẶNG ${h.campaign.stageIndex + 1}/${h.campaign.totalStages}`
            : "NHIỆM VỤ"}
        </small>
        <strong>{h.objective}</strong>
        {h.totalRelays > 0 && (!h.campaign || h.campaign.kind === "relays") && (
          <div className="relay-count">
            TRẠM{" "}
            <span>
              {Array.from({ length: h.totalRelays }, (_, i) => (
                <i key={i} className={i < h.relays ? "cut" : ""} />
              ))}
            </span>{" "}
            {h.relays}/{h.totalRelays}
          </div>
        )}
        {h.campaign && (
          <div className="campaign-hud-detail">
            {h.campaign.remaining !== null ? (
              <span className={!h.campaign.inZone ? "outside" : ""}>
                {h.campaign.kind === "upload" && !h.campaign.started
                  ? "GIỮ E ĐỂ BẮT ĐẦU"
                  : h.campaign.inZone
                    ? `GIỮ VỊ TRÍ · CÒN ${h.campaign.remaining} GIÂY`
                    : "RỜI VÙNG · TIẾN ĐỘ TẠM DỪNG"}
              </span>
            ) : (
              <span className="campaign-hud-hint">{h.campaign.hint}</span>
            )}
            {["defend", "upload"].includes(h.campaign.kind) && (
              <progress
                max={1}
                value={h.campaign.progress}
                aria-label="Tiến độ nhiệm vụ"
              />
            )}
          </div>
        )}
        <div
          className="hostile-count"
          aria-label={`${hostiles} kẻ địch còn hoạt động`}
        >
          <i /> KẺ ĐỊCH <b>{hostiles.toString().padStart(2, "0")}</b>
        </div>
      </div>
      {h.campaign && (
        <button
          className="campaign-journal-toggle"
          onClick={onJournal}
          aria-label="Nhật ký nhiệm vụ"
        >
          <kbd>J</kbd> Nhật ký
        </button>
      )}
      <div
        className="hud-compass"
        aria-label={`Hướng nhìn ${bearings[bearing]}, ${Math.round(h.heading)} độ`}
      >
        <span>{bearings[(bearing + 7) % 8]}</span>
        <i />
        <span className="text-white">
          {Math.round(h.heading).toString().padStart(3, "0")}°
        </span>
        <i />
        <span>{bearings[(bearing + 1) % 8]}</span>
      </div>
      {h.markers.map((marker) => (
        <div
          key={marker.id}
          className={`world-marker ${marker.offscreen ? "offscreen" : ""}`}
          style={{
            left: marker.x + "%",
            top: marker.y + "%",
            opacity: h.ads ? 0.35 : 1,
          }}
        >
          <b>{marker.short}</b>
          <span>◇</span>
          <small>{marker.distance}m</small>
        </div>
      ))}
      {h.crosshair && !h.ads && (
        <div
          className={`crosshair ${h.weaponKind === "shotgun" ? "crosshair-shotgun" : ""}`}
          style={{ "--gap": h.gap + "px" } as React.CSSProperties}
        >
          <i />
          <i />
          <i />
          <i />
        </div>
      )}
      {h.hit && (
        <div className={`hitmarker ${h.hit === "kill" ? "kill" : ""}`}>×</div>
      )}
      <div className={`hud-health ${h.health <= 30 ? "health-critical" : ""}`}>
        <small>MÁU</small>
        <div>
          <b>{h.health}</b>
          <span>+</span>
        </div>
        <progress max={100} value={h.health} aria-label="Máu" />
      </div>
      <WeaponBelt
        slots={h.weaponSlots}
        selected={h.weaponId}
        switching={h.switching}
        onSelect={onSelect}
      />
      <div className="hud-ammo">
        <div>
          <b>{h.ammo.toString().padStart(2, "0")}</b>
          <span>/ {h.reserve}</span>
        </div>
        <div className="weapon-readout">
          <span>{h.weaponRole}</span>
          <b>{h.fireMode}</b>
        </div>
        <div className="ammo-pips">
          {Array.from({ length: h.magSize }, (_, i) => (
            <i key={i} className={i < h.ammo ? "filled" : ""} />
          ))}
        </div>
        <small>
          {h.switching
            ? "ĐANG ĐỔI SÚNG"
            : h.reloading
              ? "ĐANG NẠP ĐẠN"
              : h.weaponName}
        </small>
        {(h.reloading || h.switching) && (
          <progress
            aria-label={h.reloading ? "Tiến độ nạp đạn" : "Tiến độ đổi súng"}
            max={1}
            value={h.reloading ? h.reloadProgress : h.switchProgress}
          />
        )}
        {h.weaponKind === "energy" && (
          <div className="coil-heat">
            <span>NHIỆT ĐỘ CUỘN ĐIỆN</span>
            <progress max={1} value={h.heat} />
          </div>
        )}
      </div>
      {h.prompt && (
        <div className="interact-prompt">
          <kbd>{h.promptKey}</kbd>
          <div>
            <strong>{h.prompt}</strong>
            <small>GIỮ PHÍM ĐỂ TƯƠNG TÁC</small>
            <progress max={1} value={h.promptProgress} />
          </div>
        </div>
      )}
      <div className="hud-center-message">
        {h.warning && <strong>{h.warning}</strong>}
        {h.message && <p>{h.message}</p>}
      </div>
      {h.radio && (
        <div className="radio-box">
          <small>
            <i /> SỞ CHỈ HUY / KÊNH BẢO MẬT
          </small>
          <p>{h.radio}</p>
        </div>
      )}
      <div className="kill-feed">
        {h.feed.map((item, i) => (
          <p key={i}>{item}</p>
        ))}
      </div>
      {h.damage > 0 && (
        <div className="damage-vignette" style={{ opacity: h.damage }} />
      )}
    </div>
  );
}
