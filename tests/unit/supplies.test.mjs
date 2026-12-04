import test from "node:test";
import assert from "node:assert/strict";
import {
  createSupplyStock,
  refillReserves,
} from "../../src/game/supplies/supplyRules.js";

test("resupply fills missing reserves across weapons, preserves magazines and bonus ammunition", () => {
  const actors = [
    { reserve: 3, ammo: 2, definition: { reserve: 150 } },
    { reserve: 207, ammo: 17, definition: { reserve: 200 } },
    { reserve: 0, ammo: 0, definition: { reserve: 48 } },
  ].map((a) => ({
    ...a,
    addAmmo(n) {
      this.reserve += n;
    },
  }));
  assert.equal(refillReserves(actors), 195);
  assert.deepEqual(
    actors.map((a) => [a.ammo, a.reserve]),
    [
      [2, 150],
      [17, 207],
      [0, 48],
    ],
  );
  assert.equal(refillReserves(actors), 0);
});
test("a supply cache consumes stock only when ammo is actually taken and renews after 60 gameplay seconds", () => {
  const stock = createSupplyStock();
  let calls = 0;
  assert.equal(
    stock.claim(() => 0),
    0,
  );
  assert.equal(stock.remaining, 0);
  assert.equal(
    stock.claim(() => {
      calls++;
      return 15;
    }),
    15,
  );
  stock.tick(-5);
  assert.equal(stock.remaining, 60);
  assert.equal(
    stock.claim(() => {
      calls++;
      return 15;
    }),
    0,
  );
  assert.equal(calls, 1);
  stock.tick(59);
  assert.equal(stock.remaining, 1);
  stock.tick(1);
  assert.equal(
    stock.claim(() => 5),
    5,
  );
  stock.reset();
  assert.equal(stock.remaining, 0);
});
