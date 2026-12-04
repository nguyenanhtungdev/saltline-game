/** One-time import tool. Normal dev/build uses the checked-in modules directly. */
import fs from "node:fs";
import path from "node:path";
import { parse } from "@babel/parser";
import traverseModule from "@babel/traverse";
import generateModule from "@babel/generator";
const traverse = traverseModule.default || traverseModule,
  generate = generateModule.default || generateModule;
const [sourcePath, htmlPath] = process.argv.slice(2);
if (!sourcePath || !htmlPath)
  throw Error(
    "Usage: node tools/import-standalone.mjs readable.js standalone.html",
  );
const source = fs.readFileSync(sourcePath, "utf8"),
  html = fs.readFileSync(htmlPath, "utf8");
const wrapper = parse(source),
  body = wrapper.program.body[0].expression.callee.body.body;
const mapCall = body.find(
  (n) =>
    n.type === "ExpressionStatement" &&
    n.expression.type === "CallExpression" &&
    n.expression.callee.name === "br",
);
const threeNames = Object.fromEntries(
  mapCall.expression.arguments[1].properties.map((p) => [
    p.value.body.name,
    p.key.name,
  ]),
);
const start = body.findIndex(
  (n) => n.type === "VariableDeclaration" && n.declarations[0].id.name === "oi",
);
const end = body.findIndex(
  (n) => n.type === "VariableDeclaration" && n.declarations[0].id.name === "gM",
);
let nodes = body
  .slice(start, end)
  .filter(
    (n) =>
      !(
        n.type === "ExpressionStatement" &&
        n.expression.type === "CallExpression" &&
        n.expression.callee.name === "br"
      ),
  );
const markers = [
  ["var oi =", "game/core/config.js"],
  ["function Dy(", "game/core/events.js"],
  ["function il(", "game/core/random.js"],
  ["var Zn =", "game/core/math.js"],
  ["var Vg =", "game/rendering/renderer.js"],
  ["var qg =", "game/materials/proceduralMaterials.js"],
  ["var u1 =", "game/physics/physics.js"],
  ["var $g =", "game/entities/propLibrary.js"],
  ["var cv =", "game/world/maps/harbour/createHarbour.js"],
  ["var mv =", "game/world/maps/harbour/backdrop.js"],
  ["var vv =", "game/systems/rain.js"],
  ["var Sv =", "game/systems/effects.js"],
  ["var vt =", "game/audio/audio.js"],
  ["var h_ =", "game/input/input.js"],
  ["var Mt =", "game/entities/player.js"],
  ["function zv(", "game/systems/combat.js"],
  ["var Xv =", "game/entities/weapon.js"],
  ["var ex =", "game/entities/enemies.js"],
  ["var tx =", "game/adapters/ui.js"],
  ["var Yi =", "game/missions/missionFlow.js"],
  [
    "function createBreakwaterLevel(",
    "game/world/maps/breakwater/createBreakwater.js",
  ],
  ["const POLAR_SITE=", "game/world/maps/frostline/createFrostline.js"],
  ["function createPolarSnowfall(", "game/systems/snow.js"],
  ["function buildPolarExpansion(", "game/world/maps/frostline/districts.js"],
].map(([text, file]) => ({ position: source.indexOf(text), file }));
for (const m of markers)
  if (m.position < 0) throw Error("Missing section marker " + m.file);
markers.sort((a, b) => a.position - b.position);
for (const n of nodes)
  n._file = markers.findLast((m) => m.position <= n.start).file;
// Replace the DOM UI implementations with adapters owned by the React app.
for (const n of nodes)
  if (n.type === "FunctionDeclaration" && ["hM", "pM"].includes(n.id.name)) {
    n.body = parse(
      `function f(i,e){return i.ui.${n.id.name === "hM" ? "createHud(i)" : "createMenus(i,e)"};}`,
    ).program.body[0].body;
  }
