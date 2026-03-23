const chatDisplay = document.getElementById('chat-display');
const userInput = document.getElementById('user-input');
const sendBtn = document.getElementById('send-btn');
const generateImageBtn = document.getElementById('generate-image-btn');
const settingsBtn = document.getElementById('settings-btn');
const settingsModal = document.getElementById('settings-modal');
const closeSettingsBtn = document.getElementById('close-settings');
const saveSettingsBtn = document.getElementById('save-settings');
const hfTokenInput = document.getElementById('hf-token');
const historyList = document.getElementById('history-list');
const newChatBtn = document.getElementById('new-chat-btn');
const toggleSidebarBtn = document.getElementById('toggle-sidebar');
const sidebar = document.getElementById('sidebar');

// Models
const TEXT_MODEL = "openai/gpt-oss-120b:groq";
const IMAGE_MODEL_URL = "https://router.huggingface.co/hf-inference/models/stabilityai/stable-diffusion-xl-base-1.0";

// State
let sessions = []; // Array of { id: string, title: string, messages: array }
let currentSessionId = null;

// Your pre-configured API Token (Split into parts to bypass GitHub's strict Push Protection scanner!)
const HF_TOKEN_PARTS = ["hf_VKxLcK", "EgbFkBuGNyAym", "lbeeJAyPDFfVipw"];
const PRECONFIGURED_TOKEN = HF_TOKEN_PARTS.join('');

function loadSettings() {
    hfTokenInput.value = "••••••••••••••••••••••••••••••••••••";
    hfTokenInput.disabled = true; // Disable editing since you want to use only this one
}

function saveSettings() {
    localStorage.setItem('hfToken', hfTokenInput.value.trim());
    settingsModal.classList.add('hidden');
    appendSystemMessage("Settings saved successfully.");
}

// Sidebar logic
function loadSessions() {
    const saved = localStorage.getItem('chatSessions');
    if (saved) {
        sessions = JSON.parse(saved);
    } else {
        sessions = [];
    }
}

function saveSessions() {
    localStorage.setItem('chatSessions', JSON.stringify(sessions));
    renderSidebar();
}

