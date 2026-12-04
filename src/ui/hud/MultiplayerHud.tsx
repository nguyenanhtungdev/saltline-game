import { useEffect, useState } from "react";
import { useGameStore } from "../hooks/useGameStore";
import { Avatar } from "../screens/OnlinePanel";
const time = (seconds: number) =>
  `${Math.floor(Math.max(0, seconds) / 60)
    .toString()
    .padStart(2, "0")}:${Math.floor(Math.max(0, seconds) % 60)
    .toString()
    .padStart(2, "0")}`;
export function MultiplayerHud({
  client,
  onResume,
}: {
  client: any;
  onResume: () => void;
}) {
  const s: any = useGameStore(client.store),
    [now, setNow] = useState(Date.now()),
    [board, setBoard] = useState(false);
  useEffect(() => {
    const t = setInterval(() => setNow(client.now), 200);
    return () => clearInterval(t);
  }, [client]);
  useEffect(() => {
    if (!s.match) return;
    const down = (e: KeyboardEvent) => {
        if (e.code === "Tab") {
          e.preventDefault();
          setBoard(true);
        }
      },
      up = (e: KeyboardEvent) => {
        if (e.code === "Tab") {
          e.preventDefault();
          setBoard(false);
        }
      };
    const blur = () => setBoard(false);
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", blur);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", blur);
    };
  }, [!!s.match]);
  const match = s.match,
    me = match?.players.find((p: any) => p.id === s.self?.id);
  if (!match || !me) return null;
  const finished = match.phase === "finished",
    loading = match.phase === "loading",
    countdown = match.phase === "countdown",
    disconnected = s.status === "error",
    waiting = loading || countdown;
  const blue = match.players.filter((p: any) => p.team === "blue"),
    orange = match.players.filter((p: any) => p.team === "orange");
  function team(players: any[], name: string, key: string) {
    return (
      <section className={`score-team ${key}`}>
        <h3>
          {name}
          <b>{match.score[key]}</b>
        </h3>
        <div className="score-columns">
          <span>NGƯỜI CHƠI</span>
          <span>HẠ</span>
          <span>CHẾT</span>
          <span>TRẠNG THÁI</span>
        </div>
        {players.map((p) => (
          <div
            key={p.id}
            className={`score-player ${p.id === me.id ? "is-you" : ""}`}
          >
            <span>
              <Avatar avatar={p.avatar} small />
              <b>
                {p.name}
                {p.id === me.id ? " · BẠN" : ""}
              </b>
            </span>
            <span>{p.kills}</span>
            <span>{p.deaths}</span>
            <small>
              {p.left
                ? "Đã rời"
                : !p.connected
                  ? "Mất kết nối"
                  : loading
                    ? p.ready
                      ? "Sẵn sàng"
                      : "Đang tải…"
                    : !p.alive
                      ? "Hồi sinh…"
                      : "Trong trận"}
            </small>
          </div>
        ))}
      </section>
    );
  }
  return (
    <div className="multiplayer-ui">
      <div className="team-score-strip" aria-label="Tỉ số hai đội">
        <div className="blue">
          XANH <b>{match.score.blue}</b>
        </div>
        <span>
          {loading
            ? "ĐANG TẢI"
            : countdown
              ? Math.max(0, Math.ceil((match.startsAt - now) / 1000))
              : finished
                ? "KẾT THÚC"
                : time((match.endsAt - now) / 1000)}
          <small>5v5 · {match.rules.scoreLimit} ĐIỂM</small>
        </span>
        <div className="orange">
          <b>{match.score.orange}</b> CAM
        </div>
      </div>
      <div className={`online-identity ${me.team}`}>
        <Avatar avatar={me.avatar} small />
        <span>
          {me.name}
          <small>ĐỘI {me.team === "blue" ? "XANH" : "CAM"}</small>
        </span>
      </div>
      <div className="online-match-actions">
        <button onClick={() => setBoard(!board)}>
          Bảng điểm <kbd>Tab</kbd>
        </button>
        <button onClick={() => client.store.patch({ paused: true })}>
          Trình đơn
        </button>
      </div>
      {!me.alive && !finished && (
        <div className="respawn-card" role="status">
          <small>BẠN ĐÃ BỊ HẠ</small>
          <strong>
            HỒI SINH SAU {Math.max(0, Math.ceil((me.respawnAt - now) / 1000))}{" "}
            GIÂY
          </strong>
          <span>Trận đấu vẫn đang tiếp tục.</span>
        </div>
      )}
      {me.protectedUntil > now && match.phase === "playing" && me.alive && (
        <div className="spawn-protection">
          Bảo vệ hồi sinh · {Math.ceil((me.protectedUntil - now) / 1000)} giây
        </div>
      )}
      {(waiting || finished || board || s.paused || disconnected) && (
        <div className="match-scrim">
          <div
            className="match-board"
            role="dialog"
            aria-label={
              finished
                ? "Kết quả trận đấu"
                : waiting
                  ? "Phòng trận 5v5"
                  : "Bảng điểm"
            }
          >
            <header>
              <span className="online-eyebrow">
                CẢNG GIÓ NGANG / {match.id.slice(0, 8).toUpperCase()}
              </span>
              <h2>
                {finished
                  ? match.winner === null
                    ? "HÒA"
                    : match.winner === me.team
                      ? "CHIẾN THẮNG"
                      : "THẤT BẠI"
                  : disconnected
                    ? "MẤT KẾT NỐI"
                    : loading
                      ? "ĐANG TẬP HỢP ĐỘI HÌNH"
                      : countdown
                        ? `BẮT ĐẦU SAU ${Math.max(0, Math.ceil((match.startsAt - now) / 1000))}`
                        : s.paused
                          ? "TRÌNH ĐƠN TRẬN ĐẤU"
                          : "BẢNG ĐIỂM"}
              </h2>
              <p>
                {finished
                  ? "Kết quả và kinh nghiệm đã được lưu vào hồ sơ."
                  : disconnected
                    ? s.error
                    : loading
                      ? `${match.players.filter((p: any) => p.ready).length}/10 người đã tải xong bản đồ. Chờ tất cả sẵn sàng.`
                      : countdown
                        ? "Bạn thuộc đội " +
                          (me.team === "blue" ? "XANH" : "CAM") +
                          ". Nhấp vào màn hình khi trận bắt đầu để điều khiển."
                        : s.paused
                          ? "Trận trực tuyến vẫn tiếp tục khi mở trình đơn."
                          : "Đấu đội · 5 đấu 5"}
              </p>
            </header>
            <div className="score-teams">
              {team(blue, "ĐỘI XANH", "blue")}
              {team(orange, "ĐỘI CAM", "orange")}
            </div>
            <footer>
              {!waiting && !finished && !disconnected && (
                <button
                  className="action-button action-primary"
                  onClick={() => {
                    setBoard(false);
                    onResume();
                  }}
                >
                  Tiếp tục trận
                </button>
              )}
              {disconnected && (
                <button
                  className="action-button action-primary"
                  onClick={() => void client.connect().catch(() => {})}
                >
                  Kết nối lại
                </button>
              )}
              <button className="small-button" onClick={() => client.leave()}>
                {finished ? "Về sảnh" : "Rời trận"}
              </button>
            </footer>
          </div>
        </div>
      )}
    </div>
  );
}
