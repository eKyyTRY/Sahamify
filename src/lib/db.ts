import { Pool, type QueryResultRow } from "pg";

declare global {
  var __ceksahamPool: Pool | undefined;
}

export function getPool(): Pool {
  if (!global.__ceksahamPool) {
    global.__ceksahamPool = new Pool({
      connectionString:
        process.env.DATABASE_URL ?? "postgresql://postgres@127.0.0.1:5433/ceksaham",
      max: 10,
    });
  }
  return global.__ceksahamPool;
}

export async function query<T extends QueryResultRow>(
  sql: string,
  params: unknown[] = [],
): Promise<T[]> {
  const result = await getPool().query<T>(sql, params);
  return result.rows;
}
