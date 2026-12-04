import { PrefabRegistry } from "./PrefabRegistry.js";
import { createResearchModule } from "./ResearchModule.js";
import { createServiceHangar } from "./ServiceHangar.js";
import { createOutcrop } from "./Outcrop.js";
import { createInsulatedCase } from "./InsulatedCase.js";
import { createSnowcat } from "./Snowcat.js";
import { createRescueHelipad } from "./RescueHelipad.js";
import { createWindTurbine } from "./WindTurbine.js";
export function createPrefabLibrary(context, kit) {
  const registry = new PrefabRegistry();
  registry.register("research-module", createResearchModule);
  registry.register("service-hangar", createServiceHangar);
  registry.register("outcrop", createOutcrop);
  registry.register("insulated-case", createInsulatedCase);
  registry.register("snowcat", createSnowcat);
  registry.register("rescue-helipad", createRescueHelipad);
  registry.register("wind-turbine", createWindTurbine);
  return {
    ids: registry.ids,
    create: (id, options) => registry.create(id, context, kit, options),
  };
}
