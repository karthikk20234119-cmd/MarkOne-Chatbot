// === MARKONE AI – Enhanced Interactive Chat Script ===

// DOM Elements
const chatForm = document.getElementById("chatForm");
const userInput = document.getElementById("userInput");
const chatContainer = document.getElementById("chatContainer");
const micBtn = document.getElementById("micBtn");
const toggleSidebar = document.getElementById("toggleSidebar");
const closeSidebar = document.getElementById("closeSidebar");
const sidebar = document.getElementById("sidebar");
const themeToggle = document.getElementById("themeToggle");
const themeIcon = document.getElementById("themeIcon");
const downloadBtn = document.getElementById("downloadChat");
const voiceToggle = document.getElementById("voiceToggle");
const voiceIcon = document.getElementById("voiceIcon");
const pdfUpload = document.getElementById("pdfUpload");
const pdfStatus = document.getElementById("pdfStatus");
const saveBtn = document.getElementById("saveChat");
const loadSelect = document.getElementById("loadChat");
const chatNameInput = document.getElementById("chatName");
const imagePrompt = document.getElementById("imagePrompt");
const imageStyle = document.getElementById("imageStyle");
const generateImage = document.getElementById("generateImage");
const imageResult = document.getElementById("imageResult");
const scrollToBottomBtn = document.getElementById("scrollToBottomBtn");
const welcomeMessage = document.getElementById("welcomeMessage");
const toneSelect = document.getElementById("toneSelect");
const modelSelect = document.getElementById("modelSelect");
const currentModelSpan = document.getElementById("currentModel");
const newChatBtn = document.getElementById("newChatBtn");

// State
let voiceEnabled = true;
let lastUserInput = "";
let conversationId = generateConversationId();
let isTyping = false;

// Generate unique conversation ID
function generateConversationId() {
  return `conv_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

// Initialize on page load
document.addEventListener("DOMContentLoaded", async () => {
  loadTheme();
  loadChatHistory();
  updateLoadDropdown();
  await loadConfig();
  setupQuickActions();

  // Focus input
  userInput?.focus();
});

// Load configuration from server
async function loadConfig() {
  try {
    const res = await fetch("/api/config");
    const config = await res.json();

    // Update model dropdown
    if (config.models && modelSelect) {
      modelSelect.innerHTML = config.models
        .map((m) => `<option value="${m.id}">${m.name}</option>`)
        .join("");
      updateModelStatus();
    }

    // Update tone dropdown if needed
    if (config.tones && toneSelect) {
      const toneEmojis = {
        friendly: "😊",
        formal: "👔",
        empathetic: "💗",
        excited: "🎉",
        neutral: "⚖️",
      };
      toneSelect.innerHTML = config.tones
        .map(
          (t) =>
            `<option value="${t}">${toneEmojis[t] || "💬"} ${capitalize(
              t
            )}</option>`
        )
        .join("");
    }

    // Update image styles
    if (config.image_prompts && imageStyle) {
      const styleNames = {
        photoreal_portrait: "Photoreal Portrait",
        product_hero: "Product Hero",
        cinematic_landscape: "Cinematic Landscape",
        fantasy_art: "Fantasy Art",
        minimalist: "Minimalist",
      };
      imageStyle.innerHTML =
        `<option value="">Default Style</option>` +
        Object.keys(config.image_prompts)
          .map(
            (key) => `<option value="${key}">${styleNames[key] || key}</option>`
          )
          .join("");
    }
  } catch (e) {
    console.error("Failed to load config:", e);
  }
}

function capitalize(str) {
  return str.charAt(0).toUpperCase() + str.slice(1);
}

// Sidebar toggle
toggleSidebar?.addEventListener("click", () => {
  sidebar.classList.toggle("collapsed");
  sidebar.classList.toggle("active");
  document.body.classList.toggle("sidebar-collapsed");
});

closeSidebar?.addEventListener("click", () => {
  sidebar.classList.add("collapsed");
  sidebar.classList.remove("active");
  document.body.classList.add("sidebar-collapsed");
});

// Close sidebar when clicking outside on mobile
document.addEventListener("click", (e) => {
  if (
    window.innerWidth <= 768 &&
    !sidebar.contains(e.target) &&
    !toggleSidebar.contains(e.target) &&
    sidebar.classList.contains("active")
  ) {
    sidebar.classList.remove("active");
  }
});

// Model selection
modelSelect?.addEventListener("change", () => {
  updateModelStatus();
});

function updateModelStatus() {
  if (modelSelect && currentModelSpan) {
    const selectedOption = modelSelect.options[modelSelect.selectedIndex];
    currentModelSpan.textContent = selectedOption.text;
  }
}

// Quick actions setup
function setupQuickActions() {
  document.querySelectorAll(".quick-action").forEach((btn) => {
    btn.addEventListener("click", () => {
      const prompt = btn.dataset.prompt;
      if (prompt) {
        userInput.value = prompt;
        chatForm.dispatchEvent(new Event("submit"));
      }
    });
  });
}

// Append message to chat
function appendMessage(text, sender = "bot", animate = false) {
  // Hide welcome message on first message
  if (welcomeMessage) {
    welcomeMessage.style.display = "none";
  }

  const msgEl = document.createElement("div");
  msgEl.className = `message ${sender}`;

  const avatar = document.createElement("div");
  avatar.className = "avatar";
  avatar.textContent = sender === "user" ? "🧑" : "🤖";

  const msgText = document.createElement("div");
  msgText.className = "text";

  // Handle code blocks
  if (/```/.test(text)) {
    msgText.innerHTML = formatCodeBlocks(text);
    // Highlight code blocks
    msgText.querySelectorAll("pre code").forEach((block) => {
      hljs.highlightElement(block);
    });
  } else if (animate && sender === "bot") {
    typeWriterEffect(msgText, text);
  } else {
    msgText.innerHTML = formatText(text);
  }

  msgEl.appendChild(avatar);
  msgEl.appendChild(msgText);

  // Add timestamp
  const timeEl = document.createElement("div");
  timeEl.className = "timestamp";
  timeEl.textContent = getCurrentTime();
  msgEl.appendChild(timeEl);

  chatContainer.appendChild(msgEl);
  scrollToBottom();

  saveMessageToStorage(sender, text);

  // Add regenerate button for bot messages
  if (sender === "bot" && lastUserInput && !animate) {
    addMessageActions(msgText);
  }
}

function formatCodeBlocks(text) {
  const parts = text.split(/(```[\s\S]*?```)/g);
  return parts
    .map((part) => {
      if (part.startsWith("```")) {
        const match = part.match(/```(\w+)?\n?([\s\S]*?)```/);
        const lang = match?.[1] || "";
        const code = match?.[2] || part.slice(3, -3);
        return `<pre><button class="copy-btn" onclick="copyCode(this)">📋</button><code class="language-${lang}">${escapeHTML(
          code.trim()
        )}</code></pre>`;
      }
      return formatText(part);
    })
    .join("");
}

function formatText(text) {
  // Basic markdown-like formatting
  return text
    .replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>")
    .replace(/\*(.*?)\*/g, "<em>$1</em>")
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\n/g, "<br>");
}

