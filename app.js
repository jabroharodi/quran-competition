
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";

import {
  getAuth,
  GoogleAuthProvider,
  signInWithRedirect,
  getRedirectResult,
  onAuthStateChanged,
  signOut
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

import {
  getFirestore,
  doc,
  setDoc,
  getDoc,
  deleteDoc,
  updateDoc,
  collection,
  onSnapshot,
  serverTimestamp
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
provider.setCustomParameters({ prompt: "select_account" });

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
const startAyahInput = document.getElementById("start-ayah");
const saveSurahBtn = document.getElementById("save-surah-btn");
const quranReader = document.getElementById("quran-reader");
const readerTitle = document.getElementById("reader-title");
const quranVerses = document.getElementById("quran-verses");
const startMicBtn = document.getElementById("start-mic-btn");
const stopMicBtn = document.getElementById("stop-mic-btn");
const micStatus = document.getElementById("mic-status");
const quranProgress = document.getElementById("quran-progress");

const competitionSection = document.getElementById("competition-section");
const competitionStatus = document.getElementById("competition-status");

// Dashboard, history and account settings
const welcomeScreen = document.getElementById("welcome-screen");
const continueBtn = document.getElementById("continue-btn");
const appHome = document.getElementById("app-home");
const homeView = document.getElementById("home-view");
const historyView = document.getElementById("history-view");
const quranView = document.getElementById("quran-view");
const ramadanView = document.getElementById("ramadan-view");
const ramadanToggleBtn = document.getElementById("ramadan-toggle-btn");
const ramadanProgressValue = document.getElementById("ramadan-progress-value");
const ramadanProgressFill = document.getElementById("ramadan-progress-fill");
const ramadanStatus = document.getElementById("ramadan-status");
const lobbyProgressList = document.getElementById("lobby-progress-list");
const ramadanTeamList = document.getElementById("ramadan-team-list");
const ramadanSurahList = document.getElementById("ramadan-surah-list");
const ramadanCompletedCount = document.getElementById("ramadan-completed-count");
const ramadanRaceBtn = document.getElementById("ramadan-race-btn");
const ramadanExitBtn = document.getElementById("ramadan-exit-btn");
let ramadanCompletedSurahs = new Set();
let ramadanChecklistUnsubscribe = null;
let ramadanMode = false;
let ramadanWordProgress = 0;
let progressSavePending = false;
const settingsView = document.getElementById("settings-view");
const historyList = document.getElementById("history-list");
const newUsernameInput = document.getElementById("new-username");
const saveUsernameBtn = document.getElementById("save-username-btn");
const settingsStatus = document.getElementById("settings-status");
const personalSurahSelect = document.getElementById("personal-surah-select");
const personalStartAyah = document.getElementById("personal-start-ayah");
const startPersonalReadingBtn = document.getElementById("start-personal-reading-btn");
const personalReader = document.getElementById("personal-reader");
const personalReaderTitle = document.getElementById("personal-reader-title");
const personalReaderVerses = document.getElementById("personal-reader-verses");
const personalRiwayahSelect = document.getElementById("personal-riwayah-select");
const lobbyRiwayahSelect = document.getElementById("lobby-riwayah-select");
const settingsRiwayahSelect = document.getElementById("settings-riwayah-select");
const saveRiwayahBtn = document.getElementById("save-riwayah-btn");
const languageSelect = document.getElementById("language-select");
const resultOverlay = document.getElementById("result-overlay");
const resultCard = resultOverlay?.querySelector(".result-card");
const resultTitle = document.getElementById("result-title");
const resultSubtitle = document.getElementById("result-subtitle");
const resultEmoji = document.getElementById("result-emoji");
const resultCloseBtn = document.getElementById("result-close-btn");
const confettiLayer = document.getElementById("confetti-layer");
let currentLanguage = localStorage.getItem("quran-language") || "nl";
let lastSlapAt = 0;
let resultShownForLobby = null;
let completionSent = false;
let preferredRiwayah = "hafs";
const riwayahCache = new Map();
const RIWAYAH_NAMES = { hafs: "Hafs", warsh: "Warsh", qalun: "Qalun", shubah: "Shubah", duri: "Duri", susi: "Susi", bazzi: "Bazzi" };
let unsubscribeHistory = null;
let latestHistory = [];
let personalSurahs = new Map();

// VARIABLES
let currentUser = null;
let profileUsername = "Player";
let currentLobbyId = null;
let currentLobbyOwnerId = null;
let currentMembersCount = 0;
let loadedReaderKey = null;
let surahsByNumber = new Map();
let activeAyahWords = [];
let recognisedWordCount = 0;
let speechRecognition = null;
let microphoneIsOn = false;
let interimWordIndexes = [];

let unsubscribeMembers = null;
let unsubscribeLobby = null;

// LOAD ALL 114 SURAHS INTO THE DROPDOWN
async function loadSurahs() {
  if (!surahSelect) return;

  surahSelect.innerHTML = '<option value="">Loading Surahs…</option>';
  if (personalSurahSelect) personalSurahSelect.innerHTML = '<option value="">Loading Surahs…</option>';

  try {
    // Use the same source as the reader, avoiding a separate API dependency.
    const dataset = await loadRiwayahDataset("hafs");
    surahsByNumber = new Map(dataset.surahs.map(surah => [surah.number, {
      number: surah.number,
      englishName: surah.name_en,
      name: surah.name_ar,
      numberOfAyahs: surah.ayah_count
    }]));
    personalSurahs = new Map(dataset.surahs.map(surah => [String(surah.number), surah]));

    const fillSelect = select => {
      if (!select) return;
      select.innerHTML = '<option value="">Select a Surah</option>';
      dataset.surahs.forEach(surah => {
        const option = document.createElement("option");
        option.value = String(surah.number);
        option.textContent = `${surah.number}. ${surah.name_en} (${surah.name_ar})`;
        option.dataset.ayahCount = String(surah.ayah_count);
        select.appendChild(option);
      });
      const fullOption = document.createElement("option");
      fullOption.value = "full";
      fullOption.textContent = "📖 Full Quran (all 114 Surahs)";
      select.appendChild(fullOption);
    };

    fillSelect(surahSelect);
    fillSelect(personalSurahSelect);
    renderRamadanChecklist();
    console.info(`Loaded ${dataset.surahs.length} Surahs from the Quran text dataset.`);
  } catch (error) {
    console.error("Could not load Surah list:", error);
    const message = `Could not load Surahs: ${error.message}`;
    surahSelect.innerHTML = '<option value="">Could not load Surahs — refresh to retry</option>';
    if (personalSurahSelect) personalSurahSelect.innerHTML = '<option value="">Could not load Surahs — refresh to retry</option>';
    if (status) status.textContent = message;
  }
}

async function getSelectedQuranSettings() {
  const selected = surahSelect?.value;
  const riwayah = lobbyRiwayahSelect?.value || preferredRiwayah || "hafs";
  const startingAyah = Number(startAyahInput?.value || 1);
  const dataset = await loadRiwayahDataset(riwayah);

  if (selected === "full") {
    if (!Number.isInteger(startingAyah) || startingAyah !== 1) {
      throw new Error("For the full Quran, start from Ayah 1.");
    }
    return {
      quranSurahNumber: 0,
      quranSurahName: "Full Quran",
      quranRiwayah: riwayah,
      startingAyah
    };
  }

  const surah = dataset.surahs.find(item => item.number === Number(selected));
  if (!surah) throw new Error("Please choose a Surah first.");
  if (!Number.isInteger(startingAyah) || startingAyah < 1 || startingAyah > surah.ayah_count) {
    throw new Error(`Starting Ayah must be between 1 and ${surah.ayah_count} for ${RIWAYAH_NAMES[riwayah]}.`);
  }

  return {
    quranSurahNumber: surah.number,
    quranSurahName: surah.name_en,
    quranRiwayah: riwayah,
    startingAyah
  };
}

async function loadRiwayahDataset(riwayah = "hafs") {
  if (riwayahCache.has(riwayah)) return riwayahCache.get(riwayah);

  const url = `https://text.quran.ws/files/mushaf/${riwayah}.json`;
  const response = await fetch(url, { signal: AbortSignal.timeout(30000) });
  if (!response.ok) throw new Error(`Could not load ${RIWAYAH_NAMES[riwayah] || riwayah} Quran data (HTTP ${response.status}).`);

  const dataset = await response.json();
  if (!Array.isArray(dataset.words) || !Array.isArray(dataset.surahs) || (!Array.isArray(dataset.ayah_starts) && !Array.isArray(dataset.ayahs))) {
    throw new Error("The Quran dataset has an unexpected format.");
  }
  // Reject malformed or mismatched editions early instead of showing shifted text.
  if (Array.isArray(dataset.ayah_starts)) {
    for (const surah of dataset.surahs) {
      if (!Number.isInteger(surah.first_ayah) || !Number.isInteger(surah.ayah_count)) continue;
      // first_ayah is the zero-based index of the first verse in these files.
      const firstIndex = surah.first_ayah;
      const lastIndex = firstIndex + surah.ayah_count - 1;
      if (!Number.isInteger(dataset.ayah_starts[firstIndex]) || !Number.isInteger(dataset.ayah_starts[lastIndex])) {
        throw new Error(`${RIWAYAH_NAMES[riwayah] || riwayah} Quran data has incomplete verse boundaries for ${surah.name_en}.`);
      }
    }
  }

  // Load the exact font used by this printed riwayah, so its special Arabic glyphs display correctly.
  if (dataset.font?.file && dataset.font?.family && "FontFace" in window) {
    try {
      const face = new FontFace(
        dataset.font.family,
        `url(https://text.quran.ws/files/fonts/${encodeURIComponent(dataset.font.file)})`
      );
      await face.load();
      document.fonts.add(face);
    } catch (fontError) {
      console.warn(`Could not load the ${riwayah} Quran font:`, fontError);
    }
  }

  dataset._fontFamily = dataset.font?.family || "Amiri";
  dataset._marksByPosition = new Map();
  for (const [position, typeIndex] of (dataset.marks || [])) {
    const mark = dataset.mark_types?.[typeIndex];
    if (!mark?.sign) continue;
    if (!dataset._marksByPosition.has(position)) dataset._marksByPosition.set(position, { before: "", after: "" });
    const bucket = dataset._marksByPosition.get(position);
    bucket[mark.side === "before" ? "before" : "after"] += mark.sign;
  }
  riwayahCache.set(riwayah, dataset);
  return dataset;
}

function getAyahWords(dataset, surah, ayahNumber) {
  const index = surah.first_ayah + ayahNumber - 1;
  const ayah = dataset.ayahs?.[index];
  let from = dataset.ayah_starts?.[index];
  let to = dataset.ayah_starts?.[index + 1];
  // Some releases store explicit word ranges on each ayah and/or omit the
  // trailing sentinel in ayah_starts. Prefer the explicit metadata when present.
  if ((!Number.isInteger(from) || !Number.isInteger(to)) && ayah) {
    from = ayah.first_word ?? ayah.word_start ?? ayah.start;
    to = ayah.last_word_exclusive ?? ayah.word_end ?? ayah.end;
    if (Number.isInteger(ayah.word_count) && Number.isInteger(from)) to = from + ayah.word_count;
    if (Number.isInteger(to) && ayah.end_inclusive === true) to += 1;
  }
  if (Number.isInteger(from) && !Number.isInteger(to) && index === dataset.ayah_starts?.length - 1) to = dataset.words.length;
  if (!Number.isInteger(from) || !Number.isInteger(to) || from < 0 || to > dataset.words.length || to <= from) {
    throw new Error(`Could not find ${surah.name_en} ${ayahNumber} in this riwayah.`);
  }
  return dataset.words.slice(from, to);
}

function appendDatasetAyah(target, dataset, surah, ayahNumber, trackWords = false) {
  const paragraph = document.createElement("p");
  paragraph.className = "quran-ayah";
  paragraph.dir = "rtl";
  paragraph.lang = "ar";
  paragraph.style.fontFamily = `"${dataset._fontFamily}", 'Amiri', serif`;

  const words = getAyahWords(dataset, surah, ayahNumber);
  const globalAyahIndex = surah.first_ayah + ayahNumber - 1;
  const firstWordPosition = dataset.ayah_starts[globalAyahIndex];
  words.forEach((wordText, index) => {
    const span = document.createElement("span");
    span.className = "quran-word waiting";
    const marks = dataset._marksByPosition.get(firstWordPosition + index) || { before: "", after: "" };
    span.textContent = `${marks.before}${wordText}${marks.after}`;
    paragraph.appendChild(span);

    if (trackWords) {
      activeAyahWords.push({
        text: wordText,
        normalised: normalizeArabicWord(wordText),
        status: "waiting",
        element: span
      });
    }

    if (index < words.length - 1) paragraph.appendChild(document.createTextNode(" "));
  });

  const marker = document.createElement("span");
  marker.className = "ayah-number";
  marker.textContent = ` ۝${ayahNumber} `;
  paragraph.appendChild(marker);
  target.appendChild(paragraph);
}

function normalizeArabicWord(word) {
  return word
    .normalize("NFKC")
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, "")
    .replace(/[\u0640]/g, "")
    .replace(/[إأآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/[.,!?؛،:()[\]{}۞]/g, "")
    .replace(/[\u0888\u08CC]/g, "")
    .trim();
}

function updateWordProgress() {
  const total = activeAyahWords.length;
  quranProgress.textContent = `${recognisedWordCount} of ${total} words recognised`;
}

function clearInterimHighlights() {
  interimWordIndexes.forEach(index => {
    const word = activeAyahWords[index];
    if (word && word.status === "unsure") {
      word.status = "waiting";
      word.element.className = "quran-word waiting";
    }
  });
  interimWordIndexes = [];
}

function playSlapEffect() {
  const now = Date.now();
  if (now - lastSlapAt < 850) return;
  lastSlapAt = now;
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const duration = 0.13;
    const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * duration), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 2;
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 1200;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.55, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    noise.connect(filter).connect(gain).connect(ctx.destination);
    noise.start();
    noise.stop(ctx.currentTime + duration);
    noise.onended = () => ctx.close();
  } catch (error) { console.warn("Could not play pronunciation sound:", error); }
}

