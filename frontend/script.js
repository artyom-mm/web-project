const form = document.querySelector("#suggestion-form");
const status = document.querySelector("#status");
const suggestionsList = document.querySelector("#suggestions");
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
