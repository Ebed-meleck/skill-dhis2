#!/usr/bin/env node

import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import process from "node:process";

const HELP = `Usage: node scripts/inspect-dhis2-project.mjs [project-path] [--json]

Statically inspects a DHIS2 frontend project. It never imports project code,
executes d2.config files, performs network requests, or prints secret values.

Options:
  --json   Print machine-readable JSON
  --help   Show this help
`;

const IGNORED_DIRECTORIES = new Set([
  ".git",
  ".d2",
  ".next",
  ".turbo",
  "build",
  "coverage",
  "dist",
  "node_modules",
  "out",
  "target",
]);

const MAX_FILES = 10000;
const MAX_TEXT_SIZE = 2 * 1024 * 1024;
const CONFIG_NAMES = [
  "d2.config.js",
  "d2.config.cjs",
  "d2.config.mjs",
  "d2.config.ts",
];

function parseArguments(argv) {
  let projectPath = ".";
  let projectPathSeen = false;
  let json = false;

  for (const argument of argv) {
    if (argument === "--help" || argument === "-h") {
      process.stdout.write(HELP);
      process.exit(0);
    }
    if (argument === "--json") {
      json = true;
      continue;
    }
    if (argument.startsWith("-")) {
      throw new Error(`Unknown option: ${argument}`);
    }
    if (projectPathSeen) {
      throw new Error("Provide at most one project path.");
    }
    projectPath = argument;
    projectPathSeen = true;
  }

  return { projectPath: path.resolve(projectPath), json };
}

async function fileExists(filePath) {
  try {
    return (await stat(filePath)).isFile();
  } catch (error) {
    if (error?.code === "ENOENT") return false;
    throw error;
  }
}

async function readSmallText(filePath) {
  const info = await stat(filePath);
  if (info.size > MAX_TEXT_SIZE) {
    throw new Error(
      `Refusing to inspect file larger than ${MAX_TEXT_SIZE} bytes: ${filePath}`,
    );
  }
  return readFile(filePath, "utf8");
}

async function walkFiles(root) {
  const files = [];
  const queue = [root];
  let truncated = false;

  while (queue.length > 0) {
    const directory = queue.shift();
    const entries = await readdir(directory, { withFileTypes: true });
    entries.sort((left, right) => left.name.localeCompare(right.name));

    for (const entry of entries) {
      if (files.length >= MAX_FILES) {
        truncated = true;
        return { files, truncated };
      }
      if (entry.isSymbolicLink()) continue;
      const fullPath = path.join(directory, entry.name);
      if (entry.isDirectory()) {
        if (!IGNORED_DIRECTORIES.has(entry.name)) queue.push(fullPath);
      } else if (entry.isFile()) {
        files.push(path.relative(root, fullPath));
      }
    }
  }

  return { files, truncated };
}

function dependenciesFrom(packageJson) {
  const sections = [
    ["dependencies", packageJson.dependencies],
    ["devDependencies", packageJson.devDependencies],
    ["peerDependencies", packageJson.peerDependencies],
    ["optionalDependencies", packageJson.optionalDependencies],
  ];
  const result = [];

  for (const [section, dependencies] of sections) {
    if (!dependencies || typeof dependencies !== "object") continue;
    for (const [name, version] of Object.entries(dependencies)) {
      if (name.startsWith("@dhis2/") || name === "d2-i18n") {
        result.push({ name, version: String(version), section });
      }
    }
  }

  return result.sort((left, right) => left.name.localeCompare(right.name));
}

function detectPackageManagers(files, packageJson) {
  const lockfileMap = new Map([
    ["bun.lock", "bun"],
    ["bun.lockb", "bun"],
    ["npm-shrinkwrap.json", "npm"],
    ["package-lock.json", "npm"],
    ["pnpm-lock.yaml", "pnpm"],
    ["yarn.lock", "yarn"],
  ]);
  const lockfiles = files
    .filter((file) => !file.includes(path.sep) && lockfileMap.has(file))
    .map((file) => ({ file, manager: lockfileMap.get(file) }));
  const declared =
    typeof packageJson?.packageManager === "string"
      ? packageJson.packageManager
      : null;

  return {
    declared,
    lockfiles,
    multipleLockfiles:
      new Set(lockfiles.map(({ manager }) => manager)).size > 1,
  };
}