function escapeHTML(str) {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function copyCode(btn) {
  const code = btn.nextElementSibling.textContent;
  navigator.clipboard.writeText(code).then(() => {
    btn.textContent = "✅";
    setTimeout(() => (btn.textContent = "📋"), 1500);
  });
}

// Make copyCode globally available
window.copyCode = copyCode;

function addMessageActions(msgText) {
  const actionsDiv = document.createElement("div");
  actionsDiv.className = "message-actions";
  actionsDiv.innerHTML = `
    <button class="action-btn" onclick="copyMessageText(this)" title="Copy">📋</button>
    <button class="action-btn" onclick="regenerateLastResponse()" title="Regenerate">🔁</button>
  `;
  msgText.appendChild(actionsDiv);
}

function copyMessageText(btn) {
  const text = btn.closest(".text").innerText;
  navigator.clipboard.writeText(text).then(() => {
    btn.textContent = "✅";
    setTimeout(() => (btn.textContent = "📋"), 1500);
  });
}

window.copyMessageText = copyMessageText;
window.regenerateLastResponse = regenerateResponse;

// Save message to session storage
function saveMessageToStorage(sender, text) {
  const history = JSON.parse(sessionStorage.getItem("chatHistory")) || [];
  history.push({ sender, text, time: new Date().toISOString() });
  sessionStorage.setItem("chatHistory", JSON.stringify(history));
}

// Load chat history from session storage
function loadChatHistory() {
  const history = JSON.parse(sessionStorage.getItem("chatHistory")) || [];
  if (history.length > 0 && welcomeMessage) {
    welcomeMessage.style.display = "none";
  }
  history.forEach((msg) => {
    appendMessageDirect(msg.text, msg.sender);
  });
}

function appendMessageDirect(text, sender) {
  const msgEl = document.createElement("div");
  msgEl.className = `message ${sender}`;

  const avatar = document.createElement("div");
  avatar.className = "avatar";
  avatar.textContent = sender === "user" ? "🧑" : "🤖";

  const msgText = document.createElement("div");
  msgText.className = "text";

  if (/```/.test(text)) {
    msgText.innerHTML = formatCodeBlocks(text);
    msgText.querySelectorAll("pre code").forEach((block) => {
      hljs.highlightElement(block);
    });
  } else {
    msgText.innerHTML = formatText(text);
  }

  msgEl.appendChild(avatar);
  msgEl.appendChild(msgText);
  chatContainer.appendChild(msgEl);
}

// Handle message submission
chatForm?.addEventListener("submit", async (e) => {
  e.preventDefault();

  const input = userInput.value.trim();
  if (!input || isTyping) return;

  lastUserInput = input;
  appendMessage(input, "user");
  userInput.value = "";
  userInput.style.height = "auto";

  // Show typing indicator
  showTypingIndicator();

  try {
    const response = await sendMessage(input);
    hideTypingIndicator();
    appendMessage(response.response || "(No response)", "bot", true);

    // Speak the response if voice is enabled
    if (voiceEnabled) {
      speakText(response.response || "");
    }

    // Update model status if fallback was used
    if (response.fallback) {
      console.log("Fallback model used:", response.model_used);
    }
  } catch (err) {
    hideTypingIndicator();
    appendMessage("⚠️ Error fetching response. Please try again.", "bot");
    console.error(err);
  }
});

async function sendMessage(text) {
  const response = await fetch("/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      prompt: text,
      tone: toneSelect?.value || "friendly",
      model: modelSelect?.value || "openai/gpt-oss-20b:free",
      conversation_id: conversationId,
    }),
  });

  if (!response.ok) {
    throw new Error(`HTTP error! status: ${response.status}`);
  }

  return await response.json();
}

function showTypingIndicator() {
  isTyping = true;
  const typingEl = document.createElement("div");
  typingEl.className = "message bot typing";
  typingEl.id = "typingIndicator";
  typingEl.innerHTML = `
    <div class="avatar">🤖</div>
    <div class="text">
      Thinking
      <span class="dots">
        <span class="dot"></span>
        <span class="dot"></span>
        <span class="dot"></span>
      </span>
    </div>
  `;
  chatContainer.appendChild(typingEl);
  scrollToBottom();
}

function hideTypingIndicator() {
  isTyping = false;
  const typingEl = document.getElementById("typingIndicator");
  if (typingEl) {
    typingEl.remove();
  }
}

// Typewriter effect
function typeWriterEffect(el, text, speed = 15) {
  let i = 0;
  const formatted = formatText(text);
  el.innerHTML = "";

  function type() {
    if (i < formatted.length) {
      // Handle HTML tags
      if (formatted[i] === "<") {
        const tagEnd = formatted.indexOf(">", i);
        el.innerHTML += formatted.substring(i, tagEnd + 1);
        i = tagEnd + 1;
      } else {
        el.innerHTML += formatted[i];
        i++;
      }
      scrollToBottom();
      setTimeout(type, speed);
    } else {
      // Add message actions after typing completes
      addMessageActions(el);
    }
  }
  type();
}

// Regenerate response
async function regenerateResponse() {
  if (!lastUserInput || isTyping) return;

  // Remove the last bot message
  const messages = chatContainer.querySelectorAll(".message.bot");
  if (messages.length > 0) {
    messages[messages.length - 1].remove();
  }

  showTypingIndicator();

  try {
    const response = await sendMessage(lastUserInput);
    hideTypingIndicator();
    appendMessage(response.response || "(No response)", "bot", true);
  } catch (err) {
    hideTypingIndicator();
    appendMessage("⚠️ Error regenerating response.", "bot");
    console.error(err);
  }
}

// Voice input (Speech-to-Text)
if (micBtn && "webkitSpeechRecognition" in window) {
  const recognition = new webkitSpeechRecognition();
  recognition.lang = "en-US";
  recognition.continuous = false;
  recognition.interimResults = false;

  micBtn.addEventListener("click", () => {
    recognition.start();
    micBtn.classList.add("listening");
    micBtn.innerHTML = '<i class="ri-mic-fill"></i>';
  });

  recognition.onresult = (event) => {
    const transcript = event.results[0][0].transcript;
    userInput.value = transcript;
    resetMicButton();
  };

  recognition.onerror = (e) => {
    console.error("Mic error:", e);
    resetMicButton();
  };

  recognition.onend = () => {
    resetMicButton();
  };

  function resetMicButton() {
    micBtn.classList.remove("listening");
    micBtn.innerHTML = '<i class="ri-mic-line"></i>';
  }
} else if (micBtn) {
  micBtn.disabled = true;
  micBtn.title = "Speech Recognition not supported";
}

// Theme toggle
themeToggle?.addEventListener("click", () => {
  document.body.classList.toggle("light-mode");
  const isLight = document.body.classList.contains("light-mode");

  if (themeIcon) {
    themeIcon.className = isLight ? "ri-sun-line" : "ri-moon-line";
  }

  localStorage.setItem("theme", isLight ? "light" : "dark");
});

function loadTheme() {
  const savedTheme = localStorage.getItem("theme");
  if (savedTheme === "light") {
    document.body.classList.add("light-mode");
    if (themeIcon) themeIcon.className = "ri-sun-line";
  }
}

// Voice toggle
voiceToggle?.addEventListener("click", () => {
  voiceEnabled = !voiceEnabled;
  if (voiceIcon) {
    voiceIcon.className = voiceEnabled
      ? "ri-volume-up-line"
      : "ri-volume-mute-line";
  }
});

// Text-to-Speech
function speakText(text) {
  if (!voiceEnabled || !("speechSynthesis" in window)) return;

  // Stop any ongoing speech
  speechSynthesis.cancel();

  const utterance = new SpeechSynthesisUtterance(text);
  utterance.rate = 1;
  utterance.pitch = 1;
  utterance.lang = "en-US";
  speechSynthesis.speak(utterance);
}

// PDF upload
pdfUpload?.addEventListener("change", async () => {
  const file = pdfUpload.files[0];
  if (!file) return;

  if (pdfStatus) {
    pdfStatus.textContent = "📄 Uploading...";
  }

  const formData = new FormData();
  formData.append("file", file);

  try {
    const res = await fetch("/upload", {
      method: "POST",
      body: formData,
    });
    const data = await res.json();

    if (pdfStatus) {
      pdfStatus.textContent = `✅ ${data.message}`;
    }

    // Also show in chat
    appendMessage(`📄 ${data.message}`, "bot");
  } catch (err) {
    if (pdfStatus) {
      pdfStatus.textContent = "❌ Upload failed";
    }
    console.error("Upload error", err);
  }
});

// Download chat
downloadBtn?.addEventListener("click", () => {
  const messages = document.querySelectorAll(".message");
  let chatText = "MARKONE AI Chat Export\n";
  chatText += "========================\n\n";

  messages.forEach((msg) => {
    if (msg.classList.contains("typing")) return;
    const isUser = msg.classList.contains("user");
    const sender = isUser ? "You" : "MARKONE AI";
    const content = msg.querySelector(".text")?.innerText || "";
    const time = msg.querySelector(".timestamp")?.textContent || "";
    chatText += `[${time}] ${sender}:\n${content}\n\n`;
  });

  const blob = new Blob([chatText], { type: "text/plain" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `markone-chat-${new Date().toISOString().slice(0, 10)}.txt`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
});

// New chat
newChatBtn?.addEventListener("click", () => {
  sessionStorage.removeItem("chatHistory");
  chatContainer.innerHTML = "";
  conversationId = generateConversationId();

  // Show welcome message again
  if (welcomeMessage) {
    welcomeMessage.style.display = "flex";
    chatContainer.appendChild(welcomeMessage);
  }

  // Clear server-side memory
  fetch("/api/conversation/clear", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ conversation_id: conversationId }),
  }).catch(console.error);
});

// Session save/load
saveBtn?.addEventListener("click", () => {
  const name = chatNameInput.value.trim();
  if (!name) return alert("Please enter a session name");

  const messages = document.querySelectorAll(".message");
  let history = [];

  messages.forEach((msg) => {
    if (msg.classList.contains("typing")) return;
    const isUser = msg.classList.contains("user");
    const sender = isUser ? "user" : "bot";
    const content = msg.querySelector(".text")?.innerText || "";
    history.push({ sender, text: content });
  });

  localStorage.setItem("chat_" + name, JSON.stringify(history));
  updateLoadDropdown();
  chatNameInput.value = "";
  alert("✅ Session saved: " + name);
});

loadSelect?.addEventListener("change", () => {
  const name = loadSelect.value;
  if (!name) return;

  const saved = localStorage.getItem("chat_" + name);
  if (!saved) return;

  const history = JSON.parse(saved);
  chatContainer.innerHTML = "";

  if (welcomeMessage) {
    welcomeMessage.style.display = "none";
  }

  history.forEach((msg) => {
    appendMessageDirect(msg.text, msg.sender);
  });

  loadSelect.value = "";
});

document.getElementById("deleteSession")?.addEventListener("click", () => {
  const name = loadSelect.value;
  if (!name) return alert("Please select a session to delete");

  if (confirm(`Delete session: ${name}?`)) {
    localStorage.removeItem("chat_" + name);
    updateLoadDropdown();
  }
});

function updateLoadDropdown() {
  if (!loadSelect) return;

  loadSelect.innerHTML = `<option value="">📁 Load session</option>`;
  for (let key in localStorage) {
    if (key.startsWith("chat_")) {
      const name = key.replace("chat_", "");
      const opt = document.createElement("option");
      opt.value = name;
      opt.textContent = name;
      loadSelect.appendChild(opt);
    }
  }
}

// Image generation
generateImage?.addEventListener("click", async () => {
  const prompt = imagePrompt.value.trim();
  if (!prompt) return;

  imageResult.innerHTML = `
    <div style="text-align: center; padding: 1rem; color: var(--text-secondary);">
      <div class="dots" style="display: inline-flex; gap: 4px;">
        <span class="dot"></span>
        <span class="dot"></span>
        <span class="dot"></span>
      </div>
      <p style="margin-top: 0.5rem; font-size: 0.85rem;">Generating image...</p>
    </div>
  `;

  try {
    const res = await fetch("/generate-image", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        prompt: prompt,
        style: imageStyle?.value || null,
      }),
    });

    const data = await res.json();

    if (data.image) {
      imageResult.innerHTML = `
        <img src="${data.image}" alt="Generated: ${prompt}" class="generated-image">
        <a href="${data.image}" download="markone_generated.png" class="download-button">
          ⬇️ Download
        </a>
      `;
    } else {
      imageResult.innerHTML = `<p style="color: #ff6b6b;">❌ ${
        data.error || "Failed to generate image"
      }</p>`;
    }
  } catch (e) {
    console.error(e);
    imageResult.innerHTML = `<p style="color: #ff6b6b;">❌ Error generating image</p>`;
  }
});

// Scroll handling
function scrollToBottom() {
  chatContainer.scrollTop = chatContainer.scrollHeight;
}

chatContainer?.addEventListener("scroll", () => {
  const isAtBottom =
    chatContainer.scrollTop + chatContainer.clientHeight >=
    chatContainer.scrollHeight - 100;

  if (scrollToBottomBtn) {
    scrollToBottomBtn.classList.toggle("visible", !isAtBottom);
  }
});

scrollToBottomBtn?.addEventListener("click", () => {
  chatContainer.scrollTo({
    top: chatContainer.scrollHeight,
    behavior: "smooth",
  });
});

// Input handling
userInput?.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    chatForm.dispatchEvent(new Event("submit"));
  }
});

userInput?.addEventListener("input", () => {
  userInput.style.height = "auto";
  userInput.style.height = Math.min(userInput.scrollHeight, 150) + "px";
  updateCharCount();
});

// Character count
function updateCharCount() {
  const charCount = document.getElementById("charCount");
  if (charCount && userInput) {
    const count = userInput.value.length;
    charCount.textContent = `${count} / 2000`;
    charCount.style.color = count > 1800 ? "#ff6b6b" : "";
  }
}

// Utility functions
function getCurrentTime() {
  return new Date().toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

function getCurrentDate() {
  return new Date().toLocaleDateString([], {
    weekday: "long",
    month: "short",
    day: "numeric",
  });
}

// === KEYBOARD SHORTCUTS ===
document.addEventListener("keydown", (e) => {
  // Ctrl + / - Toggle shortcuts modal
  if (e.ctrlKey && e.key === "/") {
    e.preventDefault();
    toggleModal("shortcutsModal");
  }

  // Ctrl + K - Focus search
  if (e.ctrlKey && e.key === "k") {
    e.preventDefault();
    document.getElementById("searchInput")?.focus();
  }

  // Ctrl + N - New chat
  if (e.ctrlKey && e.key === "n") {
    e.preventDefault();
    newChatBtn?.click();
  }

  // Ctrl + D - Toggle dark mode
  if (e.ctrlKey && e.key === "d") {
    e.preventDefault();
    themeToggle?.click();
  }

  // Ctrl + S - Save session
  if (e.ctrlKey && e.key === "s") {
    e.preventDefault();
    const name = prompt("Enter session name:");
    if (name) {
      chatNameInput.value = name;
      saveBtn?.click();
    }
  }

  // Escape - Close modals
  if (e.key === "Escape") {
    closeAllModals();
    document.getElementById("emojiPicker")?.classList.add("hidden");
  }
});

// === MODAL FUNCTIONS ===
function toggleModal(modalId) {
  const modal = document.getElementById(modalId);
  if (modal) {
    modal.classList.toggle("hidden");
  }
}

function closeModal(modalId) {
  const modal = document.getElementById(modalId);
  if (modal) {
    modal.classList.add("hidden");
  }
}

function closeAllModals() {
  document.querySelectorAll(".modal").forEach((modal) => {
    modal.classList.add("hidden");
  });
}

// Make functions globally available
window.closeModal = closeModal;
window.toggleModal = toggleModal;

// Close modal on backdrop click
document.querySelectorAll(".modal").forEach((modal) => {
  modal.addEventListener("click", (e) => {
    if (e.target === modal) {
      modal.classList.add("hidden");
    }
  });
});

// Open shortcuts modal
document.getElementById("openShortcuts")?.addEventListener("click", () => {
  toggleModal("shortcutsModal");
});

// Open settings modal
document.getElementById("openSettings")?.addEventListener("click", () => {
  toggleModal("settingsModal");
  loadSettings();
});

// Open asset manager
document.getElementById("openAssetManager")?.addEventListener("click", () => {
  loadAssets();
  toggleModal("assetModal");
});

// === SEARCH FUNCTIONALITY ===
const searchInput = document.getElementById("searchInput");
const clearSearch = document.getElementById("clearSearch");
const searchResultsBar = document.getElementById("searchResultsBar");
const searchResultsCount = document.getElementById("searchResultsCount");

let searchResults = [];
let currentResultIndex = 0;

searchInput?.addEventListener("input", (e) => {
  const query = e.target.value.trim().toLowerCase();

  if (query.length < 2) {
    clearSearchResults();
    return;
  }

  performSearch(query);
});

function performSearch(query) {
  clearSearch?.classList.remove("hidden");

  // Find matching messages
  searchResults = [];
  const messages = chatContainer.querySelectorAll(".message");

  messages.forEach((msg, index) => {
    msg.classList.remove("highlighted");
    const text = msg.querySelector(".text")?.innerText.toLowerCase() || "";
    if (text.includes(query)) {
      searchResults.push({ element: msg, index });
    }
  });

  if (searchResults.length > 0) {
    searchResultsBar?.classList.remove("hidden");
    searchResultsCount.textContent = `${searchResults.length} result${
      searchResults.length > 1 ? "s" : ""
    }`;
    currentResultIndex = 0;
    highlightResult(0);
  } else {
    searchResultsBar?.classList.remove("hidden");
    searchResultsCount.textContent = "No results";
  }
}

function highlightResult(index) {
  searchResults.forEach((r) => r.element.classList.remove("highlighted"));
  if (searchResults[index]) {
    searchResults[index].element.classList.add("highlighted");
    searchResults[index].element.scrollIntoView({
      behavior: "smooth",
      block: "center",
    });
  }
}

function clearSearchResults() {
  searchResults.forEach((r) => r.element.classList.remove("highlighted"));
  searchResults = [];
  clearSearch?.classList.add("hidden");
  searchResultsBar?.classList.add("hidden");
  if (searchInput) searchInput.value = "";
}

clearSearch?.addEventListener("click", clearSearchResults);

document
  .getElementById("closeSearchResults")
  ?.addEventListener("click", clearSearchResults);

document.getElementById("prevResult")?.addEventListener("click", () => {
  if (searchResults.length > 0) {
    currentResultIndex =
      (currentResultIndex - 1 + searchResults.length) % searchResults.length;
    highlightResult(currentResultIndex);
  }
});

document.getElementById("nextResult")?.addEventListener("click", () => {
  if (searchResults.length > 0) {
    currentResultIndex = (currentResultIndex + 1) % searchResults.length;
    highlightResult(currentResultIndex);
  }
});

// === EMOJI PICKER ===
const emojiBtn = document.getElementById("emojiBtn");
const emojiPicker = document.getElementById("emojiPicker");

emojiBtn?.addEventListener("click", (e) => {
  e.stopPropagation();
  emojiPicker?.classList.toggle("hidden");
});

document.querySelectorAll(".emoji").forEach((emoji) => {
  emoji.addEventListener("click", () => {
    const emojiChar = emoji.dataset.emoji;
    if (userInput && emojiChar) {
      userInput.value += emojiChar;
      userInput.focus();
      emojiPicker?.classList.add("hidden");
      updateCharCount();
    }
  });
});

document.addEventListener("click", (e) => {
  if (!emojiPicker?.contains(e.target) && e.target !== emojiBtn) {
    emojiPicker?.classList.add("hidden");
  }
});

// === SETTINGS ===
const typingSpeedSlider = document.getElementById("typingSpeed");
const typingSpeedValue = document.getElementById("typingSpeedValue");
let typingSpeed = 15;

function loadSettings() {
  const saved = localStorage.getItem("markone_settings");
  if (saved) {
    const settings = JSON.parse(saved);
    typingSpeed = settings.typingSpeed || 15;
    if (typingSpeedSlider) typingSpeedSlider.value = typingSpeed;
    if (typingSpeedValue) typingSpeedValue.textContent = `${typingSpeed}ms`;

    document.getElementById("autoReadToggle").checked =
      settings.autoRead || false;
    document.getElementById("soundToggle").checked = settings.sound !== false;
    document.getElementById("compactToggle").checked =
      settings.compact || false;

    if (settings.compact) {
      document.body.classList.add("compact-mode");
    }
  }
}

function saveSettings() {
  const settings = {
    typingSpeed: parseInt(typingSpeedSlider?.value || 15),
    autoRead: document.getElementById("autoReadToggle")?.checked || false,
    sound: document.getElementById("soundToggle")?.checked !== false,
    compact: document.getElementById("compactToggle")?.checked || false,
  };
  localStorage.setItem("markone_settings", JSON.stringify(settings));
  typingSpeed = settings.typingSpeed;
}

typingSpeedSlider?.addEventListener("input", (e) => {
  const value = e.target.value;
  if (typingSpeedValue) typingSpeedValue.textContent = `${value}ms`;
  typingSpeed = parseInt(value);
  saveSettings();
});

document
  .getElementById("autoReadToggle")
  ?.addEventListener("change", saveSettings);
document
  .getElementById("soundToggle")
  ?.addEventListener("change", saveSettings);
document.getElementById("compactToggle")?.addEventListener("change", (e) => {
  document.body.classList.toggle("compact-mode", e.target.checked);
  saveSettings();
});

// === ASSET MANAGER ===
let generatedImages = [];

function saveImageToAssets(imageUrl, prompt) {
  generatedImages.push({
    url: imageUrl,
    prompt: prompt,
    timestamp: Date.now(),
  });
  localStorage.setItem("markone_assets", JSON.stringify(generatedImages));
}

function loadAssets() {
  const saved = localStorage.getItem("markone_assets");
  if (saved) {
    generatedImages = JSON.parse(saved);
  }
  renderAssetGrid();
}

function renderAssetGrid() {
  const grid = document.getElementById("assetGrid");
  if (!grid) return;

  if (generatedImages.length === 0) {
    grid.innerHTML =
      '<p class="empty-state">No images generated yet. Try the image generator!</p>';
    return;
  }

  grid.innerHTML = generatedImages
    .map(
      (img, i) => `
    <div class="asset-item">
      <img src="${img.url}" alt="${img.prompt}" loading="lazy">
      <div class="asset-item-overlay">
        <button onclick="window.open('${img.url}', '_blank')">View</button>
        <button onclick="downloadAsset('${img.url}')">Save</button>
        <button onclick="deleteAsset(${i})">Del</button>
      </div>
    </div>
  `
    )
    .reverse()
    .join("");
}

function downloadAsset(url) {
  const a = document.createElement("a");
  a.href = url;
  a.download = "markone_image.png";
  a.click();
}

function deleteAsset(index) {
  if (confirm("Delete this image?")) {
    generatedImages.splice(index, 1);
    localStorage.setItem("markone_assets", JSON.stringify(generatedImages));
    renderAssetGrid();
  }
}

window.downloadAsset = downloadAsset;
window.deleteAsset = deleteAsset;

// Update image generation to save to assets
const originalGenerateHandler = generateImage?.onclick;
generateImage?.addEventListener("click", async () => {
  const prompt = imagePrompt.value.trim();
  if (!prompt) return;

  imageResult.innerHTML = `
    <div style="text-align: center; padding: 1rem; color: var(--text-secondary);">
      <div class="dots" style="display: inline-flex; gap: 4px;">
        <span class="dot"></span>
        <span class="dot"></span>
        <span class="dot"></span>
      </div>
      <p style="margin-top: 0.5rem; font-size: 0.85rem;">Generating image...</p>
    </div>
  `;

  try {
    const res = await fetch("/generate-image", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        prompt: prompt,
        style: imageStyle?.value || null,
      }),
    });

    const data = await res.json();

    if (data.image) {
      // Save to assets
      saveImageToAssets(data.image, data.prompt_used || prompt);

      imageResult.innerHTML = `
        <img src="${data.image}" alt="Generated: ${prompt}" class="generated-image">
        <a href="${data.image}" download="markone_generated.png" class="download-button">
          ⬇️ Download
        </a>
      `;
    } else {
      imageResult.innerHTML = `<p style="color: #ff6b6b;">❌ ${
        data.error || "Failed to generate image"
      }</p>`;
    }
  } catch (e) {
    console.error(e);
    imageResult.innerHTML = `<p style="color: #ff6b6b;">❌ Error generating image</p>`;
  }
});

// === CLEAR CHAT BUTTON ===
document.getElementById("clearChat")?.addEventListener("click", () => {
  if (confirm("Clear all messages in this chat?")) {
    sessionStorage.removeItem("chatHistory");
    chatContainer.innerHTML = "";
    if (welcomeMessage) {
      welcomeMessage.style.display = "flex";
      chatContainer.appendChild(welcomeMessage);
    }
  }
});

// === DATE SEPARATORS ===
let lastMessageDate = null;

function addDateSeparatorIfNeeded() {
  const today = getCurrentDate();
  if (lastMessageDate !== today) {
    lastMessageDate = today;
    const separator = document.createElement("div");
    separator.className = "date-separator";
    separator.textContent = today;
    chatContainer.appendChild(separator);
  }
}

// Load settings on init
loadSettings();
loadAssets();

// === PERSONA SYSTEM ===
let currentPersona = "default";
const personas = {
  default: { name: "MARKONE AI", avatar: "🤖", prompt: "" },
  coder: {
    name: "Code Master",
    avatar: "💻",
    prompt:
      "You are Code Master, an expert programmer. Focus on clean code and best practices.",
  },
  creative: {
    name: "Creative Muse",
    avatar: "🎨",
    prompt:
      "You are Creative Muse, an artistic assistant. Think outside the box.",
  },
  teacher: {
    name: "Professor",
    avatar: "📚",
    prompt: "You are Professor, a patient educator. Break down complex topics.",
  },
  analyst: {
    name: "Data Sage",
    avatar: "📊",
    prompt:
      "You are Data Sage, an analytical expert. Focus on facts and logic.",
  },
  companion: {
    name: "Friendly Buddy",
    avatar: "😊",
    prompt: "You are Friendly Buddy, a supportive companion.",
  },
};

document.querySelectorAll(".persona-card").forEach((card) => {
  card.addEventListener("click", () => {
    const persona = card.dataset.persona;
    if (persona && personas[persona]) {
      currentPersona = persona;
      document
        .querySelectorAll(".persona-card")
        .forEach((c) => c.classList.remove("active"));
      card.classList.add("active");

      // Update avatar in chat if needed
      showToast(`Switched to ${personas[persona].name}`);
      closeModal("personaModal");
    }
  });
});

// === PROMPT TEMPLATES ===
const promptTemplates = {
  explain:
    "Explain {topic} in simple terms that a 5-year-old could understand.",
  pros_cons:
    "Analyze the pros and cons of {topic}. Present in a clear format with your recommendation.",
  step_by_step:
    "Create a detailed step-by-step guide for {topic}. Include tips and common mistakes to avoid.",
  compare:
    "Compare and contrast {topic}. Highlight key differences and similarities.",
  brainstorm:
    "Brainstorm 10 creative ideas for {topic}. Think outside the box!",
  summarize: "Summarize the key points of {topic} in bullet points.",
  code_review:
    "Review this code and suggest improvements for {topic}: readability, performance, and best practices.",
  debug:
    "Help me debug this issue: {topic}. Analyze potential causes and solutions.",
};

document.querySelectorAll(".prompt-card").forEach((card) => {
  card.addEventListener("click", () => {
    const template = card.dataset.template;
    if (template && promptTemplates[template]) {
      const topic = prompt("Enter your topic:");
      if (topic) {
        const filledPrompt = promptTemplates[template].replace(
          "{topic}",
          topic
        );
        if (userInput) {
          userInput.value = filledPrompt;
          userInput.focus();
          updateCharCount();
        }
        closeModal("promptModal");
      }
    }
  });
});

// Open prompt library
document
  .querySelector('[data-prompt="Help me write a creative story."]')
  ?.parentElement?.insertAdjacentHTML(
    "beforeend",
    '<button class="quick-action" id="openPromptLib">📋 Templates</button>'
  );

document.getElementById("openPromptLib")?.addEventListener("click", () => {
  toggleModal("promptModal");
});

// === EXPORT CHAT ===
function exportChat(format) {
  const messages = [];
  chatContainer.querySelectorAll(".message").forEach((msg) => {
    const sender = msg.classList.contains("user") ? "User" : "MARKONE AI";
    const text = msg.querySelector(".text")?.innerText || "";
    const time = msg.querySelector(".timestamp")?.innerText || "";
    messages.push({ sender, text, time });
  });

  if (messages.length === 0) {
    showToast("No messages to export!");
    return;
  }

  let content = "";
  let filename = `markone_chat_${Date.now()}`;
  let mimeType = "text/plain";

  switch (format) {
    case "txt":
      content = messages
        .map((m) => `[${m.time}] ${m.sender}: ${m.text}`)
        .join("\n\n");
      filename += ".txt";
      break;

    case "md":
      content = "# MARKONE AI Chat Export\n\n";
      content += `*Exported: ${new Date().toLocaleString()}*\n\n---\n\n`;
      messages.forEach((m) => {
        content += `### ${m.sender} (${m.time})\n${m.text}\n\n`;
      });
      filename += ".md";
      mimeType = "text/markdown";
      break;

    case "json":
      content = JSON.stringify(
        {
          exported: new Date().toISOString(),
          persona: currentPersona,
          messages: messages,
        },
        null,
        2
      );
      filename += ".json";
      mimeType = "application/json";
      break;

    case "html":
      content = `<!DOCTYPE html>
<html><head><title>MARKONE AI Chat</title>
<style>body{font-family:system-ui;max-width:800px;margin:0 auto;padding:20px;background:#1a1a2e;color:#fff}
.msg{padding:15px;margin:10px 0;border-radius:10px}
.user{background:#667eea;margin-left:20%}
.bot{background:#2d2d44;margin-right:20%}
.time{font-size:12px;opacity:0.7}</style></head><body>
<h1>🤖 MARKONE AI Chat Export</h1>
<p><em>Exported: ${new Date().toLocaleString()}</em></p>`;
      messages.forEach((m) => {
        const cls = m.sender === "User" ? "user" : "bot";
        content += `<div class="msg ${cls}"><strong>${m.sender}</strong><br>${m.text}<div class="time">${m.time}</div></div>`;
      });
      content += "</body></html>";
      filename += ".html";
      mimeType = "text/html";
      break;
  }

  // Download
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);

  closeModal("exportModal");
  showToast(`Chat exported as ${format.toUpperCase()}`);
}

