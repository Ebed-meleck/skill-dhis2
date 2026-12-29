import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function withProject(files, run) {
  const directory = mkdtempSync(path.join(tmpdir(), "skill-dhis2-"));
  try {
    for (const [name, content] of Object.entries(files))
      writeFileSync(path.join(directory, name), content);
    return run(directory);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

const inspect = (files) =>
  withProject(files, (directory) =>
    JSON.parse(
      execFileSync(process.execPath, [path.join(root, "scripts/inspect-dhis2-project.mjs"), directory, "--json"], { encoding: "utf8" }),
    ),
  );

const pkg = (extra = {}) =>
  JSON.stringify({ name: "x", devDependencies: { "@dhis2/cli-app-scripts": "^12.11.3" }, ...extra });

test("a complete plugin config has no warnings", () => {
  const report = inspect({
    "package.json": pkg(),
    "d2.config.js": `module.exports = { type: 'app', homepage: 'https://example.org/a', pluginType: 'DASHBOARD', minDHIS2Version: '2.41', entryPoints: { plugin: './src/Plugin.tsx' } }`,
  });
  assert.deepEqual(report.warnings, []);
  assert.equal(report.configs[0].pluginType, "DASHBOARD");
});

test("commented-out properties are ignored", () => {
  const report = inspect({
    "package.json": pkg(),
    "d2.config.js": `module.exports = {\n // pluginType: 'DASHBOARD',\n /* minDHIS2Version: '2.41', */\n type: 'app', entryPoints: { plugin: './src/Plugin.tsx' } }`,
  });
  assert.equal(report.configs[0].pluginType, null);
  assert.equal(report.configs[0].minDHIS2Version, null);
  assert.match(report.warnings.join("\n"), /minDHIS2Version was not found/);
  assert.match(report.warnings.join("\n"), /pluginType was not found/);
});

for (const [version, warns] of [["2.38", true], ["40", true], ["2.40.4", true], ["2.40.5", false], ["40.5", false], ["2.42", false]]) {
  test(`plugin minimum version ${version} ${warns ? "warns" : "is accepted"}`, () => {
    const { warnings } = inspect({
      "package.json": pkg(),
      "d2.config.js": `module.exports = { pluginType: 'DASHBOARD', minDHIS2Version: '${version}', entryPoints: { plugin: './P.tsx' } }`,
    });
    assert.equal(warnings.some((w) => w.includes("40.5 and later")), warns);
  });
}

test("reports webpack keys and invalid plugin types", () => {
  const text = inspect({
    "package.json": pkg(),
    "d2.config.js": `module.exports = { pluginType: 'dashboard', minDHIS2Version: '2.41', webpack: {}, entryPoints: { plugin: './P.tsx' } }`,
  }).warnings.join("\n");
  assert.match(text, /App Platform 12 builds with Vite/);
  assert.match(text, /may only contain/);
});

test("Jest is reported only when it is used", () => {
  const config = { "d2.config.js": "module.exports = { minDHIS2Version: '2.41' }" };
  assert.deepEqual(inspect({ "package.json": pkg(), ...config }).tests.frameworks, []);
  assert.deepEqual(
    inspect({ "package.json": pkg({ scripts: { test: "d2-app-scripts test" } }), ...config }).tests.frameworks,
    ["jest"],
  );
});

test("environment values are never printed", () => {
  const output = JSON.stringify(inspect({ "package.json": pkg(), ".env": "D2_PASSWORD=super-secret\n" }));
  assert.match(output, /D2_PASSWORD/);
  assert.doesNotMatch(output, /super-secret/);
});

test("the installer copies the skill without development files", () => {
  withProject({}, (project) => {
    const args = [path.join(root, "scripts/install.mjs"), "--target", "claude", "--scope", "project", "--project", project];
    execFileSync(process.execPath, args);
    const target = path.join(project, ".claude/skills/skill-dhis2");
    for (const file of ["SKILL.md", "references/field-notes.md", "examples/src/DashboardPlugin.tsx", "scripts/inspect-dhis2-project.mjs"])
      assert.ok(existsSync(path.join(target, file)), file);
    for (const file of ["tests", ".github", ".git", "examples/node_modules"])
      assert.ok(!existsSync(path.join(target, file)), file);
    assert.notEqual(spawnSync(process.execPath, args).status, 0, "must not overwrite without --force");
  });
});

test("versions agree and internal links exist", () => {
  const read = (file) => readFileSync(path.join(root, file), "utf8");
  const { version } = JSON.parse(read(".claude-plugin/plugin.json"));
  assert.equal(JSON.parse(read(".claude-plugin/marketplace.json")).plugins[0].version, version);
  assert.match(read("CHANGELOG.md"), new RegExp(`^## ${version.replaceAll(".", "\\.")} `, "m"));

  const pages = ["SKILL.md", "README.md", ...readdirSync(path.join(root, "references")).map((f) => `references/${f}`)];
  for (const page of pages)
    for (const [, link] of read(page).matchAll(/\]\((?!https?:|#)([^)#]+)[^)]*\)/g))
      assert.ok(existsSync(path.resolve(root, path.dirname(page), link)), `${page} -> ${link}`);
});
