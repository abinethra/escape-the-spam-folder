// Escape the Spam Folder — Complete Vanilla JS Game Engine

// Core game state
const state = {
  currentRoom: null,
  trust: 3,
  triedChoices: [],
  lessonsLearned: [],
};

let storyData = null;
let choiceLocked = false;
let isTransitioning = false;
let revealTimers = [];
let lastEndingKey = null;
let soundEnabled = true;
let audioCtx = null;

// Cache main screen & UI elements
const els = {
  startScreen: document.getElementById("start-screen"),
  gameScreen: document.getElementById("game-screen"),
  endingScreen: document.getElementById("ending-screen"),
  recapScreen: document.getElementById("recap-screen"),

  gameHeader: document.querySelector(".game-header"),
  gameMain: document.querySelector(".game-main"),
  soundToggleBtn: document.getElementById("sound-toggle-btn"),

  startBtn: document.getElementById("start-btn"),
  restartBtn: document.getElementById("restart-btn"),
  recapRestartBtn: document.getElementById("recap-restart-btn"),
  recapBtn: document.getElementById("recap-btn"),
  backToEndingBtn: document.getElementById("back-to-ending-btn"),
  copyResultBtn: document.getElementById("copy-result-btn"),

  roomProgress: document.getElementById("room-progress"),
  progressTrack: document.querySelector(".progress-track"),
  progressFill: document.getElementById("progress-fill"),
  trustDisplay: document.getElementById("trust-display"),
  tricksLearned: document.getElementById("tricks-learned"),

  roomTitle: document.getElementById("room-title"),
  roomTactic: document.getElementById("room-tactic"),
  roomNarrative: document.getElementById("room-narrative"),

  scamSender: document.getElementById("scam-sender"),
  scamSubject: document.getElementById("scam-subject"),
  scamBody: document.getElementById("scam-body"),

  choicesContainer: document.getElementById("choices-container"),
  outcomeBox: document.getElementById("outcome-box"),
  outcomeText: document.getElementById("outcome-text"),
  lessonText: document.getElementById("lesson-text"),
  revealFlagsBtn: document.getElementById("reveal-flags-btn"),
  nextBtn: document.getElementById("next-btn"),

  redFlagsPanel: document.getElementById("red-flags-panel"),
  flagsSender: document.getElementById("flags-sender"),
  flagsSubject: document.getElementById("flags-subject"),
  flagsBody: document.getElementById("flags-body"),
  redFlagsList: document.getElementById("red-flags-list"),

  endingTitle: document.getElementById("ending-title"),
  endingParagraph: document.getElementById("ending-paragraph"),
  endingClosing: document.getElementById("ending-closing"),
  endingTrust: document.getElementById("ending-trust"),

  recapRank: document.getElementById("recap-rank"),
  recapStats: document.getElementById("recap-stats"),
  recapLessons: document.getElementById("recap-lessons"),
  copyStatus: document.getElementById("copy-status"),
  loadError: document.getElementById("load-error"),
};

// Switch which top-level screen is visible
function showScreen(screenEl) {
  [els.startScreen, els.gameScreen, els.endingScreen, els.recapScreen].forEach(
    (screen) => {
      if (screen) screen.hidden = screen !== screenEl;
    }
  );
}

// Clear any running red-flag animation timers
function clearRevealTimers() {
  revealTimers.forEach((id) => clearTimeout(id));
  revealTimers = [];
}

// Look up a room object by its id
function getRoomById(roomId) {
  return storyData.rooms.find((room) => room.id === roomId) || null;
}

// Update the trust meter UI
function updateTrustUI() {
  if (!els.trustDisplay) return;
  els.trustDisplay.textContent = `Trust: ${state.trust} / 3`;
  els.trustDisplay.dataset.trust = String(state.trust);
}

// Update footer "Tricks learned: X of 6"
function updateTricksUI() {
  if (!els.tricksLearned || !storyData) return;
  els.tricksLearned.textContent = `Tricks learned: ${state.lessonsLearned.length} of ${storyData.rooms.length}`;
}

