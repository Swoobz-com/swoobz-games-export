const { f } = c;
return await f.evaluate(() => {
  const x = document.createElement("canvas").getContext("2d");
  x.font = "500 12px Rubik";
  const T = ["Runs 500 rounds, no loss limit. Tap STOP to end it.", "Runs 500 rounds, no loss limit.", "Tap STOP to end it.", "Runs 500 rounds, no loss", "limit. Tap STOP to end it.",
    "Runs 500 rounds. FIRE turns into STOP.", "Runs 500 rounds. FIRE turns", "No loss limit: runs 500 rounds", "or until you tap STOP.", "Runs 500 rounds. No loss limit:", "STOP ends the run early.", "Choose a loss limit, or Off.", "Choose how many rounds.", "Pick numbers first.",
    "Runs 500 rounds, no loss limit.", "Tap STOP to end the run early."];
  const s = document.createElement("canvas").getContext("2d");
  s.font = "500 10px Rubik";
  const t2 = ["next: Instant", "next: Normal", "next: Turbo", "Instant next", "tap: Instant"].map((t) => [t, +s.measureText(t).width.toFixed(1)]);
  return { hint: T.map((t) => [t, +x.measureText(t).width.toFixed(1)]), pill: t2 };
});