window.exportChat = exportChat;

// Open export modal from download button
downloadBtn?.addEventListener("click", (e) => {
  e.preventDefault();
  toggleModal("exportModal");
});

// === CHAT STATISTICS ===
const sessionStartTime = Date.now();

function updateStats() {
  const messages = chatContainer.querySelectorAll(".message");
  const msgCount = messages.length;

  let wordCount = 0;
  messages.forEach((msg) => {
    const text = msg.querySelector(".text")?.innerText || "";
    wordCount += text.split(/\s+/).filter((w) => w).length;
  });

  const imageCount = generatedImages.length;
  const sessionMinutes = Math.floor((Date.now() - sessionStartTime) / 60000);

  document.getElementById("statMessages").textContent = msgCount;
  document.getElementById("statWords").textContent = wordCount;
  document.getElementById("statImages").textContent = imageCount;
  document.getElementById("statTime").textContent =
    sessionMinutes < 60
      ? `${sessionMinutes}m`
      : `${Math.floor(sessionMinutes / 60)}h ${sessionMinutes % 60}m`;
  document.getElementById("sessionStart").textContent = new Date(
    sessionStartTime
  ).toLocaleTimeString();
  document.getElementById("currentPersona").textContent =
    personas[currentPersona]?.name || "MARKONE AI";
  document.getElementById("statsModel").textContent =
    modelSelect?.options[modelSelect.selectedIndex]?.text || "-";
}

