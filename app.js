
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";

import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  onAuthStateChanged,
  signOut,
  updateProfile
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

import {
  getFirestore,
  doc,
  setDoc,
  getDoc,
  updateDoc,
  collection,
  onSnapshot,
  serverTimestamp,
  runTransaction,
  arrayUnion
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

// FIREBASE CONFIG
const firebaseConfig = {
  apiKey: "AIzaSyDUw4e5WsiIB_2Cz0kxeZ8OEgLBNKmQmNg",
  authDomain: "quran-competition-contesd.firebaseapp.com",
  projectId: "quran-competition-contesd",
  storageBucket: "quran-competition-contesd.firebasestorage.app",
  messagingSenderId: "898723792190",
  appId: "1:898723792190:web:891cc63a32f13f739f986f"
};

// INITIALIZE FIREBASE
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const provider = new GoogleAuthProvider();

// HTML ELEMENTS
const loginSection = document.getElementById("login-section");
const dashboard = document.getElementById("dashboard");

const loginBtn = document.getElementById("login-btn");
const logoutBtn = document.getElementById("logout-btn");

const username = document.getElementById("username");
const email = document.getElementById("email");

const errorMessage = document.getElementById("error-message");
const status = document.getElementById("status");

const createLobbyBtn = document.getElementById("create-lobby-btn");
const joinLobbyBtn = document.getElementById("join-lobby-btn");
const lobbyInput = document.getElementById("lobby-code-input");

const lobbySection = document.getElementById("lobby-section");
const lobbyCodeDisplay = document.getElementById("lobby-code-display");
const lobbyStatus = document.getElementById("lobby-status");
const membersList = document.getElementById("members-list");
const leaveLobbyBtn = document.getElementById("leave-lobby-btn");

const lobbyOwner = document.getElementById("lobby-owner");
const ownerControls = document.getElementById("owner-controls");
const startCompetitionBtn = document.getElementById("start-competition-btn");

const surahSelect = document.getElementById("surah-select");
const riwayaSelect = document.getElementById("riwaya-select");
const startAyahInput = document.getElementById("start-ayah");
const saveSurahBtn = document.getElementById("save-surah-btn");

const quranReader = document.getElementById("quran-reader");
const readerTitle = document.getElementById("reader-title");
const quranVerses = document.getElementById("quran-verses");
const startRecitationBtn = document.getElementById("start-recitation-btn");
const stopRecitationBtn = document.getElementById("stop-recitation-btn");
const recitationStatus = document.getElementById("recitation-status");
const fullQuranControls = document.getElementById("full-quran-controls");
const fullQuranSurahSelect = document.getElementById("full-quran-surah-select");
const fullQuranProgress = document.getElementById("full-quran-progress");

const competitionSection = document.getElementById("competition-section");
const competitionStatus = document.getElementById("competition-status");
const resultOverlay = document.getElementById("result-overlay");
const resultIcon = document.getElementById("result-icon");
const resultEyebrow = document.getElementById("result-eyebrow");
const resultTitle = document.getElementById("result-title");
const resultMessage = document.getElementById("result-message");
const resultCloseBtn = document.getElementById("result-close-btn");
const welcomeScreen = document.getElementById("welcome-screen");
const welcomeUsername = document.getElementById("welcome-username");
const dashboardContent = document.getElementById("dashboard-content");
const continueBtn = document.getElementById("continue-btn");
const resumeLobbyBtn = document.getElementById("resume-lobby-btn");
const historySection = document.getElementById("history-section");
const historyList = document.getElementById("history-list");
const showHistoryBtn = document.getElementById("show-history-btn");
const settingsSection = document.getElementById("settings-section");
const showSettingsBtn = document.getElementById("show-settings-btn");
const usernameInput = document.getElementById("username-input");
const saveUsernameBtn = document.getElementById("save-username-btn");
const settingsStatus = document.getElementById("settings-status");

// VARIABLES
let currentUser = null;
let currentLobbyId = null;
let currentLobbyOwnerId = null;
let currentMembersCount = 0;
let isStartingCompetition = false;
let loadedReaderKey = null;
let surahsByNumber = new Map();

let speechRecognition = null;
let recitationActive = false;
let recitationRestarting = false;
let expectedWordSpans = [];
let finalRecognizedText = "";
let displayedWinnerId = null;
let audioContext = null;
let pendingLobbyId = null;
let customUsername = "";
let currentQuranMode = "surah";
let fullQuranSurahs = [];
let selectedFullSurahNumber = 1;

let unsubscribeMembers = null;
let unsubscribeLobby = null;

// LOAD ALL 114 SURAHS INTO THE DROPDOWN
async function loadSurahs() {
  if (!surahSelect) return;

  surahSelect.innerHTML =
    '<option value="">Loading Surahs...</option>';

  try {
    const result = await fetchQuranJson(
      "https://api.alquran.cloud/v1/surah"
    );

    if (!Array.isArray(result.data)) {
      throw new Error(
        "The Quran API returned an unexpected response."
      );
    }

    surahsByNumber = new Map(
      result.data.map(surah => [surah.number, surah])
    );

    surahSelect.innerHTML =
      '<option value="">Select a Surah</option>';

    const fullOption = document.createElement("option");
    fullOption.value = "full";
    fullOption.textContent = "🌙 Full Quran — all 114 Surahs";
    surahSelect.appendChild(fullOption);

    result.data.forEach(surah => {
      const option = document.createElement("option");

      option.value = String(surah.number);

      option.textContent =
        `${surah.number}. ${surah.englishName} (${surah.name})`;

      option.dataset.ayahCount =
        String(surah.numberOfAyahs);

      surahSelect.appendChild(option);
    });

    console.info(
      `Loaded ${result.data.length} Quran surahs.`
    );

  } catch (error) {
    console.error(
      "Could not load Quran surahs:",
      error
    );

    surahSelect.innerHTML =
      '<option value="">Could not load Surahs — refresh to retry</option>';

    if (status) {
      status.textContent =
        "Could not load Surahs: " + error.message;
    }
  }
}

// GET SELECTED QURAN SETTINGS
function getSelectedQuranSettings() {
  if (surahSelect?.value === "full") {
    return {
      quranMode: "full",
      riwaya: riwayaSelect?.value || "hafs",
      quranSurahNumber: 0,
      quranSurahName: "Full Quran",
      startingAyah: 1
    };
  }

  const surahNumber = Number(surahSelect?.value);
  const surah = surahsByNumber.get(surahNumber);
  const startingAyah = Number(startAyahInput?.value);

  if (!surah) throw new Error("Please choose a Surah or Full Quran.");
  if (!Number.isInteger(startingAyah) || startingAyah < 1 || startingAyah > surah.numberOfAyahs) {
    throw new Error(`Starting Ayah must be between 1 and ${surah.numberOfAyahs}.`);
  }

  return {
    quranMode: "surah",
    riwaya: riwayaSelect?.value || "hafs",
    quranSurahNumber: surah.number,
    quranSurahName: surah.englishName,
    startingAyah
  };
}



// ARABIC TEXT NORMALIZATION
// Removes tashkeel and normalizes common Arabic letter variants so that
// harmless speech-recognition differences are not immediately marked wrong.
function normalizeArabic(text) {
  return String(text || "")
    .normalize("NFKC")
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, "")
    .replace(/\u0640/g, "")
    .replace(/[إأآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/[ؤئ]/g, "ء")
    .replace(/[^\u0621-\u064A\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function arabicWords(text) {
  const normalized = normalizeArabic(text);
  return normalized ? normalized.split(" ") : [];
}

// Similarity score from 0 to 1. This is a forgiving text comparison,
// not a tajweed or pronunciation-quality measurement.
function wordSimilarity(a, b) {
  if (!a || !b) return 0;
  if (a === b) return 1;

  const previous = Array.from({ length: b.length + 1 }, (_, i) => i);

  for (let i = 1; i <= a.length; i++) {
    const current = [i];

    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      current[j] = Math.min(
        current[j - 1] + 1,
        previous[j] + 1,
        previous[j - 1] + cost
      );
    }

    for (let j = 0; j <= b.length; j++) previous[j] = current[j];
  }

  return 1 - previous[b.length] / Math.max(a.length, b.length);
}

function renderQuranSurah(surah, startingAyah) {
  quranVerses.replaceChildren();
  expectedWordSpans = [];

  const ayahs = (surah.ayahs || []).filter(
    ayah => Number(ayah.numberInSurah) >= Number(startingAyah)
  );

  if (!ayahs.length) {
    quranVerses.textContent = "No verses were returned for this reading. Please choose another Surah or starting Ayah.";
    return;
  }

  ayahs.forEach(ayah => {
    const line = document.createElement("span");
    line.className = "quran-ayah";
    line.dir = "rtl";
    line.lang = "ar";

    // Keep the original Uthmani Quran text for display so all tashkeel
    // (harakat, shaddah, madd signs, etc.) remain visible.
    // Arabic normalization is used only later when comparing speech recognition.
    const words = String(ayah.text || "").trim().split(/\s+/).filter(Boolean);

    words.forEach((word, index) => {
      const wordSpan = document.createElement("span");
      wordSpan.className = "quran-word";
      wordSpan.textContent = word;
      wordSpan.dataset.expected = word;
      line.appendChild(wordSpan);
      expectedWordSpans.push(wordSpan);

      if (index < words.length - 1) {
        line.appendChild(document.createTextNode(" "));
      }
    });

    const marker = document.createElement("span");
    marker.className = "ayah-marker";
    marker.textContent = ` ۞ ${ayah.numberInSurah} `;
    line.appendChild(marker);
    quranVerses.appendChild(line);
    quranVerses.appendChild(document.createTextNode(" "));
  });
}

// Compare the recognized words against the full selected passage.
// At least 50% similarity is treated as a possible match; stronger matches
// are green, borderline matches yellow. No transcript is displayed.
function updateQuranHighlights(recognizedText, finished = false) {
  const spokenWords = arabicWords(recognizedText);
  const expectedWords = expectedWordSpans.map(
    span => normalizeArabic(span.dataset.expected)
  );

  expectedWordSpans.forEach(span => {
    span.classList.remove("correct", "unsure", "incorrect");
  });

  let spokenIndex = 0;
  let matchedCount = 0;

  for (let expectedIndex = 0; expectedIndex < expectedWords.length; expectedIndex++) {
    if (spokenIndex >= spokenWords.length) break;

    const expected = expectedWords[expectedIndex];
    let bestIndex = -1;
    let bestScore = 0;

    // Allow a small number of skipped/extra recognized words.
    const searchEnd = Math.min(spokenWords.length, spokenIndex + 4);
    for (let candidate = spokenIndex; candidate < searchEnd; candidate++) {
      const score = wordSimilarity(expected, spokenWords[candidate]);
      if (score > bestScore) {
        bestScore = score;
        bestIndex = candidate;
      }
    }

    if (bestIndex !== -1 && bestScore >= 0.5) {
      expectedWordSpans[expectedIndex].classList.add(
        bestScore >= 0.78 ? "correct" : "unsure"
      );
      matchedCount++;
      spokenIndex = bestIndex + 1;
    } else if (!finished) {
      // Do not scan tens of thousands of remaining Quran words on every interim event.
      break;
    } else if (finished && expectedIndex < expectedWords.length) {
      expectedWordSpans[expectedIndex].classList.add("incorrect");
    }
  }

  if (finished) {
    expectedWordSpans.forEach(span => {
      if (!span.classList.contains("correct") && !span.classList.contains("unsure")) {
        span.classList.add("incorrect");
      }
    });
  }

  return {
    matchedCount,
    spokenCount: spokenWords.length,
    expectedCount: expectedWords.length
  };
}

function stopRecitation(manual = true) {
  recitationActive = false;
  recitationRestarting = false;

  if (speechRecognition) {
    try {
      speechRecognition.stop();
    } catch (error) {
      // The recognition service may already have stopped.
    }
  }

  if (startRecitationBtn) startRecitationBtn.disabled = false;
  if (stopRecitationBtn) stopRecitationBtn.disabled = true;

  let finalProgress = null;
  if (manual) {
    finalProgress = updateQuranHighlights(finalRecognizedText, true);
    if (recitationStatus) {
      recitationStatus.textContent =
        "Recitation submitted. Checking your result…";
    }
  }
  return finalProgress;
}


// Small synthesized sound effects: no external audio files are required.
function playGameSound(type) {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    audioContext ||= new AudioCtx();
    if (audioContext.state === "suspended") audioContext.resume();

    const now = audioContext.currentTime;
    const gain = audioContext.createGain();
    gain.connect(audioContext.destination);

    if (type === "slap") {
      const osc = audioContext.createOscillator();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(190, now);
      osc.frequency.exponentialRampToValueAtTime(48, now + 0.19);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.65, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
      osc.connect(gain);
      osc.start(now);
      osc.stop(now + 0.25);
      return;
    }

    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((frequency, index) => {
      const osc = audioContext.createOscillator();
      const noteGain = audioContext.createGain();
      osc.type = "sine";
      osc.frequency.value = frequency;
      noteGain.gain.setValueAtTime(0.0001, now + index * 0.12);
      noteGain.gain.exponentialRampToValueAtTime(0.16, now + index * 0.12 + 0.025);
      noteGain.gain.exponentialRampToValueAtTime(0.0001, now + index * 0.12 + 0.32);
      osc.connect(noteGain);
      noteGain.connect(audioContext.destination);
      osc.start(now + index * 0.12);
      osc.stop(now + index * 0.12 + 0.34);
    });
  } catch (error) {
    console.info("Sound effects are unavailable in this browser.", error);
  }
}

async function saveCompetitionHistory(lobbyId, lobby) {
  if (!currentUser || !lobbyId || !lobby?.winnerUid) return;
  const runId = lobby.competitionRunId || `${lobbyId}_completed`;
  const record = {
    competitionRunId: runId,
    lobbyCode: lobbyId,
    surahName: lobby.quranSurahName || "Quran",
    quranMode: lobby.quranMode || "surah",
    riwaya: lobby.riwaya || "hafs",
    winnerUid: lobby.winnerUid,
    winnerName: lobby.winnerName || "Player",
    result: currentUser.uid === lobby.winnerUid ? "won" : "participated",
    completedAt: lobby.winnerFinishedAt || null
  };
  try {
    // Each signed-in player writes only to their own profile document.
    await updateDoc(doc(db, "users", currentUser.uid), { history: arrayUnion(record) });
  } catch (error) {
    console.warn("Could not archive competition history:", error);
  }
}

async function loadCompetitionHistory() {
  if (!currentUser || !historyList) return;
  historyList.innerHTML = "<p>Loading history…</p>";
  try {
    const profileSnapshot = await getDoc(doc(db, "users", currentUser.uid));
    const entries = profileSnapshot.data()?.history || [];
    if (!entries.length) {
      historyList.innerHTML = '<p class="muted-note">No completed competitions yet. Your results will appear here.</p>';
      return;
    }
    entries.sort((a, b) => {
      const at = a.completedAt?.seconds || 0;
      const bt = b.completedAt?.seconds || 0;
      return bt - at;
    });
    historyList.replaceChildren();
    entries.forEach(entry => {
      const card = document.createElement("article");
      card.className = "history-item";
      const title = document.createElement("strong");
      title.textContent = entry.surahName || "Quran competition";
      const detail = document.createElement("span");
      detail.textContent = entry.result === "won" ? `🏆 You won · ${entry.winnerName}` : `Winner: ${entry.winnerName || "Player"}`;
      const code = document.createElement("small");
      code.textContent = `Lobby ${entry.lobbyCode || "—"}`;
      card.append(title, detail, code);
      historyList.appendChild(card);
    });
  } catch (error) {
    historyList.textContent = "Could not load history: " + error.message;
  }
}

function showCompetitionResult(winnerId, winnerName) {
  if (!winnerId || !resultOverlay || displayedWinnerId === winnerId) return;
  displayedWinnerId = winnerId;

  const didWin = currentUser?.uid === winnerId;
  resultOverlay.hidden = false;
  resultOverlay.classList.toggle("is-winner", didWin);
  resultOverlay.classList.toggle("is-loser", !didWin);

  const displayName = winnerName || "Player";
  resultIcon.textContent = "🏆";
  resultEyebrow.textContent = "COMPETITION FINISHED";
  resultTitle.textContent = "MashaAllah!";
  resultMessage.textContent = didWin
    ? `MashaAllah ${displayName}! You are the winner of this Quran competition.`
    : `MashaAllah ${displayName}! is the winner of this Quran competition.`;
  resultCloseBtn.textContent = didWin ? "Celebrate" : "Back to lobby";
  if (didWin) playGameSound("win");
  else playGameSound("slap");
}

async function refreshFullQuranProgress() {
  if (!currentUser || !currentLobbyId || !fullQuranProgress) return;
  try {
    const progressRef = doc(db, "lobbies", currentLobbyId, "progress", currentUser.uid);
    const snapshot = await getDoc(progressRef);
    const completed = snapshot.exists() ? (snapshot.data().completedSurahs || []) : [];
    fullQuranProgress.textContent = `🌙 ${completed.length} / 114 Surahs completed · progress saved to your lobby`;
  } catch (error) {
    fullQuranProgress.textContent = "Progress will be saved when Firestore permissions allow it.";
  }
}

async function completeFullQuranSurah(percentage) {
  if (!currentUser || !currentLobbyId) return;
  const progressRef = doc(db, "lobbies", currentLobbyId, "progress", currentUser.uid);
  try {
    await setDoc(progressRef, {
      completedSurahs: arrayUnion(selectedFullSurahNumber),
      lastSurahNumber: selectedFullSurahNumber,
      updatedAt: serverTimestamp()
    }, { merge: true });
    const saved = await getDoc(progressRef);
    const completed = saved.data()?.completedSurahs || [];
    const surah = fullQuranSurahs.find(item => item.number === selectedFullSurahNumber);
    recitationStatus.textContent = `Saved ${surah?.englishName || "Surah"}! ${completed.length}/114 Surahs completed (${percentage}% match).`;
    await refreshFullQuranProgress();

    if (completed.length >= 114) {
      const lobbyRef = doc(db, "lobbies", currentLobbyId);
      const outcome = await runTransaction(db, async transaction => {
        const lobbySnapshot = await transaction.get(lobbyRef);
        if (!lobbySnapshot.exists()) throw new Error("This lobby no longer exists.");
        const lobby = lobbySnapshot.data();
        if (lobby.winnerUid) return { winnerUid: lobby.winnerUid, winnerName: lobby.winnerName };
        const winnerName = customUsername || currentUser.displayName || "Player";
        transaction.update(lobbyRef, {
          winnerUid: currentUser.uid,
          winnerName,
          winnerScore: 100,
          winnerFinishedAt: serverTimestamp(),
          status: "finished"
        });
        return { winnerUid: currentUser.uid, winnerName };
      });
      showCompetitionResult(outcome.winnerUid, outcome.winnerName);
    }
  } catch (error) {
    recitationStatus.textContent = "Could not save your Ramadan progress: " + error.message;
  }
}

async function finishRecitation() {
  if (!currentUser || !currentLobbyId) return;

  if (!recitationActive && !finalRecognizedText.trim()) {
    recitationStatus.textContent = "Start the microphone and recite before submitting.";
    return;
  }

  const progress = stopRecitation(true);
  if (!progress || !progress.expectedCount) return;

  const percentage = Math.round(
    (progress.matchedCount / progress.expectedCount) * 100
  );

  // The word matcher is forgiving (50% word similarity), but a player
  // must still recite most of the selected passage before claiming victory.
  if (percentage < 80) {
    recitationStatus.textContent =
      `Only ${percentage}% of the passage was matched. Recite the full passage (at least 80% coverage) before submitting your result.`;
    return;
  }

  stopRecitation(false);
  stopRecitationBtn.disabled = true;
  if (currentQuranMode === "full") {
    await completeFullQuranSurah(percentage);
    return;
  }
  recitationStatus.textContent = `Result accepted (${percentage}%). Checking who finished first…`;

  try {
    const lobbyRef = doc(db, "lobbies", currentLobbyId);
    const outcome = await runTransaction(db, async transaction => {
      const lobbySnapshot = await transaction.get(lobbyRef);
      if (!lobbySnapshot.exists()) throw new Error("This lobby no longer exists.");

      const lobby = lobbySnapshot.data();
      if (lobby.winnerUid) return { alreadyWon: true, winnerUid: lobby.winnerUid, winnerName: lobby.winnerName };

      transaction.update(lobbyRef, {
        winnerUid: currentUser.uid,
        winnerName: currentUser.displayName || "Player",
        winnerScore: percentage,
        winnerFinishedAt: serverTimestamp(),
        status: "finished"
      });
      return { alreadyWon: false, winnerUid: currentUser.uid, winnerName: currentUser.displayName || "Player" };
    });

    if (outcome.alreadyWon) {
      recitationStatus.textContent = `${outcome.winnerName || "Another player"} already won.`;
      showCompetitionResult(outcome.winnerUid, outcome.winnerName);
    } else {
      recitationStatus.textContent = `Submitted! You reached ${percentage}% matching. Waiting for the lobby result…`;
    }
  } catch (error) {
    console.error("Could not submit competition result:", error);
    recitationStatus.textContent = "Could not submit your result: " + error.message;
    stopRecitationBtn.disabled = false;
  }
}

resultCloseBtn?.addEventListener("click", () => {
  resultOverlay.hidden = true;
});

function startRecitation() {
  const SpeechRecognition =
    window.SpeechRecognition || window.webkitSpeechRecognition;

  if (!SpeechRecognition) {
    recitationStatus.textContent =
      "Your browser does not support speech recognition. Try Google Chrome.";
    return;
  }

  if (!expectedWordSpans.length) {
    recitationStatus.textContent =
      "Load a surah first before starting recitation.";
    return;
  }

  if (speechRecognition) {
    try { speechRecognition.abort(); } catch (error) {}
  }

  speechRecognition = new SpeechRecognition();
  speechRecognition.lang = "ar-SA";
  speechRecognition.continuous = true;
  speechRecognition.interimResults = true;
  speechRecognition.maxAlternatives = 1;

  finalRecognizedText = "";
  recitationActive = true;
  recitationRestarting = false;

  expectedWordSpans.forEach(span => {
    span.classList.remove("correct", "unsure", "incorrect");
  });

  startRecitationBtn.disabled = true;
  stopRecitationBtn.disabled = false;
  recitationStatus.textContent =
    "Listening… recite the whole selected surah. Your transcript is kept hidden.";

  speechRecognition.onresult = event => {
    let combinedText = "";

    for (let i = 0; i < event.results.length; i++) {
      combinedText += event.results[i][0].transcript + " ";
    }

    finalRecognizedText = combinedText.trim();
    const progress = updateQuranHighlights(finalRecognizedText, false);

    recitationStatus.textContent =
      `Listening… ${progress.matchedCount} Quran words matched so far.`;
  };

  speechRecognition.onerror = event => {
    if (event.error === "not-allowed" || event.error === "service-not-allowed") {
      recitationActive = false;
      startRecitationBtn.disabled = false;
      stopRecitationBtn.disabled = true;
      recitationStatus.textContent =
        "Microphone permission was denied. Allow microphone access in your browser.";
      return;
    }

    if (event.error !== "no-speech" && event.error !== "aborted") {
      recitationStatus.textContent =
        "Speech recognition issue: " + event.error;
    }
  };

  speechRecognition.onend = () => {
    if (recitationActive && !recitationRestarting) {
      recitationRestarting = true;
      window.setTimeout(() => {
        recitationRestarting = false;
        if (!recitationActive || !speechRecognition) return;
        try {
          speechRecognition.start();
        } catch (error) {
          // A browser may still be closing the previous recognition session.
        }
      }, 350);
    } else if (!recitationActive) {
      startRecitationBtn.disabled = false;
      stopRecitationBtn.disabled = true;
    }
  };

  try {
    speechRecognition.start();
  } catch (error) {
    recitationActive = false;
    startRecitationBtn.disabled = false;
    stopRecitationBtn.disabled = true;
    recitationStatus.textContent =
      "Could not start the microphone. Please try again.";
  }
}

// Fetch Quran data with a timeout and a second AlQuran Cloud-compatible host.
async function fetchQuranJson(url) {
  const hosts = [url, url.replace("https://api.alquran.cloud", "https://alquran.api.islamic.network")];
  let lastError = null;
  for (const endpoint of [...new Set(hosts)]) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    try {
      const response = await fetch(endpoint, { signal: controller.signal, cache: "no-store" });
      if (!response.ok) throw new Error(`Quran API HTTP ${response.status}`);
      const payload = await response.json();
      if (payload?.code !== 200 || !payload?.data) throw new Error("The Quran API returned an invalid response.");
      return payload;
    } catch (error) {
      lastError = error;
    } finally {
      clearTimeout(timeout);
    }
  }
  throw lastError || new Error("Could not connect to AlQuran Cloud.");
}

// LOAD QURAN READER
async function loadQuranReader(surahNumber, startingAyah, quranMode = "surah", riwaya = "hafs") {
  const key = `${quranMode}:${surahNumber}:${startingAyah}:${riwaya}`;

  // The host click handler and Firestore listener may call this together.
  // Skip only after the same selection has successfully rendered.
  if (loadedReaderKey === key && quranVerses.childElementCount > 0) {
    quranReader.hidden = false;
    return;
  }

  quranReader.hidden = false;
  currentQuranMode = quranMode;
  if (fullQuranControls) fullQuranControls.hidden = quranMode !== "full";
  readerTitle.textContent = "📖 Quran Reader — Loading...";
  quranVerses.textContent = "Loading surah...";

  stopRecitation(false);
  loadedReaderKey = null;

  try {
    let surahData;
    if (riwaya === "warsh") {
      // Warsh has its own ayah numbering (6,214 ayahs), so use a dedicated
      // Warsh text dataset rather than relabelling Hafs text as Warsh.
      const chapterNumbers = quranMode === "full"
        ? Array.from({ length: 114 }, (_, index) => index + 1)
        : [Number(surahNumber)];
      const chapters = await Promise.all(chapterNumbers.map(async number => {
        const response = await fetch(`https://quran-json.risanb.com/text/warsh/chapters/${number}.json`);
        if (!response.ok) throw new Error(`Could not load Warsh Surah ${number} (HTTP ${response.status}).`);
        const chapter = await response.json();
        if (!Array.isArray(chapter.verses)) throw new Error(`Warsh Surah ${number} has an unexpected data format.`);
        return {
          number,
          englishName: surahsByNumber.get(number)?.englishName || `Surah ${number}`,
          name: surahsByNumber.get(number)?.name || "",
          ayahs: chapter.verses.map(verse => ({
            numberInSurah: Number(verse.id),
            text: verse.text
          }))
        };
      }));
      surahData = quranMode === "full" ? chapters : chapters[0];
    } else {
      const endpoint = quranMode === "full"
        ? "https://api.alquran.cloud/v1/quran/quran-uthmani"
        : `https://api.alquran.cloud/v1/surah/${Number(surahNumber)}/quran-uthmani`;
      const result = await fetchQuranJson(endpoint);
      if (quranMode === "full" ? !Array.isArray(result.data.surahs) : !Array.isArray(result.data.ayahs)) {
        throw new Error("AlQuran Cloud returned Quran data in an unexpected format.");
      }
      surahData = quranMode === "full" ? result.data.surahs : result.data;
    }

    if (quranMode === "full") {
      fullQuranSurahs = surahData;
      readerTitle.textContent = `📖 Ramadan Full Quran Challenge — ${riwaya === "warsh" ? "Warsh" : "Hafs"}`;
      fullQuranSurahSelect.replaceChildren();
      fullQuranSurahs.forEach(surah => {
        const option = document.createElement("option");
        option.value = String(surah.number);
        option.textContent = `${surah.number}. ${surah.englishName} (${surah.name})`;
        fullQuranSurahSelect.appendChild(option);
      });
      selectedFullSurahNumber = 1;
      fullQuranSurahSelect.value = "1";
      renderQuranSurah(fullQuranSurahs[0], 1);
      await refreshFullQuranProgress();
    } else {
      const surah = surahData;
      readerTitle.textContent = `📖 ${surah.englishName} — ${surah.name} · ${riwaya === "warsh" ? "Warsh" : "Hafs"}`;
      renderQuranSurah(surah, startingAyah);
    }

    if (!quranVerses.textContent.trim() && quranVerses.childElementCount === 0) {
      throw new Error("The selected Surah loaded without any verses. Please select it again.");
    }
    loadedReaderKey = key;
    quranReader.hidden = false;
    if (recitationStatus) {
      recitationStatus.textContent =
        "Press the microphone once, then recite the selected passage.";
    }
    requestAnimationFrame(() => quranReader.scrollIntoView({ behavior: "smooth", block: "start" }));
  } catch (error) {
    loadedReaderKey = null;
    console.error("Could not load Quran reader:", error);
    readerTitle.textContent = "📖 Quran Reader";
    quranVerses.textContent =
      "Could not load the Quran text. Please check your connection and press Start Competition again. Details: " + error.message;
  }
}

// FULL-SURAH MICROPHONE CONTROLS
startRecitationBtn?.addEventListener("click", startRecitation);
stopRecitationBtn?.addEventListener("click", finishRecitation);
fullQuranSurahSelect?.addEventListener("change", () => {
  const number = Number(fullQuranSurahSelect.value);
  const surah = fullQuranSurahs.find(item => item.number === number);
  if (!surah) return;
  stopRecitation(false);
  selectedFullSurahNumber = number;
  readerTitle.textContent = `📖 ${surah.englishName} — ${surah.name}`;
  renderQuranSurah(surah, 1);
  recitationStatus.textContent = "Press the microphone and recite this Surah. Your progress is saved after submission.";
});

// RANDOM LOBBY CODE
function generateLobbyCode() {
  const characters =
    "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

  const random = new Uint32Array(6);

  crypto.getRandomValues(random);

  return Array.from(random)
    .map(
      number =>
        characters[number % characters.length]
    )
    .join("");
}

// STOP REALTIME LISTENERS
function stopLobbyListeners() {
  if (unsubscribeMembers) {
    unsubscribeMembers();
    unsubscribeMembers = null;
  }

  if (unsubscribeLobby) {
    unsubscribeLobby();
    unsubscribeLobby = null;
  }
}

// CLOSE LOBBY DISPLAY
function closeLobby() {
  stopRecitation(false);
  stopLobbyListeners();

  currentLobbyId = null;
  currentLobbyOwnerId = null;
  currentMembersCount = 0;
  isStartingCompetition = false;
  loadedReaderKey = null;
  displayedWinnerId = null;
  currentQuranMode = "surah";
  fullQuranSurahs = [];
  if (fullQuranControls) fullQuranControls.hidden = true;
  if (resultOverlay) {
    resultOverlay.hidden = true;
    resultOverlay.classList.remove("is-winner", "is-loser");
  }

  quranReader.hidden = true;
  quranVerses.replaceChildren();

  lobbySection.hidden = true;
  competitionSection.hidden = true;
  ownerControls.hidden = true;

  membersList.innerHTML = "";
}

// OPEN LOBBY
function openLobby(lobbyId) {
  closeLobby();

  currentLobbyId = lobbyId;
  if (startCompetitionBtn) {
    startCompetitionBtn.disabled = false;
    startCompetitionBtn.textContent = "Start Competition";
  }
  if (quranReader) quranReader.hidden = true;

  lobbySection.hidden = false;
  lobbyCodeDisplay.textContent = lobbyId;

  status.textContent = "";
  lobbyStatus.textContent = "Loading lobby...";

  const lobbyRef = doc(
    db,
    "lobbies",
    lobbyId
  );

  // LISTEN TO LOBBY STATUS
  unsubscribeLobby = onSnapshot(
    lobbyRef,

    snapshot => {
      if (!snapshot.exists()) {
        status.textContent =
          "This lobby no longer exists.";

        closeLobby();
        return;
      }

      const lobby = snapshot.data();

      if (surahSelect && lobby.quranSurahName) {
        surahSelect.value = lobby.quranMode === "full" ? "full" : String(lobby.quranSurahNumber);
        startAyahInput.value = String(lobby.startingAyah || 1);
        startAyahInput.disabled = lobby.quranMode === "full";
      }

      if (riwayaSelect) {
        riwayaSelect.value = lobby.riwaya || "hafs";
        const readingStatus = document.getElementById("riwaya-status");
        if (readingStatus) readingStatus.textContent = `Selected reading: ${riwayaSelect.value === "warsh" ? "Warsh" : "Hafs"}`;
      }

      currentLobbyOwnerId = lobby.ownerId;

      const isOwner =
        currentUser.uid === lobby.ownerId;

      lobbyOwner.textContent = isOwner
        ? "👑 You are the lobby owner"
        : "👑 Owner: " + lobby.ownerName;

      ownerControls.hidden = !isOwner;

      if (lobby.winnerUid) {
        saveCompetitionHistory(lobbyId, lobby);
        lobbyStatus.textContent = `🏆 Winner: ${lobby.winnerName || "Player"}`;
        competitionSection.hidden = false;
        competitionStatus.textContent = `${lobby.winnerName || "A player"} won this competition!`;
        startCompetitionBtn.disabled = true;
        showCompetitionResult(lobby.winnerUid, lobby.winnerName || "Player");
      }

      if (lobby.status === "started") {
        lobbyStatus.textContent =
          "Competition is running!";

        if (lobby.quranSurahName && lobby.startingAyah) {
          loadQuranReader(
            lobby.quranSurahNumber,
            lobby.startingAyah,
            lobby.quranMode || "surah",
            lobby.riwaya || "hafs"
          );
        } else {
          quranReader.hidden = false;

          readerTitle.textContent =
            "📖 Quran Reader";

          quranVerses.textContent =
            "The owner has not saved the Quran settings for this competition.";
        }

        competitionSection.hidden = false;

        competitionStatus.textContent =
          "The competition has started. Get ready!";

        startCompetitionBtn.disabled = true;

      } else if (lobby.status === "waiting") {
        if (!isStartingCompetition) {
          lobbyStatus.textContent = "Waiting for players...";
          startCompetitionBtn.disabled = false;
          startCompetitionBtn.textContent = "Start Competition";
        }

        competitionSection.hidden = true;
      } else if (lobby.status === "finished") {
        startCompetitionBtn.disabled = true;
        competitionSection.hidden = false;
      }
    },

    error => {
      status.textContent =
        "Lobby error: " + error.message;
    }
  );

  // LISTEN TO MEMBERS
  const membersRef = collection(
    db,
    "lobbies",
    lobbyId,
    "members"
  );

  unsubscribeMembers = onSnapshot(
    membersRef,

    snapshot => {
      membersList.innerHTML = "";

      currentMembersCount = snapshot.size;

      snapshot.forEach(memberDoc => {
        const member = memberDoc.data();

        const li = document.createElement("li");

        li.textContent =
          "👤 " + (member.username || "Player");

        if (
          memberDoc.id === currentLobbyOwnerId
        ) {
          li.textContent += " 👑";
        }

        membersList.appendChild(li);
      });

      // Keep lobbyStatus for start/running messages; the member list itself
      // already displays who is in the lobby.
    },

    error => {
      status.textContent =
        "Members error: " + error.message;
    }
  );
}

// GOOGLE LOGIN
loginBtn.addEventListener(
  "click",
  async () => {
    errorMessage.textContent = "";

    try {
      await signInWithPopup(auth, provider);

    } catch (error) {
      errorMessage.textContent = error.message;
    }
  }
);

// LOGOUT
logoutBtn.addEventListener(
  "click",
  async () => {
    try {
      await signOut(auth);

    } catch (error) {
      status.textContent = error.message;
    }
  }
);

// CREATE LOBBY
createLobbyBtn.addEventListener(
  "click",
  async () => {
    if (!currentUser) return;

    createLobbyBtn.disabled = true;

    status.textContent = "Creating lobby...";

    try {
      let code;
      let exists = true;

      while (exists) {
        code = generateLobbyCode();

        const existing = await getDoc(
          doc(db, "lobbies", code)
        );

        exists = existing.exists();
      }

      // CREATE LOBBY DOCUMENT
      await setDoc(
        doc(db, "lobbies", code),
        {
          code: code,
          ownerId: currentUser.uid,
          ownerName:
            customUsername || currentUser.displayName || "Player",
          status: "waiting",
          riwaya: "hafs",
          createdAt: serverTimestamp()
        }
      );

      // ADD OWNER AS FIRST PLAYER
      await setDoc(
        doc(
          db,
          "lobbies",
          code,
          "members",
          currentUser.uid
        ),
        {
          username:
            customUsername || currentUser.displayName || "Player",

          photoURL:
            currentUser.photoURL || "",

          joinedAt: serverTimestamp()
        }
      );

      await setDoc(doc(db, "users", currentUser.uid), { activeLobbyId: code }, { merge: true });
      pendingLobbyId = code;
      if (resumeLobbyBtn) resumeLobbyBtn.hidden = true;
      status.textContent = "Lobby created successfully!";
      openLobby(code);

    } catch (error) {
      status.textContent =
        "Error: " + error.message;

    } finally {
      createLobbyBtn.disabled = false;
    }
  }
);

// JOIN LOBBY
joinLobbyBtn.addEventListener(
  "click",
  async () => {
    if (!currentUser) return;

    const code =
      lobbyInput.value.trim().toUpperCase();

    if (!/^[A-HJ-NP-Z2-9]{6}$/.test(code)) {
      status.textContent =
        "Enter a valid 6-character code.";

      return;
    }

    joinLobbyBtn.disabled = true;

    status.textContent = "Joining lobby...";

    try {
      const lobbyRef = doc(
        db,
        "lobbies",
        code
      );

      const lobbySnapshot =
        await getDoc(lobbyRef);

      if (!lobbySnapshot.exists()) {
        status.textContent = "Lobby not found!";
        return;
      }

      const lobby = lobbySnapshot.data();

      if (lobby.status !== "waiting") {
        status.textContent =
          "This competition has already started.";

        return;
      }

      // ADD PLAYER
      await setDoc(
        doc(
          db,
          "lobbies",
          code,
          "members",
          currentUser.uid
        ),
        {
          username:
            customUsername || currentUser.displayName || "Player",

          photoURL:
            currentUser.photoURL || "",

          joinedAt: serverTimestamp()
        }
      );

      lobbyInput.value = "";
      await setDoc(doc(db, "users", currentUser.uid), { activeLobbyId: code }, { merge: true });
      pendingLobbyId = code;
      if (resumeLobbyBtn) resumeLobbyBtn.hidden = true;
      status.textContent = "Successfully joined!";
      openLobby(code);

    } catch (error) {
      status.textContent =
        "Error: " + error.message;

    } finally {
      joinLobbyBtn.disabled = false;
    }
  }
);

riwayaSelect?.addEventListener("change", () => {
  const selected = riwayaSelect.value === "warsh" ? "Warsh" : "Hafs";
  const message = `Selected reading: ${selected}. Save Quran Settings or start the competition to apply it.`;
  const readingStatus = document.getElementById("riwaya-status");
  if (readingStatus) readingStatus.textContent = message;
  if (status) status.textContent = message;
});

// SAVE QURAN SETTINGS
saveSurahBtn.addEventListener(
  "click",
  async () => {
    if (!currentUser || !currentLobbyId) return;

    if (
      currentUser.uid !== currentLobbyOwnerId
    ) {
      status.textContent =
        "Only the lobby owner can save Quran settings.";

      return;
    }

    saveSurahBtn.disabled = true;

    try {
      const settings =
        getSelectedQuranSettings();

      await updateDoc(
        doc(db, "lobbies", currentLobbyId),
        settings
      );

      loadedReaderKey = null;

      status.textContent =
        "Quran settings saved successfully!";

    } catch (error) {
      console.error(
        "Could not save Quran settings:",
        error
      );

      status.textContent =
        "Could not save Quran settings: " +
        error.message;

    } finally {
      saveSurahBtn.disabled = false;
    }
  }
);

// START COMPETITION
if (startCompetitionBtn) {
  // Avoid accidental form submission or page reload.
  startCompetitionBtn.type = "button";

  startCompetitionBtn.addEventListener("click", async event => {
    event.preventDefault();
    if (isStartingCompetition) return;

    if (!currentUser || !currentLobbyId) {
      const message = "Open or create a lobby before starting.";
      if (lobbyStatus) lobbyStatus.textContent = message;
      if (status) status.textContent = message;
      return;
    }

    if (currentUser.uid !== currentLobbyOwnerId) {
      const message = "Only the host can start the competition.";
      if (lobbyStatus) lobbyStatus.textContent = message;
      if (status) status.textContent = message;
      return;
    }

    const lobbyIdAtStart = currentLobbyId;
    const ownerUidAtStart = currentUser.uid;
    const buttonLabel = startCompetitionBtn.textContent || "Start Competition";
    isStartingCompetition = true;
    startCompetitionBtn.disabled = true;
    startCompetitionBtn.textContent = "Starting...";
    if (lobbyStatus) lobbyStatus.textContent = "Starting competition… please wait.";
    if (status) status.textContent = "Saving competition settings…";

    try {
      if (!surahsByNumber.size) await loadSurahs();
      if (!surahsByNumber.size) {
        throw new Error("The Surah list did not load. Check your internet connection and refresh the page.");
      }
      if (!surahSelect || !riwayaSelect) {
        throw new Error("The competition settings are missing from the page. Refresh the website.");
      }
      if (!surahSelect.value) surahSelect.value = "1";

      const settings = getSelectedQuranSettings();
      settings.riwaya = riwayaSelect.value === "warsh" ? "warsh" : "hafs";
      const lobbyRef = doc(db, "lobbies", lobbyIdAtStart);
      const runId = (globalThis.crypto && typeof globalThis.crypto.randomUUID === "function")
        ? globalThis.crypto.randomUUID()
        : `${Date.now()}-${ownerUidAtStart}`;

      if (status) status.textContent = "Confirming host permissions…";
      await runTransaction(db, async transaction => {
        const lobbySnapshot = await transaction.get(lobbyRef);
        if (!lobbySnapshot.exists()) throw new Error("This lobby no longer exists. Create a new lobby.");
        const lobbyData = lobbySnapshot.data();
        if (lobbyData.ownerId !== ownerUidAtStart) {
          throw new Error("Your account is not the host of this lobby. Rejoin as the owner.");
        }
        if (lobbyData.status === "started") throw new Error("This competition has already started.");
        if (lobbyData.status !== "waiting") {
          throw new Error(`This lobby cannot be started because its status is "${lobbyData.status || "unknown"}".`);
        }
        transaction.update(lobbyRef, {
          ...settings,
          status: "started",
          winnerUid: null,
          winnerName: null,
          winnerScore: null,
          winnerFinishedAt: null,
          competitionRunId: runId,
          startedAt: serverTimestamp()
        });
      });

      // Move the host immediately. Other players are moved by their Firestore listener.
      competitionSection.hidden = false;
      competitionStatus.textContent = "The competition has started. Get ready!";
      lobbyStatus.textContent = "Competition started! Loading the Quran for all players…";
      if (status) status.textContent = "Competition started successfully!";
      startCompetitionBtn.textContent = "Competition Started";
      if (quranReader) quranReader.hidden = false;
      loadedReaderKey = null;
      await loadQuranReader(settings.quranSurahNumber, settings.startingAyah, settings.quranMode, settings.riwaya);
      if (quranReader) quranReader.hidden = false;
    } catch (error) {
      console.error("Could not start competition:", error);
      const details = error?.code
        ? `${error.code}: ${error.message || "Unknown Firebase error"}`
        : (error?.message || "Unknown error");
      const message = `Could not start competition: ${details}`;
      if (lobbyStatus) lobbyStatus.textContent = message;
      if (status) status.textContent = message;
      startCompetitionBtn.disabled = false;
      startCompetitionBtn.textContent = buttonLabel;
    } finally {
      isStartingCompetition = false;
      if (startCompetitionBtn.textContent !== "Competition Started") {
        startCompetitionBtn.disabled = false;
      }
    }
  });
}

// Return to the dashboard without deleting the lobby or its membership.
// The active lobby ID stays in the user's profile so Continue can restore it later.
leaveLobbyBtn.addEventListener("click", async () => {
  if (!currentUser || !currentLobbyId) return;
  const code = currentLobbyId;
  pendingLobbyId = code;
  try {
    await setDoc(doc(db, "users", currentUser.uid), { activeLobbyId: code }, { merge: true });
    closeLobby();
    if (resumeLobbyBtn) resumeLobbyBtn.hidden = false;
    status.textContent = `Lobby ${code} is saved. You can resume it whenever you are ready.`;
  } catch (error) {
    status.textContent = "Could not save your lobby session: " + error.message;
  }
});

// AUTHENTICATION STATE
onAuthStateChanged(
  auth,
  async user => {
    currentUser = user;

    closeLobby();

    if (user) {
      loginSection.hidden = true;
      dashboard.hidden = false;

      try {
        const userRef = doc(db, "users", user.uid);
        const beforeProfile = await getDoc(userRef);
        await setDoc(userRef, {
          ...(beforeProfile.exists() ? {} : { username: user.displayName || "Player" }),
          email: user.email,
          photoURL: user.photoURL || "",
          lastLogin: serverTimestamp()
        }, { merge: true });
        const profileSnapshot = await getDoc(userRef);
        const profile = profileSnapshot.data() || {};
        customUsername = profile.username || user.displayName || "Player";
        pendingLobbyId = profile.activeLobbyId || null;
        username.textContent = customUsername;
        welcomeUsername.textContent = customUsername;
        email.textContent = user.email || "";
        usernameInput.value = customUsername;
        status.textContent = "Salamoualaykom! Welcome to Quran Competition.";
        await loadCompetitionHistory();
      } catch (error) {
        status.textContent = "Profile error: " + error.message;
      }
      welcomeScreen.hidden = false;
      dashboardContent.hidden = true;

    } else {
      loginSection.hidden = false;
      dashboard.hidden = true;
      pendingLobbyId = null;
      customUsername = "";

      status.textContent = "";
      errorMessage.textContent = "";
    }
  }
);

// START LOADING THE SURAH LIST
loadSurahs();


// POST-LOGIN HOME: keep the app behind a simple Continue screen.
continueBtn?.addEventListener("click", async () => {
  welcomeScreen.hidden = true;
  dashboardContent.hidden = false;
  await loadCompetitionHistory();
  if (pendingLobbyId) {
    try {
      const savedLobby = await getDoc(doc(db, "lobbies", pendingLobbyId));
      if (savedLobby.exists()) {
        if (resumeLobbyBtn) resumeLobbyBtn.hidden = true;
        openLobby(pendingLobbyId);
        status.textContent = "Your previous lobby session has been restored.";
      } else {
        pendingLobbyId = null;
        await setDoc(doc(db, "users", currentUser.uid), { activeLobbyId: null }, { merge: true });
      }
    } catch (error) {
      status.textContent = "Could not restore your previous lobby: " + error.message;
    }
  }
});

showHistoryBtn?.addEventListener("click", async () => {
  historySection.hidden = !historySection.hidden;
  settingsSection.hidden = true;
  if (!historySection.hidden) await loadCompetitionHistory();
});

showSettingsBtn?.addEventListener("click", () => {
  settingsSection.hidden = !settingsSection.hidden;
  historySection.hidden = true;
});

saveUsernameBtn?.addEventListener("click", async () => {
  if (!currentUser) return;
  const nextName = usernameInput.value.trim().replace(/\s+/g, " ");
  if (nextName.length < 2 || nextName.length > 24) {
    settingsStatus.textContent = "Username must be between 2 and 24 characters.";
    return;
  }
  saveUsernameBtn.disabled = true;
  try {
    await updateProfile(currentUser, { displayName: nextName });
    customUsername = nextName;
    await setDoc(doc(db, "users", currentUser.uid), { username: nextName }, { merge: true });
    username.textContent = nextName;
    welcomeUsername.textContent = nextName;
    if (currentLobbyId) {
      await setDoc(doc(db, "lobbies", currentLobbyId, "members", currentUser.uid), { username: nextName }, { merge: true });
      if (currentUser.uid === currentLobbyOwnerId) {
        await setDoc(doc(db, "lobbies", currentLobbyId), { ownerName: nextName }, { merge: true });
      }
    }
    settingsStatus.textContent = "Username updated and saved!";
  } catch (error) {
    settingsStatus.textContent = "Could not update username: " + error.message;
  } finally {
    saveUsernameBtn.disabled = false;
  }
});

// Full Quran mode has no single-surah starting-ayah setting.
surahSelect?.addEventListener("change", () => {
  const isFull = surahSelect.value === "full";
  startAyahInput.disabled = isFull;
  if (isFull) startAyahInput.value = "1";
});

resumeLobbyBtn?.addEventListener("click", async () => {
  if (!pendingLobbyId || !currentUser) return;
  try {
    const savedLobby = await getDoc(doc(db, "lobbies", pendingLobbyId));
    if (!savedLobby.exists()) {
      resumeLobbyBtn.hidden = true;
      pendingLobbyId = null;
      await setDoc(doc(db, "users", currentUser.uid), { activeLobbyId: null }, { merge: true });
      status.textContent = "That saved lobby no longer exists.";
      return;
    }
    resumeLobbyBtn.hidden = true;
    openLobby(pendingLobbyId);
  } catch (error) {
    status.textContent = "Could not resume lobby: " + error.message;
  }
});


// ---------------------------------------------------------------------------
// LANGUAGE SUPPORT: English, Dutch and Arabic (including RTL layout).
// Original text is retained per text node so switching languages is reversible.
// ---------------------------------------------------------------------------
const languageSelect = document.getElementById("language-select");
const translations = {
  en: {
    "☪ Quran Competition":"☪ Quran Competition",
    "Read Quran. Compete. Improve together.":"Read Quran. Compete. Improve together.",
    "Language":"Language",
    "Salamoualaykom!":"Salamoualaykom!",
    "Log in to start your Quran journey with friends.":"Log in to start your Quran journey with friends.",
    "Continue with Google":"Continue with Google",
    "YOUR QURAN JOURNEY":"YOUR QURAN JOURNEY",
    "Salamoualaykom,":"Salamoualaykom,",
    "Your lobbies, progress and competition history are saved.":"Your lobbies, progress and competition history are saved.",
    "VERDER GAAN →":"CONTINUE →",
    "🏆 History":"🏆 History",
    "⚙️ Settings":"⚙️ Settings",
    "⚙️ Account settings":"⚙️ Account settings",
    "Your username":"Your username",
    "Choose a username":"Choose a username",
    "Save username":"Save username",
    "🏆 Competition history":"🏆 Competition history",
    "Your completed competitions stay saved to your account.":"Your completed competitions stay saved to your account.",
    "Loading history…":"Loading history…",
    "＋ Create Lobby":"＋ Create Lobby",
    "Join a Lobby":"Join a Lobby",
    "Enter lobby code":"Enter lobby code",
    "Join Lobby":"Join Lobby",
    "↻ Resume saved lobby":"↻ Resume saved lobby",
    "Your Lobby":"Your Lobby",
    "Share this code with your friends:":"Share this code with your friends:",
    "Players":"Players",
    "Competition Settings":"Competition Settings",
    "Quran recitation (Riwaya):":"Quran recitation (Riwaya):",
    "Choose your challenge:":"Choose your challenge:",
    "Starting Ayah (single surah):":"Starting Ayah (single surah):",
    "Save Quran Settings":"Save Quran Settings",
    "Start Competition":"Start Competition",
    "📖 Quran Reader":"📖 Quran Reader",
    "Ramadan challenge · choose the Surah you are reciting":"Ramadan challenge · choose the Surah you are reciting",
    "Your completed Surahs are saved automatically.":"Your completed Surahs are saved automatically.",
    "🎙 Start reciting":"🎙 Start reciting",
    "Finish & submit":"Finish & submit",
    "Press the microphone once, then recite the surah.":"Press the microphone once, then recite the surah.",
    "Correct":"Correct","Check":"Check","Different":"Different",
    "Back to dashboard (save session)":"Back to dashboard (save session)",
    "☪ Competition Started!":"☪ Competition Started!",
    "Get ready to read Quran!":"Get ready to read Quran!",
    "Log out":"Log out",
    "COMPETITION RESULT":"COMPETITION RESULT",
    "We have a winner!":"We have a winner!",
    "Back to lobby":"Back to lobby",
    "Quran Competition © 2026 · Read. Compete. Improve.":"Quran Competition © 2026 · Read. Compete. Improve.",
    "Select a Surah":"Select a Surah",
    "🌙 Full Quran — all 114 Surahs":"🌙 Full Quran — all 114 Surahs",
    "Loading Surahs...":"Loading Surahs...",
    "Could not load Surahs — refresh to retry":"Could not load Surahs — refresh to retry",
    "Hafs":"Hafs","Warsh":"Warsh"
  },
  nl: {
    "☪ Quran Competition":"☪ Koranwedstrijd",
    "Read Quran. Compete. Improve together.":"Lees de Koran. Doe mee. Verbeter samen.",
    "Language":"Taal",
    "Salamoualaykom!":"Salamoualaykom!",
    "Log in to start your Quran journey with friends.":"Log in om samen met vrienden aan je Koranreis te beginnen.",
    "Continue with Google":"Doorgaan met Google",
    "YOUR QURAN JOURNEY":"JOUW KORANREIS",
    "Salamoualaykom,":"Salamoualaykom,",
    "Your lobbies, progress and competition history are saved.":"Je lobby's, voortgang en wedstrijdgeschiedenis worden opgeslagen.",
    "VERDER GAAN →":"VERDER GAAN →",
    "🏆 History":"🏆 Geschiedenis",
    "⚙️ Settings":"⚙️ Instellingen",
    "⚙️ Account settings":"⚙️ Accountinstellingen",
    "Your username":"Je gebruikersnaam",
    "Choose a username":"Kies een gebruikersnaam",
    "Save username":"Gebruikersnaam opslaan",
    "🏆 Competition history":"🏆 Wedstrijdgeschiedenis",
    "Your completed competitions stay saved to your account.":"Je voltooide wedstrijden blijven opgeslagen in je account.",
    "Loading history…":"Geschiedenis laden…",
    "＋ Create Lobby":"＋ Lobby aanmaken",
    "Join a Lobby":"Deelnemen aan een lobby",
    "Enter lobby code":"Voer de lobbycode in",
    "Join Lobby":"Deelnemen",
    "↻ Resume saved lobby":"↻ Opgeslagen lobby hervatten",
    "Your Lobby":"Jouw lobby",
    "Share this code with your friends:":"Deel deze code met je vrienden:",
    "Players":"Spelers",
    "Competition Settings":"Wedstrijdinstellingen",
    "Quran recitation (Riwaya):":"Koranlezing (riwaya):",
    "Choose your challenge:":"Kies je uitdaging:",
    "Starting Ayah (single surah):":"Beginvers (één soera):",
    "Save Quran Settings":"Koraninstellingen opslaan",
    "Start Competition":"Wedstrijd starten",
    "📖 Quran Reader":"📖 Koranlezer",
    "Ramadan challenge · choose the Surah you are reciting":"Ramadanuitdaging · kies de soera die je leest",
    "Your completed Surahs are saved automatically.":"Je voltooide soera's worden automatisch opgeslagen.",
    "🎙 Start reciting":"🎙 Begin met reciteren",
    "Finish & submit":"Afronden en indienen",
    "Press the microphone once, then recite the surah.":"Druk één keer op de microfoon en reciteer daarna de soera.",
    "Correct":"Correct","Check":"Controleren","Different":"Anders",
    "Back to dashboard (save session)":"Terug naar dashboard (sessie opslaan)",
    "☪ Competition Started!":"☪ Wedstrijd gestart!",
    "Get ready to read Quran!":"Maak je klaar om de Koran te lezen!",
    "Log out":"Uitloggen",
    "COMPETITION RESULT":"WEDSTRIJDUITSLAG",
    "We have a winner!":"We hebben een winnaar!",
    "Back to lobby":"Terug naar lobby",
    "Quran Competition © 2026 · Read. Compete. Improve.":"Quran Competition © 2026 · Lees. Doe mee. Verbeter.",
    "Select a Surah":"Kies een soera",
    "🌙 Full Quran — all 114 Surahs":"🌙 Volledige Koran — alle 114 soera's",
    "Loading Surahs...":"Soera's laden...",
    "Could not load Surahs — refresh to retry":"Soera's laden mislukt — vernieuw de pagina",
    "Hafs":"Hafs","Warsh":"Warsh"
  },
  ar: {
    "☪ Quran Competition":"☪ مسابقة القرآن",
    "Read Quran. Compete. Improve together.":"اقرأ القرآن. تنافس. وتطوّروا معًا.",
    "Language":"اللغة",
    "Salamoualaykom!":"السلام عليكم!",
    "Log in to start your Quran journey with friends.":"سجّل الدخول لبدء رحلتك القرآنية مع أصدقائك.",
    "Continue with Google":"المتابعة باستخدام Google",
    "YOUR QURAN JOURNEY":"رحلتك مع القرآن",
    "Salamoualaykom,":"السلام عليكم،",
    "Your lobbies, progress and competition history are saved.":"يتم حفظ مجموعاتك وتقدمك وسجل المسابقات.",
    "VERDER GAAN →":"متابعة ←",
    "🏆 History":"🏆 السجل",
    "⚙️ Settings":"⚙️ الإعدادات",
    "⚙️ Account settings":"⚙️ إعدادات الحساب",
    "Your username":"اسم المستخدم",
    "Choose a username":"اختر اسم مستخدم",
    "Save username":"حفظ اسم المستخدم",
    "🏆 Competition history":"🏆 سجل المسابقات",
    "Your completed competitions stay saved to your account.":"تبقى مسابقاتك المكتملة محفوظة في حسابك.",
    "Loading history…":"جارٍ تحميل السجل…",
    "＋ Create Lobby":"＋ إنشاء مجموعة",
    "Join a Lobby":"الانضمام إلى مجموعة",
    "Enter lobby code":"أدخل رمز المجموعة",
    "Join Lobby":"انضمام",
    "↻ Resume saved lobby":"↻ استئناف المجموعة المحفوظة",
    "Your Lobby":"مجموعتك",
    "Share this code with your friends:":"شارك هذا الرمز مع أصدقائك:",
    "Players":"اللاعبون",
    "Competition Settings":"إعدادات المسابقة",
    "Quran recitation (Riwaya):":"رواية القراءة:",
    "Choose your challenge:":"اختر التحدي:",
    "Starting Ayah (single surah):":"آية البداية (سورة واحدة):",
    "Save Quran Settings":"حفظ إعدادات القرآن",
    "Start Competition":"بدء المسابقة",
    "📖 Quran Reader":"📖 قارئ القرآن",
    "Ramadan challenge · choose the Surah you are reciting":"تحدي رمضان · اختر السورة التي تقرؤها",
    "Your completed Surahs are saved automatically.":"يتم حفظ السور التي أكملتها تلقائيًا.",
    "🎙 Start reciting":"🎙 ابدأ التلاوة",
    "Finish & submit":"إنهاء وإرسال",
    "Press the microphone once, then recite the surah.":"اضغط على الميكروفون مرة واحدة، ثم ابدأ بتلاوة السورة.",
    "Correct":"صحيح","Check":"تحقق","Different":"مختلف",
    "Back to dashboard (save session)":"العودة إلى لوحة التحكم (حفظ الجلسة)",
    "☪ Competition Started!":"☪ بدأت المسابقة!",
    "Get ready to read Quran!":"استعد لقراءة القرآن!",
    "Log out":"تسجيل الخروج",
    "COMPETITION RESULT":"نتيجة المسابقة",
    "We have a winner!":"لدينا فائز!",
    "Back to lobby":"العودة إلى المجموعة",
    "Quran Competition © 2026 · Read. Compete. Improve.":"مسابقة القرآن © 2026 · اقرأ. تنافس. تطوّر.",
    "Select a Surah":"اختر سورة",
    "🌙 Full Quran — all 114 Surahs":"🌙 القرآن كاملًا — ١١٤ سورة",
    "Loading Surahs...":"جارٍ تحميل السور...",
    "Could not load Surahs — refresh to retry":"تعذر تحميل السور — حدّث الصفحة",
    "Hafs":"حفص","Warsh":"ورش"
  }
};
const extraTranslations = {
  en: {
    "Continue": "Continue",
    "VERDER GAAN": "VERDER GAAN",
    "Language": "Language",
    "Selected reading: Hafs": "Selected reading: Hafs",
    "Selected reading: Warsh": "Selected reading: Warsh",
    "Selected reading: Hafs. Save Quran Settings or start the competition to apply it.": "Selected reading: Hafs. Save Quran Settings or start the competition to apply it.",
    "Selected reading: Warsh. Save Quran Settings or start the competition to apply it.": "Selected reading: Warsh. Save Quran Settings or start the competition to apply it.",
    "Starting...": "Starting...",
    "Starting competition… please wait.": "Starting competition… please wait.",
    "Saving competition settings…": "Saving competition settings…",
    "Confirming host permissions…": "Confirming host permissions…",
    "Competition started successfully!": "Competition started successfully!",
    "Competition started! Loading the Quran for all players…": "Competition started! Loading the Quran for all players…",
    "Competition Started": "Competition Started",
    "Open or create a lobby before starting.": "Open or create a lobby before starting.",
    "Only the host can start the competition.": "Only the host can start the competition.",
    "Only the lobby owner can save Quran settings.": "Only the lobby owner can save Quran settings.",
    "Quran settings saved successfully!": "Quran settings saved successfully!",
    "Waiting for players...": "Waiting for players...",
    "Competition is running!": "Competition is running!",
    "The competition has started. Get ready!": "The competition has started. Get ready!",
    "Loading surah...": "Loading surah...",
    "Could not load the Quran text: ": "Could not load the Quran text: ",
    "Could not load Quran reader:": "Could not load Quran reader:",
    "Could not load Warsh Surah ": "Could not load Warsh Surah ",
    "Could not load Surahs — refresh to retry": "Could not load Surahs — refresh to retry",
    "Please choose a Surah or Full Quran.": "Please choose a Surah or Full Quran.",
    "Could not start competition: ": "Could not start competition: ",
    "Your browser does not support speech recognition. Try Google Chrome.": "Your browser does not support speech recognition. Try Google Chrome.",
    "Start the microphone and recite before submitting.": "Start the microphone and recite before submitting.",
    "Microphone permission was denied. Allow microphone access in your browser.": "Microphone permission was denied. Allow microphone access in your browser.",
    "Listening… recite the whole selected surah. Your transcript is kept hidden.": "Listening… recite the whole selected surah. Your transcript is kept hidden.",
    "Finish & submit": "Finish & submit",
    "Back to dashboard (save session)": "Back to dashboard (save session)",
    "Join Lobby": "Join Lobby",
    "Create Lobby": "Create Lobby",
    "Save Quran Settings": "Save Quran Settings",
    "Start Competition": "Start Competition",
    "Start reciting": "Start reciting",
    "Press the microphone once, then recite the surah.": "Press the microphone once, then recite the surah.",
    "Choose your challenge:": "Choose your challenge:",
    "Starting Ayah (single surah):": "Starting Ayah (single surah):",
    "Quran recitation (Riwaya):": "Quran recitation (Riwaya):",
    "Competition Settings": "Competition Settings",
    "Players": "Players",
    "Your Lobby": "Your Lobby",
    "Share this code with your friends:": "Share this code with your friends:",
    "Join a Lobby": "Join a Lobby",
    "Enter lobby code": "Enter lobby code",
    "Back to lobby": "Back to lobby",
    "Log out": "Log out",
    "Save username": "Save username",
    "Your username": "Your username",
    "Choose a username": "Choose a username",
    "Could not load history: ": "Could not load history: ",
    "Could not save your lobby session: ": "Could not save your lobby session: ",
    "Could not update username: ": "Could not update username: ",
    "Profile error: ": "Profile error: "
  },
  nl: {
    "Continue": "Doorgaan",
    "VERDER GAAN": "CONTINUE",
    "Language": "Taal",
    "Selected reading: Hafs": "Geselecteerde lezing: Hafs",
    "Selected reading: Warsh": "Geselecteerde lezing: Warsh",
    "Selected reading: Hafs. Save Quran Settings or start the competition to apply it.": "Geselecteerde lezing: Hafs. Sla de Koraninstellingen op of start de wedstrijd om deze toe te passen.",
    "Selected reading: Warsh. Save Quran Settings or start the competition to apply it.": "Geselecteerde lezing: Warsh. Sla de Koraninstellingen op of start de wedstrijd om deze toe te passen.",
    "Starting...": "Bezig met starten...",
    "Starting competition… please wait.": "Wedstrijd wordt gestart… even geduld.",
    "Saving competition settings…": "Wedstrijdinstellingen opslaan…",
    "Confirming host permissions…": "Hostrechten controleren…",
    "Competition started successfully!": "Wedstrijd succesvol gestart!",
    "Competition started! Loading the Quran for all players…": "Wedstrijd gestart! De Koran wordt voor alle spelers geladen…",
    "Competition Started": "Wedstrijd gestart",
    "Open or create a lobby before starting.": "Open of maak eerst een lobby aan.",
    "Only the host can start the competition.": "Alleen de host kan de wedstrijd starten.",
    "Only the lobby owner can save Quran settings.": "Alleen de eigenaar van de lobby kan de Koraninstellingen opslaan.",
    "Quran settings saved successfully!": "Koraninstellingen succesvol opgeslagen!",
    "Waiting for players...": "Wachten op spelers...",
    "Competition is running!": "De wedstrijd is bezig!",
    "The competition has started. Get ready!": "De wedstrijd is begonnen. Maak je klaar!",
    "Loading surah...": "Soera laden...",
    "Could not load the Quran text: ": "De Koran-tekst kon niet worden geladen: ",
    "Could not load Quran reader:": "De Koranlezer kon niet worden geladen:",
    "Could not load Warsh Surah ": "Warsh-soera kon niet worden geladen: ",
    "Could not load Surahs — refresh to retry": "Soera's laden mislukt — vernieuw de pagina om opnieuw te proberen",
    "Please choose a Surah or Full Quran.": "Kies een soera of de volledige Koran.",
    "Could not start competition: ": "De wedstrijd kon niet worden gestart: ",
    "Your browser does not support speech recognition. Try Google Chrome.": "Je browser ondersteunt geen spraakherkenning. Probeer Google Chrome.",
    "Start the microphone and recite before submitting.": "Start de microfoon en reciteer voordat je indient.",
    "Microphone permission was denied. Allow microphone access in your browser.": "Microfoontoegang geweigerd. Geef je browser toestemming voor de microfoon.",
    "Listening… recite the whole selected surah. Your transcript is kept hidden.": "Aan het luisteren… reciteer de volledige gekozen soera. Je transcript blijft verborgen.",
    "Finish & submit": "Afronden en indienen",
    "Back to dashboard (save session)": "Terug naar dashboard (sessie opslaan)",
    "Join Lobby": "Deelnemen aan lobby",
    "Create Lobby": "Lobby aanmaken",
    "Save Quran Settings": "Koraninstellingen opslaan",
    "Start Competition": "Wedstrijd starten",
    "Start reciting": "Begin met reciteren",
    "Press the microphone once, then recite the surah.": "Druk één keer op de microfoon en reciteer daarna de soera.",
    "Choose your challenge:": "Kies je uitdaging:",
    "Starting Ayah (single surah):": "Beginvers (één soera):",
    "Quran recitation (Riwaya):": "Koranlezing (riwaya):",
    "Competition Settings": "Wedstrijdinstellingen",
    "Players": "Spelers",
    "Your Lobby": "Jouw lobby",
    "Share this code with your friends:": "Deel deze code met je vrienden:",
    "Join a Lobby": "Deelnemen aan een lobby",
    "Enter lobby code": "Voer de lobbycode in",
    "Back to lobby": "Terug naar lobby",
    "Log out": "Uitloggen",
    "Save username": "Gebruikersnaam opslaan",
    "Your username": "Je gebruikersnaam",
    "Choose a username": "Kies een gebruikersnaam",
    "Could not load history: ": "Geschiedenis kon niet worden geladen: ",
    "Could not save your lobby session: ": "Je lobby-sessie kon niet worden opgeslagen: ",
    "Could not update username: ": "Gebruikersnaam kon niet worden bijgewerkt: ",
    "Profile error: ": "Profiel fout: "
  },
  ar: {
    "Continue": "متابعة",
    "VERDER GAAN": "متابعة",
    "Language": "اللغة",
    "Selected reading: Hafs": "القراءة المختارة: حفص",
    "Selected reading: Warsh": "القراءة المختارة: ورش",
    "Selected reading: Hafs. Save Quran Settings or start the competition to apply it.": "القراءة المختارة: حفص. احفظ إعدادات القرآن أو ابدأ المسابقة لتطبيقها.",
    "Selected reading: Warsh. Save Quran Settings or start the competition to apply it.": "القراءة المختارة: ورش. احفظ إعدادات القرآن أو ابدأ المسابقة لتطبيقها.",
    "Starting...": "جارٍ البدء...",
    "Starting competition… please wait.": "جارٍ بدء المسابقة… يرجى الانتظار.",
    "Saving competition settings…": "جارٍ حفظ إعدادات المسابقة…",
    "Confirming host permissions…": "جارٍ التحقق من صلاحيات المنظّم…",
    "Competition started successfully!": "بدأت المسابقة بنجاح!",
    "Competition started! Loading the Quran for all players…": "بدأت المسابقة! جارٍ تحميل القرآن لجميع اللاعبين…",
    "Competition Started": "بدأت المسابقة",
    "Open or create a lobby before starting.": "افتح مجموعة أو أنشئها قبل البدء.",
    "Only the host can start the competition.": "يمكن للمنظّم فقط بدء المسابقة.",
    "Only the lobby owner can save Quran settings.": "يمكن لمالك المجموعة فقط حفظ إعدادات القرآن.",
    "Quran settings saved successfully!": "تم حفظ إعدادات القرآن بنجاح!",
    "Waiting for players...": "بانتظار اللاعبين...",
    "Competition is running!": "المسابقة جارية!",
    "The competition has started. Get ready!": "بدأت المسابقة. استعد!",
    "Loading surah...": "جارٍ تحميل السورة...",
    "Could not load the Quran text: ": "تعذر تحميل نص القرآن: ",
    "Could not load Quran reader:": "تعذر تحميل قارئ القرآن:",
    "Could not load Warsh Surah ": "تعذر تحميل سورة ورش: ",
    "Could not load Surahs — refresh to retry": "تعذر تحميل السور — حدّث الصفحة للمحاولة مجددًا",
    "Please choose a Surah or Full Quran.": "يرجى اختيار سورة أو القرآن كاملًا.",
    "Could not start competition: ": "تعذر بدء المسابقة: ",
    "Your browser does not support speech recognition. Try Google Chrome.": "متصفحك لا يدعم التعرّف على الكلام. جرّب Google Chrome.",
    "Start the microphone and recite before submitting.": "شغّل الميكروفون وتلُ قبل الإرسال.",
    "Microphone permission was denied. Allow microphone access in your browser.": "تم رفض إذن الميكروفون. اسمح للمتصفح باستخدام الميكروفون.",
    "Listening… recite the whole selected surah. Your transcript is kept hidden.": "جارٍ الاستماع… اقرأ السورة المختارة كاملة. سيظل النص المنسوخ مخفيًا.",
    "Finish & submit": "إنهاء وإرسال",
    "Back to dashboard (save session)": "العودة إلى لوحة التحكم (حفظ الجلسة)",
    "Join Lobby": "الانضمام إلى المجموعة",
    "Create Lobby": "إنشاء مجموعة",
    "Save Quran Settings": "حفظ إعدادات القرآن",
    "Start Competition": "بدء المسابقة",
    "Start reciting": "ابدأ التلاوة",
    "Press the microphone once, then recite the surah.": "اضغط على الميكروفون مرة واحدة، ثم اقرأ السورة.",
    "Choose your challenge:": "اختر التحدي:",
    "Starting Ayah (single surah):": "آية البداية (سورة واحدة):",
    "Quran recitation (Riwaya):": "رواية القراءة:",
    "Competition Settings": "إعدادات المسابقة",
    "Players": "اللاعبون",
    "Your Lobby": "مجموعتك",
    "Share this code with your friends:": "شارك هذا الرمز مع أصدقائك:",
    "Join a Lobby": "الانضمام إلى مجموعة",
    "Enter lobby code": "أدخل رمز المجموعة",
    "Back to lobby": "العودة إلى المجموعة",
    "Log out": "تسجيل الخروج",
    "Save username": "حفظ اسم المستخدم",
    "Your username": "اسم المستخدم",
    "Choose a username": "اختر اسم مستخدم",
    "Could not load history: ": "تعذر تحميل السجل: ",
    "Could not save your lobby session: ": "تعذر حفظ جلسة المجموعة: ",
    "Could not update username: ": "تعذر تحديث اسم المستخدم: ",
    "Profile error: ": "خطأ في الملف الشخصي: "
  }
};


const originalTextNodes = new WeakMap();
const originalAttributes = new WeakMap();
let activeLanguage = "en";

// Resolve either English source text or Dutch source text to the same key.
// This fixes split HTML text nodes such as "VERDER GAAN" + an arrow <span>.
function canonicalTranslationKey(rawText) {
  const key = String(rawText || "").replace(/\s+/g, " ").trim();
  if (Object.prototype.hasOwnProperty.call(translations.en, key) ||
      Object.prototype.hasOwnProperty.call(extraTranslations.en, key)) return key;

  // If the original HTML is Dutch, find its English source key.
  for (const dictionary of [translations.nl, extraTranslations.nl]) {
    for (const [english, dutch] of Object.entries(dictionary)) {
      if (String(dutch).replace(/\s+/g, " ").trim() === key) return english;
    }
  }

  // Explicit aliases for Dutch text split across multiple inline elements.
  const aliases = {
    "VERDER GAAN": "Continue",
    "Koranwedstrijd": "☪ Quran Competition",
    "Wedstrijd starten": "Start Competition",
    "Koraninstellingen opslaan": "Save Quran Settings",
    "Begin met reciteren": "🎙 Start reciting"
  };
  return aliases[key] || key;
}

function translatedValue(language, key) {
  return extraTranslations[language]?.[key] ??
         translations[language]?.[key] ??
         (language === "en" ? key : null);
}

function translateTextNode(node) {
  if (!originalTextNodes.has(node)) originalTextNodes.set(node, node.nodeValue);
  const original = originalTextNodes.get(node);
  const key = canonicalTranslationKey(original);
  let translated = translatedValue(activeLanguage, key);

  // Dynamic errors often append a Firebase/API message after a fixed prefix.
  // Translate the fixed prefix and leave the technical detail intact.
  if (translated == null) {
    const normalized = String(original).replace(/\\s+/g, " ").trim();
    const prefixMatches = Object.entries(extraTranslations[activeLanguage] || {})
      .filter(([source]) => normalized.startsWith(String(source).trim()) && String(source).trim().length > 8)
      .sort((a, b) => String(b[0]).trim().length - String(a[0]).trim().length);
    if (prefixMatches.length) {
      const [source, target] = prefixMatches[0];
      const cleanSource = String(source).trim();
      translated = String(target) + normalized.slice(cleanSource.length);
    }
  }
  if (translated == null) return;

  const leading = original.match(/^\\s*/)?.[0] || "";
  const trailing = original.match(/\\s*$/)?.[0] || "";
  const nextValue = leading + translated + trailing;
  if (node.nodeValue !== nextValue) node.nodeValue = nextValue;
}

function translateElementAttributes(element) {
  for (const attr of ["placeholder", "aria-label", "title"]) {
    if (!element.hasAttribute(attr)) continue;
    let originals = originalAttributes.get(element);
    if (!originals) {
      originals = {};
      originalAttributes.set(element, originals);
    }
    if (!(attr in originals)) originals[attr] = element.getAttribute(attr);
    const original = originals[attr];
    const key = canonicalTranslationKey(original);
    const translated = translatedValue(activeLanguage, key);
    if (translated != null && element.getAttribute(attr) !== translated) {
      element.setAttribute(attr, translated);
    }
  }
}

function translateSubtree(root) {
  if (root.nodeType === Node.TEXT_NODE) {
    translateTextNode(root);
    return;
  }
  if (root.nodeType !== Node.ELEMENT_NODE && root !== document.body) return;
  translateElementAttributes(root);
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) translateTextNode(walker.currentNode);
}