function markRecognisedWords(transcript, isFinal) {
  const spokenWords = transcript.split(/\s+/).map(normalizeArabicWord).filter(Boolean);
  if (!spokenWords.length) return;
  clearInterimHighlights();
  let cursor = activeAyahWords.findIndex(word => word.status !== "correct");
  if (cursor < 0) return;

  for (const spoken of spokenWords) {
    if (!spoken) continue;
    let matchIndex = -1;
    const maxSearch = Math.min(activeAyahWords.length, cursor + 4);
    for (let i = cursor; i < maxSearch; i++) {
      if (activeAyahWords[i].normalised === spoken && activeAyahWords[i].status !== "correct") {
        matchIndex = i;
        break;
      }
    }

    if (matchIndex >= 0) {
      if (isFinal) {
        if (matchIndex > cursor) playSlapEffect();
        for (let i = cursor; i < matchIndex; i++) {
          if (activeAyahWords[i].status === "waiting") {
            activeAyahWords[i].status = "incorrect";
            activeAyahWords[i].element.className = "quran-word incorrect";
          }
        }
        activeAyahWords[matchIndex].status = "correct";
        activeAyahWords[matchIndex].element.className = "quran-word correct";
        recognisedWordCount++;
        cursor = matchIndex + 1;
      } else {
        activeAyahWords[matchIndex].element.className = "quran-word unsure";
        activeAyahWords[matchIndex].status = "unsure";
        interimWordIndexes.push(matchIndex);
        cursor = matchIndex + 1;
      }
    } else if (isFinal) {
      const expected = activeAyahWords[cursor];
      if (expected && expected.status !== "correct") {
        expected.status = "incorrect";
        expected.element.className = "quran-word incorrect";
        playSlapEffect();
      }
    }
  }
  updateWordProgress();
  if (isFinal && recognisedWordCount >= activeAyahWords.length && activeAyahWords.length) {
    completeCompetitionReading().catch(error => console.error("Could not submit completion:", error));
  }
}

function createConfetti(isWinner) {
  if (!confettiLayer) return;
  confettiLayer.replaceChildren();
  const colors = isWinner
    ? ["#a5ff63", "#58ed7c", "#f5fff0", "#ffd76a", "#6be8ff"]
    : ["#ff344d", "#ff7180", "#b30d2b", "#ffd5da"];
  for (let i = 0; i < 95; i++) {
    const piece = document.createElement("i");
    piece.className = "confetti-piece";
    piece.style.left = `${Math.random() * 100}%`;
    piece.style.background = colors[i % colors.length];
    piece.style.setProperty("--fall", `${2.2 + Math.random() * 2.2}s`);
    piece.style.setProperty("--drift", `${Math.round((Math.random() - .5) * 260)}px`);
    piece.style.setProperty("--spin", `${Math.round(Math.random() * 360)}deg`);
    piece.style.animationDelay = `${Math.random() * .9}s`;
    confettiLayer.appendChild(piece);
  }
}

function showCompetitionResult(winnerId, winnerName) {
  if (!currentUser || !currentLobbyId || resultShownForLobby === currentLobbyId) return;
  const isWinner = winnerId === currentUser.uid;
  resultShownForLobby = currentLobbyId;
  resultCard?.classList.toggle("loser", !isWinner);
  resultEmoji.textContent = isWinner ? "🏆✨" : "💔";
  resultTitle.textContent = isWinner
    ? "MASHALLAH!"
    : currentLanguage === "nl" ? "JE HEBT VERLOREN" : currentLanguage === "fr" ? "TU AS PERDU" : "YOU LOST";
  resultSubtitle.textContent = isWinner
    ? (currentLanguage === "nl" ? `${profileUsername} HEEFT GEWONNEN!` : currentLanguage === "fr" ? `${profileUsername} A GAGNÉ !` : `${profileUsername} WON!`)
    : (currentLanguage === "nl" ? `${winnerName || "Een andere speler"} heeft gewonnen. Volgende keer beter!` : currentLanguage === "fr" ? `${winnerName || "Un autre joueur"} a gagné. Bonne chance la prochaine fois !` : `${winnerName || "Another player"} won. Better luck next time!`);
  resultCloseBtn.textContent = currentLanguage === "nl" ? "Verdergaan" : currentLanguage === "fr" ? "Continuer" : "Continue";
  resultOverlay.hidden = false;
  createConfetti(isWinner);
}

