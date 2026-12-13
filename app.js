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

  surahSelect.innerHTML = '<option value="">Loading Surahs...</option>';

  try {
    const response = await fetch("https://api.alquran.cloud/v1/surah");

    if (!response.ok) {
      throw new Error(`Quran API returned HTTP ${response.status}`);
    }

    const result = await response.json();

    if (result.code !== 200 || !Array.isArray(result.data)) {
      throw new Error("The Quran API returned an unexpected response.");
    }

    surahsByNumber = new Map(result.data.map(surah => [surah.number, surah]));

    surahSelect.innerHTML = '<option value="">Select a Surah</option>';

    result.data.forEach(surah => {
      const option = document.createElement("option");

      option.value = String(surah.number);
      option.textContent = `${surah.number}. ${surah.englishName} (${surah.name})`;
      option.dataset.ayahCount = String(surah.numberOfAyahs);

      surahSelect.appendChild(option);
    });

    const fullOption = document.createElement("option");

    fullOption.value = "full";
    fullOption.textContent = "📖 Full Quran (all 114 Surahs)";

    surahSelect.appendChild(fullOption);

    if (personalSurahSelect) {
      personalSurahSelect.innerHTML = surahSelect.innerHTML;

      personalSurahs = new Map(
        result.data.map(surah => [String(surah.number), surah])
      );
    }

    console.info(`Loaded ${result.data.length} Quran surahs.`);

  } catch (error) {
    console.error("Could not load Quran surahs:", error);

    surahSelect.innerHTML =
      '<option value="">Could not load Surahs — refresh to retry</option>';

    if (status) {
      status.textContent = "Could not load Surahs: " + error.message;
    }
  }
}

function getSelectedQuranSettings() {
  const surahNumber = Number(surahSelect?.value);
  const surah = surahsByNumber.get(surahNumber);
  const startingAyah = Number(startAyahInput?.value);

  if (surahSelect?.value === "full") {
    if (
      !Number.isInteger(startingAyah) ||
      startingAyah < 1 ||
      startingAyah > 7
    ) {
      throw new Error(
        "For the full Quran, starting Ayah must be between 1 and 7 (Al-Fatihah)."
      );
    }

    return {
      quranSurahNumber: 0,
      quranSurahName: "Full Quran",
      startingAyah
    };
  }

  if (!surah) {
    throw new Error("Please choose a Surah first.");
  }

  if (
    !Number.isInteger(startingAyah) ||
    startingAyah < 1 ||
    startingAyah > surah.numberOfAyahs
  ) {
    throw new Error(
      `Starting Ayah must be between 1 and ${surah.numberOfAyahs}.`
    );
  }

  return {
    quranSurahNumber: surah.number,
    quranSurahName: surah.englishName,
    startingAyah
  };
}

function normalizeArabicWord(word) {
  return word
    .normalize("NFKC")
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, "")
    .replace(/[\u0640]/g, "")
    .replace(/[إأآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/[.,!?؛،:()[\]{}۞]/g, "")
    .trim();
}