// Lazy-create Web Audio context on user interaction
function getAudioContext() {
  if (!soundEnabled) return null;
  if (!audioCtx) {
    const AudioContextClass =
      window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return null;
    audioCtx = new AudioContextClass();
  }
  if (audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

// Play a single synthesized tone
function playNote(ctx, freq, startOffset, duration, type = "sine", gainPeak = 0.08) {
  const now = ctx.currentTime + startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + duration + 0.02);
}

// Trigger short sound cues with zero audio files
function playSound(kind) {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    if (kind === "safe") {
      playNote(ctx, 523.25, 0, 0.12, "triangle", 0.08);
      playNote(ctx, 659.25, 0.09, 0.18, "triangle", 0.08);
    } else if (kind === "unsafe") {
      playNote(ctx, 220, 0, 0.14, "sawtooth", 0.06);
      playNote(ctx, 146.83, 0.12, 0.22, "sawtooth", 0.06);
    } else if (kind === "flag") {
      playNote(ctx, 740, 0, 0.05, "sine", 0.04);
    } else if (kind === "win") {
      playNote(ctx, 523.25, 0, 0.12, "triangle", 0.08);
      playNote(ctx, 659.25, 0.1, 0.12, "triangle", 0.08);
      playNote(ctx, 783.99, 0.2, 0.26, "triangle", 0.09);
    } else if (kind === "lose") {
      playNote(ctx, 293.66, 0, 0.16, "sawtooth", 0.06);
      playNote(ctx, 246.94, 0.15, 0.16, "sawtooth", 0.06);
      playNote(ctx, 196.0, 0.3, 0.3, "sawtooth", 0.06);
    }
  } catch {
    // Ignore audio errors if blocked by browser policy
  }
}

// Toggle sound mute state
function toggleSound() {
  soundEnabled = !soundEnabled;
  if (els.soundToggleBtn) {
    els.soundToggleBtn.setAttribute("aria-pressed", String(soundEnabled));
    els.soundToggleBtn.textContent = soundEnabled ? "Sound: On" : "Sound: Off";
  }
  if (soundEnabled) playSound("flag");
}

// Trigger short shake animation on trust loss
function triggerTrustShake() {
  if (!els.gameHeader) return;
  els.gameHeader.classList.remove("is-shaking");
  void els.gameHeader.offsetWidth; // Restart animation cleanly
  els.gameHeader.classList.add("is-shaking");
}

// Allow pressing 1, 2, or 3 to pick a choice
function handleKeydown(event) {
  if (!els.gameScreen || els.gameScreen.hidden) return;
  if (choiceLocked || isTransitioning) return;
  if (event.ctrlKey || event.metaKey || event.altKey) return;

  const index = ["1", "2", "3"].indexOf(event.key);
  if (index === -1) return;

  const buttons = els.choicesContainer.querySelectorAll(".choice-btn");
  if (buttons[index] && !buttons[index].disabled) {
    event.preventDefault();
    buttons[index].click();
  }
}

// Load story.json and wire up event listeners
async function initGame() {
  try {
    const response = await fetch("story.json");
    if (!response.ok) {
      throw new Error(`Failed to load story.json (${response.status})`);
    }
    storyData = await response.json();

    els.startBtn?.addEventListener("click", startGame);
    els.restartBtn?.addEventListener("click", restartGame);
    els.recapRestartBtn?.addEventListener("click", restartGame);
    els.recapBtn?.addEventListener("click", showRecap);
    els.copyResultBtn?.addEventListener("click", copyResultToClipboard);
    els.soundToggleBtn?.addEventListener("click", toggleSound);
    els.backToEndingBtn?.addEventListener("click", () => {
      showScreen(els.endingScreen);
      els.endingTitle?.focus();
    });
    els.revealFlagsBtn?.addEventListener("click", () => {
      const room = getRoomById(state.currentRoom);
      if (room) revealRedFlags(room);
    });
    els.nextBtn?.addEventListener("click", handleNextClick);
    document.addEventListener("keydown", handleKeydown);

    showScreen(els.startScreen);
  } catch (error) {
    if (els.loadError) {
      els.loadError.textContent =
        "Could not load story.json. Make sure you are serving the files over HTTP.";
      els.loadError.hidden = false;
    }
    console.error(error);
  }
}

// Reset state and enter the first room
function startGame() {
  if (!storyData || !storyData.rooms.length) return;

  clearRevealTimers();
  isTransitioning = false;
  lastEndingKey = null;

  state.currentRoom = storyData.rooms[0].id;
  state.trust = 3;
  state.triedChoices = [];
  state.lessonsLearned = [];

  updateTrustUI();
  updateTricksUI();
  showScreen(els.gameScreen);
  renderRoom();
  els.roomTitle?.focus();
}

