import { createRoot } from "react-dom/client";
import { KenoScene } from "@/components/casino/keno/KenoScene";
import { KENO_FAIR_PRACTICE_VIEW, kenoFairOpenView } from "@/components/casino/keno/keno-fair-view";
import { createKenoPracticeSeeds, createKenoPracticeTransport } from "@/components/casino/keno/keno-practice-seeds";

const params = new URLSearchParams(location.search);
const mode = params.get("mode") === "usdc" ? "usdc" : "practice";
const base = createKenoPracticeTransport(() => createKenoPracticeSeeds(window));
const transport = mode === "usdc" ? { ...base, currency: "USDC" as const } : base;
const big = Array(10).fill("1000000000");
const limits = { table: { classic: big, low: big, medium: big, high: big } };
const fairView = async () =>
	mode === "usdc"
		? kenoFairOpenView("ab".repeat(32), 0)
		: KENO_FAIR_PRACTICE_VIEW;
createRoot(document.getElementById("root") as HTMLElement).render(
	<div style={{ height: "100vh", width: "100vw", position: "fixed", inset: 0 }}>
		<KenoScene
			transport={transport}
			fairView={fairView}
			hostMarksPractice={params.get("demo") === "1"}
			{...(mode === "usdc" ? { limits } : {})}
		/>
	</div>,
);
