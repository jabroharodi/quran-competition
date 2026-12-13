
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";

import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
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
  if (!Array.isArray(dataset.words) || !Array.isArray(dataset.ayah_starts) || !Array.isArray(dataset.surahs)) {
    throw new Error("The Quran dataset has an unexpected format.");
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
  const from = dataset.ayah_starts[index];
  const to = dataset.ayah_starts[index + 1];
  if (!Number.isInteger(from) || !Number.isInteger(to) || to < from) {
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
        for (let i = cursor; i < matchIndex; i++) {
          if (activeAyahWords[i].status === "waiting") {
            activeAyahWords[i].status = "unsure";
            activeAyahWords[i].element.className = "quran-word unsure";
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
    }
  }
  updateWordProgress();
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

      snapshot.forEach(memberDoc => {
        const member = memberDoc.data();

        const li = document.createElement("li");

        li.textContent = "👤 " +
          (member.username || "Player");

        if (memberDoc.id === currentLobbyOwnerId) {
          li.textContent += " 👑";
        }

        membersList.appendChild(li);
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

  try {
    await signInWithPopup(auth, provider);
  } catch (error) {
    errorMessage.textContent = error.message;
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
        joinedAt: serverTimestamp()
      }
    );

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

// Dashboard navigation
function showDashboardView(view) {
  homeView.hidden = view !== "home";
  historyView.hidden = view !== "history";
  settingsView.hidden = view !== "settings";
  if (view === "history") loadReadingHistory();
}
document.getElementById("show-home-btn").addEventListener("click", () => showDashboardView("home"));
document.getElementById("show-history-btn").addEventListener("click", () => showDashboardView("history"));
document.getElementById("show-settings-btn").addEventListener("click", () => showDashboardView("settings"));
document.getElementById("show-lobbies-btn").addEventListener("click", () => { showDashboardView("home"); document.getElementById("lobby-section").scrollIntoView({behavior:"smooth", block:"center"}); });
continueBtn.addEventListener("click", () => { welcomeScreen.hidden = true; appHome.hidden = false; });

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

// AUTHENTICATION STATE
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
    loginSection.hidden = false;
    dashboard.hidden = true;
    preferredRiwayah = "hafs";

    status.textContent = "";
    errorMessage.textContent = "";
  }
});

// Start loading the Surah list when the page opens.
loadSurahs();