async function completeCompetitionReading() {
  if (!currentUser || !currentLobbyId || completionSent) return;
  completionSent = true;
  const lobbyRef = doc(db, "lobbies", currentLobbyId);
  const memberRef = doc(db, "lobbies", currentLobbyId, "members", currentUser.uid);
  try {
    await setDoc(memberRef, {
      username: profileUsername || currentUser.displayName || "Player",
      completed: true,
      completedAt: serverTimestamp()
    }, { merge: true });
    // The lobby owner selects the earliest completed member in the live members listener.
    // This keeps lobby updates compatible with owner-only Firestore lobby rules.
  } catch (error) {
    completionSent = false;
    throw error;
  }
}

async function loadQuranReader(surahNumber, startingAyah, riwayah = "hafs") {
  const key = `${surahNumber}:${startingAyah}:${riwayah}`;
  quranReader.hidden = false;
  if (loadedReaderKey === key && quranVerses.childElementCount) return;
  readerTitle.textContent = `📖 Loading ${RIWAYAH_NAMES[riwayah] || riwayah} Quran…`;
  quranVerses.textContent = "Loading Quran text… the first load may take a moment.";
  loadedReaderKey = key;
  stopMicrophone();
  activeAyahWords = [];
  recognisedWordCount = 0;
  updateWordProgress();

  try {
    const dataset = await loadRiwayahDataset(riwayah);
    quranVerses.replaceChildren();
    const full = Number(surahNumber) === 0;
    const selectedSurah = full ? null : dataset.surahs.find(item => item.number === Number(surahNumber));
    if (!full && !selectedSurah) throw new Error("This Surah is not available in the selected riwayah.");

    readerTitle.textContent = full
      ? `📖 The Holy Quran — ${RIWAYAH_NAMES[riwayah]} (114 Surahs)`
      : `📖 ${selectedSurah.name_en} — ${selectedSurah.name_ar} · ${RIWAYAH_NAMES[riwayah]}`;

    const surahsToRender = full ? dataset.surahs : [selectedSurah];
    for (const surah of surahsToRender) {
      const heading = document.createElement("h3");
      heading.className = "surah-heading";
      heading.textContent = `${surah.number}. ${surah.name_en} — ${surah.name_ar}`;
      quranVerses.appendChild(heading);

      const firstAyah = full || surah.number !== Number(surahNumber) ? 1 : startingAyah;
      for (let ayahNumber = firstAyah; ayahNumber <= surah.ayah_count; ayahNumber++) {
        appendDatasetAyah(quranVerses, dataset, surah, ayahNumber, true);
      }
    }
    updateWordProgress();
  } catch (error) {
    loadedReaderKey = null;
    console.error("Could not load Quran reader:", error);
    readerTitle.textContent = "📖 Quran Reader";
    quranVerses.textContent = `Could not load the Quran text: ${error.message}`;
  }
}

function stopMicrophone() {
  microphoneIsOn = false;
  if (speechRecognition) {
    try { speechRecognition.stop(); } catch (_) {}
  }
  if (startMicBtn) startMicBtn.disabled = false;
  if (stopMicBtn) stopMicBtn.disabled = true;
}

function startMicrophone() {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) {
    micStatus.textContent = "Speech recognition is not supported in this browser. Try the latest Google Chrome.";
    return;
  }
  if (!activeAyahWords.length) {
    micStatus.textContent = "Wait until the Quran text has loaded.";
    return;
  }

  if (speechRecognition) {
    try { speechRecognition.abort(); } catch (_) {}
  }
  speechRecognition = new SpeechRecognition();
  speechRecognition.lang = "ar-SA";
  speechRecognition.continuous = true;
  speechRecognition.interimResults = true;
  speechRecognition.maxAlternatives = 1;
  microphoneIsOn = true;
  startMicBtn.disabled = true;
  stopMicBtn.disabled = false;
  micStatus.textContent = "Listening… Read the Arabic text clearly.";

  speechRecognition.onresult = event => {
    let finalText = "";
    let interimText = "";
    for (let i = event.resultIndex; i < event.results.length; i++) {
      const result = event.results[i];
      if (result.isFinal) finalText += " " + result[0].transcript;
      else interimText += " " + result[0].transcript;
    }
    if (finalText.trim()) markRecognisedWords(finalText, true);
    if (interimText.trim()) markRecognisedWords(interimText, false);
  };
  speechRecognition.onerror = event => {
    if (event.error === "not-allowed" || event.error === "service-not-allowed") {
      micStatus.textContent = "Microphone permission was blocked. Allow microphone access in your browser settings.";
      stopMicrophone();
    } else if (event.error === "no-speech") {
      micStatus.textContent = "No speech detected yet. Keep reading or try again.";
    } else {
      micStatus.textContent = `Speech recognition issue: ${event.error}. You can try starting again.`;
    }
  };
  speechRecognition.onend = () => {
    if (microphoneIsOn) {
      try { speechRecognition.start(); }
      catch (_) { micStatus.textContent = "Recognition stopped. Press Start microphone to try again."; stopMicrophone(); }
    }
  };
  try {
    speechRecognition.start();
  } catch (error) {
    micStatus.textContent = "Could not start speech recognition: " + error.message;
    stopMicrophone();
  }
}

// RANDOM LOBBY CODE
function generateLobbyCode() {
  const characters = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const random = new Uint32Array(6);

  crypto.getRandomValues(random);

  return Array.from(random)
    .map(number => characters[number % characters.length])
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
  stopMicrophone();
  stopLobbyListeners();

  currentLobbyId = null;
  currentLobbyOwnerId = null;
  currentMembersCount = 0;
  loadedReaderKey = null;
  completionSent = false;
  resultShownForLobby = null;
  if (resultOverlay) resultOverlay.hidden = true;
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

  lobbySection.hidden = false;
  lobbyCodeDisplay.textContent = lobbyId;

  status.textContent = "";
  lobbyStatus.textContent = "Loading lobby...";

  const lobbyRef = doc(db, "lobbies", lobbyId);

  // LISTEN TO LOBBY STATUS
  unsubscribeLobby = onSnapshot(
    lobbyRef,
    snapshot => {
      if (!snapshot.exists()) {
        status.textContent = "This lobby no longer exists.";
        closeLobby();
        return;
      }

      const lobby = snapshot.data();
      if (lobby.ramadanMode !== undefined) { ramadanMode = !!lobby.ramadanMode; renderRamadanProgress(); }

      if (surahSelect && lobby.quranSurahNumber !== undefined && lobby.quranSurahNumber !== null) {
        surahSelect.value = lobby.quranSurahNumber === 0 ? "full" : String(lobby.quranSurahNumber);
        startAyahInput.value = String(lobby.startingAyah || 1);
      }
      if (lobbyRiwayahSelect) lobbyRiwayahSelect.value = lobby.quranRiwayah || preferredRiwayah;

      currentLobbyOwnerId = lobby.ownerId;

      const isOwner = currentUser.uid === lobby.ownerId;

      lobbyOwner.textContent = isOwner
        ? "👑 You are the lobby owner"
        : "👑 Owner: " + lobby.ownerName;

      ownerControls.hidden = !isOwner;
      if (lobby.winnerId) showCompetitionResult(lobby.winnerId, lobby.winnerName);

      if (lobby.status === "started") {
        lobbyStatus.textContent = "Competition is running!";
        if (lobby.quranSurahNumber !== undefined && lobby.quranSurahNumber !== null && lobby.startingAyah) {
          const riwayah = lobby.quranRiwayah || "hafs";
          loadQuranReader(lobby.quranSurahNumber, lobby.startingAyah, riwayah);
          saveReadingHistory(lobby.quranSurahNumber, lobby.startingAyah, lobby.quranSurahName || (lobby.quranSurahNumber === 0 ? "Full Quran" : "Competition reading"), lobby.quranSurahNumber === 0 ? "full" : "surah", riwayah).catch(console.error);
        } else {
          quranReader.hidden = false;
          readerTitle.textContent = "📖 Quran Reader";
          quranVerses.textContent = "The owner has not saved the Quran settings for this competition.";
        }
        competitionSection.hidden = false;
        competitionStatus.textContent =
          "The competition has started. Get ready!";
        startCompetitionBtn.disabled = true;
      } else {
        lobbyStatus.textContent = "Waiting for players...";
        competitionSection.hidden = true;
        startCompetitionBtn.disabled = false;
      }
    },
    error => {
      status.textContent = "Lobby error: " + error.message;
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

      // Owner records the first finisher as the winner. Other players only write their own member record.
      if (currentUser?.uid === currentLobbyOwnerId) {
        const completedPlayers = snapshot.docs
          .filter(item => item.data().completed === true)
          .sort((a, b) => (a.data().completedAt?.toMillis?.() || 0) - (b.data().completedAt?.toMillis?.() || 0));
        if (completedPlayers.length) {
          const first = completedPlayers[0];
          getDoc(doc(db, "lobbies", lobbyId)).then(lobbySnapshot => {
            if (lobbySnapshot.exists() && !lobbySnapshot.data().winnerId) {
              updateDoc(doc(db, "lobbies", lobbyId), {
                winnerId: first.id,
                winnerName: first.data().username || "Player",
                finishedAt: serverTimestamp()
              }).catch(error => console.error("Could not record competition winner:", error));
            }
          }).catch(error => console.error("Could not check competition result:", error));
        }
      }

      snapshot.forEach(memberDoc => {
        const member = memberDoc.data();

        const li = document.createElement("li");

        li.textContent = "👤 " +
          (member.username || "Player");

        if (memberDoc.id === currentLobbyOwnerId) {
          li.textContent += " 👑";
        }

        membersList.appendChild(li);
        const progressRow = document.createElement("div");
        progressRow.className = "player-progress";
        const progressName = document.createElement("div");
        progressName.innerHTML = `<strong></strong><span></span>`;
        progressName.querySelector("strong").textContent = member.username || "Player";
        const count = Number(member.progressWords || 0);
        const completed = Number(member.ramadanCompletedCount || 0);
         progressName.querySelector("span").textContent = completed ? `${completed}/114 Surahs · ${count.toLocaleString()} words` : `${count.toLocaleString()} words`;
        const track = document.createElement("div");
        track.className = "progress-track";
        const fill = document.createElement("span");
        fill.style.width = `${Math.min(100, count / 6236 * 100)}%`;
        track.appendChild(fill);
        progressRow.append(progressName, track);
        lobbyProgressList?.appendChild(progressRow);
        ramadanTeamList?.appendChild(progressRow.cloneNode(true));
      });

      lobbyStatus.textContent =
        "Players in lobby: " + snapshot.size;
    },
    error => {
      status.textContent = "Members error: " + error.message;
    }
  );
}

