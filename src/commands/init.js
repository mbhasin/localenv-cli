import chalk from "chalk";
import inquirer from "inquirer";
import ora from "ora";
import path from "path";
import { detectStack, detectSubprojects } from "../utils/detector.js";
import {
  configExists,
  readConfig,
  writeConfig,
  buildConfig,
  buildService,
  detectPortConflicts,
} from "../utils/config.js";
import { readServiceEnv } from "../utils/env.js";
import { showBanner } from "../utils/ascii.js";
import { registerProject } from "../utils/registry.js";

export async function initCommand() {
  showBanner();
  const cwd = process.cwd();
  const dirName = path.basename(cwd);

  // Read the existing id BEFORE any overwrite prompt so we can preserve it.
  // If the project was moved here from another location, the id is what lets
  // the registry recognise it and update the path rather than create a duplicate.
  const existingConfig = readConfig(cwd);
  const existingId = existingConfig?.id || null;

  if (configExists(cwd)) {
    console.log(
      chalk.yellow("\n  .localenv.json already exists in this directory."),
    );
    const { overwrite } = await inquirer.prompt([
      {
        type: "confirm",
        name: "overwrite",
        message: "Overwrite existing config?",
        default: false,
      },
    ]);
    if (!overwrite) {
      console.log(chalk.dim("\n  Aborted.\n"));
      return;
    }
  }

  console.log(chalk.dim("\n  Scanning project...\n"));
  const spinner = ora({ text: "Detecting stack", color: "green" }).start();
  await sleep(600);

  const rootResult = detectStack(cwd);
  const subprojects = detectSubprojects(cwd);

  spinner.stop();

  const services = [];

  if (subprojects.length > 1) {
    // --- MONOREPO FLOW ---
    console.log(
      chalk.hex("#c8f064")(`  Found ${subprojects.length} services:\n`),
    );

    const resolved = [];
    for (const sub of subprojects) {
      if (sub.ambiguous) {
        console.log(
          "  " +
            chalk.white(sub.name) +
            chalk.dim(" — multiple stacks detected"),
        );
        const { chosenStack } = await inquirer.prompt([
          {
            type: "list",
            name: "chosenStack",
            message: `  What is the primary stack for ${chalk.white(sub.name)}?`,
            choices: sub.matches.map((m) => ({ name: m.label, value: m })),
          },
        ]);
        resolved.push({ ...sub, stack: chosenStack });
      } else {
        resolved.push(sub);
      }
    }

    console.log();
    for (const s of resolved) {
      const envInfo = readServiceEnv(s.path);
      const portDisplay = envInfo.hasPort
        ? chalk.dim(`port ${envInfo.port} from ${envInfo.file}`)
        : chalk.yellow("no PORT in .env");

      console.log(
        "  " +
          chalk.white(s.name.padEnd(24)) +
          chalk.dim(s.stack.label.padEnd(20)) +
          portDisplay,
      );
    }
    console.log();

    const missingPort = resolved.filter((s) => !readServiceEnv(s.path).hasPort);
    if (missingPort.length > 0) {
      console.log(
        chalk.yellow("  ⚠ These services have no PORT in their .env:\n"),
      );
      missingPort.forEach((s) => {
        console.log(chalk.yellow(`    ${s.name}`));
      });
      console.log(
        chalk.dim("\n  localenv convention: add PORT= to each service .env\n"),
      );
    }

    const { confirmed } = await inquirer.prompt([
      {
        type: "confirm",
        name: "confirmed",
        message: `Set up all ${resolved.length} services?`,
        default: true,
      },
    ]);

    const selected = confirmed ? resolved : await pickServices(resolved);

    for (const sub of selected) {
      const envInfo = readServiceEnv(sub.path);
      services.push(
        buildService({
          name: sub.name,
          type: sub.stack.type,
          workingDir: sub.path,
          startCommand: sub.stack.startCommand,
          port: envInfo.port || null,
          envFile: envInfo.found ? envInfo.file : null,
        }),
      );
    }
  } else if (rootResult) {
    // --- SINGLE SERVICE FLOW ---
    const { stack, ambiguous, matches } = rootResult;
    let chosenStack = stack;

    if (ambiguous) {
      console.log(chalk.dim("  Multiple stacks detected.\n"));
      const { picked } = await inquirer.prompt([
        {
          type: "list",
          name: "picked",
          message: "What is the primary stack?",
          choices: matches.map((m) => ({ name: m.label, value: m })),
        },
      ]);
      chosenStack = picked;
    } else {
      console.log(
        "  " +
          chalk.hex("#c8f064")("Detected: ") +
          chalk.white(chosenStack.label) +
          "\n",
      );
    }

    const envInfo = readServiceEnv(cwd);

    if (envInfo.found && envInfo.hasPort) {
      console.log(
        "  " +
          chalk.hex("#c8f064")("PORT: ") +
          chalk.white(envInfo.port) +
          chalk.dim(` from ${envInfo.file}`) +
          "\n",
      );
    } else if (envInfo.found && !envInfo.hasPort) {
      console.log(chalk.yellow("  ⚠ No PORT found in .env"));
      console.log(chalk.dim("  localenv convention: add PORT= to your .env\n"));
    } else {
      console.log(chalk.dim("  No .env file found.\n"));
    }

    const answers = await inquirer.prompt([
      {
        type: "input",
        name: "name",
        message: "Project name:",
        default: dirName,
      },
      {
        type: "input",
        name: "startCommand",
        message: "Start command:",
        default: chosenStack.startCommand,
      },
      {
        type: "input",
        name: "port",
        message: "Port:",
        default: envInfo.port || chosenStack.port,
        when: !envInfo.hasPort,
      },
    ]);

    services.push(
      buildService({
        name: answers.name,
        type: chosenStack.type,
        workingDir: cwd,
        startCommand: answers.startCommand,
        port: envInfo.port || (answers.port ? parseInt(answers.port) : null),
        envFile: envInfo.found ? envInfo.file : null,
      }),
    );
  } else {
    // --- UNKNOWN STACK ---
    console.log(chalk.dim("  No recognized stack found. Manual setup.\n"));

    const envInfo = readServiceEnv(cwd);

    const answers = await inquirer.prompt([
      {
        type: "input",
        name: "name",
        message: "Project name:",
        default: dirName,
      },
      {
        type: "input",
        name: "startCommand",
        message: "Start command:",
      },
      {
        type: "input",
        name: "port",
        message: "Port:",
        default: envInfo.port || "",
        when: !envInfo.hasPort,
      },
    ]);

    services.push(
      buildService({
        name: answers.name,
        type: "unknown",
        workingDir: cwd,
        startCommand: answers.startCommand,
        port: envInfo.port || (answers.port ? parseInt(answers.port) : null),
        envFile: envInfo.found ? envInfo.file : null,
      }),
    );
  }

  const { projectName } = await inquirer.prompt([
    {
      type: "input",
      name: "projectName",
      message: "Project name:",
      default: dirName,
      when: services.length > 1,
    },
  ]);

  const { splitView } = await inquirer.prompt([
    {
      type: "confirm",
      name: "splitView",
      message: "Open services in split view when starting?",
      default: true,
    },
  ]);

  const finalName = projectName || services[0]?.name || dirName;

  const config = buildConfig({
    name: finalName,
    splitView,
    services,
    id: existingId, // preserve existing id — mint new one only if this is a fresh project
  });

  writeConfig(config, cwd);

  console.log(
    "\n  " +
      chalk.hex("#c8f064")("✓") +
      chalk.white(" Created ") +
      chalk.dim(".localenv.json") +
      "\n",
  );

  // ── Global registry ───────────────────────────────────────────────────────
  const { registered, updated, pathChanged } = registerProject(
    cwd,
    finalName,
    config.id,
  );

  if (registered) {
    console.log(
      "  " +
        chalk.hex("#c8f064")("✓") +
        chalk.white(" Registered ") +
        chalk.dim("in ~/.localenv/localenv.json") +
        "\n",
    );
  } else if (updated && pathChanged) {
    console.log(
      "  " +
        chalk.hex("#c8f064")("↑") +
        chalk.white(" Registry path updated ") +
        chalk.dim(`(project moved to ${cwd})`) +
        "\n",
    );
  } else if (updated) {
    console.log(
      "  " +
        chalk.hex("#c8f064")("↑") +
        chalk.white(" Registry entry updated") +
        "\n",
    );
  }
  // ─────────────────────────────────────────────────────────────────────────

  const conflicts = detectPortConflicts(config.services);
  if (conflicts.length > 0) {
    console.log(chalk.yellow("  ⚠ Port conflicts:\n"));
    conflicts.forEach((c) => {
      console.log(
        chalk.yellow(`    Port ${c.port}: ${c.services.join(" and ")}`),
      );
    });
    console.log(
      chalk.dim("\n  Fix: add PORT= to each service .env with unique values\n"),
    );
  }

  console.log(chalk.dim("  Next: ") + chalk.white("localenv start") + "\n");
}

async function pickServices(resolved) {
  const { selected } = await inquirer.prompt([
    {
      type: "checkbox",
      name: "selected",
      message: "Select services to include:",
      choices: resolved.map((s) => ({
        name: `${s.name} (${s.stack.label})`,
        value: s,
        checked: true,
      })),
    },
  ]);
  return selected;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