function applyLanguage(language) {
  activeLanguage = translations[language] ? language : "en";
  const isArabic = activeLanguage === "ar";
  document.documentElement.lang = activeLanguage;
  document.documentElement.dir = isArabic ? "rtl" : "ltr";
  document.body.dir = isArabic ? "rtl" : "ltr";
  document.body.classList.toggle("language-arabic", isArabic);

  // Disconnect while applying translations so our own text changes do not
  // repeatedly trigger the observer.
  if (languageObserver) languageObserver.disconnect();
  translateSubtree(document.body);

  if (languageSelect && languageSelect.value !== activeLanguage) {
    languageSelect.value = activeLanguage;
  }
  try { localStorage.setItem("quranCompetitionLanguage", activeLanguage); } catch (_) {}
  if (languageObserver) {
    languageObserver.observe(document.body, {
      subtree: true, childList: true, characterData: true
    });
  }
}

let languageObserver = null;
if (languageSelect) {
  try {
    const savedLanguage = localStorage.getItem("quranCompetitionLanguage");
    if (savedLanguage && translations[savedLanguage]) languageSelect.value = savedLanguage;
  } catch (_) {}

  languageObserver = new MutationObserver(records => {
    for (const record of records) {
      if (record.type === "characterData") {
        translateTextNode(record.target);
      }
      record.addedNodes?.forEach(node => translateSubtree(node));
    }
  });

  languageSelect.addEventListener("change", () => applyLanguage(languageSelect.value));
  applyLanguage(languageSelect.value || "en");
}