// GOOGLE LOGIN
loginBtn.addEventListener("click", async () => {
  errorMessage.textContent = "";
  loginBtn.disabled = true;
  loginBtn.textContent = currentLanguage === "nl" ? "Doorsturen naar Google…" : currentLanguage === "fr" ? "Redirection vers Google…" : currentLanguage === "ar" ? "جارٍ الانتقال إلى Google…" : "Redirecting to Google…";
  try {
    // A full-page redirect avoids popup blockers and third-party popup storage
    // issues. getRedirectResult below reports errors after returning to this page.
    await signInWithRedirect(auth, provider);
  } catch (error) {
    console.error("Could not start Google sign-in:", error);
    errorMessage.textContent = `Google sign-in failed: ${error.message}`;
    loginBtn.disabled = false;
    applyLanguage(currentLanguage);
  }
});

// LOGOUT
logoutBtn.addEventListener("click", async () => {
  try {
    await signOut(auth);
  } catch (error) {
    status.textContent = error.message;
  }
});

// CREATE LOBBY
createLobbyBtn.addEventListener("click", async () => {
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
    await setDoc(doc(db, "lobbies", code), {
      code: code,
      ownerId: currentUser.uid,
      ownerName: profileUsername || currentUser.displayName || "Player",
      status: "waiting",
      quranRiwayah: preferredRiwayah,
      createdAt: serverTimestamp()
    });

    // ADD OWNER AS FIRST PLAYER
    await setDoc(
      doc(db, "lobbies", code, "members", currentUser.uid),
      {
        username: profileUsername || currentUser.displayName || "Player",
        photoURL: currentUser.photoURL || "",
        joinedAt: serverTimestamp()
      }
    );

    status.textContent = "Lobby created successfully!";

    openLobby(code);

  } catch (error) {
    status.textContent = "Error: " + error.message;
  } finally {
    createLobbyBtn.disabled = false;
  }
});

// JOIN LOBBY
joinLobbyBtn.addEventListener("click", async () => {
  if (!currentUser) return;

  const code = lobbyInput.value.trim().toUpperCase();

  if (!/^[A-HJ-NP-Z2-9]{6}$/.test(code)) {
    status.textContent = "Enter a valid 6-character code.";
    return;
  }

  joinLobbyBtn.disabled = true;
  status.textContent = "Joining lobby...";

  try {
    const lobbyRef = doc(db, "lobbies", code);
    const lobbySnapshot = await getDoc(lobbyRef);

    if (!lobbySnapshot.exists()) {
      status.textContent = "Lobby not found!";
      return;
    }

    const lobby = lobbySnapshot.data();

    if (lobby.status !== "waiting") {
      status.textContent = "This competition has already started.";
      return;
    }

    // ADD PLAYER
    await setDoc(
      doc(db, "lobbies", code, "members", currentUser.uid),
      {
        username: profileUsername || currentUser.displayName || "Player",
        photoURL: currentUser.photoURL || "",
        joinedAt: serverTimestamp(),
        ramadanMode: !!lobby.ramadanMode,
        ramadanCompletedSurahs: [...ramadanCompletedSurahs],
        ramadanCompletedCount: ramadanCompletedSurahs.size
      }
    );

    if (lobby.ramadanMode) { ramadanMode = true; document.body.classList.add("ramadan-mode"); }
    lobbyInput.value = "";

    status.textContent = "Successfully joined!";

    openLobby(code);

  } catch (error) {
    status.textContent = "Error: " + error.message;
  } finally {
    joinLobbyBtn.disabled = false;
  }
});

// SAVE QURAN SETTINGS
saveSurahBtn.addEventListener("click", async () => {
  if (!currentUser || !currentLobbyId) return;
  if (currentUser.uid !== currentLobbyOwnerId) {
    status.textContent = "Only the lobby owner can save Quran settings.";
    return;
  }

  saveSurahBtn.disabled = true;
  try {
    const settings = await getSelectedQuranSettings();
    await updateDoc(doc(db, "lobbies", currentLobbyId), settings);
    status.textContent = "Quran settings saved successfully!";
  } catch (error) {
    console.error("Could not save Quran settings:", error);
    status.textContent = "Could not save Quran settings: " + error.message;
  } finally {
    saveSurahBtn.disabled = false;
  }
});

// START COMPETITION
startCompetitionBtn.addEventListener("click", async () => {
  if (!currentUser || !currentLobbyId) return;

  if (currentUser.uid !== currentLobbyOwnerId) {
    status.textContent = "Only the owner can start!";
    return;
  }

  startCompetitionBtn.disabled = true;
  status.textContent = "Starting competition...";

  try {
    const settings = await getSelectedQuranSettings();
    // Full Quran is a supported race target (surah number 0 means all 114 Surahs).
    if (settings.quranSurahNumber === 0 && settings.startingAyah !== 1) throw new Error("A full Quran race must start at Ayah 1.");
    await updateDoc(doc(db, "lobbies", currentLobbyId), {
      ...settings,
      status: "started",
      startedAt: serverTimestamp()
    });
    status.textContent = "Competition started!";
  } catch (error) {
    console.error("Could not start competition:", error);
    status.textContent = "Could not start competition: " + error.message;
    startCompetitionBtn.disabled = false;
  }
});

// LEAVE LOBBY
leaveLobbyBtn.addEventListener("click", async () => {
  if (!currentUser || !currentLobbyId) return;

  const code = currentLobbyId;
  const isOwner = currentUser.uid === currentLobbyOwnerId;

  try {
    if (isOwner && currentMembersCount > 1) {
      status.textContent =
        "The owner cannot leave while other players are in the lobby.";
      return;
    }

    await deleteDoc(
      doc(db, "lobbies", code, "members", currentUser.uid)
    );

    if (isOwner) {
      await deleteDoc(doc(db, "lobbies", code));
    }

    closeLobby();

    status.textContent = "You left the lobby.";

  } catch (error) {
    status.textContent = "Error: " + error.message;
  }
});

// BROWSER SPEECH RECOGNITION CONTROLS
startMicBtn.addEventListener("click", startMicrophone);
stopMicBtn.addEventListener("click", () => {
  stopMicrophone();
  micStatus.textContent = "Microphone stopped.";
});


