export const SUPPLY_COOLDOWN = 60;
export const SUPPLY_HOLD_SECONDS = 0.65;

/** Only missing reserve ammunition is supplied; magazines and bonus ammo survive. */
export function refillReserves(actors) {
  let added = 0;
  for (const actor of actors) {
    const amount = Math.max(0, actor.definition.reserve - actor.reserve);
    actor.addAmmo(amount);
    added += amount;
  }
  return added;
}

export function createSupplyStock() {
  let remaining = 0;
  return {
    get remaining() {
      return remaining;
    },
    tick(dt) {
      remaining = Math.max(0, remaining - Math.max(0, dt));
    },
    claim(refill) {
      if (remaining > 1e-8) return 0;
      const added = refill();
      if (added > 0) remaining = SUPPLY_COOLDOWN;
      return added;
    },
    reset() {
      remaining = 0;
    },
  };
}
