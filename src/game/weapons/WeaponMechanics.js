/** Simulation state shared by new firearms; frame time is supplied by the session. */
import { reloadNeedsCharge } from "./animation/reloadMotion.js";
export class WeaponMechanics {
  constructor(definition) {
    this.definition = definition;
    this.reset();
  }
  reset() {
    this.ammo = this.definition.magSize;
    this.reserve = this.definition.reserve;
    this.cooldown = 0;
    this.reload = null;
    this.triggerHeld = false;
    this.shots = 0;
  }
  holster() {
    this.reload = null;
    this.triggerHeld = true;
  }
  requestReload() {
    if (
      this.reload ||
      this.ammo >= this.definition.magSize ||
      this.reserve <= 0
    )
      return false;
    const count = Math.min(this.definition.magSize - this.ammo, this.reserve);
    this.reload = {
      elapsed: 0,
      inserted: false,
      initialAmmo: this.ammo,
      count,
      loaded: 0,
      removed: false,
      charged: false,
      duration:
        this.definition.reloadStyle === "tube"
          ? this.definition.reloadOpen +
            count * this.definition.shellTime +
            this.definition.reloadClose
          : this.definition.reload,
    };
    return true;
  }
  get reloadProgress() {
    return this.reload
      ? Math.min(1, this.reload.elapsed / this.reload.duration)
      : 0;
  }
  step(dt, { fire = false, reload = false, blocked = false } = {}) {
    const events = [];
    this.cooldown -= dt;
    const edge = fire && !this.triggerHeld;
    this.triggerHeld = fire;
    if (blocked) {
      this.cooldown = Math.max(0, this.cooldown);
      return events;
    }
    if (reload && this.requestReload()) events.push("reload-start");
    if (this.reload) {
      this.cooldown = Math.max(0, this.cooldown);
      this.reload.elapsed += dt;
      if (
        this.definition.reloadStyle !== "tube" &&
        !this.reload.removed &&
        this.reloadProgress >= 0.28
      ) {
        this.reload.removed = true;
        events.push("reload-remove");
      }
      // Transfer ammunition exactly once when the replacement magazine seats.
      if (this.definition.reloadStyle === "tube") {
        while (
          this.reload.loaded < this.reload.count &&
          this.reload.elapsed + 1e-8 >=
            this.definition.reloadOpen +
              (this.reload.loaded + 1) * this.definition.shellTime
        ) {
          this.ammo++;
          this.reserve--;
          this.reload.loaded++;
          events.push("reload-insert");
        }
      } else if (!this.reload.inserted && this.reloadProgress >= 0.72) {
        const count = Math.min(
          this.definition.magSize - this.ammo,
          this.reserve,
        );
        this.ammo += count;
        this.reserve -= count;
        this.reload.inserted = true;
        events.push("reload-insert");
      }
      const chargeTime =
        this.definition.reloadStyle === "tube"
          ? this.definition.reloadOpen +
            this.reload.count * this.definition.shellTime +
            this.definition.reloadClose * 0.76
          : this.reload.duration * 0.88;
      if (
        !this.reload.charged &&
        reloadNeedsCharge(this.definition, this.reload.initialAmmo) &&
        this.reload.elapsed >= chargeTime
      ) {
        this.reload.charged = true;
        events.push("reload-bolt");
      }
      if (this.reloadProgress >= 1) {
        this.reload = null;
        events.push("reload-done");
      }
      return events;
    }
    if (
      fire &&
      (this.definition.mode === "auto" || edge) &&
      this.cooldown <= 1e-8
    ) {
      if (this.ammo > 0) {
        let emitted = 0;
        // Carry fractional cooldown through frames; cap catch-up after a stall.
        do {
          this.ammo--;
          this.shots++;
          emitted++;
          this.cooldown += 60 / this.definition.rpm;
          events.push("fire");
        } while (
          this.definition.mode === "auto" &&
          this.cooldown <= 1e-8 &&
          this.ammo > 0 &&
          emitted < 3
        );
        this.cooldown = Math.max(this.cooldown, -60 / this.definition.rpm);
      } else if (edge) {
        events.push("dry");
      } else if (
        this.definition.mode === "auto" &&
        this.reserve > 0 &&
        this.requestReload()
      )
        events.push("reload-start");
    }
    if (!fire || this.definition.mode !== "auto")
      this.cooldown = Math.max(0, this.cooldown);
    return events;
  }
}