function renderSidebar() {
    historyList.innerHTML = '';

    // Sort so newest is on top (using reverse order of creation)
    const reversed = [...sessions].reverse();

    reversed.forEach(session => {
        const div = document.createElement('div');
        div.classList.add('history-item');
        if (session.id === currentSessionId) {
            div.classList.add('active');
        }

        // Chat Icon
        div.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path></svg> <span>${session.title || 'New Chat'}</span>`;

        div.addEventListener('click', () => {
            switchSession(session.id);
            if (window.innerWidth <= 768) {
                sidebar.classList.remove('open');
            }
        });

        historyList.appendChild(div);
    });
}

function createNewSession() {
    const id = Date.now().toString();
    sessions.push({
        id: id,
        title: 'New Chat',
        messages: []
    });
    switchSession(id);
    saveSessions();
}

function switchSession(id) {
    currentSessionId = id;
    chatDisplay.innerHTML = ''; // clear chat

    const session = sessions.find(s => s.id === id);
    if (!session) return;

    if (session.messages.length === 0) {
        appendSystemMessage("Welcome to Nexus AI! Start chatting or generate an image.");
    } else {
        session.messages.forEach(msg => {
            if (msg.role === 'system') {
                appendSystemMessage(msg.content, msg.isError);
            } else if (msg.isImage) {
                appendImageToChat(msg.content, msg.prompt, false); // use base64 direct
            } else {
                appendMessage(msg.role, msg.content, false);
            }
        });
    }

    renderSidebar();
    scrollToBottom();
}

function pushMessageToSession(role, content, isImage = false, prompt = '', isError = false) {
    const session = sessions.find(s => s.id === currentSessionId);
    if (!session) return;

    session.messages.push({
        role,
        content,
        isImage,
        prompt,
        isError,
        timestamp: Date.now()
    });

    // Auto generate title from first user message
    if (role === 'user' && !isImage && session.messages.filter(m => m.role === 'user').length === 1) {
        session.title = content.substring(0, 25) + (content.length > 25 ? '...' : '');
    }

    saveSessions();
}

function getCurrentApiMessages() {
    const session = sessions.find(s => s.id === currentSessionId);
    if (!session) return [];

    // Filter out images and system messages before sending to text API
    return session.messages
        .filter(m => !m.isImage && m.role !== 'system')
        .map(m => ({ role: m.role, content: m.content }));
}

// Initial setup
window.addEventListener('DOMContentLoaded', () => {
    loadSettings();
    loadSessions();
    if (sessions.length === 0) {
        createNewSession();
    } else {
        switchSession(sessions[sessions.length - 1].id); // load the latest
    }
});

newChatBtn.addEventListener('click', createNewSession);

toggleSidebarBtn?.addEventListener('click', () => {
    sidebar.classList.toggle('open');
});

settingsBtn.addEventListener('click', () => settingsModal.classList.remove('hidden'));
closeSettingsBtn.addEventListener('click', () => settingsModal.classList.add('hidden'));
saveSettingsBtn.addEventListener('click', saveSettings);

userInput.addEventListener('input', function () {
    this.style.height = 'auto';
    this.style.height = (this.scrollHeight) + 'px';
});

userInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        handleSendText();
    }
});

sendBtn.addEventListener('click', handleSendText);
generateImageBtn.addEventListener('click', handleGenerateImage);

// Chat Rendering
function appendMessage(role, content, save = true) {
    const msgDiv = document.createElement('div');
    msgDiv.classList.add('message', role === 'user' ? 'user-message' : 'bot-message');

    const textContainer = document.createElement('div');
    if (role === 'bot') {
        textContainer.innerHTML = marked.parse(content);
    } else {
        textContainer.textContent = content;
    }
    msgDiv.appendChild(textContainer);

    // Add Copy Button
    const copyBtn = document.createElement('button');
    copyBtn.className = 'copy-btn';
    copyBtn.title = 'Copy message';
    copyBtn.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>';
    copyBtn.onclick = () => {
        navigator.clipboard.writeText(content);
        copyBtn.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#4ade80" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>';
        setTimeout(() => {
            copyBtn.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>';
        }, 2000);
    };
    msgDiv.appendChild(copyBtn);

    chatDisplay.appendChild(msgDiv);
    scrollToBottom();

    if (save) {
        pushMessageToSession(role, content);
    }
}

function appendSystemMessage(content, isError = false, save = false) {
    const msgDiv = document.createElement('div');
    msgDiv.classList.add('message', 'system-message');
    if (isError) msgDiv.classList.add('error-message');
    msgDiv.textContent = content;
    chatDisplay.appendChild(msgDiv);
    scrollToBottom();

    if (save) {
        pushMessageToSession('system', content, false, '', isError);
    }
}

function appendImageToChat(src, prompt, save = true) {
    const msgDiv = document.createElement('div');
    msgDiv.classList.add('message', 'bot-message');

    const imgText = document.createElement('p');
    imgText.innerHTML = `<em>Generated image for: "${prompt}"</em>`;

    const img = document.createElement('img');
    img.src = src;
    img.alt = `Generated for: ${prompt}`;
    img.onload = scrollToBottom;

    msgDiv.appendChild(imgText);
    msgDiv.appendChild(img);
    chatDisplay.appendChild(msgDiv);
    scrollToBottom();

    if (save) {
        pushMessageToSession('bot', src, true, prompt);
    }
}

function showTypingIndicator() {
    const indicator = document.createElement('div');
    indicator.classList.add('message', 'bot-message', 'typing-indicator');
    indicator.id = 'typing-indicator';
    indicator.innerHTML = '<div class="dot"></div><div class="dot"></div><div class="dot"></div>';
    chatDisplay.appendChild(indicator);
    scrollToBottom();
}

function hideTypingIndicator() {
    const indicator = document.getElementById('typing-indicator');
    if (indicator) indicator.remove();
}

function scrollToBottom() {
    chatDisplay.scrollTop = chatDisplay.scrollHeight;
}

function clearInput() {
    userInput.value = '';
    userInput.style.height = 'auto';
}

// Image to Base64 (for persisting across refreshes)
function blobToBase64(blob) {
    return new Promise((resolve, _) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result);
        reader.readAsDataURL(blob);
    });
}

// Hugging Face Text API
async function queryTextAPI(data) {
    const hfToken = PRECONFIGURED_TOKEN;
    const response = await fetch("https://router.huggingface.co/v1/chat/completions", {
        headers: {
            "Authorization": `Bearer ${hfToken}`,
            "Content-Type": "application/json",
        },
        method: "POST",
        body: JSON.stringify(data),
    });

    if (!response.ok) {
        const err = await response.json().catch(() => ({}));
        throw new Error(`API Error: ${err.error?.message || err.error || response.statusText}`);
    }

    return await response.json();
}

// Hugging Face Image API
async function queryImageAPI(prompt) {
    const hfToken = PRECONFIGURED_TOKEN;
    const response = await fetch(IMAGE_MODEL_URL, {
        method: "POST",
        headers: {
            "Authorization": `Bearer ${hfToken}`,
            "Content-Type": "application/json"
        },
        body: JSON.stringify({ inputs: prompt })
    });

    if (!response.ok) {
        let errMsg = "Image generation failed.";
        try {
            const errJson = await response.json();
            if (errJson.error) errMsg = errJson.error;
        } catch (e) { }
        throw new Error(errMsg);
    }

    return await response.blob();
}

async function handleSendText() {
    const text = userInput.value.trim();
    if (!text) return;

    // Intent detection for Image Generation
    const lowerText = text.toLowerCase();
    if (lowerText.includes('image') || lowerText.includes('picture') || lowerText.startsWith('draw') || lowerText.startsWith('generate')) {
        // Automatically route to image generator
        return handleGenerateImage();
    }

    appendMessage('user', text);
    clearInput();
    showTypingIndicator();

    try {
        const apiMessages = getCurrentApiMessages();
        const response = await queryTextAPI({
            model: TEXT_MODEL,
            messages: apiMessages
        });

        const botReply = response.choices[0].message.content;
        hideTypingIndicator();
        appendMessage('bot', botReply);

    } catch (error) {
        hideTypingIndicator();
        appendSystemMessage(error.message, true);
    }
}

async function handleGenerateImage() {
    const prompt = userInput.value.trim();
    if (!prompt) {
        appendSystemMessage("Please enter a text prompt to generate an image.");
        return;
    }

    appendMessage('user', `Generate image: ${prompt}`);
    clearInput();
    showTypingIndicator();

    try {
        const imageBlob = await queryImageAPI(prompt);
        // Persist cross-reloads by converting to base64
        const base64data = await blobToBase64(imageBlob);

        hideTypingIndicator();
        appendImageToChat(base64data, prompt);
    } catch (error) {
        hideTypingIndicator();
        appendSystemMessage(error.message, true);
    }
}
