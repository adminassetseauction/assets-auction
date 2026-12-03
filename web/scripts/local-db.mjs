// Local Postgres for testing: an embedded PGlite served over the Postgres wire protocol.
// Data lives outside the project (~/.auction-pglite): inside it, every write would trigger the Next dev watcher and reload the page.
import { homedir } from "node:os";
import { join } from "node:path";
import { createConnection } from "node:net";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";

// A second copy must not touch the data folder the first one has open: that corrupts it.
const taken = await new Promise((done) => createConnection({ port: 54329, host: "127.0.0.1" }).on("connect", function () { this.end(); done(true); }).on("error", () => done(false)));
if (taken) { console.log("The local database is already running on port 54329. Nothing to do."); process.exit(0); }

const db = await PGlite.create(join(homedir(), ".auction-pglite"));
await new PGLiteSocketServer({ db, port: 54329, host: "127.0.0.1" }).start();
console.log("Local Postgres on postgres://postgres@127.0.0.1:54329/postgres (Ctrl+C to stop)");
