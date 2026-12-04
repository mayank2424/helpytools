import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'sql-formatter',
  added: '2026-12-02',
  name: 'SQL formatter',
  category: 'dev',
  summary: 'Format and beautify SQL queries for PostgreSQL, MySQL, SQLite, SQL Server, BigQuery and more, with keyword case and indent options.',
  keywords: ['sql', 'format sql', 'sql beautifier', 'pretty print sql', 'query formatter', 'postgres', 'mysql', 'sqlite', 'tsql', 'bigquery', 'snowflake', 'indent sql', 'uppercase keywords'],
  accepts: ['.sql', 'application/sql', 'text/plain', '.txt'],
  outputs: ['application/sql'],
  wave: 1,
  steps: [
    'Paste a query, open a .sql file, or press Try an example.',
    'Pick your SQL dialect, keyword case and indent.',
    'Copy the formatted SQL or download it as a .sql file.',
  ],
  faq: [
    { q: 'Which databases does it understand?', a: 'Standard SQL plus the dialects of PostgreSQL, MySQL, MariaDB, SQLite, SQL Server (T-SQL), Oracle PL/SQL, BigQuery, Snowflake, Redshift, Spark, DuckDB, Trino, ClickHouse, Db2, Hive, TiDB, SingleStore and N1QL. Picking the right one helps with dialect-only syntax such as backtick names or @variables.' },
    { q: 'Does it check that my query is correct?', a: 'Only the shape of it. It reads the tokens and brackets well enough to lay the query out, and tells you where it got stuck, but it does not know your tables or run anything.' },
    { q: 'Is my SQL sent anywhere?', a: 'No. Formatting runs in your browser with the open source sql-formatter library.' },
  ],
};
