import "server-only";
import { promises as fs } from "fs";
import path from "path";
import postgres from "postgres";
import seed from "./seed.json";
import { randomUUID } from "crypto";
import type { Config, Dealer, Order, OrderStatus, Slab, StoredFile } from "./types";

/**
 * Storage. With DATABASE_URL set, data lives in Postgres (tables for settings, dealers, products, slabs, admins, orders and files, created on first use).
 * Without it, data lives in data/store.json — fine on one computer, NOT on Vercel or other serverless hosts.
 */
interface Store {
  getConfig(): Promise<Config>;
  saveConfig(c: Config): Promise<void>;
  addDealer(d: Dealer): Promise<void>;
  /** Admin logins (Postgres only; the local file store falls back to ADMIN_PASSWORD). */
  getAdmin(username: string): Promise<{ passwordHash: string } | null>;
  createAdmin(username: string, passwordHash: string): Promise<void>;
  touchAdmin(username: string): Promise<void>;
  addOrder(o: Omit<Order, "id" | "no">): Promise<Order>;
  listOrders(filter?: { dealerId?: string; status?: OrderStatus }): Promise<Order[]>;
  getOrder(id: number): Promise<Order | null>;
  setStatus(id: number, s: OrderStatus): Promise<Order | null>;
  saveFile(f: Omit<StoredFile, "id">): Promise<string>;
  getFile(id: string): Promise<StoredFile | null>;
  deleteFile(id: string): Promise<void>;
  addProof(orderId: number, fileId: string): Promise<Order | null>;
}

/** Fills in fields added after the first release (e.g. bank details) for databases created earlier. */
const normalise = (c: Config): Config => ({ ...c, payment: c.payment ?? seedConfig().payment });
const newId = () => randomUUID().replace(/-/g, "");

const seedConfig = (): Config => JSON.parse(JSON.stringify(seed)) as Config;
export const orderNo = (id: number) => "SW-" + String(id).padStart(5, "0");

/* ---------- Postgres ---------- */
const SCHEMA = [
  `create table if not exists app_settings (
    id int primary key check (id = 1),
    business text not null, wa text not null, prices_updated_at timestamptz,
    pay_name text, pay_bank text, pay_account text, pay_ifsc text, pay_account_type text, pay_upi text, qr_id text,
    created_at timestamptz not null default now(), updated_at timestamptz not null default now())`,
  `create table if not exists app_dealers (
    id text primary key, name text not null, city text not null default '', mobile text not null default '',
    active boolean not null default true, pin_hash text, sort_order int not null default 0,
    created_at timestamptz not null default now(), updated_at timestamptz not null default now())`,
  `alter table app_dealers add column if not exists pending boolean not null default false`,
  `create table if not exists app_products (
    id text primary key, type text not null, code text not null, description text not null,
    dp numeric(12,2) not null, active boolean not null default true, sort_order int not null default 0,
    created_at timestamptz not null default now(), updated_at timestamptz not null default now())`,
  `create table if not exists app_product_slabs (
    product_id text not null references app_products(id) on delete cascade,
    min_qty int not null, rupees_off numeric(12,2) not null, primary key (product_id, min_qty))`,
  `create table if not exists app_admins (
    id serial primary key, username text not null unique, password_hash text not null,
    active boolean not null default true, created_at timestamptz not null default now(), last_login_at timestamptz)`,
  `create table if not exists app_orders (id serial primary key, dealer_id text not null, status text not null, created_at timestamptz not null default now(), data jsonb not null)`,
  `create index if not exists app_orders_dealer on app_orders (dealer_id)`,
  `create table if not exists app_files (id text primary key, kind text not null, order_id int, dealer_id text, mime text not null, data bytea not null, created_at timestamptz not null default now())`,
];
const TABLES = ["app_settings", "app_dealers", "app_products", "app_product_slabs", "app_admins", "app_orders", "app_files"];

