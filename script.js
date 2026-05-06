/* ==============================
   Morse Master JavaScript
   ============================== */

const MORSE_CODE = {
  A: ".-",
  B: "-...",
  C: "-.-.",
  D: "-..",
  E: ".",
  F: "..-.",
  G: "--.",
  H: "....",
  I: "..",
  J: ".---",
  K: "-.-",
  L: ".-..",
  M: "--",
  N: "-.",
  O: "---",
  P: ".--.",
  Q: "--.-",
  R: ".-.",
  S: "...",
  T: "-",
  U: "..-",
  V: "...-",
  W: ".--",
  X: "-..-",
  Y: "-.--",
  Z: "--..",
  0: "-----",
  1: ".----",
  2: "..---",
  3: "...--",
  4: "....-",
  5: ".....",
  6: "-....",
  7: "--...",
  8: "---..",
  9: "----.",
  ".": ".-.-.-",
  ",": "--..--",
  "?": "..--..",
  "'": ".----.",
  "!": "-.-.--",
  "/": "-..-.",
  "(": "-.--.",
  ")": "-.--.-",
  "&": ".-...",
  ":": "---...",
  ";": "-.-.-.",
  "=": "-...-",
  "+": ".-.-.",
  "-": "-....-",
  "_": "..--.-",
  '"': ".-..-.",
  "$": "...-..-",
  "@": ".--.-."
};

const TEXT_CODE = Object.fromEntries(
  Object.entries(MORSE_CODE).map(([key, value]) => [value, key])
);

const UNIT = 120;
const TRAINING_PROMPTS = [
  "A", "B", "C", "D", "E", "S", "O", "SOS", "HELLO", "WORLD",
  "CODE", "RADIO", "SIGNAL", "MORSE", "MASTER", "TRAIN", "LEARN"
];

const elements = {
  textInput: document.getElementById("textInput"),
  morseInput: document.getElementById("morseInput"),
  outputBox: document.getElementById("outputBox"),
  toMorseBtn: document.getElementById("toMorseBtn"),
  toTextBtn: document.getElementById("toTextBtn"),
  clearBtn: document.getElementById("clearBtn"),
  playSoundBtn: document.getElementById("playSoundBtn"),
  visualSignalBtn: document.getElementById("visualSignalBtn"),
  signalLight: document.getElementById("signalLight"),
  waveform: document.getElementById("waveform"),
  toast: document.getElementById("toast"),
  themeToggle: document.getElementById("themeToggle"),
  mobileMenuBtn: document.getElementById("mobileMenuBtn"),
  navLinks: document.getElementById("navLinks"),
  typingText: document.getElementById("typingText"),
  copyTextBtn: document.getElementById("copyTextBtn"),
  copyMorseBtn: document.getElementById("copyMorseBtn"),
  copyOutputBtn: document.getElementById("copyOutputBtn"),
  historyList: document.getElementById("historyList"),
  clearHistoryBtn: document.getElementById("clearHistoryBtn"),
  trainingPrompt: document.getElementById("trainingPrompt"),
  trainingInput: document.getElementById("trainingInput"),
  checkAnswerBtn: document.getElementById("checkAnswerBtn"),
  newPromptBtn: document.getElementById("newPromptBtn"),
  trainingFeedback: document.getElementById("trainingFeedback"),
  scoreValue: document.getElementById("scoreValue"),
  progressBar: document.getElementById("progressBar"),
  cheatGrid: document.getElementById("cheatGrid")
};

let currentOutput = "";
let currentTrainingPrompt = "";
let score = Number(localStorage.getItem("morseScore")) || 0;
let progress = Number(localStorage.getItem("morseProgress")) || 0;
let isPlaying = false;

/* ==============================
   Utilities
   ============================== */

function showToast(message, type = "info") {
  elements.toast.textContent = message;
  elements.toast.className = `toast show ${type}`;

  window.clearTimeout(showToast.timeout);
  showToast.timeout = window.setTimeout(() => {
    elements.toast.className = "toast";
  }, 2600);
}

function updateOutput(value) {
  currentOutput = value;
  elements.outputBox.textContent = value || "Your conversion result will appear here.";
  elements.outputBox.classList.remove("updated");

  // Force animation restart.
  void elements.outputBox.offsetWidth;

  elements.outputBox.classList.add("updated");
}

