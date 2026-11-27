import Database from "better-sqlite3";

type Pragma = Database.Database["pragma"];

const original = Object.getOwnPropertyDescriptor(Database.prototype, "pragma")
  ?.value as Pragma;

function pragma(database: Database.Database, ...args: Parameters<Pragma>) {
  return Reflect.apply(original, database, args);
}

Database.prototype.pragma = function capped(
  this: Database.Database,
  ...args: Parameters<Pragma>
) {
  const result = pragma(this, ...args);
  const pages = Number(pragma(this, "page_count", { simple: true }));
  pragma(this, `max_page_count = ${String(pages)}`);
  return result;
};