// Restart from room 1 with fresh state
function restartGame() {
  startGame();
}

// Render the active room's narrative, scam message card, and 3 choices
function renderRoom() {
  const room = getRoomById(state.currentRoom);
  if (!room) {
    showEnding();
    return;
  }

  clearRevealTimers();
  choiceLocked = false;
  const roomIndex = storyData.rooms.findIndex((r) => r.id === room.id);
  const totalRooms = storyData.rooms.length;

  // Trigger smooth room-enter animation
  if (els.gameMain) {
    els.gameMain.classList.remove("is-leaving", "is-entering");
    void els.gameMain.offsetWidth;
    els.gameMain.classList.add("is-entering");
  }

  // Room header, progress bar & narrative
  if (els.roomProgress) {
    els.roomProgress.textContent = `Room ${roomIndex + 1} of ${totalRooms}`;
  }
  if (els.progressFill) {
    els.progressFill.style.width = `${((roomIndex + 1) / totalRooms) * 100}%`;
  }
  if (els.progressTrack) {
    els.progressTrack.setAttribute("aria-valuenow", String(roomIndex + 1));
  }
  if (els.roomTactic) {
    els.roomTactic.textContent = room.scamTactic;
  }
  els.roomTitle.textContent = room.title;
  els.roomNarrative.textContent = room.narrative;

  // Scam message card
  els.scamSender.textContent = room.scamMessage.sender;
  els.scamSubject.textContent = room.scamMessage.subject;
  els.scamBody.textContent = room.scamMessage.body;

  // Reset outcome & red-flags panels
  els.outcomeBox.hidden = true;
  els.outcomeBox.classList.remove("is-safe", "is-unsafe");
  els.outcomeText.textContent = "";
  els.lessonText.textContent = "";
  els.lessonText.hidden = true;
  els.revealFlagsBtn.hidden = true;
  els.revealFlagsBtn.disabled = false;
  els.revealFlagsBtn.textContent = "Reveal Red Flags";
  els.nextBtn.hidden = true;

  els.redFlagsPanel.hidden = true;
  els.redFlagsList.innerHTML = "";

  // Render the 3 choice buttons with 1 / 2 / 3 key hints
  els.choicesContainer.innerHTML = "";
  room.choices.forEach((choice, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "choice-btn";

    const keyHint = document.createElement("span");
    keyHint.className = "choice-key";
    keyHint.setAttribute("aria-hidden", "true");
    keyHint.textContent = String(index + 1);

    const textSpan = document.createElement("span");
    textSpan.textContent = choice.text;

    button.appendChild(keyHint);
    button.appendChild(textSpan);
    button.addEventListener("click", () =>
      handleChoiceClick(room, choice, index, button)
    );
    els.choicesContainer.appendChild(button);
  });
}

// Handle player clicking one of the 3 choices
function handleChoiceClick(room, choice, choiceIndex, clickedBtn) {
  if (choiceLocked) return;
  choiceLocked = true;

  state.triedChoices.push({
    roomId: room.id,
    choiceIndex,
    isSafe: choice.isSafe,
  });

  // Disable all choice buttons and mark the selected one
  const buttons = els.choicesContainer.querySelectorAll("button");
  buttons.forEach((btn) => {
    btn.disabled = true;
  });
  clickedBtn.classList.add(choice.isSafe ? "is-safe" : "is-unsafe");

  // Show outcome feedback
  els.outcomeText.textContent = choice.outcomeText;
  els.outcomeBox.classList.add(choice.isSafe ? "is-safe" : "is-unsafe");

  // Play feedback sound and update trust if unsafe
  if (choice.isSafe) {
    playSound("safe");
  } else {
    playSound("unsafe");
    state.trust = Math.max(0, state.trust - 1);
    updateTrustUI();
    triggerTrustShake();

    if (choice.lesson) {
      if (!state.lessonsLearned.includes(choice.lesson)) {
        state.lessonsLearned.push(choice.lesson);
      }
      els.lessonText.textContent = `Lesson: ${choice.lesson}`;
      els.lessonText.hidden = false;
      updateTricksUI();
    }
  }

  // Reveal action buttons
  els.revealFlagsBtn.hidden = false;
  els.nextBtn.dataset.nextRoom = choice.nextRoom;
  els.nextBtn.textContent =
    state.trust === 0 || choice.nextRoom === "exit" ? "See Ending" : "Next";
  els.outcomeBox.hidden = false;
  els.nextBtn.hidden = false;
}