// Add stats button to footer
const statsBtn = document.createElement("button");
statsBtn.id = "openStats";
statsBtn.className = "footer-btn";
statsBtn.title = "Chat statistics";
statsBtn.innerHTML = '<i class="ri-bar-chart-line"></i>';
statsBtn.onclick = () => {
  updateStats();
  toggleModal("statsModal");
};
document
  .querySelector(".sidebar-footer")
  ?.insertBefore(statsBtn, document.getElementById("openSettings"));

// === MESSAGE STARRING ===
function addStarButton(msgEl) {
  const starBtn = document.createElement("button");
  starBtn.className = "star-btn";
  starBtn.innerHTML = "☆";
  starBtn.title = "Star message";
  starBtn.onclick = (e) => {
    e.stopPropagation();
    msgEl.classList.toggle("starred");
    starBtn.innerHTML = msgEl.classList.contains("starred") ? "★" : "☆";
    starBtn.classList.toggle("starred");
  };
  msgEl.querySelector(".text")?.appendChild(starBtn);
}

// === AUTO-SAVE ===
let autoSaveEnabled = true;
let autoSaveTimeout = null;

function triggerAutoSave() {
  if (!autoSaveEnabled) return;

  clearTimeout(autoSaveTimeout);
  autoSaveTimeout = setTimeout(() => {
    const history = JSON.parse(sessionStorage.getItem("chatHistory") || "[]");
    if (history.length > 0) {
      localStorage.setItem(
        "markone_autosave",
        JSON.stringify({
          timestamp: Date.now(),
          conversationId,
          history,
        })
      );
    }
  }, 3000);
}