// Blanks comments so commented-out properties are not reported as configured.
function stripComments(text) {
  return text.replace(
    /("(?:\\.|[^"\\\r\n])*"|'(?:\\.|[^'\\\r\n])*'|`(?:\\.|[^`\\])*`)|\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,
    (match, literal) => literal ?? " ",
  );
}

// "2.40.5", "40.5" and "40" all describe core versions; returns [40, 5 | null].
function parseCoreVersion(version) {
  const match = /^(?:2\.)?(\d{2,})(?:\.(\d+))?/.exec(version ?? "");
  if (!match) return null;
  return [Number(match[1]), match[2] === undefined ? null : Number(match[2])];
}

function majorOf(range) {
  const match = /(\d+)/.exec(range ?? "");
  return match ? Number(match[1]) : null;
}

const PLUGIN_TYPES = new Set([
  "CAPTURE_FORM_FIELD",
  "CAPTURE_ENROLLMENT",
  "TRACKER_BULK_DATA_ENTRY",
  "DASHBOARD",
]);

function configWarnings(config, dhis2Dependencies) {
  const warnings = [];
  const { file, pluginType, entryPoints, minDHIS2Version } = config;
  const hasPlugin = Boolean(entryPoints.plugin);

  if (config.type !== "lib" && !minDHIS2Version) {
    warnings.push(
      `${file}: minDHIS2Version was not found. The App Hub requires it, and compatibility is unknown without it.`,
    );
  }
  if (hasPlugin && !pluginType) {
    warnings.push(
      `${file}: a plugin entry point is set but pluginType was not found. Dashboard plugins should set pluginType to DASHBOARD.`,
    );
  }
  if (pluginType && !hasPlugin) {
    warnings.push(
      `${file}: pluginType is set but entryPoints.plugin was not found.`,
    );
  }
  if (pluginType && !/^[A-Z0-9_-]+$/.test(pluginType)) {
    warnings.push(
      `${file}: pluginType "${pluginType}" may only contain A-Z, 0-9, - and _.`,
    );
  } else if (pluginType && !PLUGIN_TYPES.has(pluginType)) {
    warnings.push(
      `${file}: pluginType "${pluginType}" is not a documented core host type; check it against the target host.`,
    );
  }

  const minimum = parseCoreVersion(minDHIS2Version);
  if (hasPlugin && minimum) {
    const [major, patch] = minimum;
    if (major < 40 || (major === 40 && (patch ?? 0) < 5)) {
      warnings.push(
        `${file}: minDHIS2Version is ${minDHIS2Version}, but the plugin framework is documented for DHIS2 40.5 and later.`,
      );
    }
  }

  const appScripts = dhis2Dependencies.find(
    ({ name }) => name === "@dhis2/cli-app-scripts",
  );
  if (config.hasWebpackKey) {
    const major = majorOf(appScripts?.version);
    warnings.push(
      `${file}: "webpack" is not a documented d2.config property${major >= 12 ? ` and App Platform ${major} builds with Vite` : ""}. Use viteConfigExtensions on App Platform 12+.`,
    );
  }
  return warnings;
}

function extractScalar(text, key) {
  const escapedKey = key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const pattern = new RegExp(
    `(?:^|[,{\\s])${escapedKey}\\s*:\\s*(['\"\\x60])([^'\"\\x60\\r\\n]+)\\1`,
    "m",
  );
  return text.match(pattern)?.[2] ?? null;
}