// Rules that map redFlags strings from story.json to spans in the scam message
const FLAG_RULES = [
  { test: /gmail|company domain|billing domain/i, label: "mismatched sender", patterns: [/@gmail\.com/i, /secure-cloud-renewals-desk\.com/i] },
  { test: /lookalike domain/i, label: "lookalike domain", patterns: [/indipost-parcel-kyc\.in/i] },
  { test: /domain \(\.biz\)|countdown/i, label: "sketchy domain & timer", patterns: [/lucky-mega-winner-club\.biz/i, /within 12 minutes/i] },
  { test: /generic greeting/i, label: "generic greeting", patterns: [/Dear Valued Email Address/i] },
  { test: /never entered|contest/i, label: "unsolicited prize", patterns: [/randomly selected/i, /Have Won/i] },
  { test: /upfront fee|card details/i, label: "upfront fee", patterns: [/\$4\.99[^.]*card/i] },
  { test: /final notice|1-hour deadline/i, label: "fake deadline", patterns: [/FINAL NOTICE/i, /in 1 Hour!!/i] },
  { test: /phone number/i, label: "bait phone number", patterns: [/\+1-800-555-0199/i] },
  { test: /\.zip attachment/i, label: "malicious attachment", patterns: [/Cancel-Now\.zip/i] },
  { test: /forbids phone calls/i, label: "blocks verification", patterns: [/don't call/i, /can't talk on the phone/i] },
  { test: /gift card/i, label: "gift card trap", patterns: [/5x \$100 Apple gift cards/i] },
  { test: /secrecy and urgency/i, label: "fake urgency", patterns: [/ASAP/i, /confidential/i] },
  { test: /upi collect|upi pin/i, label: "UPI collect trap", patterns: [/UPI collect request of Rs\. 2/i] },
  { test: /6-digit banking otp|otp/i, label: "OTP theft", patterns: [/6-digit OTP/i] },
  { test: /refund/i, label: "fake refund bait", patterns: [/Rs\. 500 inconvenience refund/i] },
  { test: /unknown number/i, label: "unknown number", patterns: [/Unknown Number/i] },
  { test: /battery at 1%|hearing their voice/i, label: "no-call excuse", patterns: [/battery is at 1%/i] },
  { test: /third-party upi/i, label: "third-party transfer", patterns: [/this UPI ID/i] },
  { test: /emotional pressure/i, label: "panic pressure", patterns: [/BRO EMERGENCY PLS HELP FAST/i] },
  { test: /antivirus scans/i, label: "fake virus scan", patterns: [/47 TROJANS DETECTED/i] },
  { test: /microsoft and apple/i, label: "bogus authority", patterns: [/Microsoft-Apple-Security-Desk/i] },
  { test: /remote-access/i, label: "remote-access trap", patterns: [/QuickRemoteFix\.exe/i] },
  { test: /\$199/i, label: "scareware fee", patterns: [/\$199 protection license/i] },
];