document.getElementById("autoSaveToggle")?.addEventListener("change", (e) => {
  autoSaveEnabled = e.target.checked;
  saveSettings();
});

// === TOAST NOTIFICATIONS ===
function showToast(message) {
  const existing = document.querySelector(".toast");
  if (existing) existing.remove();

  const toast = document.createElement("div");
  toast.className = "toast";
  toast.textContent = message;
  document.body.appendChild(toast);

  setTimeout(() => toast.remove(), 3000);
}

window.showToast = showToast;

// === SOUND EFFECTS ===
let soundEnabled = true;

function playSound(type) {
  if (!soundEnabled) return;

  // Using Web Audio API for simple beeps
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.connect(gain);
    gain.connect(ctx.destination);

    if (type === "send") {
      osc.frequency.value = 800;
      gain.gain.value = 0.1;
    } else if (type === "receive") {
      osc.frequency.value = 600;
      gain.gain.value = 0.1;
    }

    osc.start();
    osc.stop(ctx.currentTime + 0.1);
  } catch (e) {
    // Audio not supported
  }
}

// Add persona button to header
const personaBtn = document.createElement("button");
personaBtn.className = "header-btn";
personaBtn.id = "openPersona";
personaBtn.title = "Change persona";
personaBtn.innerHTML = '<i class="ri-user-star-line"></i>';
personaBtn.onclick = () => toggleModal("personaModal");
document.querySelector(".header-actions")?.prepend(personaBtn);

// Cleanup on page unload
window.addEventListener("beforeunload", () => {
  speechSynthesis.cancel();
});

// Service worker for offline support (optional)
if ("serviceWorker" in navigator) {
  // Can be implemented for PWA support
}

// === COLOR THEMES ===
let currentColorTheme =
  localStorage.getItem("markone_color_theme") || "default";

function applyColorTheme(theme) {
  // Remove all theme classes
  document.body.classList.remove(
    "theme-ocean",
    "theme-forest",
    "theme-sunset",
    "theme-purple",
    "theme-midnight"
  );

  if (theme !== "default") {
    document.body.classList.add(`theme-${theme}`);
  }

  currentColorTheme = theme;
  localStorage.setItem("markone_color_theme", theme);

  // Update active state
  document.querySelectorAll(".theme-card").forEach((card) => {
    card.classList.toggle("active", card.dataset.theme === theme);
  });
}

// Apply saved theme on load
applyColorTheme(currentColorTheme);

// Theme card click handlers
document.querySelectorAll(".theme-card").forEach((card) => {
  card.addEventListener("click", () => {
    const theme = card.dataset.theme;
    applyColorTheme(theme);
    showToast(`Theme: ${card.querySelector("span").textContent}`);
    closeModal("themeModal");
  });
});

// Add theme button to footer
const themeBtn = document.createElement("button");
themeBtn.className = "footer-btn";
themeBtn.title = "Color themes";
themeBtn.innerHTML = '<i class="ri-palette-line"></i>';
themeBtn.onclick = () => toggleModal("themeModal");
document.querySelector(".sidebar-footer")?.insertBefore(themeBtn, themeToggle);

// === MESSAGE PINNING ===
let pinnedMessages = JSON.parse(localStorage.getItem("markone_pinned") || "[]");

function pinMessage(msgEl) {
  const text = msgEl.querySelector(".text")?.innerText || "";
  const time = msgEl.querySelector(".timestamp")?.innerText || "";
  const sender = msgEl.classList.contains("user") ? "user" : "bot";

  const pinData = {
    id: Date.now(),
    text: text.substring(0, 200),
    time,
    sender,
  };

  pinnedMessages.push(pinData);
  localStorage.setItem("markone_pinned", JSON.stringify(pinnedMessages));
  msgEl.classList.add("pinned");
  showToast("📌 Message pinned!");
  renderPinnedMessages();
}

function unpinMessage(id) {
  pinnedMessages = pinnedMessages.filter((m) => m.id !== id);
  localStorage.setItem("markone_pinned", JSON.stringify(pinnedMessages));
  renderPinnedMessages();
  showToast("Message unpinned");
}

function renderPinnedMessages() {
  const list = document.getElementById("pinnedList");
  if (!list) return;

  if (pinnedMessages.length === 0) {
    list.innerHTML =
      '<p class="empty-state">No pinned messages yet. Pin messages by clicking the 📌 icon.</p>';
    return;
  }

  list.innerHTML = pinnedMessages
    .map(
      (m) => `
    <div class="pinned-item">
      <div class="avatar">${m.sender === "user" ? "🧑" : "🤖"}</div>
      <div class="content">
        <div class="text">${m.text}</div>
        <div class="time">${m.time}</div>
      </div>
      <button class="unpin-btn" onclick="unpinMessage(${
        m.id
      })" title="Unpin">📌</button>
    </div>
  `
    )
    .join("");
}

window.unpinMessage = unpinMessage;
renderPinnedMessages();

// Add pinned button to header
const pinnedBtn = document.createElement("button");
pinnedBtn.className = "header-btn";
pinnedBtn.title = "Pinned messages";
pinnedBtn.innerHTML = '<i class="ri-pushpin-line"></i>';
pinnedBtn.onclick = () => toggleModal("pinnedModal");
document.querySelector(".header-actions")?.appendChild(pinnedBtn);

// === MESSAGE REACTIONS ===
const reactionsPicker = document.getElementById("reactionsPicker");
let currentReactionTarget = null;

function showReactionsPicker(msgEl, event) {
  currentReactionTarget = msgEl;
  reactionsPicker.style.left = `${event.clientX}px`;
  reactionsPicker.style.top = `${event.clientY - 50}px`;
  reactionsPicker.classList.remove("hidden");
}

function hideReactionsPicker() {
  reactionsPicker?.classList.add("hidden");
  currentReactionTarget = null;
}

document.querySelectorAll(".reaction").forEach((btn) => {
  btn.addEventListener("click", () => {
    if (currentReactionTarget) {
      addReactionToMessage(currentReactionTarget, btn.dataset.reaction);
    }
    hideReactionsPicker();
  });
});

function addReactionToMessage(msgEl, reaction) {
  let reactionsContainer = msgEl.querySelector(".message-reactions");
  if (!reactionsContainer) {
    reactionsContainer = document.createElement("div");
    reactionsContainer.className = "message-reactions";
    msgEl.querySelector(".text")?.appendChild(reactionsContainer);
  }

  // Check if reaction exists
  const existing = reactionsContainer.querySelector(
    `[data-emoji="${reaction}"]`
  );
  if (existing) {
    const count =
      parseInt(existing.querySelector(".count")?.textContent || "1") + 1;
    existing.querySelector(".count").textContent = count;
  } else {
    const badge = document.createElement("span");
    badge.className = "reaction-badge";
    badge.dataset.emoji = reaction;
    badge.innerHTML = `${reaction}<span class="count">1</span>`;
    badge.onclick = () => badge.remove();
    reactionsContainer.appendChild(badge);
  }
}

document.addEventListener("click", (e) => {
  if (!reactionsPicker?.contains(e.target)) {
    hideReactionsPicker();
  }
});

// === QUICK REPLIES ===
const quickReplies = [
  "Tell me more",
  "That's helpful!",
  "Can you explain?",
  "Give me an example",
  "Yes, continue",
];

function showQuickReplies() {
  const panel = document.getElementById("quickReplies");
  const list = document.getElementById("quickRepliesList");
  if (!panel || !list) return;

  list.innerHTML = quickReplies
    .map(
      (reply) =>
        `<button class="quick-reply-btn" onclick="useQuickReply('${reply}')">${reply}</button>`
    )
    .join("");

  panel.classList.remove("hidden");
}

