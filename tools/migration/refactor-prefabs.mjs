/** One-time post-import extraction. No runtime source rewriting is used. */
import fs from "node:fs";
import { parse } from "@babel/parser";
import traverseModule from "@babel/traverse";
import generateModule from "@babel/generator";
const traverse = traverseModule.default || traverseModule,
  gen = generateModule.default || generateModule;
const base = "src/game/world/",
  map = base + "maps/frostline/createFrostline.js",
  district = base + "maps/frostline/districts.js";
const ast = parse(fs.readFileSync(map, "utf8"), { sourceType: "module" }),
  dast = parse(fs.readFileSync(district, "utf8"), { sourceType: "module" });
const code = (n) => gen(n).code;
function find(ast, name) {
  let result;
  traverse(ast, {
    FunctionDeclaration(p) {
      if (p.node.id.name === name) result = p;
    },
  });
  if (!result) throw Error("Missing " + name);
  return result;
}
function write(file, text) {
  fs.writeFileSync(base + file, text + "\n");
}
function removeExport(ast, names) {
  for (const n of ast.program.body)
    if (n.type === "ExportNamedDeclaration")
      n.specifiers = n.specifiers.filter((s) => !names.includes(s.local.name));
}
function move(names, file, imports) {
  const nodes = names.map((n) => find(ast, n).node);
  for (const n of names) find(ast, n).remove();
  removeExport(ast, names);
  write(
    file,
    imports +
      "\n" +
      nodes.map(code).join("\n\n") +
      "\nexport { " +
      names.join(", ") +
      " };",
  );
}
move(
  ["polarNoiseTexture", "polarPanelTexture"],
  "materials/polarTextures.js",
  "import * as THREE from 'three';\nimport {createRandom} from '../../core/random.js';",
);
move(
  ["createPolarGround", "createPolarTracks"],
  "maps/frostline/ground.js",
  "import * as THREE from 'three';\nimport {polarNoiseTexture} from '../../materials/polarTextures.js';\nimport {createPolarSnowfall} from '../../../systems/snow.js';",
);
move(
  ["createPolarBackdrop"],
  "maps/frostline/backdrop.js",
  "import * as THREE from 'three';\nimport {createRandom} from '../../../core/random.js';\nimport {polarNoiseTexture} from '../../materials/polarTextures.js';",
);
const level = find(ast, "createPolarLevel");
const statements = level.node.body.body;
const firstPalette = statements.findIndex(
  (n) =>
    n.type === "VariableDeclaration" && n.declarations[0].id.name === "white",
);
const builder = statements.findIndex(
  (n) => n.type === "VariableDeclaration" && n.declarations[0].id.name === "t",
);
const paletteNodes = statements.slice(firstPalette, builder);
const paletteKeys = [
  "white",
  "dark",
  "orange",
  "blue",
  "snow",
  "ice",
  "glow",
  "warmGlow",
  "glass",
];
write(
  "materials/createPolarPalette.js",
  `import * as THREE from 'three';\nimport {polarNoiseTexture,polarPanelTexture} from './polarTextures.js';
export function createPolarPalette(G){const T=THREE;${paletteNodes.map(code).join("\n")}
const ribMat=G.mats.get('steel_galv',{triplanar:true,scale:2});return {${paletteKeys.join(",")},ribMat};}`,
);
level.node.body.body.splice(
  firstPalette,
  builder - firstPalette,
  ...parse(
    `const palette=createPolarPalette(G);const {${paletteKeys.join(",")},ribMat}=palette;`,
  ).program.body,
);
function prefab(localName, exportName, file, kitNames) {
  const p = find(ast, localName),
    n = p.node;
  const parameter = code(n.params[0]);
  write(
    "prefabs/" + file,
    `export function ${exportName}(G,kit,options){const {${kitNames.join(",")}}=kit;const ${parameter}=options;${n.body.body.map(code).join("\n")}}`,
  );
  p.remove();
  return n;
}
prefab("lab", "createResearchModule", "ResearchModule.js", [
  "T",
  "box",
  "add",
  "label",
  "white",
  "dark",
  "blue",
  "snow",
  "glass",
  "glow",
  "interiors",
  "dynamic",
]);
// Outcrops and insulated cases are used throughout the map with different sizes.
for (const [local, exportName, file, kitNames, decl] of [
  [
    "rock",
    "createOutcrop",
    "Outcrop.js",
    ["T", "add", "ice", "rng"],
    "const {x,z,w,h,d,collide=true,detail=3}=options;",
  ],
  [
    "equipment",
    "createInsulatedCase",
    "InsulatedCase.js",
    ["box", "label", "dark", "white", "snow", "blue"],
    "const {x,z,w=1.8,h=1.05,mat=blue}=options;",
  ],
]) {
  const p = find(ast, local),
    n = p.node;
  write(
    "prefabs/" + file,
    `export function ${exportName}(G,kit,options){const {${kitNames.join(",")}}=kit;${decl}${n.body.body.map(code).join("\n")}}`,
  );
  const args = n.params.map((a) => code(a).split("=")[0].trim()).join(",");
  n.body = parse(
    `function f(){return prefabs.create('${local === "rock" ? "outcrop" : "insulated-case"}',{${args}});}`,
  ).program.body[0].body;
}
// Replace only the local geometry helpers, preserving the surrounding map data.
level.node.body.body = level.node.body.body.filter(
  (n) =>
    !(
      n.type === "VariableDeclaration" &&
      ["add", "box", "cyl", "beam"].includes(n.declarations[0].id.name)
    ) &&
    !(
      n.type === "FunctionDeclaration" && ["label", "lamp"].includes(n.id.name)
    ),
);
let index = level.node.body.body.findIndex(
  (n) => n.type === "VariableDeclaration" && n.declarations[0].id.name === "t",
);
level.node.body.body.splice(
  index + 1,
  0,
  ...parse(`const {add,box,cyl,beam,label,lamp}=createWorldBuilder(G,{geometryRoot,dynamic,palette});
const kit={...palette,T,t,root,geometryRoot,dynamic,add,box,cyl,beam,label,lamp,rock,equipment,interiors,updaters,rng};
const prefabs=createPrefabLibrary(G,kit);const lab=options=>prefabs.create('research-module',options);`)
    .program.body,
);
level.node.body.body = level.node.body.body.filter(
  (n) =>
    !(
      n.type === "VariableDeclaration" && n.declarations[0].id.name === "ribMat"
    ),
);
for (const [startName, endName, id, filename, exportName, decl] of [
  [
    "vx",
    "ex",
    "snowcat",
    "Snowcat.js",
    "createSnowcat",
    "const vx=options.x,vz=options.z;",
  ],
  [
    "ex",
    "expansion",
    "rescue-helipad",
    "RescueHelipad.js",
    "createRescueHelipad",
    "const ex=options.x,ez=options.z;",
  ],
]) {
  const list = level.node.body.body,
    start = list.findIndex(
      (n) =>
        n.type === "VariableDeclaration" &&
        n.declarations[0].id.name === startName,
    );
  let end = list.findIndex(
    (n, i) =>
      i > start &&
      n.type === "VariableDeclaration" &&
      n.declarations[0].id.name === endName,
  );
  // Snowcat ends at its collider, before the old map's outcrop/flag/lamp loops.
  if (id === "snowcat")
    end =
      list.findIndex(
        (n, i) =>
          i > start &&
          n.type === "ExpressionStatement" &&
          code(n).startsWith("G.physics.addBox"),
      ) + 1;
  const block = list.slice(start + 1, end);
  write(
    "prefabs/" + filename,
    `export function ${exportName}(G,kit,options){const {T,box,add,cyl,dark,orange,blue,white,glass,snow,glow,warmGlow,ribMat,dynamic,updaters}=kit;${decl}${block.map(code).join("\n")}}`,
  );
  const replacement =
    id === "snowcat"
      ? `prefabs.create('${id}',{x:-25,z:12});`
      : `const ex=23,ez=43;prefabs.create('${id}',{x:ex,z:ez});`;
  list.splice(start, end - start, ...parse(replacement).program.body);
}
traverse(ast, {
  CallExpression(p) {
    if (p.node.callee.name === "buildPolarExpansion")
      p.node.arguments[1] = parse(
        "({...kit,lab,prefabs})",
      ).program.body[0].expression;
  },
});
// Extract the second frequently repeated building shape and industrial details.
const warehouse = find(dast, "warehouse");
write(
  "prefabs/ServiceHangar.js",
  `export function createServiceHangar(G,kit,options){const {T,box,add,beam,label,interiors,ribMat,dark,snow,warmGlow}=kit;
const floor=G.mats.get('diamond_plate',{triplanar:true,scale:2}),yellow=G.mats.get('paint_yellow',{triplanar:true,scale:2});
const {cx,cz,w,d,h,name,accent}=options;${warehouse.node.body.body.map(code).join("\n")}}`,
);
warehouse.remove();
const industrial = ["sign", "rail", "stack"].map((n) => find(dast, n).node);
for (const n of ["sign", "rail", "stack"]) find(dast, n).remove();
write(
  "prefabs/industrialProps.js",
  `export function createIndustrialProps(G,kit){const {T,box,cyl,beam,label,dark,ribMat,yellow,prop,cover}=kit;${industrial.map(code).join("\n")}return {sign,rail,stack};}`,
);
const expand = find(dast, "buildPolarExpansion");
expand.node.body.body.splice(
  expand.node.body.body.findIndex(
    (n) => n.type === "FunctionDeclaration" && n.id.name === "point",
  ),
  0,
  ...parse(`const prefabs=c.prefabs;
const {sign,rail,stack}=createIndustrialProps(G,{...c,yellow,prop,cover});
const warehouse=(cx,cz,w,d,h,name,accent)=>prefabs.create('service-hangar',{cx,cz,w,d,h,name,accent});`)
    .program.body,
);
// Turbines are actual reusable animated prefabs, with map data supplying positions.
let turbineLoop = expand.node.body.body.find(
  (n) => n.type === "ForOfStatement" && code(n).includes("polar-wind-turbine"),
);
write(
  "prefabs/WindTurbine.js",
  `export function createWindTurbine(G,kit,options){const {T,box,cyl,add,white,orange,ribMat,dynamic,updaters}=kit;const concrete=G.mats.get('concrete_dirty',{triplanar:true,scale:1});const {x,z}=options;${turbineLoop.body.body.map(code).join("\n")}}`,
);
turbineLoop.body = parse(
  "{prefabs.create('wind-turbine',{x,z});}",
).program.body[0];
const modules = [
  ["createResearchModule", "ResearchModule.js", "research-module"],
  ["createServiceHangar", "ServiceHangar.js", "service-hangar"],
  ["createOutcrop", "Outcrop.js", "outcrop"],
  ["createInsulatedCase", "InsulatedCase.js", "insulated-case"],
  ["createSnowcat", "Snowcat.js", "snowcat"],
  ["createRescueHelipad", "RescueHelipad.js", "rescue-helipad"],
  ["createWindTurbine", "WindTurbine.js", "wind-turbine"],
];
write(
  "prefabs/index.js",
  "import {PrefabRegistry} from './PrefabRegistry.js';\n" +
    modules.map(([fn, file]) => `import {${fn}} from './${file}';`).join("\n") +
    `\nexport function createPrefabLibrary(context,kit){const registry=new PrefabRegistry();${modules.map(([fn, , id]) => `registry.register('${id}',${fn});`).join("")}return {ids:registry.ids,create:(id,options)=>registry.create(id,context,kit,options)};}`,
);
// Obsolete imports are harmless but remove them to make map responsibilities clear.
ast.program.body = ast.program.body.filter(
  (n) =>
    n.type !== "ImportDeclaration" || !n.source.value.includes("systems/snow"),
);
const imports =
  "import {createPolarPalette} from '../../materials/createPolarPalette.js';\nimport {createWorldBuilder} from '../../builders/createWorldBuilder.js';\nimport {createPrefabLibrary} from '../../prefabs/index.js';\n";
fs.writeFileSync(map, imports + code(ast));
fs.writeFileSync(
  district,
  "import {createIndustrialProps} from '../../prefabs/industrialProps.js';\n" +
    code(dast),
);
console.log(
  "Extracted palette, ground, backdrop, world builder and seven prefab factories.",
);