// Match each redFlag entry to a label and a target substring in sender, subject, or body
function matchRedFlags(room) {
  const fields = {
    sender: room.scamMessage.sender,
    subject: room.scamMessage.subject,
    body: room.scamMessage.body,
  };

  return (room.redFlags || []).map((flagEntry, index) => {
    const flagText = typeof flagEntry === "string" ? flagEntry : flagEntry.text;
    const rule = FLAG_RULES.find((r) => r.test.test(flagText));
    const label =
      (typeof flagEntry === "object" && flagEntry.label) ||
      (rule && rule.label) ||
      `red flag ${index + 1}`;

    const quotedMatch = flagText.match(/'([^']+)'/);
    const patterns = [
      ...(rule ? rule.patterns : []),
      ...(quotedMatch ? [new RegExp(quotedMatch[1].replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i")] : []),
    ];

    for (const fieldName of ["sender", "subject", "body"]) {
      for (const pattern of patterns) {
        const match = fields[fieldName].match(pattern);
        if (match && match.index !== undefined) {
          return {
            index,
            field: fieldName,
            start: match.index,
            end: match.index + match[0].length,
            label,
            flagText,
          };
        }
      }
    }

    return { index, field: null, start: 0, end: 0, label, flagText };
  });
}

// Render one message field with non-overlapping <mark> wrappers for its matched flags
function renderAnnotatedField(containerEl, text, fieldMatches) {
  containerEl.innerHTML = "";
  const sorted = [...fieldMatches].sort((a, b) => a.start - b.start);

  let cursor = 0;
  sorted.forEach((item) => {
    if (item.start < cursor) return;

    if (item.start > cursor) {
      containerEl.appendChild(document.createTextNode(text.slice(cursor, item.start)));
    }

    const wrap = document.createElement("span");
    wrap.className = "flag-wrap";
    wrap.dataset.flagIndex = String(item.index);

    const mark = document.createElement("mark");
    mark.className = "flag-mark";
    mark.textContent = text.slice(item.start, item.end);

    const badge = document.createElement("span");
    badge.className = "flag-badge";
    badge.textContent = item.label;

    wrap.appendChild(mark);
    wrap.appendChild(badge);
    containerEl.appendChild(wrap);

    cursor = item.end;
  });

  if (cursor < text.length) {
    containerEl.appendChild(document.createTextNode(text.slice(cursor)));
  }
}

// Show the scam message again and animate red-flag highlights in one by one
function revealRedFlags(room) {
  clearRevealTimers();
  els.revealFlagsBtn.disabled = true;
  els.revealFlagsBtn.textContent = "Red Flags Revealed";

  const matched = matchRedFlags(room);

  renderAnnotatedField(
    els.flagsSender,
    room.scamMessage.sender,
    matched.filter((m) => m.field === "sender")
  );
  renderAnnotatedField(
    els.flagsSubject,
    room.scamMessage.subject,
    matched.filter((m) => m.field === "subject")
  );
  renderAnnotatedField(
    els.flagsBody,
    room.scamMessage.body,
    matched.filter((m) => m.field === "body")
  );

  els.redFlagsList.innerHTML = "";
  matched.forEach((item) => {
    const li = document.createElement("li");
    li.className = "red-flag-item";
    li.dataset.flagIndex = String(item.index);

    const labelSpan = document.createElement("span");
    labelSpan.className = "red-flag-item-label";
    labelSpan.textContent = `[${item.label}]`;

    li.appendChild(labelSpan);
    li.appendChild(document.createTextNode(item.flagText));
    els.redFlagsList.appendChild(li);
  });

  els.redFlagsPanel.hidden = false;

  // Stagger highlights and labels one after another
  matched.forEach((item, step) => {
    const timerId = setTimeout(() => {
      const targets = els.redFlagsPanel.querySelectorAll(
        `[data-flag-index="${item.index}"]`
      );
      targets.forEach((el) => el.classList.add("is-revealed"));
      playSound("flag");
    }, 200 + step * 450);

    revealTimers.push(timerId);
  });
}

// Advance smoothly to the next room, or jump to ending if trust hit 0 / room 6 finished
function handleNextClick() {
  if (isTransitioning) return;
  clearRevealTimers();

  if (state.trust <= 0) {
    showEnding("scammed");
    return;
  }

  const nextRoomId = els.nextBtn.dataset.nextRoom;
  if (!nextRoomId || nextRoomId === "exit") {
    showEnding();
    return;
  }

  isTransitioning = true;
  if (els.gameMain) {
    els.gameMain.classList.add("is-leaving");
  }

  setTimeout(() => {
    state.currentRoom = nextRoomId;
    renderRoom();
    isTransitioning = false;
    els.roomTitle?.focus();
  }, 180);
}

// Pick the ending based on current trust (unless forced) and display it
function showEnding(forcedKey) {
  let endingKey = forcedKey;
  if (!endingKey) {
    if (state.trust <= 0) {
      endingKey = "scammed";
    } else if (state.trust === 3) {
      endingKey = "escaped";
    } else {
      endingKey = "narrow_escape";
    }
  }

  lastEndingKey = endingKey;
  const ending = storyData.endings[endingKey];
  if (!ending) return;

  els.endingTitle.textContent = ending.title;
  els.endingParagraph.textContent = ending.paragraph;
  els.endingClosing.textContent = ending.closingLine;
  if (els.endingTrust) {
    els.endingTrust.textContent = `Final Trust: ${state.trust} / 3`;
  }

  els.endingScreen.dataset.ending = endingKey;
  showScreen(els.endingScreen);
  playSound(endingKey === "scammed" ? "lose" : "win");
  els.endingTitle?.focus();
}

// Determine Scam Spotter rank from final trust
function getScamSpotterRank(trust) {
  if (trust >= 3) return "Spam Slayer";
  if (trust >= 1) return "Sharp-Eyed";
  return "Rookie";
}

// Get the one-line lesson for an encountered room
function getRoomLesson(room, choiceIndex) {
  const chosen = room.choices[choiceIndex];
  if (chosen && chosen.lesson) return chosen.lesson;

  const fallbackUnsafe = room.choices.find((c) => !c.isSafe && c.lesson);
  if (fallbackUnsafe) return fallbackUnsafe.lesson;

  return room.scamMessage.redFlags[0] || "";
}

// Render the recap screen after any ending
function showRecap() {
  els.recapLessons.innerHTML = "";
  if (els.copyStatus) els.copyStatus.hidden = true;

  const rank = getScamSpotterRank(state.trust);
  const safeCount = state.triedChoices.filter((c) => c.isSafe).length;

  if (els.recapRank) {
    els.recapRank.textContent = rank;
  }
  if (els.recapStats) {
    els.recapStats.textContent = `Final Trust: ${state.trust} / 3 | Dodged ${safeCount} of ${state.triedChoices.length} traps encountered`;
  }

  state.triedChoices.forEach((attempt) => {
    const room = getRoomById(attempt.roomId);
    if (!room) return;

    const li = document.createElement("li");
    li.className = `recap-item ${attempt.isSafe ? "is-dodged" : "is-trapped"}`;

    const topRow = document.createElement("div");
    topRow.className = "recap-item-top";

    const tacticEl = document.createElement("span");
    tacticEl.className = "recap-tactic";
    tacticEl.textContent = room.scamTactic;

    const statusEl = document.createElement("span");
    statusEl.className = "recap-status";
    statusEl.textContent = attempt.isSafe ? "Dodged" : "Fell for it";

    const lessonEl = document.createElement("p");
    lessonEl.className = "recap-lesson";
    lessonEl.textContent = getRoomLesson(room, attempt.choiceIndex);

    topRow.appendChild(tacticEl);
    topRow.appendChild(statusEl);
    li.appendChild(topRow);
    li.appendChild(lessonEl);
    els.recapLessons.appendChild(li);
  });

  showScreen(els.recapScreen);
  els.recapRank?.focus();
}

// Build a plain-text result summary for sharing
function buildResultSummary() {
  const rank = getScamSpotterRank(state.trust);
  const endingTitle =
    (lastEndingKey && storyData.endings[lastEndingKey]?.title) || "Finished";

  const lines = [
    "Escape the Spam Folder",
    `Rank: ${rank} (Trust: ${state.trust}/3)`,
    `Ending: ${endingTitle}`,
    "",
    "Tricks Encountered:",
  ];

  state.triedChoices.forEach((attempt, idx) => {
    const room = getRoomById(attempt.roomId);
    if (!room) return;
    const tag = attempt.isSafe ? "Dodged" : "Fell for it";
    lines.push(`${idx + 1}. ${room.scamTactic} — ${tag}`);
  });

  return lines.join("\n");
}

// Copy summary to clipboard with a textarea fallback
async function copyResultToClipboard() {
  const summary = buildResultSummary();
  let copied = false;

  if (navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(summary);
      copied = true;
    } catch {
      copied = false;
    }
  }

  if (!copied) {
    const helper = document.createElement("textarea");
    helper.value = summary;
    helper.setAttribute("readonly", "");
    helper.style.position = "fixed";
    helper.style.opacity = "0";
    document.body.appendChild(helper);
    helper.select();
    copied = document.execCommand("copy");
    document.body.removeChild(helper);
  }

  if (els.copyStatus) {
    els.copyStatus.textContent = copied
      ? "Result copied to clipboard!"
      : "Could not access clipboard automatically.";
    els.copyStatus.hidden = false;
  }
}

document.addEventListener("DOMContentLoaded", initGame);