// RAMADAN CHECKLIST — one saved completion flag per Surah in the user's account.
function renderRamadanChecklist() {
  if (!ramadanSurahList || !personalSurahs.size) return;
  ramadanSurahList.replaceChildren();
  const names = [...personalSurahs.values()].sort((a,b) => a.number-b.number);
  names.forEach(surah => {
    const done = ramadanCompletedSurahs.has(surah.number);
    const item = document.createElement("button");
    item.type = "button";
    item.className = `ramadan-surah-item${done ? " is-complete" : ""}`;
    item.setAttribute("aria-pressed", String(done));
    const number = document.createElement("span");
    number.className = "ramadan-surah-number";
    number.textContent = String(surah.number);
    const namesBox = document.createElement("span");
    namesBox.className = "ramadan-surah-names";
    const latin = document.createElement("strong");
    latin.textContent = surah.name_en;
    const arabic = document.createElement("span");
    arabic.lang = "ar"; arabic.dir = "rtl"; arabic.textContent = surah.name_ar;
    namesBox.append(latin, arabic);
    const check = document.createElement("span");
    check.className = "ramadan-check";
    check.textContent = done ? "✓" : "";
    item.append(number, namesBox, check);
    item.addEventListener("click", () => toggleRamadanSurah(surah.number));
    ramadanSurahList.appendChild(item);
  });
  const count = ramadanCompletedSurahs.size;
  if (ramadanCompletedCount) ramadanCompletedCount.textContent = currentLanguage === "nl" ? `${count} / 114 Surahs voltooid` : currentLanguage === "fr" ? `${count} / 114 sourates terminées` : currentLanguage === "ar" ? `${count} / ١١٤ سورة مكتملة` : `${count} / 114 Surahs completed`;
  if (ramadanProgressFill) ramadanProgressFill.style.width = `${count / 114 * 100}%`;
}
async function toggleRamadanSurah(number) {
  if (!currentUser) return;
  const wasDone = ramadanCompletedSurahs.has(number);
  if (wasDone) ramadanCompletedSurahs.delete(number); else ramadanCompletedSurahs.add(number);
  renderRamadanChecklist();
  const id = String(number).padStart(3, "0");
  try {
    await setDoc(doc(db, "users", currentUser.uid, "ramadanSurahs", id), {
      surahNumber: number, completed: !wasDone, updatedAt: serverTimestamp()
    }, { merge: true });
    if (currentLobbyId) {
      await setDoc(doc(db, "lobbies", currentLobbyId, "members", currentUser.uid), {
        ramadanCompletedSurahs: [...ramadanCompletedSurahs], ramadanCompletedCount: ramadanCompletedSurahs.size,
        ramadanMode: true, progressUpdatedAt: serverTimestamp()
      }, { merge: true });
    }
  } catch (error) {
    if (wasDone) ramadanCompletedSurahs.add(number); else ramadanCompletedSurahs.delete(number);
    renderRamadanChecklist();
    if (ramadanStatus) ramadanStatus.textContent = `Could not save this Surah: ${error.message}`;
  }
}
function subscribeRamadanChecklist() {
  if (!currentUser) return;
  if (ramadanChecklistUnsubscribe) ramadanChecklistUnsubscribe();
  const ref = collection(db, "users", currentUser.uid, "ramadanSurahs");
  ramadanChecklistUnsubscribe = onSnapshot(ref, snapshot => {
    ramadanCompletedSurahs = new Set(snapshot.docs.filter(d => d.data().completed).map(d => Number(d.data().surahNumber)));
    renderRamadanChecklist();
  }, error => {
    if (ramadanStatus) ramadanStatus.textContent = `Could not load saved checklist: ${error.message}`;
  });
}
async function startRamadanRace() {
  if (!currentUser) return;
  ramadanRaceBtn.disabled = true;
  try {
    let code, exists = true;
    while (exists) {
      code = generateLobbyCode();
      exists = (await getDoc(doc(db, "lobbies", code))).exists();
    }
    await setDoc(doc(db, "lobbies", code), {
      code, ownerId: currentUser.uid, ownerName: profileUsername || currentUser.displayName || "Player",
      status: "waiting", quranSurahNumber: 0, quranSurahName: "Full Quran",
      quranRiwayah: preferredRiwayah || "hafs", startingAyah: 1,
      ramadanMode: true, raceType: "ramadan-full-quran", createdAt: serverTimestamp()
    });
    await setDoc(doc(db, "lobbies", code, "members", currentUser.uid), {
      username: profileUsername || currentUser.displayName || "Player",
      photoURL: currentUser.photoURL || "", joinedAt: serverTimestamp(),
      ramadanMode: true, ramadanCompletedSurahs: [...ramadanCompletedSurahs],
      ramadanCompletedCount: ramadanCompletedSurahs.size, progressWords: 0
    });
    ramadanMode = true;
    renderRamadanProgress();
    openLobby(code);
    showDashboardView("home");
    if (ramadanStatus) ramadanStatus.textContent = `Ramadan race lobby ${code} created. Share the code, then start the race.`;
  } catch (error) {
    if (ramadanStatus) ramadanStatus.textContent = `Could not create Ramadan race: ${error.message}`;
  } finally { ramadanRaceBtn.disabled = false; }
}

// Dashboard navigation
function showDashboardView(view) {
  document.body.classList.toggle("ramadan-focus", view === "ramadan");
  homeView.hidden = view !== "home";
  quranView.hidden = view !== "quran";
  ramadanView.hidden = view !== "ramadan";
  historyView.hidden = view !== "history";
  settingsView.hidden = view !== "settings";
  if (view === "history") loadReadingHistory();
}
document.getElementById("show-home-btn").addEventListener("click", () => showDashboardView("home"));
document.getElementById("show-quran-btn").addEventListener("click", () => showDashboardView("quran"));
document.getElementById("show-ramadan-btn").addEventListener("click", () => {
  ramadanMode = true;
  renderRamadanProgress();
  showDashboardView("ramadan");
  document.body.classList.add("ramadan-mode");
  subscribeRamadanChecklist();
});
ramadanExitBtn?.addEventListener("click", () => {
  ramadanMode = false;
  document.body.classList.remove("ramadan-focus");
  renderRamadanProgress();
  showDashboardView("home");
});
ramadanRaceBtn?.addEventListener("click", startRamadanRace);
document.getElementById("show-history-btn").addEventListener("click", () => showDashboardView("history"));
document.getElementById("show-settings-btn").addEventListener("click", () => showDashboardView("settings"));
document.getElementById("show-lobbies-btn").addEventListener("click", () => { showDashboardView("home"); document.getElementById("lobby-section").scrollIntoView({behavior:"smooth", block:"center"}); });
continueBtn.addEventListener("click", () => { welcomeScreen.hidden = true; appHome.hidden = false; });

function renderRamadanProgress() {
  document.body.classList.toggle("ramadan-mode", ramadanMode);
  if (ramadanToggleBtn) ramadanToggleBtn.textContent = ramadanMode ? "☾ Ramadan mode is ON — turn off" : "🌙 Activate Ramadan mode";
  renderRamadanChecklist();
}
async function persistRamadanProgress() {
  if (!currentUser || progressSavePending) return;
  progressSavePending = true;
  try {
    await setDoc(doc(db, "users", currentUser.uid), {
      ramadanProgress: ramadanWordProgress,
      ramadanMode,
      ramadanUpdatedAt: serverTimestamp()
    }, { merge: true });
    if (currentLobbyId) {
      await setDoc(doc(db, "lobbies", currentLobbyId, "members", currentUser.uid), {
        progressWords: ramadanWordProgress,
        ramadanMode,
        progressUpdatedAt: serverTimestamp()
      }, { merge: true });
    }
  } catch (error) {
    console.error("Ramadan progress save failed:", error);
    if (ramadanStatus) ramadanStatus.textContent = "Save failed. Check your connection; your next update will retry.";
  } finally { progressSavePending = false; }
}
ramadanToggleBtn?.addEventListener("click", async () => {
  ramadanMode = !ramadanMode;
  renderRamadanProgress();
  if (currentLobbyId) {
    try { await updateDoc(doc(db, "lobbies", currentLobbyId), { ramadanMode }); }
    catch (error) { ramadanStatus.textContent = "Could not sync Ramadan theme: " + error.message; }
  }
  await persistRamadanProgress();
  if (ramadanStatus) ramadanStatus.textContent = ramadanMode
    ? "Ramadan mode is active. Everyone in your lobby will see the blue and midnight theme."
    : "Ramadan mode is off.";
});

function loadReadingHistory() {
  if (!currentUser) return;
  if (unsubscribeHistory) unsubscribeHistory();
  const historyRef = collection(db, "users", currentUser.uid, "history");
  unsubscribeHistory = onSnapshot(historyRef, snapshot => {
    latestHistory = snapshot.docs.map(item => ({ id: item.id, ...item.data() }));
    latestHistory.sort((a, b) => (b.savedAt?.seconds || 0) - (a.savedAt?.seconds || 0));
    historyList.replaceChildren();
    if (!latestHistory.length) {
      historyList.textContent = "No saved reading sessions yet. Choose a Surah and riwayah to start.";
      return;
    }

    latestHistory.slice(0, 50).forEach(item => {
      const row = document.createElement("div");
      row.className = "history-item";
      const title = document.createElement("strong");
      title.textContent = item.title || "Quran reading";
      const detail = document.createElement("span");
      const riwayahName = RIWAYAH_NAMES[item.riwayah || "hafs"] || "Hafs";
      detail.textContent = `${item.mode === "full" ? "Full Quran" : `Starting Ayah ${item.startingAyah || 1}`} · ${riwayahName}`;
      const date = document.createElement("small");
      date.textContent = item.savedAt?.toDate ? item.savedAt.toDate().toLocaleString() : "Recently saved";
      const resume = document.createElement("button");
      resume.className = "secondary";
      resume.textContent = "Open session";
      resume.addEventListener("click", () => {
        startPersonalReading(item.surahNumber, item.startingAyah || 1, false, item.riwayah || "hafs");
      });
      row.append(title, detail, date, resume);
      historyList.appendChild(row);
    });
  }, error => {
    historyList.textContent = "Could not load history: " + error.message;
  });
}

async function saveReadingHistory(surahNumber, startingAyah, title, mode, riwayah = "hafs") {
  if (!currentUser) return;
  // One persistent entry per Surah + starting Ayah + riwayah, so Hafs and Warsh stay separate.
  const key = `${mode}-${riwayah}-${surahNumber}-${startingAyah}`;
  await setDoc(doc(db, "users", currentUser.uid, "history", key), {
    surahNumber,
    startingAyah,
    title,
    mode,
    riwayah,
    savedAt: serverTimestamp()
  }, { merge: true });
}

