import { InterruptHandler } from "../src/interruptHandler";

jest.useFakeTimers();

test("ignores backchannel while agent is speaking", () => {
  let interrupted = false;

  const handler = new InterruptHandler({
    gracePeriodMs: 200,
    callbacks: {
      isSpeaking: () => true,
      onInterrupt: () => { interrupted = true; }
    }
  });

  handler.onVADStart();
  handler.onSTTPartial("yeah");
  jest.advanceTimersByTime(250);

  expect(interrupted).toBe(false);
});

test("interrupts immediately when user says stop", () => {
  let interrupted = false;

  const handler = new InterruptHandler({
    callbacks: {
      isSpeaking: () => true,
      onInterrupt: () => { interrupted = true; }
    }
  });

  handler.onVADStart();
  handler.onSTTPartial("stop");

  expect(interrupted).toBe(true);
});

test("processes input normally when agent is silent", () => {
  let userInput = "";

  const handler = new InterruptHandler({
    callbacks: {
      isSpeaking: () => false,
      onConsumeUserInput: (t) => { userInput = t; }
    }
  });

  handler.onVADStart();
  handler.onSTTFinal("yeah");

  expect(userInput).toBe("yeah");
});
