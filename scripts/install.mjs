#!/usr/bin/env node

import {
  copyFile,
  mkdir,
  readdir,
  rename,
  rm,
  stat,
  chmod,
} from "node:fs/promises";
import { homedir } from "node:os";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const SKILL_NAME = "skill-dhis2";
const TARGETS = ["codex", "claude", "cursor", "openclaw", "agents"];
const IGNORED_TOP_LEVEL = new Set([
  ".agents",
  ".claude",
  ".claude-plugin",
  ".codex",
  ".cursor",
  ".git",
  ".github",
  ".openclaw",
  "node_modules",
  "skills",
  "tests",
]);

const HELP = `Usage:
  node scripts/install.mjs --target <agent|all> --scope <user|project> [options]

Targets:
  codex, claude, cursor, openclaw, agents, all

Options:
  --project <path>  Required for project scope
  --dry-run         Print destinations without writing
  --force           Replace an existing installation
  --help            Show this help

Examples:
  node scripts/install.mjs --target all --scope user --dry-run
  node scripts/install.mjs --target cursor --scope project --project ../my-app
`;

const skillRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);

function parseArguments(argv) {
  const options = {
    target: null,
    scope: null,
    project: null,
    dryRun: false,
    force: false,
  };

  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (argument === "--help" || argument === "-h") {
      process.stdout.write(HELP);
      process.exit(0);
    }
    if (argument === "--dry-run") {
      options.dryRun = true;
      continue;
    }
    if (argument === "--force") {
      options.force = true;
      continue;
    }
    if (["--target", "--scope", "--project"].includes(argument)) {
      const value = argv[index + 1];
      if (!value || value.startsWith("--"))
        throw new Error(`${argument} requires a value.`);
      options[argument.slice(2)] = value;
      index += 1;
      continue;
    }
    throw new Error(`Unknown argument: ${argument}`);
  }

  if (!options.target) throw new Error("--target is required.");
  if (![...TARGETS, "all"].includes(options.target)) {
    throw new Error(`Unsupported target: ${options.target}`);
  }
  if (!["user", "project"].includes(options.scope)) {
    throw new Error("--scope must be user or project.");
  }
  if (options.scope === "project" && !options.project) {
    throw new Error("--project is required for project scope.");
  }
  if (options.scope === "user" && options.project) {
    throw new Error("--project can only be used with project scope.");
  }

  return options;
}

async function pathInfo(filePath) {
  try {
    return await stat(filePath);
  } catch (error) {
    if (error?.code === "ENOENT") return null;
    throw error;
  }
}

function userRoot(target) {
  const home = homedir();
  const roots = {
    codex: path.join(
      process.env.CODEX_HOME || path.join(home, ".codex"),
      "skills",
    ),
    claude: path.join(home, ".claude", "skills"),
    cursor: path.join(home, ".cursor", "skills"),
    openclaw: path.join(home, ".openclaw", "skills"),
    agents: path.join(home, ".agents", "skills"),
  };
  return roots[target];
}

function projectRoot(target, project) {
  const roots = {
    codex: path.join(project, ".agents", "skills"),
    claude: path.join(project, ".claude", "skills"),
    cursor: path.join(project, ".cursor", "skills"),
    openclaw: path.join(project, "skills"),
    agents: path.join(project, ".agents", "skills"),
  };
  return roots[target];
}

function destinationsFor(options) {
  const targets = options.target === "all" ? TARGETS : [options.target];
  const project = options.project ? path.resolve(options.project) : null;
  const unique = new Map();

  for (const target of targets) {
    const root =
      options.scope === "user"
        ? userRoot(target)
        : projectRoot(target, project);
    const destination = path.join(root, SKILL_NAME);
    const key = path.resolve(destination);
    if (!unique.has(key)) unique.set(key, { target, destination: key });
    else unique.get(key).target += `+${target}`;
  }

  return [...unique.values()];
}

async function collectSourceFiles(directory = skillRoot, relative = "") {
  const entries = await readdir(directory, { withFileTypes: true });
  entries.sort((left, right) => left.name.localeCompare(right.name));
  const files = [];

  for (const entry of entries) {
    if (!relative && IGNORED_TOP_LEVEL.has(entry.name)) continue;
    if (entry.name === ".DS_Store" || entry.name === "node_modules") continue;
    if (entry.isSymbolicLink()) continue;

    const childRelative = path.join(relative, entry.name);
    const child = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await collectSourceFiles(child, childRelative)));
    } else if (entry.isFile()) {
      files.push(childRelative);
    }
  }

  return files;
}

async function stageCopy(destination, files) {
  const parent = path.dirname(destination);
  await mkdir(parent, { recursive: true });
  const stage = path.join(
    parent,
    `.${SKILL_NAME}.tmp-${process.pid}-${Date.now()}-${Math.random().toString(16).slice(2)}`,
  );
  await mkdir(stage);

  try {
    for (const relative of files) {
      const source = path.join(skillRoot, relative);
      const output = path.join(stage, relative);
      await mkdir(path.dirname(output), { recursive: true });
      await copyFile(source, output);
      const sourceInfo = await stat(source);
      await chmod(output, sourceInfo.mode);
    }
    return stage;
  } catch (error) {
    await rm(stage, { recursive: true, force: true });
    throw error;
  }
}

async function main() {
  const options = parseArguments(process.argv.slice(2));
  const skillFile = path.join(skillRoot, "SKILL.md");
  if (!(await pathInfo(skillFile))?.isFile()) {
    throw new Error(`SKILL.md was not found at the source root: ${skillRoot}`);
  }

  if (options.scope === "project") {
    const projectInfo = await pathInfo(path.resolve(options.project));
    if (!projectInfo?.isDirectory())
      throw new Error(`Project directory not found: ${options.project}`);
  }

  const destinations = destinationsFor(options);
  const actionable = [];
  for (const item of destinations) {
    if (path.resolve(item.destination) === skillRoot) {
      process.stdout.write(
        `Already installed at source: ${item.destination}\n`,
      );
      continue;
    }
    const existing = await pathInfo(item.destination);
    if (existing && !options.force) {
      throw new Error(
        `Installation already exists for ${item.target}: ${item.destination}. Use --force to replace it.`,
      );
    }
    actionable.push({ ...item, existing: Boolean(existing) });
  }

  if (options.dryRun) {
    for (const { target, destination, existing } of actionable) {
      process.stdout.write(
        `[dry-run] ${target}: ${destination}${existing ? " (replace)" : ""}\n`,
      );
    }
    process.stdout.write(`[dry-run] source: ${skillRoot}\n`);
    return;
  }

  const files = await collectSourceFiles();
  if (!files.includes("SKILL.md"))
    throw new Error("Source file list does not contain SKILL.md.");

  for (const { target, destination, existing } of actionable) {
    const stage = await stageCopy(destination, files);
    if (existing) await rm(destination, { recursive: true, force: true });
    try {
      await rename(stage, destination);
    } catch (error) {
      await rm(stage, { recursive: true, force: true });
      throw error;
    }
    process.stdout.write(
      `${existing ? "Replaced" : "Installed"} ${target}: ${destination}\n`,
    );
  }
}

main().catch((error) => {
  process.stderr.write(`Error: ${error.message}\n`);
  process.exitCode = 1;
});
