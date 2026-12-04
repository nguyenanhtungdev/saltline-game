import { WeaponIcon } from "./WeaponIcon";
import type { WeaponSlotView } from "../../game/core/contracts";
export function WeaponBelt({
  slots,
  selected,
  switching,
  onSelect,
}: {
  slots: WeaponSlotView[];
  selected: string;
  switching: boolean;
  onSelect: (id: string) => void;
}) {
  return (
    <nav
      className={`weapon-belt ${switching ? "is-switching" : ""}`}
      aria-label="Kho súng"
    >
      {slots.map((slot) => (
        <button
          key={slot.id}
          className={`weapon-slot ${slot.id === selected ? "selected" : ""}`}
          style={{ "--weapon-accent": slot.accent } as React.CSSProperties}
          aria-label={`Trang bị ${slot.shortName}, ô ${slot.slot}`}
          aria-pressed={slot.id === selected}
          onPointerDown={(event) => event.stopPropagation()}
          onClick={() => onSelect(slot.id)}
        >
          <span className="weapon-slot-key">{slot.slot}</span>
          <WeaponIcon kind={slot.kind} />
          <strong>{slot.shortName}</strong>
          <span className="weapon-slot-ammo">{slot.ammo}</span>
        </button>
      ))}
    </nav>
  );
}
