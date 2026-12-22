#!/usr/bin/env node
/**
 * Mengelola PostgreSQL lokal tanpa akses root.
 *
 * Binary PostgreSQL disediakan paket `embedded-postgres`
 * (node_modules/@embedded-postgres/linux-x64). Data cluster disimpan di `.pgdata`.
 *
 * Perintah:
 *   node scripts/db.mjs setup   -> init + start + buat database + migrasi + seed
 *   node scripts/db.mjs start   -> nyalakan server
 *   node scripts/db.mjs stop    -> matikan server
 *   node scripts/db.mjs status  -> cek status
 *   node scripts/db.mjs reset   -> hapus data lalu setup ulang
 *   node scripts/db.mjs migrate -> terapkan migrasi idempotent
 *   node scripts/db.mjs seed    -> isi ulang universe dan konfigurasi
 */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";

const { Client } = pg;
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function loadEnv(file) {
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, "utf8").split("\n")) {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!match) continue;
    const [, key, raw] = match;
    if (process.env[key] !== undefined) continue;
    process.env[key] = raw.replace(/^["']|["']$/g, "");
  }
}
loadEnv(path.join(root, ".env.local"));

const PORT = Number(process.env.PGPORT || 5433);
const DATA = path.resolve(root, process.env.PGDATA || ".pgdata");
const DB_NAME = process.env.PGDATABASE || "ceksaham";
const DB_USER = "postgres";
const DATABASE_URL =
  process.env.DATABASE_URL || `postgresql://${DB_USER}@127.0.0.1:${PORT}/${DB_NAME}`;

const nativeDir = path.join(root, "node_modules", "@embedded-postgres", "linux-x64", "native");
const bin = (name) => path.join(nativeDir, "bin", name);
const libDir = path.join(nativeDir, "lib");
const logFile = path.join(DATA, "postgres.log");

function ensureSymlinks() {
  const packageDir = path.dirname(nativeDir);
  const manifest = path.join(nativeDir, "pg-symlinks.json");
  if (!fs.existsSync(manifest)) return;
  for (const { source, target } of JSON.parse(fs.readFileSync(manifest, "utf8"))) {
    const sourcePath = path.resolve(packageDir, source);
    const targetPath = path.resolve(packageDir, target);
    if (fs.existsSync(targetPath)) continue;
    fs.mkdirSync(path.dirname(targetPath), { recursive: true });
    fs.symlinkSync(path.relative(path.dirname(targetPath), sourcePath), targetPath);
  }
}

function run(command, args, options = {}) {
  const result = spawnSync(command, args, {
    stdio: "inherit",
    env: { ...process.env, LD_LIBRARY_PATH: libDir },
    ...options,
  });
  if (result.error) throw result.error;
  return result.status ?? 0;
}

function isRunning() {
  const result = spawnSync(bin("pg_ctl"), ["-D", DATA, "status"], {
    env: { ...process.env, LD_LIBRARY_PATH: libDir },
    encoding: "utf8",
  });
  return result.status === 0;
}

function ensureCluster() {
  ensureSymlinks();
  if (!fs.existsSync(path.join(DATA, "PG_VERSION"))) {
    fs.mkdirSync(DATA, { recursive: true });
    console.log("-> initdb:", DATA);
    const code = run(bin("initdb"), [
      "-D",
      DATA,
      "-U",
      DB_USER,
      "-A",
      "trust",
      "--encoding=UTF8",
      "--locale=C",
    ]);
    if (code !== 0) throw new Error("initdb gagal");
  }
}

function start() {
  if (process.env.VERCEL) {
    console.log("-> Vercel terdeteksi: lewati PostgreSQL lokal.");
    return;
  }
  ensureCluster();
  if (isRunning()) {
    console.log(`PostgreSQL sudah berjalan di port ${PORT}`);
    return;
  }
  console.log("-> menyalakan PostgreSQL...");
  const code = run(bin("pg_ctl"), [
    "-D",
    DATA,
    "-l",
    logFile,
    "-o",
    `-p ${PORT} -k /tmp -c listen_addresses=127.0.0.1`,
    "-w",
    "start",
  ]);
  if (code !== 0) throw new Error(`pg_ctl start gagal, lihat ${logFile}`);
  console.log(`PostgreSQL berjalan di 127.0.0.1:${PORT}`);
}