function hideQuickReplies() {
  document.getElementById("quickReplies")?.classList.add("hidden");
}

function useQuickReply(text) {
  if (userInput) {
    userInput.value = text;
    userInput.focus();
    updateCharCount();
  }
  hideQuickReplies();
}

window.hideQuickReplies = hideQuickReplies;
window.useQuickReply = useQuickReply;

// === FOCUS MODE ===
let focusModeEnabled = false;

function toggleFocusMode() {
  focusModeEnabled = !focusModeEnabled;
  document.body.classList.toggle("focus-mode", focusModeEnabled);

  // Add/remove indicator
  let indicator = document.querySelector(".focus-mode-indicator");
  if (focusModeEnabled) {
    if (!indicator) {
      indicator = document.createElement("div");
      indicator.className = "focus-mode-indicator";
      indicator.textContent = "🧘 Focus Mode";
      indicator.onclick = toggleFocusMode;
      document.body.appendChild(indicator);
    }
    showToast("Focus mode ON - Press Esc to exit");
  } else {
    indicator?.remove();
    showToast("Focus mode OFF");
  }
}

// Ctrl+F for focus mode
document.addEventListener("keydown", (e) => {
  if (e.ctrlKey && e.key === "f" && !e.shiftKey) {
    e.preventDefault();
    toggleFocusMode();
  }
});

// Add focus button to settings
const focusBtn = document.createElement("button");
focusBtn.className = "header-btn";
focusBtn.title = "Focus mode (Ctrl+F)";
focusBtn.innerHTML = '<i class="ri-focus-3-line"></i>';
focusBtn.onclick = toggleFocusMode;
document.querySelector(".header-actions")?.appendChild(focusBtn);

// === NEW FEATURES V4.0 ===

// === STREAMING RESPONSES ===
let streamingEnabled = localStorage.getItem("streamingEnabled") !== "false";

async function sendMessageStreaming(text) {
  return new Promise((resolve, reject) => {
    const msgEl = document.createElement("div");
    msgEl.className = "message bot";

    const avatar = document.createElement("div");
    avatar.className = "avatar";
    avatar.textContent = personas[currentPersona]?.avatar || "🤖";

    const msgText = document.createElement("div");
    msgText.className = "text";
    msgText.innerHTML = '<span class="streaming-cursor">▋</span>';

    const timeEl = document.createElement("div");
    timeEl.className = "timestamp";
    timeEl.textContent = getCurrentTime();

    msgEl.appendChild(avatar);
    msgEl.appendChild(msgText);
    msgEl.appendChild(timeEl);
    chatContainer.appendChild(msgEl);
    scrollToBottom();

    let fullText = "";

    fetch("/chat/stream", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        prompt: text,
        tone: toneSelect?.value || "friendly",
        model: modelSelect?.value || "openai/gpt-oss-20b:free",
        conversation_id: conversationId,
      }),
    })
      .then((response) => {
        const reader = response.body.getReader();
        const decoder = new TextDecoder();

        function read() {
          reader.read().then(({ done, value }) => {
            if (done) {
              msgText.innerHTML = formatText(fullText);
              addMessageActions(msgText);
              saveMessageToStorage("bot", fullText);
              if (voiceEnabled) speakText(fullText);
              resolve({ response: fullText });
              return;
            }

            const chunk = decoder.decode(value).split("\n");
            chunk.forEach((line) => {
              if (line.startsWith("data: ")) {
                try {
                  const data = JSON.parse(line.slice(6));
                  if (data.content) {
                    fullText += data.content;
                    msgText.innerHTML =
                      formatText(fullText) +
                      '<span class="streaming-cursor">▋</span>';
                    scrollToBottom();
                  }
                  if (data.done) {
                    msgText.innerHTML = formatText(fullText);
                    addMessageActions(msgText);
                    saveMessageToStorage("bot", fullText);
                    if (voiceEnabled) speakText(fullText);
                    resolve({ response: fullText });
                    return;
                  }
                  if (data.error) {
                    msgText.innerHTML = `⚠️ ${data.error}`;
                    reject(new Error(data.error));
                    return;
                  }
                } catch (e) {
                  // Skip invalid JSON
                }
              }
            });
            read();
          });
        }
        read();
      })
      .catch(reject);
  });
}

// === MESSAGE EDITING ===
function enableMessageEdit(msgEl) {
  const textEl = msgEl.querySelector(".text");
  const originalText = textEl.innerText.replace(/📋|🔁|☆|★/g, "").trim();

  textEl.innerHTML = `
    <div class="edit-mode">
      <textarea class="edit-textarea">${escapeHTML(originalText)}</textarea>
      <div class="edit-actions">
        <button class="edit-save" onclick="saveMessageEdit(this)">✓ Save & Resend</button>
        <button class="edit-cancel" onclick="cancelMessageEdit(this, '${encodeURIComponent(
          originalText
        )}')">✖ Cancel</button>
      </div>
    </div>
  `;
  textEl.querySelector(".edit-textarea").focus();
}

async function saveMessageEdit(btn) {
  const editMode = btn.closest(".edit-mode");
  const newText = editMode.querySelector(".edit-textarea").value.trim();
  const msgEl = btn.closest(".message");

  if (!newText) return;

  // Remove all messages after this one
  let sibling = msgEl.nextElementSibling;
  while (sibling) {
    const next = sibling.nextElementSibling;
    sibling.remove();
    sibling = next;
  }

  // Update this message
  msgEl.querySelector(".text").innerHTML = formatText(newText);
  lastUserInput = newText;

  // Get new response
  showTypingIndicator();
  try {
    const response = streamingEnabled
      ? await sendMessageStreaming(newText)
      : await sendMessage(newText);
    hideTypingIndicator();
    if (!streamingEnabled) {
      appendMessage(response.response || "(No response)", "bot", true);
    }
  } catch (err) {
    hideTypingIndicator();
    appendMessage("⚠️ Error regenerating response.", "bot");
  }
}

function cancelMessageEdit(btn, encodedOriginal) {
  const original = decodeURIComponent(encodedOriginal);
  const msgEl = btn.closest(".message");
  msgEl.querySelector(".text").innerHTML = formatText(original);
}

window.saveMessageEdit = saveMessageEdit;
window.cancelMessageEdit = cancelMessageEdit;
window.enableMessageEdit = enableMessageEdit;

// === CODE EXECUTION PREVIEW ===
function executeJavaScript(btn) {
  const codeBlock = btn.closest("pre");
  const code = codeBlock.querySelector("code").textContent;

  let outputEl = codeBlock.querySelector(".code-output");
  if (!outputEl) {
    outputEl = document.createElement("div");
    outputEl.className = "code-output";
    codeBlock.appendChild(outputEl);
  }

  try {
    // Create sandboxed execution
    const logs = [];
    const mockConsole = {
      log: (...args) => logs.push(args.map((a) => String(a)).join(" ")),
      error: (...args) =>
        logs.push("❌ " + args.map((a) => String(a)).join(" ")),
      warn: (...args) =>
        logs.push("⚠️ " + args.map((a) => String(a)).join(" ")),
    };

    const result = new Function("console", code)(mockConsole);
    const output =
      logs.join("\n") ||
      (result !== undefined ? String(result) : "✅ Executed successfully");
    outputEl.innerHTML = `<div class="output-header">Output:</div><pre>${escapeHTML(
      output
    )}</pre>`;
    outputEl.classList.add("visible");
  } catch (error) {
    outputEl.innerHTML = `<div class="output-header error">Error:</div><pre>${escapeHTML(
      error.message
    )}</pre>`;
    outputEl.classList.add("visible", "error");
  }
}

window.executeJavaScript = executeJavaScript;

// Enhanced code block formatting with run button
const originalFormatCodeBlocks = formatCodeBlocks;
function formatCodeBlocksEnhanced(text) {
  const parts = text.split(/(```[\s\S]*?```)/g);
  return parts
    .map((part) => {
      if (part.startsWith("```")) {
        const match = part.match(/```(\w+)?\n?([\s\S]*?)```/);
        const lang = match?.[1] || "";
        const code = match?.[2] || part.slice(3, -3);
        const isJS = ["javascript", "js"].includes(lang.toLowerCase());

        return `<pre>
          <div class="code-actions">
            <button class="copy-btn" onclick="copyCode(this)">📋</button>
            ${
              isJS
                ? '<button class="run-btn" onclick="executeJavaScript(this)">▶ Run</button>'
                : ""
            }
          </div>
          <code class="language-${lang}">${escapeHTML(code.trim())}</code>
        </pre>`;
      }
      return formatText(part);
    })
    .join("");
}

// === TRANSLATION ===
let translateTarget = null;

function openTranslateModal(text) {
  translateTarget = text;
  document.getElementById("translateOriginal").textContent = text.substring(
    0,
    500
  );
  document.getElementById("translateResult").classList.add("hidden");
  toggleModal("translateModal");
}

document.getElementById("translateBtn")?.addEventListener("click", async () => {
  if (!translateTarget) return;

  const resultEl = document.getElementById("translateResult");
  const targetLang = document.getElementById("targetLanguage").value;

  resultEl.innerHTML = '<div class="loading">Translating...</div>';
  resultEl.classList.remove("hidden");

  try {
    const res = await fetch("/api/translate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        text: translateTarget,
        target_language: targetLang,
      }),
    });
    const data = await res.json();

    if (data.translation) {
      resultEl.innerHTML = `
        <div class="translation-header">${targetLang} Translation:</div>
        <div class="translation-text">${escapeHTML(data.translation)}</div>
        <button class="copy-translation" onclick="copyToClipboard('${encodeURIComponent(
          data.translation
        )}')">📋 Copy</button>
      `;
    } else {
      resultEl.innerHTML = `<div class="error">Translation failed: ${data.error}</div>`;
    }
  } catch (e) {
    resultEl.innerHTML = `<div class="error">Translation error</div>`;
  }
});