/** Writes the whole config into the settings / dealers / products / slabs tables (inside one transaction). */
async function writeConfig(q: postgres.Sql, c: Config) {
  const p = c.payment ?? seedConfig().payment!;
  await q`insert into app_settings (id, business, wa, prices_updated_at, pay_name, pay_bank, pay_account, pay_ifsc, pay_account_type, pay_upi, qr_id)
    values (1, ${c.business}, ${c.wa}, ${c.pricesUpdatedAt ?? null}, ${p.name}, ${p.bank}, ${p.account}, ${p.ifsc}, ${p.accountType}, ${p.upi ?? ""}, ${p.qrId ?? null})
    on conflict (id) do update set business = excluded.business, wa = excluded.wa, prices_updated_at = excluded.prices_updated_at,
      pay_name = excluded.pay_name, pay_bank = excluded.pay_bank, pay_account = excluded.pay_account, pay_ifsc = excluded.pay_ifsc,
      pay_account_type = excluded.pay_account_type, pay_upi = excluded.pay_upi, qr_id = excluded.qr_id, updated_at = now()`;

  const dealers = c.dealers.map((d, i) => ({ id: d.id, name: d.name, city: d.city ?? "", mobile: d.mobile ?? "", active: d.active, pending: !!d.pending, pin_hash: d.pinHash ?? null, sort_order: i }));
  if (dealers.length)
    await q`insert into app_dealers ${q(dealers)} on conflict (id) do update set name = excluded.name, city = excluded.city, mobile = excluded.mobile,
      active = excluded.active, pending = excluded.pending, pin_hash = excluded.pin_hash, sort_order = excluded.sort_order, updated_at = now()`;
  await q`delete from app_dealers where not (id = any(${dealers.map((d) => d.id)}::text[]))`;

  const products = c.products.map((x, i) => ({ id: x.id, type: x.type, code: x.code, description: x.desc, dp: x.dp, active: x.active, sort_order: i }));
  if (products.length)
    await q`insert into app_products ${q(products)} on conflict (id) do update set type = excluded.type, code = excluded.code, description = excluded.description,
      dp = excluded.dp, active = excluded.active, sort_order = excluded.sort_order, updated_at = now()`;
  await q`delete from app_products where not (id = any(${products.map((x) => x.id)}::text[]))`;

  await q`delete from app_product_slabs`;
  const slabs = c.products.flatMap((x) => (x.slabs ?? []).map(([min, off]) => ({ product_id: x.id, min_qty: min, rupees_off: off })));
  if (slabs.length) await q`insert into app_product_slabs ${q(slabs)} on conflict (product_id, min_qty) do update set rupees_off = excluded.rupees_off`;
}

