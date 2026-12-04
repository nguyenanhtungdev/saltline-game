import { Modal } from "../components/Modal";
import {
  CAMPAIGN_TITLE,
  getCampaignChapter,
} from "../../game/missions/campaignCatalog.js";
import type {
  CampaignView,
  MapId,
  MissionStage,
} from "../../game/core/contracts";
const kinds: Record<string, string> = {
  reach: "TRINH SÁT",
  interact: "THU HỒI / THAO TÁC",
  relays: "PHÁ MẠNG LIÊN LẠC",
  upload: "TRUYỀN DỮ LIỆU",
  defend: "PHÒNG THỦ",
  extract: "RÚT QUÂN",
};
export function MissionJournal({
  mapId,
  campaign,
  onClose,
}: {
  mapId: MapId;
  campaign: CampaignView | null;
  onClose: () => void;
}) {
  const chapter = getCampaignChapter(mapId);
  if (!chapter) return null;
  return (
    <Modal
      title="Nhật ký nhiệm vụ"
      onClose={onClose}
      className="mission-journal"
    >
      <div className="journal-intro">
        <span className="online-eyebrow">
          {CAMPAIGN_TITLE} / CHƯƠNG 0{chapter.chapter}
        </span>
        <h3>{chapter.title}</h3>
        <p>{chapter.brief}</p>
      </div>
      <ol className="journal-stages" aria-label="Các chặng nhiệm vụ">
        {chapter.stages.map((stage: MissionStage, index: number) => {
          const done =
              !!campaign?.completed || index < (campaign?.stageIndex || 0),
            active =
              !campaign?.completed && index === (campaign?.stageIndex || 0);
          return (
            <li
              key={stage.id}
              className={done ? "done" : active ? "current" : ""}
              aria-current={active ? "step" : undefined}
            >
              <span className="journal-step-number">
                {done ? "✓" : String(index + 1).padStart(2, "0")}
              </span>
              <div>
                <small>
                  {kinds[stage.kind]} {active ? "· HIỆN TẠI" : ""}
                </small>
                <h4>{stage.title}</h4>
                <p>{stage.hint}</p>
              </div>
            </li>
          );
        })}
      </ol>
      <section className="journal-intel">
        <small>
          HỒ SƠ PHỤ · {campaign?.intelFound ? "ĐÃ THU THẬP" : "CHƯA TÌM THẤY"}
        </small>
        <h4>{chapter.intel.title}</h4>
        <p>
          {campaign?.intelFound
            ? chapter.intel.text
            : "Tìm hộp hồ sơ có dấu HS gần khu nhiệm vụ. Thu thập để biết thêm câu chuyện, nhận máu và đạn dự trữ; không bắt buộc để qua màn."}
        </p>
      </section>
      {campaign?.checkpointAvailable && (
        <p className="journal-save">
          CHỐT LƯU: {campaign.checkpointStage}. Sau khi bị hạ, chọn Tiếp tục từ
          chốt lưu để chơi lại chặng này.
        </p>
      )}
      {!campaign?.saveAvailable && (
        <p className="journal-save">
          Trình duyệt không cho lưu dữ liệu. Tiến trình chỉ giữ được trong phiên
          đang mở.
        </p>
      )}
      {campaign?.completed && (
        <p className="journal-ending">{chapter.ending}</p>
      )}
    </Modal>
  );
}
