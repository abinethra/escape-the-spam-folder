// Escape the Spam Folder — Vanilla JS Game Engine

// Core game state
const state = {
  currentRoom: null,
  trust: 3,
  triedChoices: [],
  lessonsLearned: [],
};

let storyData = null;
let choiceLocked = false;

// Cache main screen & UI elements
const els = {
  startScreen: document.getElementById("start-screen"),
  gameScreen: document.getElementById("game-screen"),
  endingScreen: document.getElementById("ending-screen"),
  recapScreen: document.getElementById("recap-screen"),

  startBtn: document.getElementById("start-btn"),
  restartBtn: document.getElementById("restart-btn"),
  recapRestartBtn: document.getElementById("recap-restart-btn"),
  recapBtn: document.getElementById("recap-btn"),
  backToEndingBtn: document.getElementById("back-to-ending-btn"),

  roomProgress: document.getElementById("room-progress"),
  trustDisplay: document.getElementById("trust-display"),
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
  nextBtn: document.getElementById("next-btn"),

  endingTitle: document.getElementById("ending-title"),
  endingParagraph: document.getElementById("ending-paragraph"),
  endingClosing: document.getElementById("ending-closing"),
  endingTrust: document.getElementById("ending-trust"),

  recapLessons: document.getElementById("recap-lessons"),
  recapStats: document.getElementById("recap-stats"),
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
    els.backToEndingBtn?.addEventListener("click", () => {
      showScreen(els.endingScreen);
    });
    els.nextBtn?.addEventListener("click", handleNextClick);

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

  state.currentRoom = storyData.rooms[0].id;
  state.trust = 3;
  state.triedChoices = [];
  state.lessonsLearned = [];

  updateTrustUI();
  showScreen(els.gameScreen);
  renderRoom();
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

  choiceLocked = false;
  const roomIndex = storyData.rooms.findIndex((r) => r.id === room.id);

  // Room header & narrative
  if (els.roomProgress) {
    els.roomProgress.textContent = `Room ${roomIndex + 1} of ${storyData.rooms.length}`;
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

  // Reset outcome panel
  els.outcomeBox.hidden = true;
  els.outcomeBox.classList.remove("is-safe", "is-unsafe");
  els.outcomeText.textContent = "";
  els.lessonText.textContent = "";
  els.lessonText.hidden = true;
  els.nextBtn.hidden = true;

  // Render the 3 choice buttons
  els.choicesContainer.innerHTML = "";
  room.choices.forEach((choice, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "choice-btn";
    button.textContent = choice.text;
    button.addEventListener("click", () => handleChoiceClick(room, choice, index, button));
    els.choicesContainer.appendChild(button);
  });
}

// Handle player clicking one of the 3 choices
function handleChoiceClick(room, choice, choiceIndex, clickedBtn) {
  if (choiceLocked) return;
  choiceLocked = true;

  // Record this attempt in state
  state.triedChoices.push({
    roomId: room.id,
    choiceIndex,
    isSafe: choice.isSafe,
  });

  // Disable all choice buttons and highlight the picked one
  const buttons = els.choicesContainer.querySelectorAll("button");
  buttons.forEach((btn) => {
    btn.disabled = true;
  });
  clickedBtn.classList.add(choice.isSafe ? "is-safe" : "is-unsafe");

  // Show outcome feedback
  els.outcomeText.textContent = choice.outcomeText;
  els.outcomeBox.classList.add(choice.isSafe ? "is-safe" : "is-unsafe");

  // Penalize trust and record lesson on unsafe choices
  if (!choice.isSafe) {
    state.trust = Math.max(0, state.trust - 1);
    updateTrustUI();

    if (choice.lesson) {
      if (!state.lessonsLearned.includes(choice.lesson)) {
        state.lessonsLearned.push(choice.lesson);
      }
      els.lessonText.textContent = `Lesson: ${choice.lesson}`;
      els.lessonText.hidden = false;
    }
  }

  // Reveal outcome and Next button (store next destination on button dataset)
  els.nextBtn.dataset.nextRoom = choice.nextRoom;
  els.nextBtn.textContent =
    state.trust === 0 || choice.nextRoom === "exit" ? "See Ending" : "Next";
  els.outcomeBox.hidden = false;
  els.nextBtn.hidden = false;
}

// Advance to the next room, or jump to ending if trust hit 0 / room 6 finished
function handleNextClick() {
  if (state.trust <= 0) {
    showEnding("scammed");
    return;
  }

  const nextRoomId = els.nextBtn.dataset.nextRoom;
  if (!nextRoomId || nextRoomId === "exit") {
    showEnding();
    return;
  }

  state.currentRoom = nextRoomId;
  renderRoom();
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
}

// Render the post-game recap of lessons learned (and traps spotted)
function showRecap() {
  els.recapLessons.innerHTML = "";

  const safeCount = state.triedChoices.filter((c) => c.isSafe).length;
  if (els.recapStats) {
    els.recapStats.textContent = `Rooms cleared safely: ${safeCount} of ${state.triedChoices.length} | Final Trust: ${state.trust} / 3`;
  }

  if (state.lessonsLearned.length === 0) {
    // Player dodged every scam — show a clean note plus red flags from the rooms
    const li = document.createElement("li");
    li.textContent =
      "Flawless run! You did not fall for a single trap, so you picked up zero scar-tissue lessons.";
    els.recapLessons.appendChild(li);

    storyData.rooms.forEach((room) => {
      const tacticItem = document.createElement("li");
      tacticItem.textContent = `${room.scamTactic}: ${room.scamMessage.redFlags[0]}`;
      els.recapLessons.appendChild(tacticItem);
    });
  } else {
    state.lessonsLearned.forEach((lesson) => {
      const li = document.createElement("li");
      li.textContent = lesson;
      els.recapLessons.appendChild(li);
    });
  }

  showScreen(els.recapScreen);
}

document.addEventListener("DOMContentLoaded", initGame);