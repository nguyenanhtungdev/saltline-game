import fs from "node:fs";
import path from "node:path";
import { parse } from "@babel/parser";
import traverseModule from "@babel/traverse";
import generateModule from "@babel/generator";
const traverse = traverseModule.default || traverseModule,
  gen = generateModule.default || generateModule;
function moveFunction(from, to, name, extraExports = []) {
  const a = parse(fs.readFileSync(from, "utf8"), { sourceType: "module" }),
    b = parse(fs.readFileSync(to, "utf8"), { sourceType: "module" });
  let p, program;
  traverse(a, {
    Program(q) {
      program = q;
    },
    FunctionDeclaration(q) {
      if (q.node.id.name === name) p = q;
    },
  });
  const imports = a.program.body.filter((n) => n.type === "ImportDeclaration"),
    needed = new Set();
  p.traverse({
    ReferencedIdentifier(q) {
      if (
        program.scope.bindings[q.node.name] &&
        q.scope.getBinding(q.node.name) === program.scope.bindings[q.node.name]
      )
        needed.add(q.node.name);
    },
  });
  const node = p.node;
  p.remove();
  for (const n of a.program.body)
    if (n.type === "ExportNamedDeclaration")
      n.specifiers = n.specifiers.filter((s) => s.local.name !== name);
  const ownBindings = new Set(
    Object.keys(
      (() => {
        let r;
        traverse(b, {
          Program(q) {
            r = q.scope.bindings;
          },
        });
        return r;
      })(),
    ),
  );
  const additions = [];
  for (const imp of imports) {
    const n = structuredClone(imp);
    n.specifiers = n.specifiers.filter(
      (s) => needed.has(s.local.name) && !ownBindings.has(s.local.name),
    );
    if (n.specifiers.length) {
      if (n.source.value.startsWith(".")) {
        const abs = path.resolve(path.dirname(from), n.source.value);
        let rel = path.relative(path.dirname(to), abs).replaceAll("\\", "/");
        if (!rel.startsWith(".")) rel = "./" + rel;
        n.source.value = rel;
      }
      additions.push(n);
    }
  }
  const locals = [...needed].filter(
    (n) =>
      !imports.some((i) => i.specifiers.some((s) => s.local.name === n)) &&
      program.scope.bindings[n],
  );
  if (locals.length)
    throw Error("Unexpected local dependencies " + locals.join(","));
  b.program.body.unshift(...additions);
  b.program.body.push(
    node,
    ...parse(`export {${name}};`, {
      sourceType: "module",
      allowUndeclaredExports: true,
    }).program.body,
  );
  fs.writeFileSync(from, gen(a).code);
  fs.writeFileSync(to, gen(b).code);
}
moveFunction(
  "src/game/missions/missionFlow.js",
  "src/game/world/maps/breakwater/createBreakwater.js",
  "createBreakwaterLevel",
);
// Keep the harbour layout separate from its reusable industrial construction kit.
const file = "src/game/world/maps/harbour/createHarbour.js",
  builder = "src/game/world/builders/industrialLevelBuilder.js";
const a = parse(fs.readFileSync(file, "utf8"), { sourceType: "module" });
let p, program;
traverse(a, {
  Program(q) {
    program = q;
  },
  FunctionDeclaration(q) {
    if (q.node.id.name === "createHarbourLevel") p = q;
  },
});
const needed = new Set();
p.traverse({
  ReferencedIdentifier(q) {
    if (
      program.scope.bindings[q.node.name] &&
      q.scope.getBinding(q.node.name) === program.scope.bindings[q.node.name]
    )
      needed.add(q.node.name);
  },
});
const mapNode = p.node;
p.remove();
const imports = a.program.body.filter((n) => n.type === "ImportDeclaration");
const local = [...needed].filter(
  (n) => !imports.some((i) => i.specifiers.some((s) => s.local.name === n)),
);
for (const n of a.program.body) {
  if (n.type === "ExportNamedDeclaration")
    n.specifiers = n.specifiers.filter(
      (s) => s.local.name !== "createHarbourLevel",
    );
  if (
    n.type === "ImportDeclaration" &&
    n.source.value === "../../../core/math.js"
  )
    n.source.value = "../../core/math.js";
}
const exported = new Set(
  a.program.body
    .filter((n) => n.type === "ExportNamedDeclaration")
    .flatMap((n) => n.specifiers.map((s) => s.local.name)),
);
a.program.body.push(
  ...parse(`export {${local.filter((n) => !exported.has(n)).join(",")}};`, {
    sourceType: "module",
    allowUndeclaredExports: true,
  }).program.body,
);
fs.writeFileSync(builder, gen(a).code);
fs.writeFileSync(
  file,
  imports
    .map((n) => {
      const c = structuredClone(n);
      if (c.source.value === "../../core/math.js")
        c.source.value = "../../../core/math.js";
      return gen(c).code;
    })
    .join("\n") +
    `\nimport {${local.join(",")}} from '../../builders/industrialLevelBuilder.js';\n` +
    gen(mapNode).code +
    "\nexport {createHarbourLevel};",
);
function files(dir) {
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .flatMap((e) =>
      e.isDirectory()
        ? files(path.join(dir, e.name))
        : [path.join(dir, e.name)],
    );
}
for (const f of files("src/game").filter(
  (f) => f.endsWith(".js") && f !== file,
)) {
  const ast = parse(fs.readFileSync(f, "utf8"), { sourceType: "module" });
  for (const n of ast.program.body)
    if (
      n.type === "ImportDeclaration" &&
      n.source.value.endsWith("/harbour/createHarbour.js")
    ) {
      let rel = path.relative(path.dirname(f), builder).replaceAll("\\", "/");
      if (!rel.startsWith(".")) rel = "./" + rel;
      n.source.value = rel;
    }
  let pr;
  traverse(ast, {
    Program(q) {
      pr = q;
    },
  });
  pr.scope.crawl();
  for (const n of ast.program.body)
    if (n.type === "ImportDeclaration")
      n.specifiers = n.specifiers.filter(
        (s) => pr.scope.bindings[s.local.name]?.referenced,
      );
  ast.program.body = ast.program.body.filter(
    (n) => n.type !== "ImportDeclaration" || n.specifiers.length,
  );
  fs.writeFileSync(f, gen(ast).code + "\n");
}
console.log(
  "Map layouts and reusable builders have separate module boundaries.",
);
