import { useEffect, useRef } from "react";
import {
  getCampaignChapter,
  CAMPAIGN_TITLE,
} from "../../game/missions/campaignCatalog.js";
import { MAPS } from "../../game/world/mapRegistry.js";
import { ActionButton } from "../components/ActionButton";
import { formatTime } from "../createUiBridge.js";
import type { MapId, MenuAction, ShellState } from "../../game/core/contracts";

function MissionGlyph({ polar = false }: { polar?: boolean }) {
  return (
    <svg
      className="mission-glyph"
      viewBox="0 0 120 72"
      fill="none"
      aria-hidden="true"
    >
      <path d="m4 54 56-30 56 30-56 16Z" stroke="currentColor" opacity=".25" />
      {polar ? (
        <>
          <path
            d="m12 51 27-34 15 20L70 6l38 47-48 14Z"
            stroke="currentColor"
          />
          <path
            d="m39 17 2 18 13 2M70 6l-3 30 18-9M67 36l-7 31"
            stroke="currentColor"
            opacity=".6"
          />
        </>
      ) : (
        <>
          <path
            d="M21 33 56 15l41 22-36 19Zm0 0v17l40 20V56m36-19v16L61 70M56 15v17L21 50m35-18 41 21M34 27v17m12-23v17m27-14v17m12-10v16"
            stroke="currentColor"
          />
          <path
            d="M12 30V15l9-5 12 6v9M15 16l12 6M88 15V4l17 9v16"
            stroke="currentColor"
            opacity=".5"
          />
        </>
      )}
    </svg>
  );
}
export function MissionMenu({
  state,
  onAction,
  onMap,
  onOnline,
  profileName,
}: {
  state: ShellState;
  onAction: (action: MenuAction) => void;
  onMap: (id: MapId) => void;
  onOnline?: (panel: "profile" | "play") => void;
  profileName?: string;
}) {
  const map = MAPS.find((m) => m.id === state.mapId)!;
  const title = state.screen === "title";
  const chapter = getCampaignChapter(state.mapId)!;
  const campaign = state.campaign;
  const nextChapter = chapter.next ? getCampaignChapter(chapter.next) : null;
  const missionStrip = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const strip = missionStrip.current;
    if (!strip) return;
    const revealSelected = () => {
      const selected = strip.querySelector<HTMLElement>(
        '[aria-pressed="true"]',
      );
      if (selected && strip.scrollWidth > strip.clientWidth) {
        strip.scrollLeft =
          selected.offsetLeft - (strip.clientWidth - selected.clientWidth) / 2;
      }
    };
    revealSelected();
    const resize = new ResizeObserver(revealSelected);
    resize.observe(strip);
    return () => resize.disconnect();
  }, [state.mapId, title]);
  const paused = state.screen === "paused";
  const dead = state.screen === "dead";
  return (
    <div
      className={`menu-shell command-lobby ${title ? "" : "menu-paused"} ${dead ? "mission-failed" : ""}`}
    >
      <header className="menu-header">
        <div className="lobby-brand">
          <span className="brand-mark">
            S<span>/</span>
          </span>
          <div>
            <b>SALTLINE</b>
            <span>BIỆT ĐỘI TÁC CHIẾN</span>
          </div>
        </div>
        <div className="lobby-location">
          <i className="status-dot" />
          {map.tag} / {map.theme === "polar" ? "VÒNG BẮC CỰC" : "VÙNG BIỂN BẮC"}
        </div>
        <span className="lobby-edition">CHIẾN DỊCH & ĐẤU ĐỘI</span>
      </header>
      <main className="menu-body">
        <section className="menu-copy">
          <div className="eyebrow">
            {title
              ? CAMPAIGN_TITLE
              : paused
                ? "NHIỆM VỤ TẠM DỪNG"
                : dead
                  ? "MẤT TÍN HIỆU ĐẶC NHIỆM"
                  : "BÁO CÁO NHIỆM VỤ"}
          </div>
          <h1>
            {title ? (
              <>
                CHỌN <br />
                CHIẾN TUYẾN
              </>
            ) : paused ? (
              "TẠM DỪNG"
            ) : dead ? (
              <>
                BẠN ĐÃ
                <br />
                BỊ HẠ
              </>
            ) : (
              <>
                HOÀN
                <br />
                THÀNH
              </>
            )}
          </h1>
          {title ? (
            <nav className="lobby-navigation" aria-label="Chế độ chơi">
              <div className="lobby-mode current">
                <span className="mode-index">01</span>
                <div>
                  <b>CHIẾN DỊCH</b>
                  <small>3 chương · Chốt lưu tự động</small>
                </div>
                <i aria-hidden="true" />
              </div>
              {onOnline && (
                <>
                  <button
                    className="lobby-mode"
                    aria-label="Ghép trận / 5v5"
                    onClick={() => onOnline("play")}
                  >
                    <span className="mode-index">02</span>
                    <div>
                      <b>ĐẤU ĐỘI 5V5</b>
                      <small>Ghép trận · 10 người chơi</small>
                    </div>
                    <span className="mode-badge">5 : 5</span>
                  </button>
                  <button
                    className="lobby-mode"
                    aria-label="HỒ SƠ NGƯỜI CHƠI"
                    onClick={() => onOnline("profile")}
                  >
                    <span className="mode-index">03</span>
                    <div>
                      <b>HỒ SƠ ĐẶC NHIỆM</b>
                      <small>{profileName || "Tạo hồ sơ người chơi"}</small>
                    </div>
                  </button>
                </>
              )}
            </nav>
          ) : (
            <>
              <h2>
                {paused
                  ? map.name
                  : dead
                    ? "Hãy thử một hướng tiếp cận khác."
                    : state.debrief?.rating || "Hoàn thành nhiệm vụ"}
              </h2>
              <p className="menu-description">
                {paused
                  ? "Tiếp tục khi bạn sẵn sàng."
                  : dead
                    ? `Đã ngắt ${state.dead?.relays || 0} / ${state.dead?.total || 3} trạm · Thời gian ${formatTime(state.dead?.time || 0)}`
                    : `${formatTime(state.debrief?.time || 0)} · ${state.debrief?.kills || 0} kẻ địch bị hạ · ${state.debrief?.accuracy == null ? "—" : Math.round(state.debrief.accuracy * 100) + "%"} chính xác`}
              </p>
              {campaign && (
                <p className="campaign-stage-summary">
                  CHƯƠNG {chapter.chapter} · {chapter.title}
                  <br />
                  CHẶNG {campaign.stageIndex + 1}/{campaign.totalStages} ·{" "}
                  {campaign.stageTitle}
                </p>
              )}
              {!paused && !dead && state.debrief?.ending && (
                <p className="campaign-ending">{state.debrief.ending}</p>
              )}
              <div className="menu-actions">
                {dead && campaign?.checkpointAvailable && (
                  <ActionButton primary onClick={() => onAction("checkpoint")}>
                    Tiếp tục từ chốt lưu
                  </ActionButton>
                )}
                {!paused && !dead && nextChapter && (
                  <ActionButton
                    primary
                    onClick={() => onMap(nextChapter.id as MapId)}
                  >
                    Sang chương {nextChapter.chapter} · {nextChapter.title}
                  </ActionButton>
                )}
                <ActionButton
                  primary={
                    paused ||
                    (dead && !campaign?.checkpointAvailable) ||
                    (!dead && !nextChapter)
                  }
                  onClick={() =>
                    onAction(paused ? "resume" : dead ? "retry" : "redeploy")
                  }
                >
                  {paused
                    ? "Tiếp tục nhiệm vụ"
                    : dead
                      ? "Thử lại nhiệm vụ"
                      : "Chơi lại"}
                </ActionButton>
                <button
                  className="small-button"
                  onClick={() => onAction("missions")}
                >
                  Chọn nhiệm vụ khác
                </button>
              </div>
            </>
          )}
          <div className="lobby-tools">
            <button onClick={() => onAction("settings")}>
              <span aria-hidden="true">⚙</span> Cài đặt
            </button>
            <button onClick={() => onAction("controls")}>
              <span aria-hidden="true">⌨</span> Điều khiển
            </button>
            {!title && (
              <button onClick={() => onAction("briefing")}>
                Nhật ký nhiệm vụ
              </button>
            )}
          </div>
        </section>
        {title && (
          <section className="mission-brief" aria-label="Thông tin nhiệm vụ">
            <div className="brief-heading">
              <span>NHIỆM VỤ ĐƯỢC CHỌN</span>
              <b>{map.tag}</b>
            </div>
            <p className="campaign-chapter">
              CHƯƠNG 0{chapter.chapter} / {chapter.title}
            </p>
            <h2>{map.name}</h2>
            <p className="menu-description">{map.description}</p>
            <div className="brief-objective">
              <span aria-hidden="true">◇</span>
              <div>
                <b>{CAMPAIGN_TITLE}</b>
                <small>Trinh sát · thu hồi · phá hoại · phòng thủ.</small>
              </div>
            </div>
            <div className="brief-stats">
              <span>
                <b>{String(chapter.stages.length).padStart(2, "0")}</b> CHẶNG
                NHIỆM VỤ
              </span>
              <span>
                <b>01</b> HỒ SƠ PHỤ
              </span>
              <span>
                <b>03</b> CHƯƠNG
              </span>
            </div>
            <button
              className="campaign-plan-button"
              onClick={() => onAction("briefing")}
            >
              Xem cốt truyện và kế hoạch nhiệm vụ
            </button>
            {campaign?.checkpointAvailable && (
              <ActionButton primary onClick={() => onAction("checkpoint")}>
                Chơi tiếp chốt lưu
              </ActionButton>
            )}
            <ActionButton
              primary={!campaign?.checkpointAvailable}
              onClick={() => onAction("deploy")}
            >
              {campaign?.checkpointAvailable
                ? `Chơi lại từ đầu ${map.tag}`
                : `Vào nhiệm vụ ${map.tag}`}
            </ActionButton>
          </section>
        )}
      </main>
      {title && (
        <aside className="mission-selector" aria-label="Chọn nhiệm vụ">
          <div className="mission-strip-heading">
            <span>KHU VỰC TRIỂN KHAI</span>
            <span>03 NHIỆM VỤ</span>
          </div>
          <div className="mission-grid" ref={missionStrip}>
            {MAPS.map((mission, index) => (
              <button
                key={mission.id}
                className={`mission-card ${state.mapId === mission.id ? "selected" : ""}`}
                aria-pressed={state.mapId === mission.id}
                onClick={() => onMap(mission.id as MapId)}
              >
                <MissionGlyph polar={mission.theme === "polar"} />
                <span className="mission-number">0{index + 1}</span>
                <span className="mission-card-copy">
                  <strong>{mission.name}</strong>
                  <small>{mission.subtitle}</small>
                </span>
                <span className="mission-tag">{mission.tag}</span>
                <span className="mission-selection" aria-hidden="true">
                  {campaign?.completedMaps.includes(mission.id)
                    ? "ĐÃ HOÀN THÀNH"
                    : `CHƯƠNG 0${index + 1} · ${state.mapId === mission.id ? "ĐANG CHỌN" : "SẴN SÀNG"}`}
                </span>
              </button>
            ))}
          </div>
        </aside>
      )}
      <footer className="menu-footer">
        <span>
          <i className="status-dot" />{" "}
          {title
            ? "SẴN SÀNG TRIỂN KHAI"
            : paused
              ? "CHƠI ĐƠN · TẠM DỪNG"
              : dead
                ? "KẾT THÚC NHIỆM VỤ"
                : "NHIỆM VỤ HOÀN TẤT"}
        </span>
        <span>
          {title
            ? "CHỌN KHU VỰC · CHUẨN BỊ XUẤT KÍCH"
            : paused
              ? "TIẾP TỤC ĐỂ QUAY LẠI CHIẾN TUYẾN"
              : "CHƠI LẠI HOẶC CHỌN NHIỆM VỤ KHÁC"}
        </span>
      </footer>
    </div>
  );
}
