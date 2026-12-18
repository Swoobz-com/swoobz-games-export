import { kenoRequestWager } from "@/components/casino/keno/keno-host-wire";
export const bad: bigint = kenoRequestWager({ risk: "classic", picks: "1", stakeMicro: 1 as unknown as string }).picks;