const ast = {
  type: "File",
  program: {
    type: "Program",
    sourceType: "module",
    body: nodes,
    directives: [],
  },
};
let program;
traverse(ast, {
  Program(p) {
    program = p;
  },
});
const rename = {
  oi: "HARBOUR_WORLD",
  Mn: "SUN",
  en: "SKY",
  Pi: "PLAYER_CONFIG",
  vf: "WORLD_LAYER",
  zc: "WEAPON_LAYER",
  Pr: "QUALITY_PRESETS",
  zy: "pickQuality",
  Dy: "createEventBus",
  il: "createRandom",
  Zn: "clamp",
  bi: "lerp",
  Fo: "saturate",
  sl: "smoothstep",
  kn: "damp",
  Wt: "noop",
  dr: "FALLBACK_SYSTEMS",
  Hg: "createRenderer",
  Gg: "createMaterials",
  d3: "createPhysics",
  Yg: "createPropFactory",
  ob: "createLevelBuilder",
  C1: "createHarbourLevel",
  pv: "createHarbourBackdrop",
  O1: "createRainGround",
  Cf: "createEffects",
  c_: "createAudio",
  u_: "createAudioGraph",
  v_: "createInput",
  x_: "createPlayer",
  zv: "createCombat",
  dm: "createWeapon",
  Em: "createEnemies",
  hM: "createHud",
  pM: "createMenus",
  mM: "createMissionFlow",
  rb: "createLabelAtlas",
  By: "mergeStaticMeshes",
  pR: "countMeshes",
  dR: "hasNoMergeAncestor",
  Wi: "createBeveledBoxGeometry",
  _i: "registerProp",
  Gi: "PROP_DEFINITIONS",
  Mt: "MOVEMENT_CONFIG",
  Yi: "MISSION_FLOW_CONFIG",
};
for (const [old, name] of Object.entries(rename))
  if (program.scope.hasOwnBinding(old)) program.scope.rename(old, name);
// Remove map-to-map dispatch from the old harbour and marking factories.
traverse(ast, {
  FunctionDeclaration(p) {
    if (p.node.id.name === "createHarbourLevel")
      p.node.body.body = p.node.body.body.filter(
        (n) =>
          !(
            n.type === "IfStatement" &&
            ["createPolarLevel", "createBreakwaterLevel"].some((name) =>
              generate(n).code.includes(name),
            )
          ),
      );
    if (p.node.id.name === "Pb")
      p.node.body.body = p.node.body.body.filter(
        (n) =>
          !(
            n.type === "IfStatement" &&
            generate(n).code.includes("createBreakwaterMarkings")
          ),
      );
  },
});
// All browser event handlers and timers created by engine systems belong to a
// session. Their owner removes/cancels them when React unmounts or changes map.
const resourceOwners = [
  "createRenderer",
  "createInput",
  "createAudioGraph",
  "createMissionFlow",
];
traverse(ast, {
  FunctionDeclaration(p) {
    if (!resourceOwners.includes(p.node.id.name)) return;
    const param = p.node.params[0];
    if (param.type !== "Identifier") throw Error("Unexpected context param");
    p.scope.rename(param.name, "context");
    p.traverse({
      CallExpression(q) {
        const call = q.node,
          c = call.callee;
        if (
          c.type === "MemberExpression" &&
          !c.computed &&
          c.property.name === "addEventListener"
        ) {
          const target = c.object;
          call.callee = parse(
            "context.lifecycle.listen",
          ).program.body[0].expression;
          call.arguments.unshift(target);
          q.skip();
        } else if (c.type === "Identifier" && c.name === "addEventListener") {
          call.callee = parse(
            "context.lifecycle.listen",
          ).program.body[0].expression;
          call.arguments.unshift({ type: "Identifier", name: "window" });
          q.skip();
        } else if (c.type === "Identifier" && c.name === "setTimeout") {
          call.callee = parse(
            "context.lifecycle.timeout",
          ).program.body[0].expression;
          q.skip();
        }
      },
    });
  },
});
// Bind DOM access to the session's nodes instead of document-global IDs.
traverse(ast, {
  FunctionDeclaration(p) {
    const name = p.node.id.name;
    if (!["createRenderer", "createInput"].includes(name)) return;
    p.traverse({
      CallExpression(q) {
        const c = q.node.callee;
        if (
          c.type === "MemberExpression" &&
          c.object.name === "document" &&
          c.property.name === "getElementById"
        ) {
          const id = q.node.arguments[0]?.value;
          if (id === "view")
            q.replaceWith(
              parse("context.dom.canvas").program.body[0].expression,
            );
          if (id === "ui")
            q.replaceWith(
              parse("context.dom.touchRoot").program.body[0].expression,
            );
        }
      },
    });
  },
});
// Canonical Three.js imports replace the embedded, minified library aliases.
traverse(ast, {
  ReferencedIdentifier(p) {
    if (!p.scope.getBinding(p.node.name)) {
      if (p.node.name === "lt") p.node.name = "THREE";
      else if (threeNames[p.node.name]) p.node.name = threeNames[p.node.name];
    }
  },
});
program.scope.crawl();
const roots = new Set([
  ...Object.values(rename),
  "configurePolarWorld",
  "createPolarGround",
  "createPolarBackdrop",
  "createPolarLevel",
  "createPolarSnowfall",
  "buildPolarExpansion",
  "createBreakwaterLevel",
  "createBreakwaterMarkings",
  "POLAR_SITE",
]);
const statements = program.get("body"),
  owner = new Map();
