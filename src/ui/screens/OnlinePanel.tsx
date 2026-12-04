import { useCallback, useEffect, useState } from "react";
import { Modal } from "../components/Modal";
import { useGameStore } from "../hooks/useGameStore";
const AVATARS: Record<string, { label: string }> = {
  compass: { label: "La bàn" },
  wolf: { label: "Sói" },
  falcon: { label: "Chim ưng" },
  anchor: { label: "Mỏ neo" },
  mountain: { label: "Núi" },
  lightning: { label: "Sấm sét" },
};
export function Avatar({
  avatar = "compass",
  small = false,
}: {
  avatar?: string;
  small?: boolean;
}) {
  return (
    <span
      aria-hidden="true"
      className={`operator-avatar ${small ? "small" : ""}`}
    >
      <svg
        className="operator-insignia"
        viewBox="0 0 32 32"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        {avatar === "wolf" ? (
          <>
            <path d="m5 4 8 5h6l8-5-2 17-9 8-9-8Z" />
            <path d="m7 13 6 4-3 2m15-6-6 4 3 2m-9 2 3 4 3-4Z" />
          </>
        ) : avatar === "falcon" ? (
          <>
            <path d="m16 12 4-6 2 7 8-5-5 13-9 7-9-7L2 8l10 6Z" />
            <path d="m16 15-2 11M6 14l7 5m13-5-7 6M20 9h5l-4 5" />
          </>
        ) : avatar === "anchor" ? (
          <>
            <circle cx="16" cy="7" r="3" />
            <path d="M16 10v17M9 14h14M4 18c0 7 12 10 12 10s12-3 12-10M4 18l-1 5m1-5 5 1m19-1 1 5m-1-5-5 1" />
          </>
        ) : avatar === "mountain" ? (
          <>
            <path d="m3 26 11-21 8 15 4-7 5 13ZM10 13l4 4 4-4M22 20l3 6" />
          </>
        ) : avatar === "lightning" ? (
          <path d="m19 3-12 16h8l-2 10 13-17h-9Z" />
        ) : (
          <>
            <path d="m16 3 12 13-12 13L4 16Z" />
            <path d="m16 7 4 9-4 9-4-9Z" />
            <path d="M2 16h5m18 0h5M16 1v5m0 20v5" />
          </>
        )}
      </svg>
    </span>
  );
}
export function OnlinePanel({ client }: { client: any }) {
  const state: any = useGameStore(client.store),
    p = state.profile;
  const [name, setName] = useState(""),
    [avatar, setAvatar] = useState("compass"),
    [saving, setSaving] = useState(false),
    [saved, setSaved] = useState(false);
  useEffect(() => {
    if (p) {
      setName(p.name);
      setAvatar(p.avatar);
    }
  }, [p?.id, p?.name, p?.avatar]);
  const close = useCallback(
    () => client.store.patch({ panel: null }),
    [client],
  );
  const busy = state.status === "connecting",
    queued = state.status === "queued";
  if (!state.panel) return null;
  const profile = state.panel === "profile";
  async function save(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    const ok = await client.saveProfile({ name, avatar });
    setSaving(false);
    setSaved(ok);
  }
  return (
    <Modal
      title={profile ? "Hồ sơ người chơi" : "Ghép trận 5v5"}
      onClose={close}
      className="online-panel"
    >
      <nav className="online-tabs" aria-label="Chơi trực tuyến">
        <button
          aria-pressed={profile}
          onClick={() => client.store.patch({ panel: "profile" })}
        >
          Hồ sơ
        </button>
        <button
          aria-pressed={!profile}
          onClick={() => client.store.patch({ panel: "play" })}
        >
          Chơi trực tuyến
        </button>
        <span
          className={`connection-status ${["idle", "queued"].includes(state.status) ? "connected" : ""}`}
        >
          {busy
            ? "Đang kết nối…"
            : ["idle", "queued"].includes(state.status)
              ? "Đã kết nối"
              : "Chưa kết nối"}
        </span>
      </nav>
      {state.error && (
        <div className="online-error" role="alert">
          {state.error}
          <button
            className="text-button"
            onClick={() => void client.open(state.panel)}
          >
            Thử lại
          </button>
        </div>
      )}
      {!p ? (
        <div className="online-empty">
          {busy ? "Đang mở hồ sơ của bạn…" : "Kết nối máy chủ để mở hồ sơ."}
        </div>
      ) : profile ? (
        <div className="profile-layout">
          <section className="profile-card">
            <Avatar avatar={p.avatar} />
            <span className="online-eyebrow">ĐẶC NHIỆM</span>
            <h3>{p.name}</h3>
            <span className="operator-id">
              MÃ / {p.id.slice(0, 8).toUpperCase()}
            </span>
            <div className="level-progress">
              <span>
                CẤP {p.level}
                <b>{p.xp % 500} / 500 KN</b>
              </span>
              <progress
                max={500}
                value={p.xp % 500}
                aria-label="Tiến độ cấp độ"
              />
            </div>
            <p>
              Hồ sơ khách gắn với trình duyệt này. Hoàn thành trận đấu để nhận
              kinh nghiệm (KN) và tăng cấp.
            </p>
          </section>
          <section>
            <div className="profile-stats">
              {[
                ["Số trận", p.matches],
                ["Chiến thắng", p.wins],
                ["Hạ gục", p.kills],
                [
                  "Hạ / chết",
                  p.deaths
                    ? (p.kills / p.deaths).toFixed(2)
                    : p.kills.toFixed(2),
                ],
              ].map(([label, value]) => (
                <div key={label}>
                  <b>{value}</b>
                  <span>{label}</span>
                </div>
              ))}
            </div>
            <form onSubmit={save} className="profile-form">
              <label htmlFor="operator-name">Tên hiển thị</label>
              <input
                id="operator-name"
                value={name}
                maxLength={20}
                minLength={2}
                required
                autoComplete="off"
                disabled={queued}
                onChange={(e) => {
                  setName(e.target.value);
                  setSaved(false);
                }}
              />
              <span className="field-hint">
                2–20 ký tự. Tên sẽ hiển thị với những người trong trận.
              </span>
              <fieldset disabled={queued}>
                <legend>Biểu tượng</legend>
                <div className="avatar-options">
                  {Object.entries(AVATARS).map(([id, item]) => (
                    <button
                      type="button"
                      key={id}
                      aria-label={item.label}
                      aria-pressed={avatar === id}
                      onClick={() => {
                        setAvatar(id);
                        setSaved(false);
                      }}
                    >
                      <Avatar avatar={id} small />
                    </button>
                  ))}
                </div>
              </fieldset>
              <button
                className="action-button action-primary"
                disabled={saving || queued || busy}
                type="submit"
              >
                {saving ? "Đang lưu…" : saved ? "Đã lưu hồ sơ" : "Lưu hồ sơ"}
              </button>
              {queued && (
                <p className="field-hint">Hủy tìm trận để sửa hồ sơ.</p>
              )}
            </form>
            <div className="match-history">
              <h4>TRẬN GẦN ĐÂY</h4>
              {p.history.length ? (
                p.history.map((m: any) => (
                  <div key={m.id}>
                    <b className={m.won ? "result-win" : ""}>
                      {m.reason === "forfeit" && !m.won
                        ? "THUA"
                        : m.winner === null
                          ? "HÒA"
                          : m.won
                            ? "THẮNG"
                            : "THUA"}
                    </b>
                    <span>
                      {m.blue} : {m.orange}
                    </span>
                    <span>
                      {m.kills} hạ / {m.deaths} chết
                    </span>
                    <span>+{m.xp} KN</span>
                  </div>
                ))
              ) : (
                <p>
                  Chưa có trận nào. Hoàn thành một trận 5v5 để ghi nhận kết quả.
                </p>
              )}
            </div>
          </section>
        </div>
      ) : (
        <div className="matchmaking-layout">
          <section className="queue-feature">
            <span className="online-eyebrow">CẢNG GIÓ NGANG</span>
            <h3>
              HAI ĐỘI.
              <br />
              MỘT CHIẾN TUYẾN.
            </h3>
            <p>Đấu đội · 5 đấu 5</p>
            <div className="match-rules">
              <span>
                <b>10</b>NGƯỜI CHƠI
              </span>
              <span>
                <b>40</b>ĐIỂM ĐỂ THẮNG
              </span>
              <span>
                <b>06:00</b>THỜI GIAN / TRẬN
              </span>
            </div>
            <p className="queue-detail">
              Hai đội Xanh và Cam, hồi sinh sau 5 giây. Đủ 10 người thật và tất
              cả tải xong bản đồ mới bắt đầu trận.
            </p>
            <div className="queue-operator">
              <Avatar avatar={p.avatar} small />
              <div>
                <b>{p.name}</b>
                <span>
                  Cấp {p.level} · {p.xp} KN
                </span>
              </div>
            </div>
          </section>
          <section className={`queue-card ${queued ? "searching" : ""}`}>
            <span className="online-eyebrow">
              {queued ? "ĐANG TÌM ĐỒNG ĐỘI" : "SẴN SÀNG VÀO TRẬN"}
            </span>
            <div className="queue-count">
              <b>{queued ? state.queueCount : "—"}</b>
              <span>/ 10</span>
            </div>
            <div
              className="queue-slots"
              aria-label={`${queued ? state.queueCount : 0} trên 10 người trong hàng chờ`}
            >
              {Array.from({ length: 10 }, (_, i) => (
                <i
                  key={i}
                  className={queued && i < state.queueCount ? "filled" : ""}
                >
                  {queued && i < state.queueCount ? "●" : "+"}
                </i>
              ))}
            </div>
            <p aria-live="polite">
              {queued
                ? "Đang chờ những người chơi khác tham gia. Bạn có thể hủy tìm trận bất kỳ lúc nào."
                : "Chọn tìm trận để tham gia hàng chờ chung."}
            </p>
            <button
              className={`action-button ${queued ? "" : "action-primary"}`}
              disabled={busy || saving}
              onClick={() =>
                queued ? client.cancelQueue() : void client.joinQueue()
              }
            >
              {queued
                ? "Hủy tìm trận"
                : busy
                  ? "Đang kết nối…"
                  : "Tìm trận 5v5"}
            </button>
            <span className="field-hint">
              Mỗi người cần một hồ sơ riêng. Trận đấu chỉ bắt đầu khi đủ 10
              người chơi.
            </span>
          </section>
        </div>
      )}
    </Modal>
  );
}
