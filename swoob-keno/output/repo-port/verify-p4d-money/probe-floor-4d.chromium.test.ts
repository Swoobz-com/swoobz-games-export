// @vitest-environment node
/**
 * VERIFIER PROBE (read-only, deleted after the run) phase 4d: a refused stake floor of 0 is
 * stored, read back without a diagnostic, and kept against a later larger refusal; the
 * near-zero look-alikes ("00", "-0", " 0", "0.0", "+0", 0, "0n") stay invalid and are cleared
 * and reported once; a negative throws and leaves the stored floor alone; the 4b/4c lowering
 * invariants still hold.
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

it("stores and keeps a 0 floor, throws on a negative, and still only lowers", async () => {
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
		await bind(laneA, "17654321-1234-4234-8234-123456789abc", 11n);
		await bind(laneB, "27654321-1234-4234-8234-123456789abc", 12n);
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
		await api.saveLaneRoundEvidence(laneA, evidence(1n));
		await api.saveLaneRoundEvidence(laneA, evidence(2n));
		await api.lowerLaneRefusedStakeFloor(laneB, 30_000_000n);
		// 1. A 0 floor through the real write path.
		const zeroWrite = (
			await api.lowerLaneRefusedStakeFloor(laneA, 0n)
		).toString();
		const keysBefore = Object.keys(await rawRow(laneA)).sort().join(",");
		const zeroStored = String((await rawRow(laneA)).refusedStakeFloorMicro);
		let zeroReports = 0;
		const reads: string[] = [];
		for (let i = 0; i < 3; i++)
			reads.push(
				String(
					await api.readLaneRefusedStakeFloor(laneA, () => {
						zeroReports++;
					}),
				),
			);
		const zeroKept = String((await rawRow(laneA)).refusedStakeFloorMicro);
		// 2. A later, larger refusal must not raise it.
		const raiseSmall = (
			await api.lowerLaneRefusedStakeFloor(laneA, 7_000_000n)
		).toString();
		const raiseHuge = (
			await api.lowerLaneRefusedStakeFloor(laneA, 10n ** 15n)
		).toString();
		const afterRaises = String((await rawRow(laneA)).refusedStakeFloorMicro);
		// 3. A negative throws and changes nothing.
		const negatives: string[] = [];
		for (const value of [-1n, -7_000_000n, -(10n ** 15n)])
			negatives.push(
				await api.lowerLaneRefusedStakeFloor(laneA, value).then(
					() => "stored",
					(error: Error) => `throw ${error.message}`,
				),
			);
		const afterNegatives = String((await rawRow(laneA)).refusedStakeFloorMicro);
		const keysAfter = Object.keys(await rawRow(laneA)).sort().join(",");
		const roundsA = (await api.readLaneRoundEvidence(laneA))
			.map((r) => `${r.nonce}:${r.payoutMicro}`)
			.join(",");
		// 4. Lane B untouched by all of it.
		let bReports = 0;
		const floorB = String(
			await api.readLaneRefusedStakeFloor(laneB, () => {
				bReports++;
			}),
		);

		// 5. The near-zero look-alikes, poked straight into the row.
		const lookAlikes: Record<string, string> = {};
		for (const [name, value] of [
			["raw-zero", "0"],
			["double-zero", "00"],
			["minus-zero", "-0"],
			["space-zero", " 0"],
			["zero-point-zero", "0.0"],
			["plus-zero", "+0"],
			["zero-trailing-space", "0 "],
			["number-zero", 0],
			["bigint-text", "0n"],
			["zero-exponent", "0e0"],
		] as Array<[string, unknown]>) {
			await poke(laneA, value);
			let reports = 0;
			const read = String(
				await api.readLaneRefusedStakeFloor(laneA, () => {
					reports++;
				}),
			);
			const after = String((await rawRow(laneA)).refusedStakeFloorMicro);
			const again = String(await api.readLaneRefusedStakeFloor(laneA));
			lookAlikes[name] = `${read} stored=${after} reports=${reports} again=${again}`;
		}

		// 6. The 4b/4c lowering ladder, after all the churn.
		await poke(laneA, undefined);
		const ladder = [
			(await api.lowerLaneRefusedStakeFloor(laneA, 40_000_000n)).toString(),
			(await api.lowerLaneRefusedStakeFloor(laneA, 50_000_000n)).toString(),
			(await api.lowerLaneRefusedStakeFloor(laneA, 9_000_000n)).toString(),
			(await api.lowerLaneRefusedStakeFloor(laneA, 10n ** 15n)).toString(),
			(await api.lowerLaneRefusedStakeFloor(laneA, 0n)).toString(),
			(await api.lowerLaneRefusedStakeFloor(laneA, 1n)).toString(),
		].join(",");
		const ladderStored = String((await rawRow(laneA)).refusedStakeFloorMicro);
		return {
			keysBefore,
			keysAfter,
			zeroWrite,
			zeroStored,
			reads: reads.join(","),
			zeroReports,
			zeroKept,
			raiseSmall,
			raiseHuge,
			afterRaises,
			negatives: negatives.join(","),
			afterNegatives,
			roundsA,
			floorB,
			bReports,
			lookAlikes,
			ladder,
			ladderStored,
		};
	});
	console.log(JSON.stringify(out, null, 1));
	const cleared = "null stored=undefined reports=1 again=null";
	expect(out).toMatchObject({
		zeroWrite: "0",
		zeroStored: "0",
		reads: "0,0,0",
		zeroReports: 0,
		zeroKept: "0",
		raiseSmall: "0",
		raiseHuge: "0",
		afterRaises: "0",
		negatives: [
			"throw originals intent key: invalid_record",
			"throw originals intent key: invalid_record",
			"throw originals intent key: invalid_record",
		].join(","),
		afterNegatives: "0",
		roundsA: "1:1234,2:1234",
		floorB: "30000000",
		bReports: 0,
		lookAlikes: {
			"raw-zero": "0 stored=0 reports=0 again=0",
			"double-zero": cleared,
			"minus-zero": cleared,
			"space-zero": cleared,
			"zero-point-zero": cleared,
			"plus-zero": cleared,
			"zero-trailing-space": cleared,
			"number-zero": cleared,
			"bigint-text": cleared,
			"zero-exponent": cleared,
		},
		ladder: "40000000,40000000,9000000,9000000,0,0",
		ladderStored: "0",
	});
	expect(out.keysAfter).toBe(out.keysBefore);
	await context.close();
}, 120_000);
