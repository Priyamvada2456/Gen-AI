type Callbacks = {
  onInterrupt?: () => void;
  onConsumeUserInput?: (text: string) => void;
  isSpeaking?: () => boolean;
  debug?: (msg: string) => void;
};

export class InterruptHandler {
  ignoredWords: Set<string>;
  interruptWords: Set<string>;
  gracePeriodMs: number;
  callbacks: Callbacks;

  private vadPending: boolean = false;
  private vadTimer?: NodeJS.Timeout;
  private collectedTranscriptParts: string[] = [];

  constructor(opts?: {
    ignoredWords?: string[],
    interruptWords?: string[],
    gracePeriodMs?: number,
    callbacks?: Callbacks,
  }) {
    this.ignoredWords = new Set((opts?.ignoredWords || ['yeah','ok','hmm','right','uh-huh']).map(w => w.toLowerCase()));
    this.interruptWords = new Set((opts?.interruptWords || ['stop','wait','no','hold','pause','cancel']).map(w => w.toLowerCase()));
    this.gracePeriodMs = opts?.gracePeriodMs ?? 300;
    this.callbacks = opts?.callbacks ?? {};
  }

  onVADStart() {
    this.vadPending = true;
    this.collectedTranscriptParts = [];
    this.debug(`VAD start (speaking=${this.isSpeaking()})`);

    if (!this.isSpeaking()) {
      this.vadPending = false;
      return;
    }

    this.vadTimer = setTimeout(() => {
      const joined = this.collectedTranscriptParts.join(' ').trim();
      this.decide(joined);
    }, this.gracePeriodMs);
  }

  onSTTPartial(partial: string) {
    if (!this.vadPending) return;
    if (!partial || !partial.trim()) return;

    this.collectedTranscriptParts.push(partial);
    this.debug(`STT partial: "${partial}"`);

    const text = this.collectedTranscriptParts.join(' ').toLowerCase();
    if (this.containsInterruptWord(text)) {
      this.debug('Interrupt detected from partial');
      this.triggerInterrupt();
    }
  }

  onSTTFinal(finalText: string) {
    if (!this.vadPending) {
      if (!this.isSpeaking()) {
        this.consume(finalText);
      }
      return;
    }

    this.collectedTranscriptParts.push(finalText);
    this.debug(`STT final: "${finalText}"`);
    this.decide(this.collectedTranscriptParts.join(' '));
  }

  private decide(transcript: string) {
    if (!this.isSpeaking()) {
      this.consume(transcript);
      this.clear();
      return;
    }

    const text = (transcript || '').toLowerCase().trim();
    if (!text) {
      this.clear();
      return;
    }

    if (this.containsInterruptWord(text)) {
      this.debug(`Interrupt word found in "${text}"`);
      this.triggerInterrupt();
      return;
    }

    const tokens = text.split(/\s+/).map(t => t.replace(/[^\w-]/g,''));
    const nonIgnored = tokens.filter(t => t && !this.ignoredWords.has(t));

    if (nonIgnored.length === 0) {
      this.debug(`Ignored backchannel "${text}"`);
      this.clear();
    } else {
      this.debug(`Non-ignored speech -> interrupt`);
      this.triggerInterrupt();
    }
  }

  private containsInterruptWord(text: string) {
    for (const w of this.interruptWords) {
      const re = new RegExp(`\\b${w}\\b`, 'i');
      if (re.test(text)) return true;
    }
    return false;
  }

  private triggerInterrupt() {
    if (this.callbacks.onInterrupt) this.callbacks.onInterrupt();
    this.clear();
  }

  private consume(text: string) {
    if (this.callbacks.onConsumeUserInput) {
      this.callbacks.onConsumeUserInput(text);
    }
  }

  private clear() {
    this.vadPending = false;
    if (this.vadTimer) clearTimeout(this.vadTimer);
    this.vadTimer = undefined;
    this.collectedTranscriptParts = [];
  }

  private isSpeaking(): boolean {
    return this.callbacks.isSpeaking ? this.callbacks.isSpeaking() : false;
  }

  private debug(msg: string) {
    if (this.callbacks.debug) this.callbacks.debug(`[InterruptHandler] ${msg}`);
  }
}