function pgStore(url: string): Store {
  const g = globalThis as unknown as { __sql?: postgres.Sql; __sqlReady?: Promise<void> };
  const sql = (g.__sql ??= postgres(url, { max: 3, prepare: false }));
  const ready = (g.__sqlReady ??= (async () => {
    for (const s of SCHEMA) await sql.unsafe(s);
    // Supabase exposes the public schema over a REST API: with RLS on and no policies, only this server (the postgres role) can read these tables.
    for (const t of TABLES) await sql.unsafe(`alter table ${t} enable row level security`);
    const [{ n }] = await sql`select count(*)::int as n from app_settings`;
    if (n) return;
    // First start with the new tables: bring over the old single-JSON config if there is one (keeps dealer PINs), else the bundled price list.
    let cfg = seedConfig();
    const [{ r }] = await sql`select to_regclass('public.app_config')::text as r`;
    if (r) {
      const [old] = await sql`select data from app_config where id = 1`;
      if (old) cfg = normalise(old.data as Config);
    }
    await sql.begin((tx) => writeConfig(tx as unknown as postgres.Sql, cfg));
  })());
  const row = (r: { id: number; status: string; created_at: Date; data: Omit<Order, "id" | "no" | "status" | "createdAt"> }): Order => ({
    ...r.data,
    id: r.id,
    no: orderNo(r.id),
    status: r.status as OrderStatus,
    createdAt: new Date(r.created_at).toISOString(),
  });
  return {
    async getConfig() {
      await ready;
      // One query at a time: Supabase's transaction pooler hangs when several are sent together on one connection.
      const [s] = await sql`select * from app_settings where id = 1`;
      const dealers = await sql`select * from app_dealers order by sort_order, created_at`;
      const products = await sql`select * from app_products order by sort_order, created_at`;
      const slabs = await sql`select * from app_product_slabs order by min_qty`;
      const by = new Map<string, Slab[]>();
      for (const x of slabs) (by.get(x.product_id) ?? by.set(x.product_id, []).get(x.product_id)!).push([x.min_qty, Number(x.rupees_off)]);
      return {
        wa: s.wa,
        business: s.business,
        pricesUpdatedAt: s.prices_updated_at ? new Date(s.prices_updated_at).toISOString() : undefined,
        payment: { name: s.pay_name, bank: s.pay_bank, account: s.pay_account, ifsc: s.pay_ifsc, accountType: s.pay_account_type, upi: s.pay_upi ?? "", qrId: s.qr_id ?? undefined },
        dealers: dealers.map((d) => ({ id: d.id, name: d.name, city: d.city, mobile: d.mobile, active: d.active, pending: d.pending || undefined, pinHash: d.pin_hash ?? undefined })),
        products: products.map((x) => ({ id: x.id, type: x.type, code: x.code, desc: x.description, dp: Number(x.dp), active: x.active, slabs: by.get(x.id) ?? [] })),
      };
    },
    async saveConfig(c) {
      await ready;
      await sql.begin((tx) => writeConfig(tx as unknown as postgres.Sql, c));
    },
    async addDealer(d) {
      await ready;
      await sql`insert into app_dealers (id, name, city, mobile, active, pending, sort_order)
        values (${d.id}, ${d.name}, ${d.city}, ${d.mobile}, ${d.active}, ${!!d.pending}, (select coalesce(max(sort_order), 0) + 1 from app_dealers))`;
    },
    async getAdmin(username) {
      await ready;
      const [r] = await sql`select password_hash from app_admins where username = ${username} and active`;
      return r ? { passwordHash: r.password_hash as string } : null;
    },
    async createAdmin(username, passwordHash) {
      await ready;
      await sql`insert into app_admins (username, password_hash) values (${username}, ${passwordHash}) on conflict (username) do nothing`;
    },
    async touchAdmin(username) {
      await ready;
      await sql`update app_admins set last_login_at = now() where username = ${username}`;
    },
    async addOrder(o) {
      await ready;
      const { status, createdAt, ...data } = o;
      const [r] = await sql`insert into app_orders (dealer_id, status, created_at, data) values (${o.dealer.id}, ${status}, ${createdAt}, ${sql.json(data as never)}) returning *`;
      return row(r as never);
    },
    async listOrders(f = {}) {
      await ready;
      const rows = await sql`select * from app_orders where true
        ${f.dealerId ? sql`and dealer_id = ${f.dealerId}` : sql``}
        ${f.status ? sql`and status = ${f.status}` : sql``}
        order by id desc limit 500`;
      return rows.map((r) => row(r as never));
    },
    async getOrder(id) {
      await ready;
      const [r] = await sql`select * from app_orders where id = ${id}`;
      return r ? row(r as never) : null;
    },
    async setStatus(id, s) {
      await ready;
      const [r] = await sql`update app_orders set status = ${s} where id = ${id} returning *`;
      return r ? row(r as never) : null;
    },
    async saveFile(f) {
      await ready;
      const id = newId();
      await sql`insert into app_files (id, kind, order_id, dealer_id, mime, data) values (${id}, ${f.kind}, ${f.orderId ?? null}, ${f.dealerId ?? null}, ${f.mime}, ${f.data})`;
      return id;
    },
    async getFile(id) {
      await ready;
      const [r] = await sql`select * from app_files where id = ${id}`;
      return r ? { id: r.id, kind: r.kind, orderId: r.order_id ?? undefined, dealerId: r.dealer_id ?? undefined, mime: r.mime, data: Buffer.from(r.data) } : null;
    },
    async deleteFile(id) {
      await ready;
      await sql`delete from app_files where id = ${id}`;
    },
    async addProof(orderId, fileId) {
      await ready;
      const p = [{ id: fileId, at: new Date().toISOString() }];
      const [r] = await sql`update app_orders set data = jsonb_set(data, '{proofs}', coalesce(data->'proofs', '[]'::jsonb) || ${sql.json(p as never)}) where id = ${orderId} returning *`;
      return r ? row(r as never) : null;
    },
  };
}

