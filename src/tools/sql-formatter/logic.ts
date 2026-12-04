/** SQL formatting via sql-formatter (loaded on demand) plus friendly error messages. */

export type KeywordCase = 'preserve' | 'upper' | 'lower';
export type SqlIndent = '2' | '4' | 'tab';

export interface SqlOptions { dialect: string; keywordCase: KeywordCase; indent: SqlIndent }

export const DIALECTS: { value: string; label: string }[] = [
  { value: 'sql', label: 'Standard SQL' }, { value: 'postgresql', label: 'PostgreSQL' }, { value: 'mysql', label: 'MySQL' },
  { value: 'mariadb', label: 'MariaDB' }, { value: 'sqlite', label: 'SQLite' }, { value: 'transactsql', label: 'SQL Server (T-SQL)' },
  { value: 'plsql', label: 'Oracle PL/SQL' }, { value: 'bigquery', label: 'BigQuery' }, { value: 'snowflake', label: 'Snowflake' },
  { value: 'redshift', label: 'Redshift' }, { value: 'spark', label: 'Spark SQL' }, { value: 'duckdb', label: 'DuckDB' },
  { value: 'trino', label: 'Trino and Presto' }, { value: 'clickhouse', label: 'ClickHouse' }, { value: 'db2', label: 'Db2' },
  { value: 'hive', label: 'Hive' }, { value: 'tidb', label: 'TiDB' }, { value: 'singlestoredb', label: 'SingleStore' }, { value: 'n1ql', label: 'N1QL (Couchbase)' },
];

/** Turn sql-formatter's long parser message into one plain sentence. */
export function friendlySqlError(message: string): string {
  const first = message.split('\n')[0];
  const pos = first.match(/at line (\d+) column (\d+)/);
  const where = pos ? ` at line ${pos[1]}, column ${pos[2]}` : '';
  if (/«EOF»/.test(first)) return `This SQL ends too early${where}: a bracket or statement is not finished.`;
  const tok = first.match(/Unexpected "([\s\S]*?)"/);
  if (tok) {
    const near = tok[1].trim().slice(0, 24);
    const hint = /^['"`[]/.test(near) ? ' Check that every quote is closed.' : ' Check the dialect and the syntax there.';
    return `Could not read this SQL${where}, near ${near}.${hint}`;
  }
  return `Could not format this SQL${where}. Check the dialect and that brackets and quotes are closed.`;
}

export async function formatSql(sql: string, o: SqlOptions): Promise<string> {
  const { format } = await import('sql-formatter');
  return format(sql, {
    language: o.dialect as 'sql',
    keywordCase: o.keywordCase,
    tabWidth: o.indent === 'tab' ? 2 : Number(o.indent),
    useTabs: o.indent === 'tab',
    linesBetweenQueries: 1,
  });
}