function copyToClipboard(encodedText) {
  navigator.clipboard.writeText(decodeURIComponent(encodedText));
  showToast("Copied to clipboard!");
}
window.copyToClipboard = copyToClipboard;
window.openTranslateModal = openTranslateModal;

// === COMMAND PALETTE ===
const commands = [
  {
    name: "New Chat",
    icon: "ri-add-line",
    action: () => newChatBtn?.click(),
    keys: "Ctrl+N",
  },
  {
    name: "Search Messages",
    icon: "ri-search-line",
    action: () => searchInput?.focus(),
    keys: "Ctrl+K",
  },
  {
    name: "Toggle Theme",
    icon: "ri-moon-line",
    action: () => themeToggle?.click(),
    keys: "Ctrl+D",
  },
  {
    name: "Save Session",
    icon: "ri-save-line",
    action: () => saveBtn?.click(),
    keys: "Ctrl+S",
  },
  {
    name: "Clear Chat",
    icon: "ri-delete-bin-line",
    action: () => document.getElementById("clearChat")?.click(),
  },
  {
    name: "Open Settings",
    icon: "ri-settings-4-line",
    action: () => toggleModal("settingsModal"),
  },
  {
    name: "Change Persona",
    icon: "ri-user-star-line",
    action: () => toggleModal("personaModal"),
  },
  {
    name: "View Statistics",
    icon: "ri-bar-chart-line",
    action: () => {
      updateStats();
      toggleModal("statsModal");
    },
  },
  {
    name: "Prompt Templates",
    icon: "ri-file-list-3-line",
    action: () => toggleModal("promptModal"),
  },
  {
    name: "Color Themes",
    icon: "ri-palette-line",
    action: () => toggleModal("themeModal"),
  },
  {
    name: "Export Chat",
    icon: "ri-download-line",
    action: () => toggleModal("exportModal"),
  },
  {
    name: "Keyboard Shortcuts",
    icon: "ri-keyboard-line",
    action: () => toggleModal("shortcutsModal"),
    keys: "Ctrl+/",
  },
  {
    name: "Focus Mode",
    icon: "ri-focus-3-line",
    action: toggleFocusMode,
    keys: "Ctrl+F",
  },
  {
    name: "Toggle Streaming",
    icon: "ri-flashlight-line",
    action: () => {
      streamingEnabled = !streamingEnabled;
      localStorage.setItem("streamingEnabled", streamingEnabled);
      showToast(`Streaming ${streamingEnabled ? "enabled" : "disabled"}`);
    },
  },
  {
    name: "Open Scratchpad",
    icon: "ri-sticky-note-line",
    action: () => toggleScratchpad(),
  },
  {
    name: "Schedule Message",
    icon: "ri-calendar-schedule-line",
    action: () => toggleModal("scheduledModal"),
  },
  {
    name: "Manage Folders",
    icon: "ri-folder-line",
    action: () => toggleModal("foldersModal"),
  },
  {
    name: "Conversation Templates",
    icon: "ri-file-copy-line",
    action: () => loadTemplates(),
  },
  {
    name: "Toggle Voice",
    icon: "ri-volume-up-line",
    action: () => voiceToggle?.click(),
  },
  {
    name: "Generate Image",
    icon: "ri-image-add-line",
    action: () => imagePrompt?.focus(),
  },
];

let selectedCommandIndex = 0;

function renderCommands(filter = "") {
  const list = document.getElementById("commandList");
  if (!list) return;

  const filtered = commands.filter((c) =>
    c.name.toLowerCase().includes(filter.toLowerCase())
  );

  list.innerHTML = filtered
    .map(
      (cmd, i) => `
    <div class="command-item ${
      i === selectedCommandIndex ? "selected" : ""
    }" data-index="${i}">
      <i class="${cmd.icon}"></i>
      <span>${cmd.name}</span>
      ${cmd.keys ? `<kbd>${cmd.keys}</kbd>` : ""}
    </div>
  `
    )
    .join("");

  list.querySelectorAll(".command-item").forEach((item, i) => {
    item.addEventListener("click", () => executeCommand(filtered[i]));
  });

  return filtered;
}

function executeCommand(cmd) {
  closeModal("commandPalette");
  cmd.action();
}

document.getElementById("commandSearch")?.addEventListener("input", (e) => {
  selectedCommandIndex = 0;
  renderCommands(e.target.value);
});

document.getElementById("commandSearch")?.addEventListener("keydown", (e) => {
  const list = document.getElementById("commandList");
  const items = list?.querySelectorAll(".command-item") || [];

  if (e.key === "ArrowDown") {
    e.preventDefault();
    selectedCommandIndex = Math.min(selectedCommandIndex + 1, items.length - 1);
    renderCommands(e.target.value);
  } else if (e.key === "ArrowUp") {
    e.preventDefault();
    selectedCommandIndex = Math.max(selectedCommandIndex - 1, 0);
    renderCommands(e.target.value);
  } else if (e.key === "Enter") {
    e.preventDefault();
    const filter = e.target.value.toLowerCase();
    const filtered = commands.filter((c) =>
      c.name.toLowerCase().includes(filter)
    );
    if (filtered[selectedCommandIndex]) {
      executeCommand(filtered[selectedCommandIndex]);
    }
  }
});

// Ctrl+P for command palette
document.addEventListener("keydown", (e) => {
  if (e.ctrlKey && e.key === "p") {
    e.preventDefault();
    selectedCommandIndex = 0;
    document.getElementById("commandSearch").value = "";
    renderCommands();
    toggleModal("commandPalette");
    setTimeout(() => document.getElementById("commandSearch")?.focus(), 100);
  }
});

// === SCRATCHPAD ===
function toggleScratchpad() {
  const panel = document.getElementById("scratchpadPanel");
  panel?.classList.toggle("hidden");
}

function clearScratchpad() {
  if (confirm("Clear all notes?")) {
    document.getElementById("scratchpadContent").value = "";
    localStorage.removeItem("markone_scratchpad");
  }
}

document.getElementById("scratchpadContent")?.addEventListener("input", (e) => {
  localStorage.setItem("markone_scratchpad", e.target.value);
});

// Load saved scratchpad
const savedScratchpad = localStorage.getItem("markone_scratchpad");
if (savedScratchpad && document.getElementById("scratchpadContent")) {
  document.getElementById("scratchpadContent").value = savedScratchpad;
}

window.toggleScratchpad = toggleScratchpad;
window.clearScratchpad = clearScratchpad;

// Add scratchpad button to header
const scratchpadBtn = document.createElement("button");
scratchpadBtn.className = "header-btn";
scratchpadBtn.title = "Open Scratchpad";
scratchpadBtn.innerHTML = '<i class="ri-sticky-note-line"></i>';
scratchpadBtn.onclick = toggleScratchpad;
document.querySelector(".header-actions")?.appendChild(scratchpadBtn);

// === SCHEDULED MESSAGES ===
let scheduledMessages = JSON.parse(
  localStorage.getItem("markone_scheduled") || "[]"
);

function scheduleMessage() {
  const text = userInput?.value?.trim();
  const time = document.getElementById("scheduleTime")?.value;

  if (!text || !time) {
    showToast("Please enter a message and select a time");
    return;
  }

  const scheduledTime = new Date(time).getTime();
  if (scheduledTime <= Date.now()) {
    showToast("Please select a future time");
    return;
  }

  scheduledMessages.push({
    id: Date.now(),
    text,
    scheduledTime,
    created: Date.now(),
  });

  localStorage.setItem("markone_scheduled", JSON.stringify(scheduledMessages));
  userInput.value = "";
  updateCharCount();
  renderScheduledMessages();
  showToast("Message scheduled!");
  closeModal("scheduledModal");
}

function renderScheduledMessages() {
  const list = document.getElementById("scheduledList");
  if (!list) return;

  if (scheduledMessages.length === 0) {
    list.innerHTML = '<p class="empty-state">No scheduled messages</p>';
    return;
  }

  list.innerHTML = scheduledMessages
    .sort((a, b) => a.scheduledTime - b.scheduledTime)
    .map(
      (msg) => `
    <div class="scheduled-item">
      <div class="scheduled-content">${escapeHTML(
        msg.text.substring(0, 50)
      )}...</div>
      <div class="scheduled-time">${new Date(
        msg.scheduledTime
      ).toLocaleString()}</div>
      <button onclick="cancelScheduledMessage(${
        msg.id
      })" class="cancel-btn">✖</button>
    </div>
  `
    )
    .join("");
}

function cancelScheduledMessage(id) {
  scheduledMessages = scheduledMessages.filter((m) => m.id !== id);
  localStorage.setItem("markone_scheduled", JSON.stringify(scheduledMessages));
  renderScheduledMessages();
  showToast("Scheduled message cancelled");
}

// Check for scheduled messages every 10 seconds
setInterval(() => {
  const now = Date.now();
  const ready = scheduledMessages.filter((m) => m.scheduledTime <= now);

  ready.forEach(async (msg) => {
    appendMessage(msg.text, "user");
    lastUserInput = msg.text;

    showTypingIndicator();
    try {
      const response = streamingEnabled
        ? await sendMessageStreaming(msg.text)
        : await sendMessage(msg.text);
      hideTypingIndicator();
      if (!streamingEnabled) {
        appendMessage(response.response || "(No response)", "bot", true);
      }
    } catch (err) {
      hideTypingIndicator();
      appendMessage("⚠️ Error getting response.", "bot");
    }

    // Remove from scheduled
    scheduledMessages = scheduledMessages.filter((m) => m.id !== msg.id);
    localStorage.setItem(
      "markone_scheduled",
      JSON.stringify(scheduledMessages)
    );
  });
}, 10000);

