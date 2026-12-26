import { connect, migrate } from "./index";
const db = await connect(process.env.DATABASE_URL, ".data");
try {
  await migrate(db);
  console.log("Migrations current");
} finally {
  await db.close();
}
