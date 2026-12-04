import { useId, useMemo } from "react";
import type { HudState } from "../../game/core/contracts";
export function EquipmentIcon({ kind }: { kind: string }) {
  return (
    <svg viewBox="0 0 48 40" fill="none" aria-hidden="true">
      {kind === "knife" ? (
        <>
          <path d="M30 4 23 24l-6-5L30 4Z" fill="currentColor" />
          <path
            d="m16 21 8 6M11 34l8-10"
            stroke="currentColor"
            strokeWidth="5"
            strokeLinecap="round"
          />
        </>
      ) : kind === "frag" ? (
        <>
          <ellipse
            cx="23"
            cy="25"
            rx="11"
            ry="12"
            fill="currentColor"
            opacity=".8"
          />
          <path
            d="m18 15 3-7h9l4 17M27 7l5-3 4 3-1 6-5 1"
            stroke="currentColor"
            strokeWidth="2"
          />
          <path
            d="M13 24h20M16 32h14M23 14v23"
            stroke="#14232b"
            strokeWidth="1.4"
          />
        </>
      ) : (
        <>
          <rect
            x="15"
            y="12"
            width="18"
            height="25"
            rx="4"
            fill="currentColor"
            opacity=".8"
          />
          <path
            d="M15 26h18M21 12V8h7l8 12M13 6c-6-4-7 2-5 5m3 7c-7-2-8 4-5 7"
            stroke="currentColor"
            strokeWidth="2"
          />
        </>
      )}
    </svg>
  );
}
export function TacticalKit({
  hud,
  onUtility,
  onMap,
}: {
  hud: HudState;
  onUtility: (kind: string) => void;
  onMap: () => void;
}) {
  const clip = useId(),
    map = hud.minimap,
    eq = hud.equipment;
  const unit = map ? map.viewport.size / 180 : 1;
  const obstacles = map?.obstacles;
  const scenery = useMemo(
    () =>
      obstacles?.map((b, i) => (
        <rect
          key={i}
          x={b.x}
          y={b.z}
          width={b.w}
          height={b.d}
          fill={b.metal ? "#496473" : "#57676b"}
          stroke="#a9c4cb"
          strokeOpacity=".25"
          strokeWidth={unit * 0.4}
        />
      )),
    [obstacles, unit],
  );
  if (!map) return null;
  const v = map.viewport;
  return (
    <div className={`tactical-kit ${map.expanded ? "expanded" : ""}`}>
      <section className="tactical-map" aria-label="Bản đồ chiến thuật">
        <button
          className="tactical-map-heading"
          onClick={onMap}
          title="M · Mở rộng / thu nhỏ bản đồ"
          aria-expanded={map.expanded}
        >
          <span>
            <i /> BẢN ĐỒ
          </span>
          <kbd>M</kbd>
        </button>
        <svg
          viewBox={`${v.x} ${v.z} ${v.size} ${v.size}`}
          role="img"
          aria-label={`${map.name}. Xanh lam: đồng đội, đỏ: địch trong tầm nhìn, vàng: mục tiêu, ô xanh lá: trạm tiếp tế.`}
        >
          <defs>
            <pattern
              id={`${clip}-grid`}
              width="10"
              height="10"
              patternUnits="userSpaceOnUse"
            >
              <path
                d="M10 0H0V10"
                fill="none"
                stroke="#a4c7d0"
                strokeWidth={unit * 0.45}
                opacity=".13"
              />
            </pattern>
          </defs>
          <rect x={v.x} y={v.z} width={v.size} height={v.size} fill="#0b1a23" />
          <rect
            x={map.bounds.minX}
            y={map.bounds.minZ}
            width={map.bounds.maxX - map.bounds.minX}
            height={map.bounds.maxZ - map.bounds.minZ}
            fill="#1a2b34"
            stroke="#8caaa9"
            strokeWidth={unit * 0.7}
          />
          <rect
            x={v.x}
            y={v.z}
            width={v.size}
            height={v.size}
            fill={`url(#${clip}-grid)`}
          />
          {scenery}
          {map.smokes.map((s) => (
            <circle
              key={s.id}
              cx={s.x}
              cy={s.z}
              r={s.radius}
              fill="#dce7e3"
              opacity=".35"
              stroke="#cbdcda"
              strokeWidth={unit}
            />
          ))}
          {map.objectives.map((o) => (
            <g key={o.id} transform={`translate(${o.x} ${o.z})`}>
              <path
                d={`M0 ${-4 * unit} ${4 * unit} 0 0 ${4 * unit} ${-4 * unit} 0Z`}
                fill="#eabe76"
              />
              <text
                x={6 * unit}
                y={3 * unit}
                fontSize={10 * unit}
                fill="#ffe1a3"
                fontFamily="monospace"
              >
                {o.short}
              </text>
            </g>
          ))}
          {map.supplies.map((s) => (
            <g
              key={s.id}
              transform={`translate(${s.x} ${s.z})`}
              aria-label={`Trạm tiếp tế ${s.ready ? "sẵn sàng" : "đang bổ sung đạn"}`}
            >
              <rect
                x={-4 * unit}
                y={-4 * unit}
                width={8 * unit}
                height={8 * unit}
                fill={s.ready ? "#99dfaf" : "#d6a96a"}
                stroke="#10252a"
                strokeWidth={unit}
              />
              <path
                d={`M${-2.5 * unit} 0H${2.5 * unit}M0 ${-2.5 * unit}V${2.5 * unit}`}
                stroke="#142b29"
                strokeWidth={1.2 * unit}
              />
            </g>
          ))}
          {map.contacts.map((c) => (
            <circle
              key={c.id}
              cx={c.x}
              cy={c.z}
              r={2.6 * unit}
              fill={c.friend ? "#84e2ef" : "#ff7462"}
              stroke="#0a151e"
              strokeWidth={unit}
            />
          ))}
          <g
            transform={`translate(${map.player[0]} ${map.player[1]}) rotate(${(-map.yaw * 180) / Math.PI})`}
          >
            <path
              d={`M0 0 ${-10 * unit} ${-18 * unit} Q0 ${-24 * unit} ${10 * unit} ${-18 * unit}Z`}
              fill="#cbece8"
              opacity=".12"
            />
            <path
              d={`M0 ${-5 * unit} ${4 * unit} ${4 * unit} 0 ${2 * unit} ${-4 * unit} ${4 * unit}Z`}
              fill="#f1f9dc"
              stroke="#14252a"
              strokeWidth={unit}
            />
          </g>
          <text
            x={v.x + v.size - 17 * unit}
            y={v.z + 14 * unit}
            textAnchor="middle"
            fontSize={12 * unit}
            fill="#d5e4dd"
            fontFamily="monospace"
          >
            BẮC
          </text>
        </svg>
        <div className="tactical-map-caption">
          <span>{map.name}</span>
          <span>{map.expanded ? "TOÀN BẢN ĐỒ" : "44 m"}</span>
        </div>
      </section>
      <div className="equipment-belt" aria-label="Trang bị chiến thuật">
        {(
          [
            ["knife", "F", "DAO GĂM"],
            ["frag", "G", "LỰU ĐẠN"],
            ["smoke", "H", "BOM KHÓI"],
          ] as const
        ).map(([kind, key, label]) => {
          const count = kind === "knife" ? "∞" : eq[kind],
            active = eq.action === kind;
          return (
            <button
              key={kind}
              className={`equipment-slot ${active ? "active" : ""}`}
              onClick={() => onUtility(kind)}
              disabled={
                !!eq.action || eq.cooldown > 0 || count === 0 || hud.health <= 0
              }
              title={`${key} · ${label}`}
              aria-label={`${label} (${key}), còn ${count}`}
            >
              <kbd>{key}</kbd>
              <EquipmentIcon kind={kind} />
              <b>{count}</b>
              <span>{label}</span>
              {active && (
                <progress
                  value={eq.progress}
                  max={1}
                  aria-label="Thao tác trang bị"
                />
              )}
            </button>
          );
        })}
      </div>
      {(eq.phase === "priming" || eq.phase === "holding") &&
        !eq.throwRequested &&
        hud.health > 0 && (
          <div className="equipment-ready" role="status">
            <strong>
              {eq.phase === "priming" ? "ĐANG RÚT CHỐT" : "SẴN SÀNG NÉM"}
            </strong>
            <span className="equipment-hint-desktop">
              Chuột trái để ném · R để cất
            </span>
            <span className="equipment-hint-mobile">Chạm Ném để quăng</span>
            <div>
              <button
                onClick={() => onUtility("throw")}
                aria-label="Ném bom đang cầm"
              >
                Ném
              </button>
              <button
                onClick={() => onUtility("cancel")}
                aria-label="Cất bom đang cầm"
              >
                Cất bom
              </button>
            </div>
          </div>
        )}
      {map.expanded && (
        <p className="tactical-legend">
          <i className="friend" /> Đồng đội <i className="foe" /> Địch trong tầm
          nhìn <i className="goal" /> Mục tiêu{" "}
          <span style={{ color: "#99dfaf" }}>▣ Tiếp tế</span>
        </p>
      )}
    </div>
  );
}
