// @vitest-environment node
/**
 * VERIFIER PROBE (read-only, deleted after the run) phase 4c: an invalid stored refused stake
 * floor is cleared without touching the rest of the row or any other lane, is reported once and
 * only once however often it is read, and a stored bound can never raise a stored floor.
 */
import { createServer, type Server } from "node:http";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { type Browser, chromium } from "@playwright/test";
import { afterAll, beforeAll, expect, it } from "vitest";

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
	if (!address || typeof address === "string")
		throw new Error("missing fixture port");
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

it("clears only the floor, only on its own lane, reports once and never raises a floor", async () => {
	const context = await browser.newContext();
	const page = await context.newPage();
	await page.goto(origin);
	const out = await page.evaluate(async () => {
		const api = window.OriginalsIntentKey;
		const bind = async (laneId: string, playerId: string, sessionId: bigint) => {
			const identity = {
				playerId,
				walletAddress: "11111111111111111111111111111111",
			};
			const made = await api.prepareNewIntentKey(identity);
			await api.bindIntentLane({
				...identity,
				openRequestId: made.openRequestId,
				laneId,
				sessionId,
				sessionPda: new Uint8Array(32).fill(Number(sessionId)),
				housePoolProgram: new Uint8Array(32).fill(3),
				intentPublicKey: made.intentPublicKey,
			});
		};
		const laneA = "42345678-1234-4234-8234-123456789abc";
		const laneB = "52345678-1234-4234-8234-123456789abc";
		await bind(laneA, "a7654321-1234-4234-8234-123456789abc".replace("a", "1"), 11n);
		await bind(laneB, "b7654321-1234-4234-8234-123456789abc".replace("b", "2"), 12n);
		const open = () =>
			new Promise<IDBDatabase>((done, fail) => {
				const request = indexedDB.open("swoobz-originals-v3-intent-keys");
				request.onsuccess = () => done(request.result);
				request.onerror = () => fail(request.error);
			});
		const rawRow = async (laneId: string): Promise<Record<string, unknown>> => {
			const db = await open();
			const row = await new Promise<Record<string, unknown>>((done, fail) => {
				const tx = db.transaction("keys", "readonly");
				const get = tx.objectStore("keys").index("laneId").get(laneId);
				get.onsuccess = () => done(get.result as Record<string, unknown>);
				get.onerror = () => fail(get.error);
			});
			db.close();
			return row;
		};
		const poke = async (laneId: string, value: unknown) => {
			const db = await open();
			await new Promise<void>((done, fail) => {
				const tx = db.transaction("keys", "readwrite");
				const get = tx.objectStore("keys").index("laneId").get(laneId);
				get.onsuccess = () => {
					const row = get.result as Record<string, unknown>;
					row.refusedStakeFloorMicro = value;
					tx.objectStore("keys").put(row);
				};
				tx.oncomplete = () => done();
				tx.onerror = () => fail(tx.error);
			});
			db.close();
		};
		const evidence = (nonce: bigint) => ({
			nonce,
			intentWire: new Uint8Array([7, 7]),
			outcomeSeed: new Uint8Array(32).fill(5),
			payoutMicro: 1_234n,
			shown: new Uint8Array([3]),
		});
		// Both lanes carry a real floor and real round evidence.
		await api.lowerLaneRefusedStakeFloor(laneA, 40_000_000n);
		await api.lowerLaneRefusedStakeFloor(laneB, 30_000_000n);
		await api.saveLaneRoundEvidence(laneA, evidence(1n));
		await api.saveLaneRoundEvidence(laneA, evidence(2n));
		await api.saveLaneRoundEvidence(laneB, evidence(1n));
		const keysBefore = Object.keys(await rawRow(laneA)).sort().join(",");
		// Lane A's floor is corrupted.
		await poke(laneA, { evil: true });
		let reports = 0;
		const readA = await api.readLaneRefusedStakeFloor(laneA, () => {
			reports++;
		});
		const second = await api.readLaneRefusedStakeFloor(laneA, () => {
			reports++;
		});
		const third = await api.readLaneRefusedStakeFloor(laneA, () => {
			reports++;
		});
		const rowA = await rawRow(laneA);
		const roundsA = await api.readLaneRoundEvidence(laneA);
		const floorB = await api.readLaneRefusedStakeFloor(laneB, () => {
			reports++;
		});
		const roundsB = await api.readLaneRoundEvidence(laneB);
		// Monotone lowering still works after a clear, and a huge floor never raises a stored one.
		const afterClearLow = (
			await api.lowerLaneRefusedStakeFloor(laneA, 9_000_000n)
		).toString();
		const tryRaise = (
			await api.lowerLaneRefusedStakeFloor(laneA, 12_000_000n)
		).toString();
		const tryHuge = (
			await api.lowerLaneRefusedStakeFloor(laneA, 10n ** 15n)
		).toString();
		const storedAfterHuge = (await rawRow(laneA)).refusedStakeFloorMicro;
		// The 12-digit bound itself is canonical and is kept.
		await poke(laneA, "999999999999");
		const boundRead = (await api.readLaneRefusedStakeFloor(laneA))?.toString();
		// A lane this device never bound: not a silent null, and no diagnostic.
		let ghostReports = 0;
		const ghost = await api
			.readLaneRefusedStakeFloor("62345678-1234-4234-8234-123456789abc", () => {
				ghostReports++;
			})
			.then(
				(floor) => `resolved ${String(floor)}`,
				(error: Error) => `throw ${error.message}`,
			);
		return {
			keysBefore,
			readA: readA === null ? "null" : readA.toString(),
			second: second === null ? "null" : second.toString(),
			third: third === null ? "null" : third.toString(),
			reports,
			keysAfter: Object.keys(rowA).sort().join(","),
			clearedValue: String(rowA.refusedStakeFloorMicro),
			laneAstill: rowA.laneId,
			sessionAstill: String(rowA.sessionId),
			roundsA: roundsA.length,
			roundsAnonces: roundsA.map((r) => r.nonce.toString()).join(","),
			roundsApayout: roundsA.map((r) => r.payoutMicro.toString()).join(","),
			floorB: floorB === null ? "null" : floorB.toString(),
			roundsB: roundsB.length,
			afterClearLow,
			tryRaise,
			tryHuge,
			storedAfterHuge: String(storedAfterHuge),
			boundRead,
			ghost,
			ghostReports,
		};
	});
	console.log(JSON.stringify(out, null, 1));
	expect(out).toMatchObject({
		readA: "null",
		second: "null",
		third: "null",
		reports: 1,
		clearedValue: "undefined",
		roundsA: 2,
		roundsAnonces: "1,2",
		roundsApayout: "1234,1234",
		floorB: "30000000",
		roundsB: 1,
		afterClearLow: "9000000",
		tryRaise: "9000000",
		tryHuge: "9000000",
		storedAfterHuge: "9000000",
		boundRead: "999999999999",
		ghostReports: 0,
	});
	expect(out.keysAfter).toBe(out.keysBefore);
	expect(out.ghost).toMatch(/^throw/);
	await context.close();
}, 90_000);