function updateWordProgress() {
  const total = activeAyahWords.length;

  quranProgress.textContent =
    `${recognisedWordCount} of ${total} words recognised`;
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
  const spokenWords = transcript
    .split(/\s+/)
    .map(normalizeArabicWord)
    .filter(Boolean);

  if (!spokenWords.length) return;

  clearInterimHighlights();

  let cursor = activeAyahWords.findIndex(
    word => word.status !== "correct"
  );

  if (cursor < 0) return;

  for (const spoken of spokenWords) {
    if (!spoken) continue;

    let matchIndex = -1;

    const maxSearch = Math.min(activeAyahWords.length, cursor + 4);

    for (let i = cursor; i < maxSearch; i++) {
      if (
        activeAyahWords[i].normalised === spoken &&
        activeAyahWords[i].status !== "correct"
      ) {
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

async function loadQuranReader(surahNumber, startingAyah) {
  const key = `${surahNumber}:${startingAyah}`;

  quranReader.hidden = false;
  readerTitle.textContent = "📖 Quran Reader — Loading...";
  quranVerses.textContent = "Loading ayat...";

  if (loadedReaderKey === key) return;

  loadedReaderKey = key;

  stopMicrophone();

  activeAyahWords = [];
  recognisedWordCount = 0;

  updateWordProgress();

  try {
    const endpoint = Number(surahNumber) === 0
      ? "https://api.alquran.cloud/v1/quran/quran-uthmani"
      : `https://api.alquran.cloud/v1/surah/${surahNumber}`;

    const response = await fetch(endpoint);

    if (!response.ok) {
      throw new Error(`Quran API returned HTTP ${response.status}`);
    }

    const result = await response.json();

    if (result.code !== 200 || !result.data) {
      throw new Error("Could not read the ayat from the Quran API.");
    }

    const isFull = Number(surahNumber) === 0;
    const surah = result.data;

    readerTitle.textContent = isFull
      ? "📖 The Holy Quran — All 114 Surahs"
      : `📖 ${surah.englishName} — ${surah.name}`;

    quranVerses.replaceChildren();

    const ayahs = isFull
      ? (surah.surahs || []).flatMap(part =>
          part.ayahs.map(a => ({
            ...a,
            surahName: part.englishName,
            surahArabic: part.name
          }))
        )
      : surah.ayahs;

    if (!Array.isArray(ayahs)) {
      throw new Error("The Quran API returned an unexpected Quran format.");
    }

    let lastSurahName = "";

    ayahs
      .filter(ayah => isFull || ayah.numberInSurah >= startingAyah)
      .forEach(ayah => {
        if (isFull && ayah.surahName !== lastSurahName) {
          lastSurahName = ayah.surahName;

          const heading = document.createElement("h3");

          heading.className = "surah-heading";
          heading.textContent =
            `${ayah.surahName} — ${ayah.surahArabic}`;

          quranVerses.appendChild(heading);
        }

        const verse = document.createElement("p");

        verse.className = "quran-ayah";
        verse.dir = "rtl";
        verse.lang = "ar";

        const words = ayah.text.trim().split(/\s+/);

        words.forEach((wordText, index) => {
          const span = document.createElement("span");

          span.className = "quran-word waiting";
          span.textContent = wordText;

          verse.appendChild(span);

          activeAyahWords.push({
            text: wordText,
            normalised: normalizeArabicWord(wordText),
            status: "waiting",
            element: span
          });

          if (index < words.length - 1) {
            verse.appendChild(document.createTextNode(" "));
          }
        });

        const number = document.createElement("span");

        number.className = "ayah-number";
        number.textContent = `۞ ${ayah.numberInSurah}`;

        verse.appendChild(number);
        quranVerses.appendChild(verse);
      });

    updateWordProgress();

  } catch (error) {
    loadedReaderKey = null;

    console.error("Could not load Quran reader:", error);

    readerTitle.textContent = "📖 Quran Reader";
    quranVerses.textContent =
      "Could not load the Quran text: " + error.message;
  }
}

function stopMicrophone() {
  microphoneIsOn = false;

  if (speechRecognition) {
    try {
      speechRecognition.stop();
    } catch (_) {}
  }

  if (startMicBtn) startMicBtn.disabled = false;
  if (stopMicBtn) stopMicBtn.disabled = true;
}

function startMicrophone() {
  const SpeechRecognition =
    window.SpeechRecognition || window.webkitSpeechRecognition;

  if (!SpeechRecognition) {
    micStatus.textContent =
      "Speech recognition is not supported in this browser. Try the latest Google Chrome.";

    return;
  }

  if (!activeAyahWords.length) {
    micStatus.textContent = "Wait until the Quran text has loaded.";
    return;
  }

  if (speechRecognition) {
    try {
      speechRecognition.abort();
    } catch (_) {}
  }

  speechRecognition = new SpeechRecognition();

  speechRecognition.lang = "ar-SA";
  speechRecognition.continuous = true;
  speechRecognition.interimResults = true;
  speechRecognition.maxAlternatives = 1;

  microphoneIsOn = true;

  startMicBtn.disabled = true;
  stopMicBtn.disabled = false;

  micStatus.textContent =
    "Listening… Read the Arabic text clearly.";

  speechRecognition.onresult = event => {
    let finalText = "";
    let interimText = "";

    for (let i = event.resultIndex; i < event.results.length; i++) {
      const result = event.results[i];

      if (result.isFinal) {
        finalText += " " + result[0].transcript;
      } else {
        interimText += " " + result[0].transcript;
      }
    }

    if (finalText.trim()) {
      markRecognisedWords(finalText, true);
    }

    if (interimText.trim()) {
      markRecognisedWords(interimText, false);
    }
  };

  speechRecognition.onerror = event => {
    if (
      event.error === "not-allowed" ||
      event.error === "service-not-allowed"
    ) {
      micStatus.textContent =
        "Microphone permission was blocked. Allow microphone access in your browser settings.";

      stopMicrophone();

    } else if (event.error === "no-speech") {
      micStatus.textContent =
        "No speech detected yet. Keep reading or try again.";

    } else {
      micStatus.textContent =
        `Speech recognition issue: ${event.error}. You can try starting again.`;
    }
  };

  speechRecognition.onend = () => {
    if (microphoneIsOn) {
      try {
        speechRecognition.start();

      } catch (_) {
        micStatus.textContent =
          "Recognition stopped. Press Start microphone to try again.";

        stopMicrophone();
      }
    }
  };

  try {
    speechRecognition.start();

  } catch (error) {
    micStatus.textContent =
      "Could not start speech recognition: " + error.message;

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

      if (
        surahSelect &&
        lobby.quranSurahNumber !== undefined &&
        lobby.quranSurahNumber !== null
      ) {
        surahSelect.value =
          lobby.quranSurahNumber === 0
            ? "full"
            : String(lobby.quranSurahNumber);

        startAyahInput.value = String(lobby.startingAyah || 1);
      }

      currentLobbyOwnerId = lobby.ownerId;

      const isOwner = currentUser.uid === lobby.ownerId;

      lobbyOwner.textContent = isOwner
        ? "👑 You are the lobby owner"
        : "👑 Owner: " + lobby.ownerName;

      ownerControls.hidden = !isOwner;

      if (lobby.status === "started") {
        lobbyStatus.textContent = "Competition is running!";

        if (
          lobby.quranSurahNumber !== undefined &&
          lobby.quranSurahNumber !== null &&
          lobby.startingAyah
        ) {
          loadQuranReader(
            lobby.quranSurahNumber,
            lobby.startingAyah
          );

          saveReadingHistory(
            lobby.quranSurahNumber,
            lobby.startingAyah,
            lobby.quranSurahName ||
              (lobby.quranSurahNumber === 0
                ? "Full Quran"
                : "Competition reading"),
            lobby.quranSurahNumber === 0 ? "full" : "surah"
          ).catch(console.error);

        } else {
          quranReader.hidden = false;
          readerTitle.textContent = "📖 Quran Reader";

          quranVerses.textContent =
            "The owner has not saved the Quran settings for this competition.";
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
      status.textContent =
        "This competition has already started.";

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
    status.textContent =
      "Only the lobby owner can save Quran settings.";

    return;
  }

  saveSurahBtn.disabled = true;

  try {
    const settings = getSelectedQuranSettings();

    await updateDoc(
      doc(db, "lobbies", currentLobbyId),
      settings
    );

    status.textContent =
      "Quran settings saved successfully!";

  } catch (error) {
    console.error("Could not save Quran settings:", error);

    status.textContent =
      "Could not save Quran settings: " + error.message;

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
    const settings = getSelectedQuranSettings();

    await updateDoc(
      doc(db, "lobbies", currentLobbyId),
      {
        ...settings,
        status: "started",
        startedAt: serverTimestamp()
      }
    );

    status.textContent = "Competition started!";

  } catch (error) {
    console.error("Could not start competition:", error);

    status.textContent =
      "Could not start competition: " + error.message;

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

// DASHBOARD NAVIGATION
function showDashboardView(view) {
  homeView.hidden = view !== "home";
  historyView.hidden = view !== "history";
  settingsView.hidden = view !== "settings";

  if (view === "history") {
    loadReadingHistory();
  }
}

document
  .getElementById("show-home-btn")
  .addEventListener("click", () => showDashboardView("home"));

document
  .getElementById("show-history-btn")
  .addEventListener("click", () => showDashboardView("history"));

document
  .getElementById("show-settings-btn")
  .addEventListener("click", () => showDashboardView("settings"));

document
  .getElementById("show-lobbies-btn")
  .addEventListener("click", () => {
    showDashboardView("home");

    document
      .getElementById("lobby-section")
      .scrollIntoView({
        behavior: "smooth",
        block: "center"
      });
  });

continueBtn.addEventListener("click", () => {
  welcomeScreen.hidden = true;
  appHome.hidden = false;
});

// READING HISTORY
function loadReadingHistory() {
  if (!currentUser) return;

  if (unsubscribeHistory) {
    unsubscribeHistory();
  }

  const historyRef = collection(
    db,
    "users",
    currentUser.uid,
    "history"
  );

  unsubscribeHistory = onSnapshot(
    historyRef,

    snapshot => {
      latestHistory = snapshot.docs.map(item => ({
        id: item.id,
        ...item.data()
      }));

      latestHistory.sort(
        (a, b) =>
          (b.savedAt?.seconds || 0) -
          (a.savedAt?.seconds || 0)
      );

      historyList.replaceChildren();

      if (!latestHistory.length) {
        historyList.textContent =
          "No reading history yet. Start reading to save your progress.";

        return;
      }

      latestHistory.slice(0, 30).forEach(item => {
        const row = document.createElement("div");
        row.className = "history-item";

        const title = document.createElement("strong");
        title.textContent = item.title || "Quran reading";

        const detail = document.createElement("span");

        detail.textContent = item.mode === "full"
          ? "Full Quran"
          : `Starting Ayah ${item.startingAyah || 1}`;

        const date = document.createElement("small");

        date.textContent = item.savedAt?.toDate
          ? item.savedAt.toDate().toLocaleString()
          : "Recently saved";

        row.append(title, detail, date);

        const resume = document.createElement("button");

        resume.className = "secondary";
        resume.textContent = "Continue";

        resume.addEventListener("click", () => {
          startPersonalReading(
            item.surahNumber,
            item.startingAyah || 1,
            false
          );
        });

        row.appendChild(resume);
        historyList.appendChild(row);
      });
    },

    error => {
      historyList.textContent =
        "Could not load history: " + error.message;
    }
  );
}

async function saveReadingHistory(
  surahNumber,
  startingAyah,
  title,
  mode
) {
  if (!currentUser) return;

  const key = `${mode}-${surahNumber}-${startingAyah}`;

  await setDoc(
    doc(db, "users", currentUser.uid, "history", key),
    {
      surahNumber,
      startingAyah,
      title,
      mode,
      savedAt: serverTimestamp()
    },
    { merge: true }
  );
}

// PERSONAL QURAN READER
async function startPersonalReading(
  surahNumber,
  startingAyah,
  save = true
) {
  personalReader.hidden = false;

  personalReaderTitle.textContent = "Loading Quran...";
  personalReaderVerses.textContent = "Loading...";

  try {
    const full =
      String(surahNumber) === "full" ||
      Number(surahNumber) === 0;

    const endpoint = full
      ? "https://api.alquran.cloud/v1/quran/quran-uthmani"
      : `https://api.alquran.cloud/v1/surah/${surahNumber}`;

    const response = await fetch(endpoint);

    if (!response.ok) {
      throw new Error(`Quran API returned HTTP ${response.status}`);
    }

    const result = await response.json();

    if (result.code !== 200 || !result.data) {
      throw new Error("Could not load Quran text.");
    }

    const data = result.data;

    const ayahs = full
      ? (data.surahs || []).flatMap(part =>
          part.ayahs.map(a => ({
            ...a,
            surahName: part.englishName,
            surahArabic: part.name
          }))
        )
      : data.ayahs;

    personalReaderTitle.textContent = full
      ? "📖 The Holy Quran — All 114 Surahs"
      : `📖 ${data.englishName} — ${data.name}`;

    personalReaderVerses.replaceChildren();

    let lastName = "";

    ayahs
      .filter(a => full || a.numberInSurah >= startingAyah)
      .forEach(a => {
        if (full && a.surahName !== lastName) {
          lastName = a.surahName;

          const h = document.createElement("h3");

          h.className = "surah-heading";
          h.textContent = `${a.surahName} — ${a.surahArabic}`;

          personalReaderVerses.appendChild(h);
        }

        const p = document.createElement("p");

        p.className = "quran-ayah";
        p.dir = "rtl";
        p.lang = "ar";
        p.textContent = `${a.text} ۞ ${a.numberInSurah}`;

        personalReaderVerses.appendChild(p);
      });

    personalReader.scrollIntoView({
      behavior: "smooth",
      block: "start"
    });

    if (save) {
      await saveReadingHistory(
        full ? 0 : Number(surahNumber),
        startingAyah,
        full ? "Full Quran" : data.englishName,
        full ? "full" : "surah"
      );
    }

  } catch (error) {
    personalReaderTitle.textContent = "Quran Reader";

    personalReaderVerses.textContent =
      "Could not load Quran: " + error.message;
  }
}

startPersonalReadingBtn.addEventListener("click", () => {
  const value = personalSurahSelect.value;

  if (!value) {
    status.textContent =
      "Please choose a Surah or the full Quran.";

    return;
  }

  const start = Number(personalStartAyah.value || 1);

  if (value !== "full") {
    const selected = personalSurahs.get(value);

    if (
      !selected ||
      start < 1 ||
      start > selected.numberOfAyahs
    ) {
      status.textContent = "Choose a valid starting Ayah.";
      return;
    }
  }

  startPersonalReading(value, start);
});

// CONTINUE READING
document
  .getElementById("continue-reading-btn")
  .addEventListener("click", () => {
    if (latestHistory.length) {
      const item = latestHistory[0];

      startPersonalReading(
        item.surahNumber,
        item.startingAyah || 1,
        false
      );

    } else {
      showDashboardView("home");

      status.textContent =
        "Start a Surah to create your first saved reading session.";
    }
  });

// CHANGE USERNAME
saveUsernameBtn.addEventListener("click", async () => {
  if (!currentUser) return;

  const value = newUsernameInput.value.trim();

  if (value.length < 2 || value.length > 24) {
    settingsStatus.textContent =
      "Username must be 2–24 characters.";

    return;
  }

  saveUsernameBtn.disabled = true;

  try {
    await updateDoc(
      doc(db, "users", currentUser.uid),
      {
        username: value,
        updatedAt: serverTimestamp()
      }
    );

    profileUsername = value;

    if (currentLobbyId) {
      await setDoc(
        doc(db, "lobbies", currentLobbyId, "members", currentUser.uid),
        { username: value },
        { merge: true }
      );

      if (currentLobbyOwnerId === currentUser.uid) {
        await updateDoc(
          doc(db, "lobbies", currentLobbyId),
          { ownerName: value }
        );
      }
    }

    username.textContent = value;
    settingsStatus.textContent = "Username saved.";

  } catch (error) {
    settingsStatus.textContent =
      "Could not save username: " + error.message;

  } finally {
    saveUsernameBtn.disabled = false;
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
        ? (
            existingProfile.data().username ||
            user.displayName ||
            "Player"
          )
        : (
            user.displayName ||
            "Player"
          );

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
    if (unsubscribeHistory) {
      unsubscribeHistory();
      unsubscribeHistory = null;
    }

    loginSection.hidden = false;
    dashboard.hidden = true;

    status.textContent = "";
    errorMessage.textContent = "";
  }
});

// START LOADING THE SURAH LIST WHEN THE PAGE OPENS
loadSurahs();