async function startPersonalReading(surahNumber, startingAyah, save = true, riwayah = personalRiwayahSelect?.value || preferredRiwayah || "hafs") {
  if (personalRiwayahSelect) personalRiwayahSelect.value = riwayah;
  personalReader.hidden = false;
  personalReaderTitle.textContent = `Loading ${RIWAYAH_NAMES[riwayah] || riwayah} Quran…`;
  personalReaderVerses.textContent = "Loading Quran text… the first load may take a moment.";

  try {
    const dataset = await loadRiwayahDataset(riwayah);
    const full = String(surahNumber) === "full" || Number(surahNumber) === 0;
    const selectedSurah = full ? null : dataset.surahs.find(item => item.number === Number(surahNumber));
    if (!full && !selectedSurah) throw new Error("This Surah is not available in the selected riwayah.");
    if (!full && (startingAyah < 1 || startingAyah > selectedSurah.ayah_count)) {
      throw new Error(`Choose an Ayah between 1 and ${selectedSurah.ayah_count} for ${RIWAYAH_NAMES[riwayah]}.`);
    }

    personalReaderVerses.replaceChildren();
    personalReaderTitle.textContent = full
      ? `📖 The Holy Quran — ${RIWAYAH_NAMES[riwayah]} (114 Surahs)`
      : `📖 ${selectedSurah.name_en} — ${selectedSurah.name_ar} · ${RIWAYAH_NAMES[riwayah]}`;

    const surahsToRender = full ? dataset.surahs : [selectedSurah];
    for (const surah of surahsToRender) {
      const heading = document.createElement("h3");
      heading.className = "surah-heading";
      heading.textContent = `${surah.number}. ${surah.name_en} — ${surah.name_ar}`;
      personalReaderVerses.appendChild(heading);
      const firstAyah = full ? 1 : startingAyah;
      for (let ayahNumber = firstAyah; ayahNumber <= surah.ayah_count; ayahNumber++) {
        appendDatasetAyah(personalReaderVerses, dataset, surah, ayahNumber, false);
      }
    }

    personalReader.scrollIntoView({ behavior: "smooth", block: "start" });
    if (save) {
      await saveReadingHistory(
        full ? 0 : Number(surahNumber),
        startingAyah,
        full ? "Full Quran" : selectedSurah.name_en,
        full ? "full" : "surah",
        riwayah
      );
    }
  } catch (error) {
    console.error("Personal Quran reader error:", error);
    personalReaderTitle.textContent = "Quran Reader";
    personalReaderVerses.textContent = `Could not load Quran: ${error.message}`;
  }
}

startPersonalReadingBtn.addEventListener("click", async () => {
  const value = personalSurahSelect.value;
  if (!value) {
    status.textContent = "Please choose a Surah or the full Quran.";
    return;
  }
  const start = Number(personalStartAyah.value || 1);
  const riwayah = personalRiwayahSelect?.value || preferredRiwayah || "hafs";
  startPersonalReadingBtn.disabled = true;
  status.textContent = "Loading selected Quran edition…";
  try {
    if (value !== "full") {
      const dataset = await loadRiwayahDataset(riwayah);
      const selected = dataset.surahs.find(item => item.number === Number(value));
      if (!selected || start < 1 || start > selected.ayah_count) {
        throw new Error(`Choose a valid starting Ayah for ${RIWAYAH_NAMES[riwayah]}.`);
      }
    }
    await startPersonalReading(value, start, true, riwayah);
    status.textContent = "Reading session saved to your history.";
  } catch (error) {
    status.textContent = error.message;
  } finally {
    startPersonalReadingBtn.disabled = false;
  }
});

document.getElementById("continue-reading-btn").addEventListener("click", () => {
  if (latestHistory.length) {
    const item = latestHistory[0];
    startPersonalReading(item.surahNumber, item.startingAyah || 1, false, item.riwayah || "hafs");
  } else {
    showDashboardView("home");
    status.textContent = "Start a Surah to create your first saved reading session.";
  }
});

saveUsernameBtn.addEventListener("click", async () => {
  if (!currentUser) return;
  const value = newUsernameInput.value.trim();
  if (value.length < 2 || value.length > 24) { settingsStatus.textContent="Username must be 2–24 characters."; return; }
  saveUsernameBtn.disabled = true;
  try {
    await updateDoc(doc(db,"users",currentUser.uid), {username:value, updatedAt:serverTimestamp()});
    profileUsername = value;
    if (currentLobbyId) {
      await setDoc(doc(db,"lobbies",currentLobbyId,"members",currentUser.uid), {username:value}, {merge:true});
      if (currentLobbyOwnerId === currentUser.uid) await updateDoc(doc(db,"lobbies",currentLobbyId), {ownerName:value});
    }
    username.textContent=value; settingsStatus.textContent="Username saved.";
  } catch(error) { settingsStatus.textContent="Could not save username: "+error.message; }
  finally { saveUsernameBtn.disabled=false; }
});

saveRiwayahBtn.addEventListener("click", async () => {
  if (!currentUser) return;
  const selected = settingsRiwayahSelect.value || "hafs";
  saveRiwayahBtn.disabled = true;
  try {
    await updateDoc(doc(db, "users", currentUser.uid), {
      preferredRiwayah: selected,
      updatedAt: serverTimestamp()
    });
    preferredRiwayah = selected;
    if (personalRiwayahSelect) personalRiwayahSelect.value = selected;
    if (lobbyRiwayahSelect) lobbyRiwayahSelect.value = selected;
    settingsStatus.textContent = `Default riwayah saved: ${RIWAYAH_NAMES[selected]}.`;
  } catch (error) {
    settingsStatus.textContent = "Could not save riwayah: " + error.message;
  } finally {
    saveRiwayahBtn.disabled = false;
  }
});


