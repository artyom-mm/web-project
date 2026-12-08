const form = document.querySelector("#suggestion-form");
const status = document.querySelector("#status");
const suggestionsList = document.querySelector("#suggestions");
const chatForm = document.querySelector("#chat-form");
const chatStatus = document.querySelector("#chat-status");
const chatMessages = document.querySelector("#chat-messages");
const themeToggle = document.querySelector("#theme-toggle");
const catPageButton = document.querySelector("#cat-page-button");

catPageButton.addEventListener("click", () => {
  window.location.href = "/static/spinningcat.html";
});

themeToggle.addEventListener("click", () => {
  const isDark = document.documentElement.dataset.theme !== "dark";
  document.documentElement.dataset.theme = isDark ? "dark" : "light";
  themeToggle.setAttribute("aria-pressed", String(isDark));
  themeToggle.textContent = isDark ? "Light mode" : "Dark mode";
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
  if (!response.ok) throw new Error("Could not load suggestions.");
  renderSuggestions(await response.json());
}

loadSuggestions().catch(() => {
  suggestionsList.textContent = "Suggestions could not be loaded.";
});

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
  if (!response.ok) throw new Error("Could not load chat messages.");
  renderChatMessages(await response.json());
}

loadChatMessages().catch(() => {
  chatMessages.textContent = "Chat messages could not be loaded.";
});
window.setInterval(() => {
  loadChatMessages().catch(() => {
    chatStatus.textContent = "Could not refresh chat messages.";
  });
}, 3000);

chatForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const name = form.elements.name.value.trim();
  const messageField = chatForm.elements.message;
  const button = chatForm.querySelector("button");
  chatStatus.textContent = "";

  if (!name) {
    chatStatus.textContent = "Enter your name in the suggestion form before chatting.";
    form.elements.name.focus();
    return;
  }

  button.disabled = true;
  try {
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, message: messageField.value })
    });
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
        name: form.elements.name.value,
        suggestion: form.elements.suggestion.value
      })
    });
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