/* ---------- JSON file (local use) ---------- */
function fileStore(): Store {
  const file = path.join(process.cwd(), "data", "store.json");
  const filesDir = path.join(process.cwd(), "data", "files");
  type Db = { config: Config; orders: Order[]; nextId: number };
  let queue: Promise<unknown> = Promise.resolve();
  async function read(): Promise<Db> {
    try {
      return JSON.parse(await fs.readFile(file, "utf8")) as Db;
    } catch {
      return { config: seedConfig(), orders: [], nextId: 1 };
    }
  }
  async function write(db: Db) {
    await fs.mkdir(path.dirname(file), { recursive: true });
    const tmp = file + ".tmp";
    await fs.writeFile(tmp, JSON.stringify(db, null, 1));
    await fs.rename(tmp, file);
  }
  // serialise writes so two quick saves cannot overwrite each other
  const update = <T>(fn: (db: Db) => T): Promise<T> => {
    const p = queue.then(async () => {
      const db = await read();
      const out = fn(db);
      await write(db);
      return out;
    });
    queue = p.catch(() => {});
    return p;
  };
  return {
    async getConfig() {
      return normalise((await read()).config);
    },
    saveConfig: (c) => update((db) => void (db.config = c)),
    addDealer: (d) => update((db) => void db.config.dealers.push(d)),
    getAdmin: async () => null,
    createAdmin: async () => {},
    touchAdmin: async () => {},
    addOrder: (o) =>
      update((db) => {
        const id = db.nextId++;
        const full: Order = { ...o, id, no: orderNo(id) };
        db.orders.push(full);
        return full;
      }),
    async listOrders(f = {}) {
      return (await read()).orders
        .filter((o) => (!f.dealerId || o.dealer.id === f.dealerId) && (!f.status || o.status === f.status))
        .sort((a, b) => b.id - a.id)
        .slice(0, 500);
    },
    async getOrder(id) {
      return (await read()).orders.find((o) => o.id === id) ?? null;
    },
    setStatus: (id, s) =>
      update((db) => {
        const o = db.orders.find((x) => x.id === id);
        if (o) o.status = s;
        return o ?? null;
      }),
    async saveFile(f) {
      const id = newId();
      await fs.mkdir(filesDir, { recursive: true });
      await fs.writeFile(path.join(filesDir, id), f.data);
      await fs.writeFile(path.join(filesDir, id + ".json"), JSON.stringify({ ...f, data: undefined }));
      return id;
    },
    async getFile(id) {
      if (!/^[a-f0-9]{32}$/.test(id)) return null;
      try {
        const meta = JSON.parse(await fs.readFile(path.join(filesDir, id + ".json"), "utf8"));
        return { ...meta, id, data: await fs.readFile(path.join(filesDir, id)) };
      } catch {
        return null;
      }
    },
    async deleteFile(id) {
      if (!/^[a-f0-9]{32}$/.test(id)) return;
      await fs.rm(path.join(filesDir, id), { force: true });
      await fs.rm(path.join(filesDir, id + ".json"), { force: true });
    },
    addProof: (orderId, fileId) =>
      update((db) => {
        const o = db.orders.find((x) => x.id === orderId);
        if (o) (o.proofs ??= []).push({ id: fileId, at: new Date().toISOString() });
        return o ?? null;
      }),
  };
}

let store: Store | null = null;
export function db(): Store {
  if (!store) {
    const url = process.env.DATABASE_URL?.trim();
    if (!url && process.env.VERCEL) throw new Error("DATABASE_URL is not set. Add a Postgres database before deploying.");
    store = url ? pgStore(url) : fileStore();
  }
  return store;
}
