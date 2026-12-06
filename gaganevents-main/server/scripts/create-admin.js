/**
 * Create an admin-panel account from the command line (there is no public
 * sign-up). Run on the server, with access to the database:
 *
 *   npm run admin:create -- --email owner@example.com --name "Owner"
 *   npm run admin:create -- --email editor@example.com --name "Editor" --role editor
 *   npm run admin:create -- --email owner@example.com --reset-password   (recover access)
 *
 * The password is asked for interactively (input hidden). For automated
 * setups you may instead provide it via the ADMIN_PASSWORD environment
 * variable; it is never accepted as a command-line argument because those end
 * up in shell history and process listings.
 */
import readline from "node:readline";
import { parseArgs } from "node:util";
import { config } from "../src/config.js";
import { connectDatabase, disconnectDatabase } from "../src/db.js";
import { AdminUser, ADMIN_ROLES } from "../src/models/AdminUser.js";
import { hashPassword, passwordProblem, PASSWORD_MIN_LENGTH } from "../src/auth/password.js";
import { revokeSessions } from "../src/auth/session.js";

const { values } = parseArgs({
  options: {
    email: { type: "string" },
    name: { type: "string" },
    role: { type: "string", default: "admin" },
    "reset-password": { type: "boolean", default: false },
    help: { type: "boolean", short: "h", default: false },
  },
});

function usage(message) {
  if (message) console.error(`Error: ${message}\n`);
  console.log(`Usage:
  npm run admin:create -- --email <email> --name "<name>" [--role admin|editor]
  npm run admin:create -- --email <email> --reset-password`);
  process.exit(message ? 1 : 0);
}

function promptHidden(question) {
  return new Promise((resolve, reject) => {
    if (!process.stdin.isTTY) {
      reject(new Error("No interactive terminal. Set ADMIN_PASSWORD in the environment instead."));
      return;
    }
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    let muted = false;
    rl._writeToOutput = (s) => {
      if (!muted) rl.output.write(s);
      else if (s.includes("\n") || s.includes("\r")) rl.output.write("\n");
    };
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer);
    });
    muted = true;
  });
}

async function readPassword(email) {
  if (process.env.ADMIN_PASSWORD) {
    const problem = passwordProblem(process.env.ADMIN_PASSWORD, { email });
    if (problem) throw new Error(`ADMIN_PASSWORD: ${problem}`);
    return process.env.ADMIN_PASSWORD;
  }
  console.log(`Choose a password (at least ${PASSWORD_MIN_LENGTH} characters; a passphrase works well).`);
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const first = await promptHidden("Password: ");
    const problem = passwordProblem(first, { email });
    if (problem) {
      console.log(`  ${problem}`);
      continue;
    }
    const second = await promptHidden("Repeat password: ");
    if (first !== second) {
      console.log("  The passwords don't match.");
      continue;
    }
    return first;
  }
  throw new Error("Too many attempts.");
}

async function main() {
  if (values.help) usage();
  const email = values.email?.trim().toLowerCase();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) usage("--email with a valid address is required");
  if (!ADMIN_ROLES.includes(values.role)) usage(`--role must be one of: ${ADMIN_ROLES.join(", ")}`);

  await connectDatabase(config.mongoUri);
  const existing = await AdminUser.findOne({ email });

  if (values["reset-password"]) {
    if (!existing) throw new Error(`No account exists for ${email}.`);
    existing.passwordHash = await hashPassword(await readPassword(email));
    existing.passwordChangedAt = new Date();
    existing.set({ active: true, failedLoginCount: 0, lockedUntil: null });
    await existing.save();
    await revokeSessions(existing._id);
    console.log(`\n✔ Password reset for ${email}. The account is active and unlocked; other sessions were signed out.`);
    return;
  }

  if (existing) throw new Error(`An account for ${email} already exists. Use --reset-password to change its password.`);
  const name = values.name?.trim();
  if (!name) usage("--name is required");

  const passwordHash = await hashPassword(await readPassword(email));
  await AdminUser.create({ email, name, role: values.role, passwordHash, passwordChangedAt: new Date() });
  console.log(`\n✔ Created ${values.role} account for ${email}. Sign in at /admin/login.`);
}

main()
  .catch((err) => {
    console.error(`\n✖ ${err.message}`);
    process.exitCode = 1;
  })
  .finally(() => disconnectDatabase());
