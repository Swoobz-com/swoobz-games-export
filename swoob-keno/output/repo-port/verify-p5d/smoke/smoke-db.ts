// Throwaway local Postgres for the P5b Next smoke: the repo's own canonical-schema
// testcontainer (swoobz/pg-bootstrap:18, full migration chain, loopback only), with a
// local-only password on the player_app runtime role. Prints the DATABASE_URL, then
// stays up until this process is killed; testcontainers' reaper removes the container.
// No real secret is used anywhere.
import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import { startCanonicalSchemaContainer } from "file:///C:/Users/Erstr/swoobz-keno/packages/db/src/test-utils/canonical-schema-testcontainer.helpers.ts";

const pw = randomBytes(12).toString("hex");
const c = await startCanonicalSchemaContainer({
	database: "swoobz_p5dv_smoke",
	loopbackOnly: true,
	containerName: `keno-p5dv-smoke-${process.pid}`,
});
await c.sql.unsafe(`ALTER ROLE player_app PASSWORD '${pw}'`);
const url = new URL(c.container.getConnectionUri());
url.username = "player_app";
url.password = pw;
writeFileSync(process.argv[2] ?? "smoke-db-url.txt", url.toString());
console.log(`smoke db ready on port ${url.port} (container ${c.container.getName()})`);
const stop = async () => {
	await c.teardown().catch(() => {});
	process.exit(0);
};
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
setInterval(() => {}, 60_000);
