import type { Sql, SqlValue } from "../../packages/core/src/sql";

/** The Durable Object's SQLite, behind the core's synchronous Sql interface. */
export function doSql(storage: DurableObjectStorage): Sql {
  let depth = 0;
  return {
    exec<T>(query: string, ...params: SqlValue[]): T[] {
      return storage.sql.exec(query, ...params).toArray() as T[];
    },
    transaction<T>(fn: () => T): T {
      if (depth > 0) return fn();
      depth++;
      try {
        return storage.transactionSync(fn);
      } finally {
        depth--;
      }
    },
  };
}