function normalizeMorse(value) {
  return value.trim().replace(/\s+/g, " ");
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function setWaveformState(active) {
  elements.waveform.classList.toggle("playing", active);
}

function saveHistory(type, input, output) {
  const history = JSON.parse(localStorage.getItem("morseHistory") || "[]");

  history.unshift({
    type,
    input,
    output,
    time: new Date().toLocaleString()
  });

  localStorage.setItem("morseHistory", JSON.stringify(history.slice(0, 8)));
  renderHistory();
}

function renderHistory() {
  const history = JSON.parse(localStorage.getItem("morseHistory") || "[]");

  if (!history.length) {
    elements.historyList.innerHTML = `<p class="muted">No history yet.</p>`;
    return;
  }

  elements.historyList.innerHTML = history
    .map(
      (item) => `
        <div class="history-item">
          <strong>${escapeHTML(item.type)} • ${escapeHTML(item.time)}</strong>
          <p><b>Input:</b> ${escapeHTML(item.input)}</p>
          <p><b>Output:</b> ${escapeHTML(item.output)}</p>
        </div>
      `
    )
    .join("");
}

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, (char) => {
    const entities = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    };

    return entities[char];
  });
}

async function copyValue(value) {
  const cleanValue = value.trim();

  if (!cleanValue) {
    showToast("Nothing to copy yet.", "error");
    return;
  }

  try {
    await navigator.clipboard.writeText(cleanValue);
    showToast("Copied to clipboard.", "success");
  } catch {
    showToast("Clipboard permission was blocked.", "error");
  }
}

/* ==============================
   Conversion Logic
   ============================== */

function textToMorse(text) {
  if (!text.trim()) {
    throw new Error("Please enter text before converting.");
  }

  const invalidChars = [];

  const morse = text
    .toUpperCase()
    .split("")
    .map((char) => {
      if (char === " ") return "/";

      if (!MORSE_CODE[char]) {
        invalidChars.push(char);
        return "";
      }

      return MORSE_CODE[char];
    })
    .filter(Boolean)
    .join(" ");

  if (invalidChars.length) {
    const uniqueChars = [...new Set(invalidChars)].join(" ");
    throw new Error(`Invalid character(s): ${uniqueChars}`);
  }

  return morse;
}

function morseToText(morse) {
  if (!morse.trim()) {
    throw new Error("Please enter Morse code before converting.");
  }

  const cleaned = normalizeMorse(morse);
  const invalidTokens = [];

  const text = cleaned
    .split(" ")
    .map((token) => {
      if (token === "/") return " ";

      if (!TEXT_CODE[token]) {
        invalidTokens.push(token);
        return "";
      }

      return TEXT_CODE[token];
    })
    .join("")
    .replace(/\s+/g, " ")
    .trim();

  if (invalidTokens.length) {
    const uniqueTokens = [...new Set(invalidTokens)].join(", ");
    throw new Error(`Invalid Morse sequence(s): ${uniqueTokens}`);
  }

  return text;
}

function convertToMorse() {
  try {
    const input = elements.textInput.value;
    const result = textToMorse(input);

    elements.morseInput.value = result;
    updateOutput(result);
    saveHistory("Text to Morse", input, result);
    showToast("Converted text to Morse.", "success");
  } catch (error) {
    showToast(error.message, "error");
  }
}

function convertToText() {
  try {
    const input = elements.morseInput.value;
    const result = morseToText(input);

    elements.textInput.value = result;
    updateOutput(result);
    saveHistory("Morse to Text", input, result);
    showToast("Converted Morse to text.", "success");
  } catch (error) {
    showToast(error.message, "error");
  }
}

/* ==============================
   Audio + Visual Signal
   ============================== */

function getCurrentMorseForPlayback() {
  const morseValue = elements.morseInput.value.trim();

  if (morseValue) {
    return normalizeMorse(morseValue);
  }

  const textValue = elements.textInput.value.trim();

  if (textValue) {
    return textToMorse(textValue);
  }

  throw new Error("Enter text or Morse code before playing a signal.");
}

function beep(audioContext, duration) {
  return new Promise((resolve) => {
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();

    oscillator.type = "sine";
    oscillator.frequency.value = 720;

    gain.gain.setValueAtTime(0.0001, audioContext.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.35, audioContext.currentTime + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, audioContext.currentTime + duration / 1000);

    oscillator.connect(gain);
    gain.connect(audioContext.destination);

    oscillator.start();

    elements.signalLight.classList.add("active");

    setTimeout(() => {
      oscillator.stop();
      elements.signalLight.classList.remove("active");
      resolve();
    }, duration);
  });
}

