async function loadSection(include) {
  const response = await fetch(include.dataset.include);
  if (!response.ok) throw new Error(`Could not load section: ${include.dataset.include}`);

  const template = document.createElement("template");
  template.innerHTML = await response.text();
  const section = template.content.firstElementChild;
  if (template.content.childElementCount !== 1 || section?.tagName !== "SECTION") {
    throw new Error(`Section file must contain one section: ${include.dataset.include}`);
  }
  include.replaceWith(section);
}

await Promise.all(
  Array.from(document.querySelectorAll("[data-include]"), loadSection)
);

const form = document.querySelector("#suggestion-form");
const status = document.querySelector("#status");
const suggestionsList = document.querySelector("#suggestions");
const chatForm = document.querySelector("#chat-form");
const chatStatus = document.querySelector("#chat-status");
const chatMessages = document.querySelector("#chat-messages");
const themeToggle = document.querySelector("#theme-toggle");
const themeStorageKey = "web-project-theme";
const catPageButton = document.querySelector("#cat-page-button");
const musicForm = document.querySelector("#music-form");
const musicStatus = document.querySelector("#music-status");
const youtubePlayer = document.querySelector("#youtube-player");
const loginPanel = document.querySelector("#login-panel");
const loginForm = document.querySelector("#login-form");
const loginStatus = document.querySelector("#login-status");
const loginPasscode = document.querySelector("#login-passcode");
const togglePasscode = document.querySelector("#toggle-passcode");
const appContent = document.querySelector("#app-content");
const currentUser = document.querySelector("#current-user");
const logoutButton = document.querySelector("#logout-button");
const loginButton = loginForm.querySelector("button");
const tabs = Array.from(document.querySelectorAll('[role="tab"]'));
let currentUsername = null;
loginButton.disabled = true;

function activateTab(selectedTab, moveFocus = false) {
  for (const tab of tabs) {
    const selected = tab === selectedTab;
    tab.setAttribute("aria-selected", String(selected));
    tab.tabIndex = selected ? 0 : -1;
    document.getElementById(tab.getAttribute("aria-controls")).hidden = !selected;
  }
  if (moveFocus) selectedTab.focus();
}

for (const [index, tab] of tabs.entries()) {
  tab.addEventListener("click", () => activateTab(tab));
  tab.addEventListener("keydown", (event) => {
    let nextIndex;
    if (event.key === "ArrowRight") nextIndex = (index + 1) % tabs.length;
    else if (event.key === "ArrowLeft") nextIndex = (index - 1 + tabs.length) % tabs.length;
    else if (event.key === "Home") nextIndex = 0;
    else if (event.key === "End") nextIndex = tabs.length - 1;
    else return;

    event.preventDefault();
    activateTab(tabs[nextIndex], true);
  });
}

catPageButton.addEventListener("click", () => {
  window.location.href = "/static/cat/spinningcat.html";
});

function showLogin(message = "") {
  currentUsername = null;
  appContent.hidden = true;
  loginPanel.hidden = false;
  loginStatus.textContent = message;
  setPasscodeVisibility(false);
  youtubePlayer.removeAttribute("src");
  youtubePlayer.hidden = true;
}

function setPasscodeVisibility(visible) {
  loginPasscode.type = visible ? "text" : "password";
  togglePasscode.textContent = visible ? "Hide password" : "Show password";
  togglePasscode.setAttribute("aria-pressed", String(visible));
}

togglePasscode.addEventListener("click", () => {
  setPasscodeVisibility(loginPasscode.type === "password");
});

function showAuthenticatedUser(username) {
  currentUsername = username;
  currentUser.textContent = username;
  loginPanel.hidden = true;
  appContent.hidden = false;
  loginStatus.textContent = "";
  loadSuggestions().catch(() => {
    suggestionsList.textContent = "Suggestions could not be loaded.";
  });
  loadChatMessages().catch(() => {
    chatMessages.textContent = "Chat messages could not be loaded.";
  });
}

function handleUnauthorized(response) {
  if (response.status !== 401) return;
  showLogin("Your session expired. Please log in again.");
  throw new Error("Your session expired. Please log in again.");
}

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  loginButton.disabled = true;
  loginStatus.textContent = "";

  try {
    const response = await fetch("/api/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: loginForm.elements.username.value,
        passcode: loginForm.elements.passcode.value
      })
    });
    if (response.status === 401) throw new Error("Incorrect username or passcode.");
    if (response.status === 429) throw new Error("Too many attempts. Try again in 15 minutes.");
    if (!response.ok) throw new Error("Could not log in.");
    const session = await response.json();
    loginForm.reset();
    setPasscodeVisibility(false);
    showAuthenticatedUser(session.username);
  } catch (error) {
    loginStatus.textContent = error.message;
  } finally {
    loginButton.disabled = false;
  }
});

logoutButton.addEventListener("click", async () => {
  try {
    const response = await fetch("/api/logout", { method: "POST" });
    if (!response.ok) throw new Error("Could not log out.");
    loginForm.reset();
    showLogin();
  } catch (error) {
    status.textContent = error.message;
  }
});

async function restoreSession() {
  try {
    const response = await fetch("/api/session");
    if (!response.ok) throw new Error("Could not check the login session.");
    const session = await response.json();
    if (session.username) showAuthenticatedUser(session.username);
    else showLogin();
  } catch {
    showLogin("Could not check the login session. Refresh the page to try again.");
  } finally {
    loginButton.disabled = false;
  }
}