function stop() {
  if (!fs.existsSync(path.join(DATA, "PG_VERSION"))) {
    console.log("Tidak ada cluster di", DATA);
    return;
  }
  if (!isRunning()) {
    console.log("PostgreSQL tidak sedang berjalan");
    return;
  }
  run(bin("pg_ctl"), ["-D", DATA, "-m", "fast", "-w", "stop"]);
  console.log("PostgreSQL dihentikan");
}

async function connect(database) {
  const url = new URL(DATABASE_URL);
  url.pathname = `/${database}`;
  const client = new Client({ connectionString: url.toString() });
  await client.connect();
  return client;
}

async function waitUntilReady() {
  for (let i = 0; i < 40; i++) {
    try {
      const client = await connect("postgres");
      await client.end();
      return;
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
  }
  throw new Error("PostgreSQL tidak merespons");
}

async function ensureDatabase() {
  if (!/^[a-z_][a-z0-9_]*$/.test(DB_NAME)) throw new Error("Nama database tidak valid");
  const client = await connect("postgres");
  const { rows } = await client.query("select 1 from pg_database where datname = $1", [DB_NAME]);
  if (rows.length === 0) {
    await client.query(`create database "${DB_NAME}"`);
    console.log(`database "${DB_NAME}" dibuat`);
  }
  await client.end();
}

// Supabase menyediakan schema auth dan role anon/authenticated. Untuk Postgres
// lokal, buat stub minimal agar migrasi RLS dapat diterapkan dan diuji.
async function ensureLocalStub() {
  const client = await connect(DB_NAME);
  await client.query(`
    create schema if not exists auth;
    create table if not exists auth.users (id uuid primary key);
    create or replace function auth.uid() returns uuid
      language sql stable
      as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    do $$
    begin
      if not exists (select 1 from pg_roles where rolname = 'anon') then
        create role anon nologin;
      end if;
      if not exists (select 1 from pg_roles where rolname = 'authenticated') then
        create role authenticated nologin;
      end if;
    end $$;
    grant usage on schema public to anon, authenticated;
  `);
  await client.end();
}

async function applyMigrations() {
  const dir = path.join(root, "supabase", "migrations");
  const files = fs
    .readdirSync(dir)
    .filter((name) => name.endsWith(".sql"))
    .sort();
  const client = await connect(DB_NAME);
  for (const file of files) {
    const sql = fs.readFileSync(path.join(dir, file), "utf8");
    await client.query(sql);
    console.log(`migrasi diterapkan: ${file}`);
  }
  await client.end();
}

async function applySeed() {
  const sql = fs.readFileSync(path.join(root, "supabase", "seed.sql"), "utf8");
  const client = await connect(DB_NAME);
  await client.query(sql);
  await client.end();
  console.log("seed diterapkan");
}

async function setup() {
  start();
  await waitUntilReady();
  await ensureDatabase();
  await ensureLocalStub();
  await applyMigrations();
  await applySeed();
}

async function reset() {
  stop();
  fs.rmSync(DATA, { recursive: true, force: true });
  console.log("data lama dihapus");
  await setup();
}

async function migrate() {
  start();
  await waitUntilReady();
  await ensureDatabase();
  await ensureLocalStub();
  await applyMigrations();
}

async function seed() {
  start();
  await waitUntilReady();
  await ensureDatabase();
  await applySeed();
}

const command = process.argv[2] || "status";
const commands = {
  setup,
  start,
  stop,
  reset,
  seed,
  migrate,
  status: async () => {
    console.log(isRunning() ? `berjalan di port ${PORT}` : "tidak berjalan");
  },
};

if (!commands[command]) {
  console.error(`Perintah tidak dikenal: ${command}`);
  console.error("Pilih: " + Object.keys(commands).join(", "));
  process.exit(1);
}

Promise.resolve(commands[command]()).catch((error) => {
  console.error("gagal:", error.message);
  process.exit(1);
});
