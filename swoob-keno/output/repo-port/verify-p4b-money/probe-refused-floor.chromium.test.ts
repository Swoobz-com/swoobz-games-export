// @vitest-environment node
/**
 * VERIFIER PROBE (read-only, deleted after the run): the keno refused stake floor under hostile
 * IndexedDB row values, a second lane, and a negative / oversized write.
 */
import { createServer, type Server } from "node:http";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { type Browser, chromium } from "@playwright/test";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

declare global {
	interface Window {
		OriginalsIntentKey: typeof import("./session-intent-key.client");
	}
}

const require = createRequire(import.meta.url);
const esbuild = require(
	createRequire(require.resolve("vitest/package.json")).resolve("esbuild"),
) as {
	build(options: {
		entryPoints: string[];
		bundle: boolean;
		platform: "browser";
		format: "iife";
		globalName: string;
		write: boolean;
	}): Promise<{ outputFiles: Array<{ text: string }> }>;
};
let browser: Browser;
let server: Server;
let origin: string;

beforeAll(async () => {
	const bundle = await esbuild.build({
		entryPoints: [
			resolve(
				process.cwd(),
				"lib/originals/session/session-intent-key.client.ts",
			),
		],
		bundle: true,
		platform: "browser",
		format: "iife",
		globalName: "OriginalsIntentKey",
		write: false,
	});
	const script = bundle.outputFiles[0]?.text;
	if (!script) throw new Error("missing browser bundle");
	server = createServer((_request, response) => {
		response.setHeader("Content-Type", "text/html; charset=utf-8");
		response.end(`<script>${script}</script>`);
	});
	await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
	const address = server.address();
	if (!address || typeof address === "string") throw new Error("no port");
	origin = `http://127.0.0.1:${address.port}`;
	browser = await chromium.launch({
		headless: true,
		executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
	});
}, 60_000);
afterAll(async () => {
	await browser?.close();
	await new Promise<void>((done) => server?.close(() => done()));
});

const LANE_A = "32345678-1234-4234-8234-123456789abc";
const LANE_B = "42345678-1234-4234-8234-123456789abc";

describe("keno refused stake floor, hostile storage", () => {
	it("hostile row values, a second lane and a bad write", async () => {
		const context = await browser.newContext();
		const page = await context.newPage();
		await page.goto(origin);
		const out = await page.evaluate(
			async ([laneA, laneB]) => {
				const api = window.OriginalsIntentKey;
				const bind = async (laneId: string, seed: number) => {
					const identity = {
						playerId: `${seed}7654321-1234-4234-8234-123456789abc`,
						walletAddress: "11111111111111111111111111111111",
					};
					const made = await api.prepareNewIntentKey(identity);
					await api.bindIntentLane({
						...identity,
						openRequestId: made.openRequestId,
						laneId,
						sessionId: BigInt(seed),
						sessionPda: new Uint8Array(32).fill(seed),
						housePoolProgram: new Uint8Array(32).fill(3),
						intentPublicKey: made.intentPublicKey,
					});
				};
				const open = () =>
					new Promise<IDBDatabase>((res, rej) => {
						const r = indexedDB.open("swoobz-originals-v3-intent-keys");
						r.onsuccess = () => res(r.result);
						r.onerror = () => rej(r.error);
					});
				const patch = async (laneId: string, value: unknown) => {
					const db = await open();
					await new Promise<void>((res, rej) => {
						const tx = db.transaction("keys", "readwrite");
						const g = tx.objectStore("keys").index("laneId").get(laneId);
						g.onsuccess = () => {
							const row = g.result as Record<string, unknown> | undefined;
							if (!row) {
								rej(new Error("no row"));
								return;
							}
							if (value === undefined) delete row.refusedStakeFloorMicro;
							else row.refusedStakeFloorMicro = value;
							tx.objectStore("keys").put(row);
						};
						tx.oncomplete = () => res();
						tx.onerror = () => rej(tx.error);
						tx.onabort = () => rej(new Error("abort"));
					});
					db.close();
				};
				const read = async (laneId: string) => {
					try {
						const v = await api.readLaneRefusedStakeFloor(laneId);
						return v === null ? "null" : v.toString();
					} catch (error) {
						return `THROW ${(error as Error).message}`;
					}
				};
				const lower = async (laneId: string, micro: bigint) => {
					try {
						return (await api.lowerLaneRefusedStakeFloor(laneId, micro)).toString();
					} catch (error) {
						return `THROW ${(error as Error).message}`;
					}
				};
				await bind(laneA, 3);
				const unboundRead = await read(laneB);
				const hostile: Record<string, string> = {};
				const values: Array<[string, unknown]> = [
					["garbage-string", "abc"],
					["negative", "-5000000"],
					["float", "1.5"],
					["zero", "0"],
					["twenty-digits", "99999999999999999999"],
					["twentyone-digits", "100000000000000000000"],
					["number-not-string", 7_000_000],
					["null-value", null],
					["object", { a: 1 }],
					["leading-zero", "0070"],
					["empty", ""],
					["whitespace", " 7000000 "],
				];
				for (const [name, value] of values) {
					await patch(laneA, value);
					hostile[name] = await read(laneA);
				}
				// A hostile prior must not block a real refusal from being stored.
				await patch(laneA, "abc");
				const lowerOverGarbage = await lower(laneA, 50_000_000n);
				const afterGarbage = await read(laneA);
				// A huge (rung-reopening) prior must be replaced by a real, lower refusal.
				await patch(laneA, "99999999999999999999");
				const lowerOverHuge = await lower(laneA, 9_000_000n);
				const afterHuge = await read(laneA);
				// Monotone: a larger refusal never raises the floor.
				const raise = await lower(laneA, 80_000_000n);
				// Bad writes.
				const negativeWrite = await lower(laneA, -1n);
				const hugeWrite = await lower(laneA, 10n ** 20n);
				const afterBadWrites = await read(laneA);
				// A second lane: its own row, no leak either way.
				await bind(laneB, 5);
				const laneBEmpty = await read(laneB);
				const laneBLower = await lower(laneB, 1_000_000n);
				const laneAStill = await read(laneA);
				// A missing field reads as no floor.
				await patch(laneA, undefined);
				const missing = await read(laneA);
				return {
					unboundRead,
					hostile,
					lowerOverGarbage,
					afterGarbage,
					lowerOverHuge,
					afterHuge,
					raise,
					negativeWrite,
					hugeWrite,
					afterBadWrites,
					laneBEmpty,
					laneBLower,
					laneAStill,
					missing,
				};
			},
			[LANE_A, LANE_B] as const,
		);
		console.log(JSON.stringify(out, null, 2));
		// A lane this device never bound has no floor to read (fail-closed, not a silent 0).
		expect(out.unboundRead.startsWith("THROW")).toBe(true);
		// Monotone and lane-scoped.
		expect(out.lowerOverGarbage).toBe("50000000");
		expect(out.afterGarbage).toBe("50000000");
		expect(out.lowerOverHuge).toBe("9000000");
		expect(out.afterHuge).toBe("9000000");
		expect(out.raise).toBe("9000000");
		expect(out.negativeWrite.startsWith("THROW")).toBe(true);
		expect(out.hugeWrite.startsWith("THROW")).toBe(true);
		expect(out.afterBadWrites).toBe("9000000");
		expect(out.laneBEmpty).toBe("null");
		expect(out.laneBLower).toBe("1000000");
		expect(out.laneAStill).toBe("9000000");
		expect(out.missing).toBe("null");
		await context.close();
	}, 120_000);
});