async function playMorseSignal({ sound = true, visual = true } = {}) {
  if (isPlaying) {
    showToast("Signal is already playing.", "error");
    return;
  }

  let morse;

  try {
    morse = getCurrentMorseForPlayback();
  } catch (error) {
    showToast(error.message, "error");
    return;
  }

  isPlaying = true;
  setWaveformState(sound);

  const audioContext = sound
    ? new (window.AudioContext || window.webkitAudioContext)()
    : null;

  try {
    for (const symbol of morse) {
      if (symbol === "." || symbol === "-") {
        const duration = symbol === "." ? UNIT : UNIT * 3;

        if (sound) {
          await beep(audioContext, duration);
        } else if (visual) {
          elements.signalLight.classList.add("active");
          await sleep(duration);
          elements.signalLight.classList.remove("active");
        }

        await sleep(UNIT);
      } else if (symbol === " ") {
        await sleep(UNIT * 2);
      } else if (symbol === "/") {
        await sleep(UNIT * 6);
      }
    }
  } finally {
    if (audioContext) {
      audioContext.close();
    }

    elements.signalLight.classList.remove("active");
    setWaveformState(false);
    isPlaying = false;
  }
}

/* ==============================
   Training Mode
   ============================== */

function newTrainingPrompt() {
  currentTrainingPrompt =
    TRAINING_PROMPTS[Math.floor(Math.random() * TRAINING_PROMPTS.length)];

  elements.trainingPrompt.textContent = currentTrainingPrompt;
  elements.trainingInput.value = "";
  elements.trainingFeedback.textContent = "";
  elements.trainingFeedback.className = "training-feedback";
}

function updateTrainingUI() {
  elements.scoreValue.textContent = score;
  elements.progressBar.style.width = `${Math.min(progress, 100)}%`;
  localStorage.setItem("morseScore", String(score));
  localStorage.setItem("morseProgress", String(progress));
}

function checkTrainingAnswer() {
  const answer = normalizeMorse(elements.trainingInput.value);
  const correct = textToMorse(currentTrainingPrompt);

  if (!answer) {
    showToast("Enter your Morse answer first.", "error");
    return;
  }

  if (answer === correct) {
    score += 1;
    progress = Math.min(progress + 10, 100);

    elements.trainingFeedback.textContent = "Correct! Nice signal work.";
    elements.trainingFeedback.className = "training-feedback correct";
    showToast("Correct answer.", "success");

    setTimeout(newTrainingPrompt, 900);
  } else {
    progress = Math.max(progress - 4, 0);

    elements.trainingFeedback.textContent = `Incorrect. Correct Morse: ${correct}`;
    elements.trainingFeedback.className = "training-feedback incorrect";
    showToast("Incorrect answer. Try the next one.", "error");
  }

  updateTrainingUI();
}

function renderCheatGrid() {
  const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789".split("");

  elements.cheatGrid.innerHTML = letters
    .map(
      (letter) => `
        <div class="cheat-item">
          <strong>${letter}</strong>
          <span>${MORSE_CODE[letter]}</span>
        </div>
      `
    )
    .join("");
}

/* ==============================
   Typing Animation
   ============================== */

const typingPhrases = [
  "Translate messages into dots and dashes.",
  "Play Morse as audio beeps.",
  "Practice with interactive training mode.",
  "Send signals visually with a blinking light."
];

let phraseIndex = 0;
let letterIndex = 0;
let deleting = false;

function runTypingAnimation() {
  const phrase = typingPhrases[phraseIndex];

  if (!deleting) {
    elements.typingText.textContent = phrase.slice(0, letterIndex + 1);
    letterIndex += 1;

    if (letterIndex === phrase.length) {
      deleting = true;
      setTimeout(runTypingAnimation, 1300);
      return;
    }
  } else {
    elements.typingText.textContent = phrase.slice(0, letterIndex - 1);
    letterIndex -= 1;

    if (letterIndex === 0) {
      deleting = false;
      phraseIndex = (phraseIndex + 1) % typingPhrases.length;
    }
  }

  setTimeout(runTypingAnimation, deleting ? 38 : 65);
}