for (const [name, binding] of Object.entries(program.scope.bindings)) {
  let p = binding.path;
  while (p.parentPath && !p.parentPath.isProgram()) p = p.parentPath;
  owner.set(name, p.node);
}
const dependencies = new Map(),
  external = new Map();
for (const statement of statements) {
  const deps = new Set(),
    ext = new Set();
  statement.traverse({
    ReferencedIdentifier(p) {
      const name = p.node.name,
        binding = p.scope.getBinding(name);
      if (binding === program.scope.bindings[name] && owner.has(name))
        deps.add(name);
      else if (!binding) ext.add(name);
    },
  });
  dependencies.set(statement.node, deps);
  external.set(statement.node, ext);
}
const live = new Set(),
  queue = [];
for (const name of roots) if (owner.has(name)) queue.push(owner.get(name));
for (const statement of statements)
  if (!statement.isVariableDeclaration() && !statement.isFunctionDeclaration())
    queue.push(statement.node);
while (queue.length) {
  const n = queue.pop();
  if (live.has(n)) continue;
  live.add(n);
  for (const dep of dependencies.get(n)) queue.push(owner.get(dep));
}
const modules = new Map(),
  exports = new Map(),
  imports = new Map(),
  three = new Map();
for (const n of nodes)
  if (live.has(n)) {
    const file = n._file;
    if (!file) throw Error("Unassigned module");
    if (!modules.has(file)) modules.set(file, []);
    modules.get(file).push(n);
    for (const name of dependencies.get(n)) {
      const target = owner.get(name);
      if (target._file !== file) {
        if (!imports.has(file)) imports.set(file, new Map());
        const map = imports.get(file);
        if (!map.has(target._file)) map.set(target._file, new Set());
        map.get(target._file).add(name);
        if (!exports.has(target._file)) exports.set(target._file, new Set());
        exports.get(target._file).add(name);
      }
    }
    for (const name of external.get(n))
      if (name === "THREE" || Object.values(threeNames).includes(name)) {
        if (!three.has(file)) three.set(file, new Set());
        three.get(file).add(name);
      }
  }
for (const name of roots)
  if (owner.has(name) && live.has(owner.get(name))) {
    const f = owner.get(name)._file;
    if (!exports.has(f)) exports.set(f, new Set());
    exports.get(f).add(name);
  }
for (const [file, list] of modules) {
  let text =
    "// Imported from the user-provided Saltline game; public systems have descriptive names.\n";
  const th = three.get(file) || new Set();
  if (th.has("THREE")) text += "import * as THREE from 'three';\n";
  const named = [...th].filter((n) => n !== "THREE").sort();
  if (named.length) text += `import { ${named.join(", ")} } from 'three';\n`;
  for (const [target, names] of imports.get(file) || []) {
    let rel = path.posix.relative(path.posix.dirname(file), target);
    if (!rel.startsWith(".")) rel = "./" + rel;
    text += `import { ${[...names].sort().join(", ")} } from '${rel}';\n`;
  }
  text +=
    "\n" + list.map((n) => generate(n, { comments: true }).code).join("\n\n");
  text += `\n\nexport { ${[...(exports.get(file) || [])].sort().join(", ")} };\n`;
  const target = path.resolve("src", file);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, text);
}
fs.writeFileSync(
  "src/styles/legacy-input.css",
  html.match(/<style>([\s\S]*?)<\/style>/)[1],
);
fs.writeFileSync(
  "docs/import-manifest.json",
  JSON.stringify(
    {
      source: "User-provided Saltline standalone with Frostline expansion",
      threeVersion: "0.180.0",
      modules: [...modules.keys()],
      embeddedThreeRemoved: true,
      bootstrapReplaced: true,
      domMenusReplaced: true,
    },
    null,
    2,
  ),
);
console.log(
  "Imported",
  modules.size,
  "ES modules. Embedded Three.js, bootstrap and DOM menu/HUD implementation removed.",
);