restoreSession();

function getYouTubeVideoId(value) {
  let url;
  try {
    url = new URL(value);
  } catch {
    return null;
  }

  const allowedHosts = new Set([
    "youtube.com",
    "www.youtube.com",
    "m.youtube.com",
    "music.youtube.com",
    "youtu.be",
    "www.youtu.be"
  ]);
  if (!["http:", "https:"].includes(url.protocol) || !allowedHosts.has(url.hostname)) {
    return null;
  }

  let videoId;
  if (url.hostname.endsWith("youtu.be")) {
    videoId = url.pathname.split("/").filter(Boolean)[0];
  } else if (url.pathname === "/watch") {
    videoId = url.searchParams.get("v");
  } else {
    videoId = url.pathname.match(/^\/(?:embed|shorts|live)\/([^/]+)/)?.[1];
  }

  return videoId && /^[\w-]{11}$/.test(videoId) ? videoId : null;
}

musicForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const videoId = getYouTubeVideoId(musicForm.elements.videoUrl.value.trim());
  if (!videoId) {
    youtubePlayer.removeAttribute("src");
    youtubePlayer.hidden = true;
    musicStatus.textContent = "Enter a valid YouTube video link.";
    return;
  }

  youtubePlayer.src = `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1`;
  youtubePlayer.hidden = false;
  musicStatus.textContent = "Video loaded. Playback availability depends on YouTube and the video owner.";
});

function setTheme(isDark) {
  document.documentElement.dataset.theme = isDark ? "dark" : "light";
  themeToggle.setAttribute("aria-pressed", String(isDark));
  themeToggle.textContent = isDark ? "Light mode" : "Dark mode";
}

setTheme(localStorage.getItem(themeStorageKey) === "dark");

themeToggle.addEventListener("click", () => {
  const isDark = document.documentElement.dataset.theme !== "dark";
  setTheme(isDark);
  localStorage.setItem(themeStorageKey, isDark ? "dark" : "light");
});

function renderSuggestions(suggestions) {
  suggestionsList.replaceChildren();
  if (suggestions.length === 0) {
    suggestionsList.textContent = "No suggestions yet. Be the first!";
    return;
  }

  for (const suggestion of [...suggestions].reverse()) {
    const article = document.createElement("article");
    const author = document.createElement("strong");
    const text = document.createElement("p");
    article.className = "suggestion";
    author.textContent = suggestion.name;
    text.textContent = suggestion.suggestion;
    article.append(author, text);
    suggestionsList.append(article);
  }
}

async function loadSuggestions() {
  const response = await fetch("/api/suggestions");
  handleUnauthorized(response);
  if (!response.ok) throw new Error("Could not load suggestions.");
  renderSuggestions(await response.json());
}

function renderChatMessages(messages) {
  const wasAtBottom =
    chatMessages.scrollHeight - chatMessages.scrollTop - chatMessages.clientHeight < 40;
  chatMessages.replaceChildren();
  if (messages.length === 0) {
    chatMessages.textContent = "No messages yet. Start the conversation!";
    return;
  }

  for (const message of messages) {
    const item = document.createElement("p");
    item.className = "chat-message";
    const author = document.createElement("strong");
    author.textContent = `${message.name}: `;
    item.append(author, document.createTextNode(message.message));
    chatMessages.append(item);
  }

  if (wasAtBottom) chatMessages.scrollTop = chatMessages.scrollHeight;
}

async function loadChatMessages() {
  const response = await fetch("/api/chat");
  handleUnauthorized(response);
  if (!response.ok) throw new Error("Could not load chat messages.");
  renderChatMessages(await response.json());
}

window.setInterval(() => {
  if (!currentUsername) return;
  loadChatMessages().catch(() => {
    chatStatus.textContent = "Could not refresh chat messages.";
  });
}, 3000);

chatForm.elements.message.addEventListener("keydown", (event) => {
  if (
    event.key !== "Enter" ||
    event.shiftKey ||
    event.altKey ||
    event.ctrlKey ||
    event.metaKey ||
    event.isComposing
  ) {
    return;
  }

  event.preventDefault();
  chatForm.requestSubmit();
});

chatForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const messageField = chatForm.elements.message;
  const button = chatForm.querySelector("button");
  chatStatus.textContent = "";

  button.disabled = true;
  try {
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: messageField.value })
    });
    handleUnauthorized(response);
    if (!response.ok) throw new Error("Could not send your message.");
    messageField.value = "";
    await loadChatMessages();
  } catch (error) {
    chatStatus.textContent = error.message;
  } finally {
    button.disabled = false;
  }
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = form.querySelector("button");
  button.disabled = true;
  status.textContent = "";

  try {
    const response = await fetch("/api/suggestions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        suggestion: form.elements.suggestion.value
      })
    });
    handleUnauthorized(response);
    if (!response.ok) throw new Error("Could not submit your suggestion.");
    const savedSuggestion = await response.json();
    form.reset();
    status.textContent = `Thanks, ${savedSuggestion.name}! Your suggestion was submitted.`;
    try {
      await loadSuggestions();
    } catch {
      status.textContent += " It was saved, but the suggestions list could not be refreshed.";
    }
  } catch (error) {
    status.textContent = error.message;
  } finally {
    button.disabled = false;
  }
});