// Interface language: Dutch, English and French. Quran text itself stays Arabic.
const UI_TEXT = {
  nl: {
    "login-heading":"Welkom!", "login-description":"Log in om je Quran-reis met vrienden te beginnen.",
    "login-btn":"Doorgaan met Google", "show-home-btn":"Start", "show-history-btn":"Geschiedenis", "show-settings-btn":"Instellingen", "show-lobbies-btn":"Competities", "logout-btn":"Uitloggen",
    "continue-btn":"VERDERGAAN", "continue-reading-btn":"Verder lezen", "create-lobby-btn":"＋ Lobby maken", "join-lobby-btn":"Deelnemen", "start-personal-reading-btn":"Begin met lezen", "save-username-btn":"Gebruikersnaam opslaan", "save-riwayah-btn":"Leesvoorkeur opslaan",
    "start-mic-btn":"🎙 Microfoon starten", "stop-mic-btn":"Microfoon stoppen", "save-surah-btn":"Quran-instellingen opslaan", "start-competition-btn":"Competitie starten", "leave-lobby-btn":"Lobby verlaten", "result-close-btn":"Verdergaan", "header-tagline":"Lees Quran. Daag elkaar uit. Groei samen.", "welcome-title":"Welkom bij Quran Competition", "welcome-description":"Lees de Quran, bewaar je voortgang en speel met familie en vrienden.", "continue-heading":"Verder lezen", "continue-description":"Ga verder waar je gebleven was.", "create-lobby-heading":"Maak een lobby", "create-lobby-description":"Start een nieuwe competitie en nodig familie of vrienden uit.", "join-lobby-heading":"Word lid van een lobby", "join-lobby-description":"Vul de code van zes tekens van je vriend in.", "read-quran-heading":"Lees de Quran", "personal-surah-label":"Kies een Surah of de volledige Quran", "personal-riwayah-label":"Kies je riwayah", "personal-riwayah-note":"Ayahnummering kan verschillen per riwayah. Je keuze wordt bij elke leessessie bewaard.", "personal-start-label":"Begin-ayah", "history-heading":"Leesgeschiedenis", "history-description":"Je opgeslagen sessies blijven aan je account gekoppeld.", "settings-heading":"Instellingen", "username-label":"Gebruikersnaam", "reading-preferences-heading":"Leesvoorkeuren", "default-riwayah-label":"Standaard riwayah", "lobby-heading":"Jouw lobby", "share-code-text":"Deel deze code met je vrienden:", "players-heading":"Spelers", "competition-settings-heading":"Competitie-instellingen", "lobby-surah-label":"Kies een Surah of de volledige Quran", "lobby-riwayah-label":"Riwayah van de competitie", "lobby-riwayah-note":"Alle spelers in deze lobby lezen dezelfde riwayah.", "lobby-start-label":"Begin-ayah", "legend-correct":"🟢 Correct herkend", "legend-wrong":"🔴 Uitspraak controleren", "legend-unchecked":"⚪ Nog niet gecontroleerd", "competition-started-heading":"☪ Competitie gestart!",
     "show-quran-btn":"Quran", "show-ramadan-btn":"🌙 Ramadan", "ramadan-heading":"Ramadan Quran-tracker", "ramadan-description":"Vink elke Surah aan wanneer je die hebt gelezen. Je voortgang wordt opgeslagen.", "ramadan-race-btn":"🌙 Start een Ramadan-race: volledige Quran", "ramadan-exit-btn":"← Terug", "ramadan-status":"Je voortgang wordt opgeslagen.", "ramadan-completed-count":"0 / 114 Surahs voltooid", "quran-tab-heading":"De Quran", "start-competition-btn":"Competitie starten", "lobby-status":"Lobbystatus",
  },
  en: {
    "login-heading":"Welcome!", "login-description":"Log in to start your Quran journey with friends.",
    "login-btn":"Continue with Google", "show-home-btn":"Home", "show-history-btn":"History", "show-settings-btn":"Settings", "show-lobbies-btn":"Competitions", "logout-btn":"Log out",
    "continue-btn":"CONTINUE", "continue-reading-btn":"Continue reading", "create-lobby-btn":"＋ Create Lobby", "join-lobby-btn":"Join Lobby", "start-personal-reading-btn":"Start reading", "save-username-btn":"Save username", "save-riwayah-btn":"Save reading preference",
    "start-mic-btn":"🎙 Start microphone", "stop-mic-btn":"Stop microphone", "save-surah-btn":"Save Quran settings", "start-competition-btn":"Start competition", "leave-lobby-btn":"Leave Lobby", "result-close-btn":"Continue", "header-tagline":"Read Quran. Compete. Improve together.", "welcome-title":"Welcome to Quran Competition", "welcome-description":"Read the Quran, save your progress and compete with family and friends.", "continue-heading":"Continue reading", "continue-description":"Pick up where you last stopped.", "create-lobby-heading":"Create a lobby", "create-lobby-description":"Start a new competition and invite your family or friends.", "join-lobby-heading":"Join a lobby", "join-lobby-description":"Enter the six-character code from your friend.", "read-quran-heading":"Read the Quran", "personal-surah-label":"Choose a Surah or the full Quran", "personal-riwayah-label":"Choose your Riwayah", "personal-riwayah-note":"Ayah numbering can differ between riwayat. Your selection is saved with each reading session.", "personal-start-label":"Starting Ayah", "history-heading":"Reading history", "history-description":"Your saved sessions stay linked to your account.", "settings-heading":"Settings", "username-label":"Username", "reading-preferences-heading":"Reading preferences", "default-riwayah-label":"Default Riwayah", "lobby-heading":"Your Lobby", "share-code-text":"Share this code with your friends:", "players-heading":"Players", "competition-settings-heading":"Competition settings", "lobby-surah-label":"Choose a Surah or the full Quran", "lobby-riwayah-label":"Competition Riwayah", "lobby-riwayah-note":"All players in this lobby will read the same riwayah.", "lobby-start-label":"Starting Ayah", "legend-correct":"🟢 Recognised correctly", "legend-wrong":"🔴 Check pronunciation", "legend-unchecked":"⚪ Not checked yet", "competition-started-heading":"☪ Competition Started!",
     "show-quran-btn":"Quran", "show-ramadan-btn":"🌙 Ramadan", "ramadan-heading":"Ramadan Quran tracker", "ramadan-description":"Tick each Surah when you have finished reading it. Your progress is saved to your account.", "ramadan-race-btn":"🌙 Start a Ramadan race: full Quran", "ramadan-exit-btn":"← Back", "ramadan-status":"Your progress is saved to your account.", "ramadan-completed-count":"0 / 114 Surahs completed", "quran-tab-heading":"The Quran", "start-competition-btn":"Start competition",
  },
  ar: {
    "login-heading":"مرحباً!", "login-description":"سجّل الدخول لبدء رحلتك مع القرآن وأصدقائك.",
    "login-btn":"المتابعة باستخدام Google", "show-home-btn":"الرئيسية", "show-quran-btn":"القرآن", "show-ramadan-btn":"🌙 رمضان", "show-history-btn":"السجل", "show-settings-btn":"الإعدادات", "show-lobbies-btn":"المسابقات", "logout-btn":"تسجيل الخروج",
    "continue-btn":"متابعة", "continue-reading-btn":"متابعة القراءة", "create-lobby-btn":"＋ إنشاء مجموعة", "join-lobby-btn":"الانضمام", "start-personal-reading-btn":"ابدأ القراءة", "save-username-btn":"حفظ الاسم", "save-riwayah-btn":"حفظ تفضيل القراءة",
    "start-mic-btn":"🎙 تشغيل الميكروفون", "stop-mic-btn":"إيقاف الميكروفون", "save-surah-btn":"حفظ إعدادات القرآن", "start-competition-btn":"بدء المسابقة", "leave-lobby-btn":"مغادرة المجموعة", "result-close-btn":"متابعة",
    "header-tagline":"اقرأ القرآن. تنافس. وتقدّم معاً.", "welcome-title":"مرحباً بك في مسابقة القرآن", "welcome-description":"اقرأ القرآن واحفظ تقدمك وتنافس مع العائلة والأصدقاء.",
    "continue-heading":"متابعة القراءة", "continue-description":"تابع من حيث توقفت.", "create-lobby-heading":"إنشاء مجموعة", "create-lobby-description":"ابدأ مسابقة وادعُ العائلة أو الأصدقاء.", "join-lobby-heading":"الانضمام إلى مجموعة", "join-lobby-description":"أدخل الرمز المكوّن من ستة أحرف.", "read-quran-heading":"اقرأ القرآن", "personal-surah-label":"اختر سورة أو القرآن كاملاً", "personal-riwayah-label":"اختر الرواية", "personal-start-label":"آية البداية", "history-heading":"سجل القراءة", "history-description":"جلساتك المحفوظة مرتبطة بحسابك.", "settings-heading":"الإعدادات", "username-label":"اسم المستخدم", "reading-preferences-heading":"تفضيلات القراءة", "default-riwayah-label":"الرواية الافتراضية", "lobby-heading":"مجموعتك", "share-code-text":"شارك هذا الرمز مع أصدقائك:", "players-heading":"اللاعبون", "competition-settings-heading":"إعدادات المسابقة", "lobby-surah-label":"اختر سورة أو القرآن كاملاً", "lobby-riwayah-label":"رواية المسابقة", "lobby-start-label":"آية البداية", "legend-correct":"🟢 تم التعرف", "legend-wrong":"🔴 تحقق من النطق", "legend-unchecked":"⚪ لم يتم التحقق", "competition-started-heading":"☪ بدأت المسابقة!",
     "show-quran-btn":"القرآن", "show-ramadan-btn":"🌙 رمضان", "ramadan-heading":"متابعة القرآن في رمضان", "ramadan-description":"ضع علامة على كل سورة بعد إتمام قراءتها. يتم حفظ تقدمك في حسابك.", "ramadan-race-btn":"🌙 ابدأ سباق رمضان: القرآن كاملاً", "ramadan-exit-btn":"← رجوع", "ramadan-status":"يتم حفظ تقدمك في حسابك.", "ramadan-completed-count":"٠ / ١١٤ سورة مكتملة", "quran-tab-heading":"القرآن",
  },
  fr: {
    "login-heading":"Bienvenue !", "login-description":"Connectez-vous pour commencer votre parcours du Coran avec vos amis.",
    "login-btn":"Continuer avec Google", "show-home-btn":"Accueil", "show-history-btn":"Historique", "show-settings-btn":"Paramètres", "show-lobbies-btn":"Compétitions", "logout-btn":"Déconnexion",
    "continue-btn":"CONTINUER", "continue-reading-btn":"Continuer la lecture", "create-lobby-btn":"＋ Créer un salon", "join-lobby-btn":"Rejoindre", "start-personal-reading-btn":"Commencer la lecture", "save-username-btn":"Enregistrer le pseudo", "save-riwayah-btn":"Enregistrer la préférence",
    "start-mic-btn":"🎙 Démarrer le micro", "stop-mic-btn":"Arrêter le micro", "save-surah-btn":"Enregistrer les réglages du Coran", "start-competition-btn":"Démarrer la compétition", "leave-lobby-btn":"Quitter le salon", "result-close-btn":"Continuer", "header-tagline":"Lisez le Coran. Jouez ensemble. Progressez.", "welcome-title":"Bienvenue dans Quran Competition", "welcome-description":"Lisez le Coran, sauvegardez votre progression et jouez avec votre famille et vos amis.", "continue-heading":"Continuer la lecture", "continue-description":"Reprenez là où vous vous êtes arrêté.", "create-lobby-heading":"Créer un salon", "create-lobby-description":"Lancez une compétition et invitez votre famille ou vos amis.", "join-lobby-heading":"Rejoindre un salon", "join-lobby-description":"Entrez le code à six caractères de votre ami.", "read-quran-heading":"Lire le Coran", "personal-surah-label":"Choisissez une sourate ou le Coran complet", "personal-riwayah-label":"Choisissez votre riwaya", "personal-riwayah-note":"La numérotation des ayats peut varier selon la riwaya. Votre choix est sauvegardé avec chaque session.", "personal-start-label":"Ayah de départ", "history-heading":"Historique de lecture", "history-description":"Vos sessions sauvegardées restent liées à votre compte.", "settings-heading":"Paramètres", "username-label":"Nom d'utilisateur", "reading-preferences-heading":"Préférences de lecture", "default-riwayah-label":"Riwaya par défaut", "lobby-heading":"Votre salon", "share-code-text":"Partagez ce code avec vos amis :", "players-heading":"Joueurs", "competition-settings-heading":"Paramètres de compétition", "lobby-surah-label":"Choisissez une sourate ou le Coran complet", "lobby-riwayah-label":"Riwaya de la compétition", "lobby-riwayah-note":"Tous les joueurs de ce salon liront la même riwaya.", "lobby-start-label":"Ayah de départ", "legend-correct":"🟢 Correctement reconnu", "legend-wrong":"🔴 Vérifier la prononciation", "legend-unchecked":"⚪ Pas encore vérifié", "competition-started-heading":"☪ Compétition commencée !"
  }
};

