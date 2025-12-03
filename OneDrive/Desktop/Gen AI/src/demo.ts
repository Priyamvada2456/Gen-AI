import { InterruptHandler } from "./interruptHandler";

// 🧠 Fake agent for testing
const mockAgent = {
  speaking: true,
  stopImmediately: () => {
    mockAgent.speaking = false;
    console.log("🛑 Agent stopped speaking!");
  },
  handleUserUtterance: (t: string) => {
    console.log("🧑 User input received:", t);
  }
};

// 🛠️ Create handler
const ih = new InterruptHandler({
  ignoredWords: ["yeah", "ok", "hmm", "right", "uh-huh"],
  interruptWords: ["stop", "wait", "no", "hold", "pause", "cancel"],
  gracePeriodMs: 300,
  callbacks: {
    isSpeaking: () => mockAgent.speaking,
    onInterrupt: () => mockAgent.stopImmediately(),
    onConsumeUserInput: (t) => mockAgent.handleUserUtterance(t),
    debug: (m) => console.log(m)
  }
});

// ✅ SCENARIO 1 — agent speaking + user says "yeah"
console.log("\n--- SCENARIO 1: Agent speaking, user says 'yeah' ---");
ih.onVADStart();
ih.onSTTPartial("yeah");

// ✅ SCENARIO 2 — agent speaking + user says "stop"
setTimeout(() => {
  console.log("\n--- SCENARIO 2: Agent speaking, user says 'stop' ---");
  mockAgent.speaking = true;
  ih.onVADStart();
  ih.onSTTPartial("stop");
}, 800);