function extractEntryPoints(text) {
  const block = text.match(/entryPoints\s*:\s*\{([\s\S]*?)\}/m)?.[1];
  if (!block) return {};

  const result = {};
  const pattern = /([A-Za-z][A-Za-z0-9_]*)\s*:\s*(['"`])([^'"`\r\n]+)\2/g;
  for (const match of block.matchAll(pattern)) result[match[1]] = match[3];
  return result;
}

async function inspectConfigs(root) {
  const configs = [];
  for (const name of CONFIG_NAMES) {
    const filePath = path.join(root, name);
    if (!(await fileExists(filePath))) continue;

    const text = stripComments(await readSmallText(filePath));
    const entryPoints = extractEntryPoints(text);
    configs.push({
      file: name,
      type: extractScalar(text, "type"),
      pluginType: extractScalar(text, "pluginType"),
      entryPoints,
      minDHIS2Version: extractScalar(text, "minDHIS2Version"),
      maxDHIS2Version: extractScalar(text, "maxDHIS2Version"),
      hasWebpackKey: /(?:^|[,{\s])webpack\s*:/.test(text),
      staticAnalysisOnly: true,
      dynamicValuesMayBeMissing:
        /\b(?:process\.env|require\s*\(|import\s*\(|\.\.\.)/.test(text),
    });
  }
  return configs;
}

async function inspectEnvironmentFiles(root, files) {
  const envFiles = files.filter(
    (file) => !file.includes(path.sep) && /^\.env(?:\..+)?$/.test(file),
  );
  const result = [];

  for (const file of envFiles) {
    const text = await readSmallText(path.join(root, file));
    const variableNames = [];
    for (const line of text.split(/\r?\n/)) {
      const match = line.match(
        /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=/,
      );
      if (match) variableNames.push(match[1]);
    }
    result.push({
      file,
      variableNames: [...new Set(variableNames)].sort(),
      valuesRedacted: true,
    });
  }

  return result;
}

function detectLanguage(files) {
  const sourceFiles = files.filter((file) => /\.(?:[cm]?[jt]sx?)$/.test(file));
  const counts = { typescript: 0, javascript: 0 };
  for (const file of sourceFiles) {
    if (/\.(?:ts|tsx|mts|cts)$/.test(file)) counts.typescript += 1;
    if (/\.(?:js|jsx|mjs|cjs)$/.test(file)) counts.javascript += 1;
  }

  let primary = "unknown";
  if (counts.typescript > counts.javascript) primary = "typescript";
  else if (counts.javascript > counts.typescript) primary = "javascript";
  else if (counts.typescript > 0) primary = "mixed";

  return {
    primary,
    counts,
    hasTsConfig: files.some((file) =>
      /^tsconfig(?:\.[^/]+)?\.json$/.test(file),
    ),
  };
}

function detectTests(files, packageJson) {
  const testFiles = files.filter((file) =>
    /(?:^|\/)(?:__tests__\/.*|.*\.(?:test|spec)\.[cm]?[jt]sx?)$/.test(
      file.split(path.sep).join("/"),
    ),
  );
  const allDependencies = {
    ...(packageJson.dependencies ?? {}),
    ...(packageJson.devDependencies ?? {}),
  };
  const knownFrameworks = [
    ["jest", ["jest"]],
    ["vitest", ["vitest"]],
    ["playwright", ["@playwright/test", "playwright"]],
    ["cypress", ["cypress"]],
    ["testing-library", ["@testing-library/react"]],
  ];

  const frameworks = knownFrameworks
    .filter(([, packages]) => packages.some((name) => name in allDependencies))
    .map(([framework]) => framework);
  // `d2-app-scripts test` runs the Jest version bundled with App Platform.
  if (
    !frameworks.includes("jest") &&
    /\bd2-app-scripts\s+test\b/.test(packageJson.scripts?.test ?? "")
  ) {
    frameworks.unshift("jest");
  }

  return {
    fileCount: testFiles.length,
    frameworks,
    hasTestScript: typeof packageJson.scripts?.test === "string",
  };
}

async function inspectProject(root) {
  const rootInfo = await stat(root);
  if (!rootInfo.isDirectory()) throw new Error(`Not a directory: ${root}`);

  const { files, truncated } = await walkFiles(root);
  const packagePath = path.join(root, "package.json");
  let packageJson = {};
  let packageError = null;

  if (await fileExists(packagePath)) {
    try {
      packageJson = JSON.parse(await readSmallText(packagePath));
    } catch (error) {
      packageError = error.message;
    }
  }

  const configs = await inspectConfigs(root);
  const dhis2Dependencies = dependenciesFrom(packageJson);
  const packageManagers = detectPackageManagers(files, packageJson);
  const warnings = [];

  if (!(await fileExists(packagePath)))
    warnings.push("package.json was not found.");
  if (packageError)
    warnings.push(`package.json could not be parsed: ${packageError}`);
  if (configs.length === 0)
    warnings.push("No supported d2.config file was found.");
  for (const config of configs)
    warnings.push(...configWarnings(config, dhis2Dependencies));
  if (configs.length > 1) warnings.push("Multiple d2.config files were found.");
  if (packageManagers.multipleLockfiles)
    warnings.push("Multiple package-manager lockfiles were found.");
  if (truncated) warnings.push(`File scan stopped after ${MAX_FILES} files.`);
  if (
    configs.some(({ dynamicValuesMayBeMissing }) => dynamicValuesMayBeMissing)
  ) {
    warnings.push(
      "Dynamic d2.config values require manual inspection; project code was not executed.",
    );
  }

  return {
    schemaVersion: 1,
    projectPath: root,
    package: {
      present: await fileExists(packagePath),
      name: typeof packageJson.name === "string" ? packageJson.name : null,
      version:
        typeof packageJson.version === "string" ? packageJson.version : null,
      scriptNames:
        packageJson.scripts && typeof packageJson.scripts === "object"
          ? Object.keys(packageJson.scripts).sort()
          : [],
      parseError: packageError,
    },
    packageManagers,
    language: detectLanguage(files),
    dhis2Dependencies,
    configs,
    tests: detectTests(files, packageJson),
    environmentFiles: await inspectEnvironmentFiles(root, files),
    fileScan: { count: files.length, truncated, limit: MAX_FILES },
    warnings,
    safety: {
      executedProjectCode: false,
      performedNetworkRequests: false,
      environmentValuesRedacted: true,
    },
  };
}

function formatHuman(report) {
  const packageManager =
    report.packageManagers.declared ??
    (report.packageManagers.lockfiles
      .map(({ manager }) => manager)
      .join(", ") ||
      "unknown");
  const lines = [
    `DHIS2 project inspection: ${report.projectPath}`,
    `Package: ${report.package.present ? `${report.package.name ?? "(unnamed)"} ${report.package.version ?? ""}`.trim() : "not found"}`,
    `Language: ${report.language.primary} (TS ${report.language.counts.typescript}, JS ${report.language.counts.javascript})`,
    `Package manager: ${packageManager}`,
    `DHIS2 dependencies: ${report.dhis2Dependencies.length}`,
  ];

  for (const dependency of report.dhis2Dependencies) {
    lines.push(
      `  - ${dependency.name}: ${dependency.version} (${dependency.section})`,
    );
  }

  if (report.configs.length === 0) lines.push("Config: not found");
  for (const config of report.configs) {
    const entries = Object.entries(config.entryPoints)
      .map(([name, value]) => `${name}=${value}`)
      .join(", ");
    lines.push(
      `Config: ${config.file}; type=${config.type ?? "unknown"}; pluginType=${config.pluginType ?? "none"}; entryPoints=${entries || "none"}; DHIS2=${config.minDHIS2Version ?? "?"}..${config.maxDHIS2Version ?? "?"}`,
    );
  }

  lines.push(
    `Tests: ${report.tests.fileCount} files; frameworks=${report.tests.frameworks.join(", ") || "none detected"}`,
  );
  for (const envFile of report.environmentFiles) {
    lines.push(
      `Environment: ${envFile.file}; names=${envFile.variableNames.join(", ") || "none"}; values=redacted`,
    );
  }
  for (const warning of report.warnings) lines.push(`Warning: ${warning}`);
  lines.push(
    "Safety: static inspection only; no project code or network requests executed.",
  );
  return `${lines.join("\n")}\n`;
}

try {
  const options = parseArguments(process.argv.slice(2));
  const report = await inspectProject(options.projectPath);
  process.stdout.write(
    options.json ? `${JSON.stringify(report, null, 2)}\n` : formatHuman(report),
  );
} catch (error) {
  process.stderr.write(`Error: ${error.message}\n`);
  process.exitCode = 1;
}