// Fill remaining interface strings in every supported language so changing language
// does not leave English-only labels behind.
const EXTRA_UI_TEXT = {
  nl: {
    "login-heading":"Welkom!","login-description":"Log in om je Quran-reis met vrienden te beginnen.","quran-tab-heading":"De Quran",
    "history-heading":"Leesgeschiedenis","settings-heading":"Instellingen","lobby-heading":"Jouw lobby","players-heading":"Spelers",
    "competition-settings-heading":"Competitie-instellingen","lobby-surah-label":"Kies een Surah of de volledige Quran",
    "lobby-riwayah-label":"Riwayah van de competitie","lobby-riwayah-note":"Alle spelers in deze lobby lezen dezelfde riwayah.",
    "lobby-start-label":"Begin-ayah","legend-correct":"🟢 Correct herkend","legend-wrong":"🔴 Uitspraak controleren",
    "legend-unchecked":"⚪ Nog niet gecontroleerd","competition-started-heading":"☪ Competitie gestart!"
  },
  en: {
    "login-heading":"Welcome!","login-description":"Log in to start your Quran journey with friends.","quran-tab-heading":"The Quran","personal-riwayah-note":"Ayah numbering can differ between riwayat. Your selection is saved with each reading session.","ramadan-exit-btn":"← Back","ramadan-heading":"Ramadan Quran tracker","ramadan-description":"Tick each Surah when you have finished reading it. Your progress is saved to your account.","ramadan-race-btn":"🌙 Start a Ramadan race: full Quran","ramadan-status":"Your progress is saved to your account.",
    "history-heading":"Reading history","settings-heading":"Settings","lobby-heading":"Your Lobby","players-heading":"Players",
    "competition-settings-heading":"Competition settings","lobby-surah-label":"Choose a Surah or the full Quran",
    "lobby-riwayah-label":"Competition Riwayah","lobby-riwayah-note":"All players in this lobby will read the same riwayah.",
    "lobby-start-label":"Starting Ayah","legend-correct":"🟢 Recognised correctly","legend-wrong":"🔴 Check pronunciation",
    "legend-unchecked":"⚪ Not checked yet","competition-started-heading":"☪ Competition Started!"
  },
  fr: {
    "login-heading":"Bienvenue !","login-description":"Connectez-vous pour commencer votre parcours du Coran avec vos amis.","quran-tab-heading":"Le Coran","show-quran-btn":"Coran","show-ramadan-btn":"🌙 Ramadan","ramadan-exit-btn":"← Retour","ramadan-heading":"Suivi du Coran pendant le Ramadan","ramadan-description":"Cochez chaque sourate lorsque vous avez terminé sa lecture. Votre progression est sauvegardée.","ramadan-race-btn":"🌙 Lancer une course du Ramadan : Coran complet","ramadan-status":"Votre progression est sauvegardée.","ramadan-completed-count":"0 / 114 sourates terminées","personal-riwayah-note":"La numérotation des ayats peut varier selon la riwaya. Votre choix est sauvegardé avec chaque session.",
    "history-heading":"Historique de lecture","settings-heading":"Paramètres","lobby-heading":"Votre salon","players-heading":"Joueurs",
    "competition-settings-heading":"Paramètres de compétition","lobby-surah-label":"Choisissez une sourate ou le Coran complet",
    "lobby-riwayah-label":"Riwaya de la compétition","lobby-riwayah-note":"Tous les joueurs de ce salon liront la même riwaya.",
    "lobby-start-label":"Ayah de départ","legend-correct":"🟢 Reconnu correctement","legend-wrong":"🔴 Vérifier la prononciation",
    "legend-unchecked":"⚪ Pas encore vérifié","competition-started-heading":"☪ Compétition commencée !"
  },
  ar: {
    "login-heading":"مرحباً!","login-description":"سجّل الدخول لبدء رحلتك مع القرآن وأصدقائك.","quran-tab-heading":"القرآن","personal-riwayah-note":"قد يختلف ترقيم الآيات حسب الرواية. يتم حفظ اختيارك مع كل جلسة قراءة.","ramadan-exit-btn":"← رجوع","ramadan-heading":"متابعة القرآن في رمضان","ramadan-description":"ضع علامة على كل سورة بعد إتمام قراءتها. يتم حفظ تقدمك في حسابك.","ramadan-race-btn":"🌙 ابدأ سباق رمضان: القرآن كاملاً","ramadan-status":"يتم حفظ تقدمك في حسابك.","ramadan-completed-count":"٠ / ١١٤ سورة مكتملة",
    "history-heading":"سجل القراءة","settings-heading":"الإعدادات","lobby-heading":"مجموعتك","players-heading":"اللاعبون",
    "competition-settings-heading":"إعدادات المسابقة","lobby-surah-label":"اختر سورة أو القرآن كاملاً",
    "lobby-riwayah-label":"رواية المسابقة","lobby-riwayah-note":"سيقرأ جميع اللاعبين في هذه المجموعة بالرواية نفسها.",
    "lobby-start-label":"آية البداية","legend-correct":"🟢 تم التعرف بشكل صحيح","legend-wrong":"🔴 تحقق من النطق",
    "legend-unchecked":"⚪ لم يتم التحقق بعد","competition-started-heading":"☪ بدأت المسابقة!"
  }
};
for (const language of Object.keys(UI_TEXT)) UI_TEXT[language] = { ...EXTRA_UI_TEXT[language], ...UI_TEXT[language] };

function applyLanguage(language) {
  currentLanguage = UI_TEXT[language] ? language : "nl";
  localStorage.setItem("quran-language", currentLanguage);
  document.documentElement.lang = currentLanguage;
  document.documentElement.dir = currentLanguage === "ar" ? "rtl" : "ltr";
  if (languageSelect) languageSelect.value = currentLanguage;
  const dictionary = UI_TEXT[currentLanguage];
  for (const [key, value] of Object.entries(dictionary)) {
    const element = document.getElementById(key);
    if (element) element.textContent = value;
  }
  const placeholders = {
    nl: { "lobby-code-input":"Voer lobbycode in", "new-username":"Kies een gebruikersnaam" },
    en: { "lobby-code-input":"Enter lobby code", "new-username":"Choose a username" },
    fr: { "lobby-code-input":"Saisir le code du salon", "new-username":"Choisir un pseudo" },
    ar: { "lobby-code-input":"أدخل رمز المجموعة", "new-username":"اختر اسم مستخدم" }
  };
  for (const [id, value] of Object.entries(placeholders[currentLanguage] || {})) {
    const element = document.getElementById(id);
    if (element) element.placeholder = value;
  }
  if (resultOverlay && !resultOverlay.hidden) {
    resultCloseBtn.textContent = dictionary["result-close-btn"];
  }
}
if (languageSelect) {
  languageSelect.value = currentLanguage;
  languageSelect.addEventListener("change", () => applyLanguage(languageSelect.value));
}
if (resultCloseBtn) resultCloseBtn.addEventListener("click", () => { resultOverlay.hidden = true; });
applyLanguage(currentLanguage);

// AUTHENTICATION STATE
// Resolve redirect sign-in explicitly so Firebase return errors are visible.
getRedirectResult(auth).catch(error => {
  console.error("Google sign-in redirect failed:", error);
  if (errorMessage) errorMessage.textContent = `Google sign-in failed: ${error.message}`;
});

onAuthStateChanged(auth, async user => {
  currentUser = user;

  closeLobby();

  if (user) {
    loginSection.hidden = true;
    dashboard.hidden = false;
    welcomeScreen.hidden = false;
    appHome.hidden = true;
    showDashboardView("home");

    email.textContent = user.email || "";

    try {
      const userProfileRef = doc(db, "users", user.uid);
      const existingProfile = await getDoc(userProfileRef);
      profileUsername = existingProfile.exists()
        ? (existingProfile.data().username || user.displayName || "Player")
        : (user.displayName || "Player");
      preferredRiwayah = existingProfile.exists() ? (existingProfile.data().preferredRiwayah || "hafs") : "hafs";
      ramadanMode = !!(existingProfile.data()?.ramadanMode);
      ramadanWordProgress = Number(existingProfile.data()?.ramadanProgress || 0);
      renderRamadanProgress();
      if (!RIWAYAH_NAMES[preferredRiwayah]) preferredRiwayah = "hafs";
      if (settingsRiwayahSelect) settingsRiwayahSelect.value = preferredRiwayah;
      if (personalRiwayahSelect) personalRiwayahSelect.value = preferredRiwayah;
      if (lobbyRiwayahSelect) lobbyRiwayahSelect.value = preferredRiwayah;
      username.textContent = profileUsername;
      newUsernameInput.value = profileUsername;
      await setDoc(
        userProfileRef,
        {
          username: profileUsername,
          email: user.email,
          photoURL: user.photoURL || "",
          lastLogin: serverTimestamp()
        },
        { merge: true }
      );

      status.textContent = "Welcome to Quran Competition!";
      loadReadingHistory();

    } catch (error) {
      status.textContent = "Profile error: " + error.message;
    }

  } else {
    if (unsubscribeHistory) { unsubscribeHistory(); unsubscribeHistory = null; }
    if (ramadanChecklistUnsubscribe) { ramadanChecklistUnsubscribe(); ramadanChecklistUnsubscribe = null; }
    ramadanCompletedSurahs = new Set();
    document.body.classList.remove("ramadan-mode", "ramadan-focus");
    loginSection.hidden = false;
    dashboard.hidden = true;
    preferredRiwayah = "hafs";

    status.textContent = "";
    errorMessage.textContent = "";
  }
});

// Start loading the Surah list when the page opens.
loadSurahs();
