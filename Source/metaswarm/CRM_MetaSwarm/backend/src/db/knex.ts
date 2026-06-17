import knexLib from "knex";

const DATABASE_URL = process.env["DATABASE_URL"];

if (DATABASE_URL === undefined || DATABASE_URL === "") {
  throw new Error("DATABASE_URL environment variable is required");
}

const knex = knexLib({
  client: "pg",
  connection: DATABASE_URL,
  pool: {
    min: 2,
    max: 10,
  },
  migrations: {
    directory: "./migrations",
    extension: "ts",
  },
});

export default knex;