/* ==============================
   Reveal on Scroll
   ============================== */

function initRevealAnimations() {
  const revealItems = document.querySelectorAll(".reveal");

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("visible");
          observer.unobserve(entry.target);
        }
      });
    },
    {
      threshold: 0.12
    }
  );

  revealItems.forEach((item) => observer.observe(item));
}

/* ==============================
   Event Listeners
   ============================== */

elements.toMorseBtn.addEventListener("click", convertToMorse);
elements.toTextBtn.addEventListener("click", convertToText);

elements.clearBtn.addEventListener("click", () => {
  elements.textInput.value = "";
  elements.morseInput.value = "";
  updateOutput("");
  showToast("Inputs cleared.", "success");
});

elements.playSoundBtn.addEventListener("click", () => {
  playMorseSignal({ sound: true, visual: true });
});

elements.visualSignalBtn.addEventListener("click", () => {
  playMorseSignal({ sound: false, visual: true });
});

elements.copyTextBtn.addEventListener("click", () => {
  copyValue(elements.textInput.value);
});

elements.copyMorseBtn.addEventListener("click", () => {
  copyValue(elements.morseInput.value);
});

elements.copyOutputBtn.addEventListener("click", () => {
  copyValue(currentOutput);
});

elements.clearHistoryBtn.addEventListener("click", () => {
  localStorage.removeItem("morseHistory");
  renderHistory();
  showToast("History cleared.", "success");
});

elements.checkAnswerBtn.addEventListener("click", checkTrainingAnswer);
elements.newPromptBtn.addEventListener("click", newTrainingPrompt);

elements.trainingInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    checkTrainingAnswer();
  }
});

elements.mobileMenuBtn.addEventListener("click", () => {
  elements.navLinks.classList.toggle("open");

  const icon = elements.mobileMenuBtn.querySelector("i");
  icon.className = elements.navLinks.classList.contains("open")
    ? "fa-solid fa-xmark"
    : "fa-solid fa-bars";
});

document.querySelectorAll(".nav-links a").forEach((link) => {
  link.addEventListener("click", () => {
    elements.navLinks.classList.remove("open");
    elements.mobileMenuBtn.querySelector("i").className = "fa-solid fa-bars";
  });
});

elements.themeToggle.addEventListener("click", () => {
  document.body.classList.toggle("light-mode");

  const isLight = document.body.classList.contains("light-mode");
  localStorage.setItem("morseTheme", isLight ? "light" : "dark");

  elements.themeToggle.innerHTML = isLight
    ? `<i class="fa-solid fa-sun"></i>`
    : `<i class="fa-solid fa-moon"></i>`;
});

elements.textInput.addEventListener("input", () => {
  const value = elements.textInput.value.trim();

  if (!value) return;

  try {
    const result = textToMorse(value);
    elements.morseInput.value = result;
    updateOutput(result);
  } catch {
    // Keep real-time conversion quiet while user is typing unsupported characters.
  }
});

elements.morseInput.addEventListener("input", () => {
  const value = elements.morseInput.value.trim();

  if (!value) return;

  try {
    const result = morseToText(value);
    elements.textInput.value = result;
    updateOutput(result);
  } catch {
    // Keep real-time conversion quiet while user is composing Morse code.
  }
});

/* ==============================
   Keyboard Shortcuts
   ============================== */

document.addEventListener("keydown", (event) => {
  const isTyping =
    document.activeElement.tagName === "TEXTAREA" ||
    document.activeElement.tagName === "INPUT";

  if (event.ctrlKey && event.key.toLowerCase() === "enter") {
    convertToMorse();
  }

  if (!isTyping && event.key.toLowerCase() === "p") {
    playMorseSignal({ sound: true, visual: true });
  }

  if (!isTyping && event.key.toLowerCase() === "v") {
    playMorseSignal({ sound: false, visual: true });
  }
});

/* ==============================
   Initialization
   ============================== */

function initTheme() {
  const savedTheme = localStorage.getItem("morseTheme");

  if (savedTheme === "light") {
    document.body.classList.add("light-mode");
    elements.themeToggle.innerHTML = `<i class="fa-solid fa-sun"></i>`;
  }
}

function initApp() {
  initTheme();
  renderHistory();
  renderCheatGrid();
  newTrainingPrompt();
  updateTrainingUI();
  runTypingAnimation();
  initRevealAnimations();
}

initApp();