document
  .getElementById("scheduleBtn")
  ?.addEventListener("click", scheduleMessage);
window.cancelScheduledMessage = cancelScheduledMessage;
renderScheduledMessages();

// === CONVERSATION FOLDERS ===
let folders = JSON.parse(localStorage.getItem("markone_folders") || "[]");

function createFolder() {
  const name = document.getElementById("newFolderName")?.value?.trim();
  if (!name) return;

  folders.push({
    id: Date.now(),
    name,
    conversations: [],
    created: Date.now(),
  });

  localStorage.setItem("markone_folders", JSON.stringify(folders));
  document.getElementById("newFolderName").value = "";
  renderFolders();
  showToast(`Folder "${name}" created`);
}

function renderFolders() {
  const list = document.getElementById("folderList");
  if (!list) return;

  if (folders.length === 0) {
    list.innerHTML = '<p class="empty-state">No folders yet</p>';
    return;
  }

  list.innerHTML = folders
    .map(
      (folder) => `
    <div class="folder-item" data-id="${folder.id}">
      <div class="folder-header">
        <i class="ri-folder-line"></i>
        <span>${escapeHTML(folder.name)}</span>
        <span class="folder-count">${folder.conversations.length}</span>
        <button onclick="deleteFolder(${
          folder.id
        })" class="delete-folder-btn">✖</button>
      </div>
    </div>
  `
    )
    .join("");
}

function deleteFolder(id) {
  if (confirm("Delete this folder?")) {
    folders = folders.filter((f) => f.id !== id);
    localStorage.setItem("markone_folders", JSON.stringify(folders));
    renderFolders();
  }
}

window.createFolder = createFolder;
window.deleteFolder = deleteFolder;
renderFolders();

// === CONVERSATION TEMPLATES ===
async function loadTemplates() {
  try {
    const res = await fetch("/api/conversation-templates");
    const templates = await res.json();

    const grid = document.getElementById("templatesGrid");
    if (!grid) return;

    grid.innerHTML = Object.entries(templates)
      .map(
        ([key, template]) => `
      <div class="template-card" data-template="${key}">
        <div class="template-icon">${template.name.split(" ")[0]}</div>
        <h4>${template.name.slice(2)}</h4>
        <p>${template.description}</p>
        <div class="template-prompts">
          ${template.suggested_prompts
            .map((p) => `<span class="prompt-chip">${p}</span>`)
            .join("")}
        </div>
      </div>
    `
      )
      .join("");

    grid.querySelectorAll(".template-card").forEach((card) => {
      card.addEventListener("click", () => {
        const key = card.dataset.template;
        const template = templates[key];
        if (template && template.suggested_prompts[0]) {
          userInput.value = template.suggested_prompts[0];
          userInput.focus();
          updateCharCount();
        }
        closeModal("templatesModal");
        showToast(`Template: ${template.name}`);
      });
    });

    toggleModal("templatesModal");
  } catch (e) {
    console.error("Failed to load templates:", e);
  }
}

// === LINK PREVIEWS ===
async function fetchLinkPreview(url) {
  try {
    const res = await fetch("/api/link-preview", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url }),
    });
    return await res.json();
  } catch (e) {
    return null;
  }
}

function detectAndRenderLinks(text, container) {
  const urlRegex = /(https?:\/\/[^\s]+)/g;
  const urls = text.match(urlRegex);

  if (urls) {
    urls.forEach(async (url) => {
      const preview = await fetchLinkPreview(url);
      if (preview && !preview.error) {
        const previewEl = document.createElement("div");
        previewEl.className = "link-preview";
        previewEl.innerHTML = `
          <a href="${preview.url}" target="_blank" class="link-preview-content">
            ${
              preview.image
                ? `<img src="${preview.image}" alt="" class="link-preview-image">`
                : ""
            }
            <div class="link-preview-info">
              <div class="link-preview-title">${escapeHTML(preview.title)}</div>
              <div class="link-preview-desc">${escapeHTML(
                preview.description
              )}</div>
              <div class="link-preview-domain">${preview.domain}</div>
            </div>
          </a>
        `;
        container.appendChild(previewEl);
      }
    });
  }
}

// === ENHANCED MESSAGE ACTIONS ===
function addEnhancedMessageActions(msgEl, isUser = false) {
  const textEl = msgEl.querySelector(".text");
  const actionsDiv = document.createElement("div");
  actionsDiv.className = "message-actions enhanced";

  const text = textEl?.innerText || "";

  actionsDiv.innerHTML = `
    <button class="action-btn" onclick="copyMessageText(this)" title="Copy">📋</button>
    ${
      isUser
        ? `<button class="action-btn" onclick="enableMessageEdit(this.closest('.message'))" title="Edit">✏️</button>`
        : ""
    }
    ${
      !isUser
        ? `<button class="action-btn" onclick="regenerateLastResponse()" title="Regenerate">🔁</button>`
        : ""
    }
    <button class="action-btn" onclick="openTranslateModal('${encodeURIComponent(
      text.substring(0, 500)
    )}')" title="Translate">🌐</button>
    <button class="action-btn" onclick="addToScratchpad('${encodeURIComponent(
      text.substring(0, 500)
    )}')" title="Save to Notes">📝</button>
    <button class="action-btn" onclick="pinMessage(this.closest('.message'))" title="Pin">📌</button>
  `;

  textEl?.appendChild(actionsDiv);
}

function addToScratchpad(encodedText) {
  const text = decodeURIComponent(encodedText);
  const current = document.getElementById("scratchpadContent")?.value || "";
  const newContent = current + (current ? "\n\n---\n\n" : "") + text;
  if (document.getElementById("scratchpadContent")) {
    document.getElementById("scratchpadContent").value = newContent;
    localStorage.setItem("markone_scratchpad", newContent);
  }
  showToast("Added to Scratchpad!");
}

window.addToScratchpad = addToScratchpad;

// === ENHANCED TYPING INDICATOR ===
let responseStartTime = null;
let avgResponseTime = parseInt(
  localStorage.getItem("avgResponseTime") || "3000"
);

function showEnhancedTypingIndicator() {
  isTyping = true;
  responseStartTime = Date.now();

  const typingEl = document.createElement("div");
  typingEl.className = "message bot typing enhanced";
  typingEl.id = "typingIndicator";
  typingEl.innerHTML = `
    <div class="avatar">${personas[currentPersona]?.avatar || "🤖"}</div>
    <div class="text">
      <div class="typing-content">
        <span class="typing-text">Thinking</span>
        <span class="dots">
          <span class="dot"></span>
          <span class="dot"></span>
          <span class="dot"></span>
        </span>
      </div>
      <div class="typing-progress">
        <div class="progress-bar"></div>
      </div>
      <div class="typing-eta">Est. ${Math.ceil(avgResponseTime / 1000)}s</div>
    </div>
  `;
  chatContainer.appendChild(typingEl);
  scrollToBottom();

  // Animate progress bar
  const progressBar = typingEl.querySelector(".progress-bar");
  if (progressBar) {
    progressBar.style.transition = `width ${avgResponseTime}ms linear`;
    setTimeout(() => (progressBar.style.width = "100%"), 50);
  }
}

function hideEnhancedTypingIndicator() {
  isTyping = false;
  const typingEl = document.getElementById("typingIndicator");

  if (responseStartTime) {
    const elapsed = Date.now() - responseStartTime;
    avgResponseTime = Math.round((avgResponseTime + elapsed) / 2);
    localStorage.setItem("avgResponseTime", avgResponseTime.toString());
  }

  if (typingEl) typingEl.remove();
}

// Override original typing indicator functions
const originalShowTyping = showTypingIndicator;
const originalHideTyping = hideTypingIndicator;

showTypingIndicator = showEnhancedTypingIndicator;
hideTypingIndicator = hideEnhancedTypingIndicator;

// === CONVERSATION BRANCHING ===
function branchConversation(msgEl) {
  const messages = [];
  let current = chatContainer.firstElementChild;

  while (current && current !== msgEl.nextElementSibling) {
    if (current.classList.contains("message")) {
      const isUser = current.classList.contains("user");
      const text = current.querySelector(".text")?.innerText || "";
      messages.push({ sender: isUser ? "user" : "bot", text });
    }
    current = current.nextElementSibling;
  }

  // Create new branch
  const branchId = `branch_${Date.now()}`;
  localStorage.setItem(`chat_${branchId}`, JSON.stringify(messages));

  showToast(`Branch created: ${branchId}`);
  updateLoadDropdown();
}

window.branchConversation = branchConversation;

// === UPDATE FORM SUBMISSION TO USE STREAMING ===
const originalSubmitHandler = chatForm?.onsubmit;

chatForm?.removeEventListener("submit", () => {});

chatForm?.addEventListener("submit", async (e) => {
  e.preventDefault();

  const input = userInput.value.trim();
  if (!input || isTyping) return;

  lastUserInput = input;
  appendMessage(input, "user");
  userInput.value = "";
  userInput.style.height = "auto";

  showTypingIndicator();

  try {
    if (streamingEnabled) {
      hideTypingIndicator();
      await sendMessageStreaming(input);
    } else {
      const response = await sendMessage(input);
      hideTypingIndicator();
      appendMessage(response.response || "(No response)", "bot", true);

      if (voiceEnabled) {
        speakText(response.response || "");
      }

      if (response.fallback) {
        console.log("Fallback model used:", response.model_used);
      }
    }
  } catch (err) {
    hideTypingIndicator();
    appendMessage("⚠️ Error fetching response. Please try again.", "bot");
    console.error(err);
  }
});

// Initialize command palette
renderCommands();

console.log("🚀 MARKONE AI v4.0 - All features loaded!");
console.log(
  "📦 New: Streaming, Editing, Translation, Command Palette, Scratchpad, Scheduling, Folders"
);
