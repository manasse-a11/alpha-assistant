import { Pool, type PoolClient, type QueryResult } from "pg";

type Rows<T> = { results: T[]; meta: { changes: number } };

function toPostgres(sql: string) {
  const ignore = /^\s*INSERT\s+OR\s+IGNORE\s+INTO/i.test(sql);
  let query = sql.replace(/^\s*INSERT\s+OR\s+IGNORE\s+INTO/i, "INSERT INTO");
  let index = 0;
  query = query.replace(/\?/g, () => "$" + (++index));
  if (ignore) query += " ON CONFLICT DO NOTHING";
  query = query.replace(/ESCAPE '\\\\'/g, "ESCAPE E'\\\\'");
  return query;
}

class Statement {
  private values: unknown[] = [];
  constructor(private pool: Pool, private sql: string) {}
  bind(...values: unknown[]) { this.values = values; return this; }
  private get query() { return toPostgres(this.sql); }
  async first<T = unknown>(): Promise<T | null> {
    const result = await this.pool.query(this.query, this.values);
    return (result.rows[0] as T) ?? null;
  }
  async all<T = unknown>(): Promise<Rows<T>> {
    const result = await this.pool.query(this.query, this.values);
    return { results: result.rows as T[], meta: { changes: result.rowCount || 0 } };
  }
  async run<T = unknown>(): Promise<Rows<T>> {
    const result = await this.pool.query(this.query, this.values);
    return { results: result.rows as T[], meta: { changes: result.rowCount || 0 } };
  }
  getSqlAndValues() { return { sql: this.query, values: this.values }; }
}

export class SupabaseD1Adapter {
  constructor(private pool: Pool) {}
  prepare(sql: string) { return new Statement(this.pool, sql); }
  async batch(statements: Statement[]) {
    const client: PoolClient = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const results: Rows<unknown>[] = [];
      for (const statement of statements) {
        const { sql, values } = statement.getSqlAndValues();
        const result: QueryResult = await client.query(sql, values);
        results.push({ results: result.rows, meta: { changes: result.rowCount || 0 } });
      }
      await client.query("COMMIT");
      return results;
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }
}

let pool: Pool | undefined;
export function getDatabase() {
  const connectionString = process.env.SUPABASE_DB_URL || process.env.DATABASE_URL;
  if (!connectionString) throw new Error("Missing SUPABASE_DB_URL. Add the Supabase Postgres connection string in Vercel environment variables.");
  if (!pool) {
    pool = new Pool({
      connectionString,
      ssl: { rejectUnauthorized: false },
      max: 3,
      idleTimeoutMillis: 10_000,
      connectionTimeoutMillis: 10_000,
      allowExitOnIdle: true,
    });
    // A background connection failure must be logged, not emitted as an
    // unhandled EventEmitter error that can terminate the Vercel function.
    pool.on("error", (error: Error) => {
      console.error("[Alpha DB] Idle PostgreSQL client error:", error.message);
    });
  }
  return new SupabaseD1Adapter(pool);
}
