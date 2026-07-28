const elements = {
  searchForm: document.querySelector("#search-form"),
  searchInput: document.querySelector("#search-input"),
  roleButtons: [...document.querySelectorAll("[data-role]")],
  topicFilter: document.querySelector("#topic-filter"),
  statusFilter: document.querySelector("#status-filter"),
  priorityFilter: document.querySelector("#priority-filter"),
  favoritesFilter: document.querySelector("#favorites-filter"),
  clearFilters: document.querySelector("#clear-filters"),
  favoritesNav: document.querySelector("#favorites-nav"),
  favoriteCount: document.querySelector("#favorite-count"),
  resultCount: document.querySelector("#result-count"),
  activeContext: document.querySelector("#active-context"),
  documentGrid: document.querySelector("#document-grid"),
  emptyState: document.querySelector("#empty-state"),
  pathGrid: document.querySelector("#path-grid"),
  dialog: document.querySelector("#document-dialog"),
  dialogClose: document.querySelector("#dialog-close"),
  dialogContent: document.querySelector("#dialog-content"),
  networkStatus: document.querySelector("#network-status"),
  installButton: document.querySelector("#install-button"),
  toast: document.querySelector("#toast"),
  totalStat: document.querySelector("#total-stat"),
  indexedStat: document.querySelector("#indexed-stat"),
  currentStat: document.querySelector("#current-stat"),
};

const state = {
  role: "docente",
  query: "",
  topic: "",
  status: "",
  priority: "",
  favoritesOnly: false,
  favorites: new Set(JSON.parse(localStorage.getItem("einaudi-favorites") || "[]")),
  documents: [],
  topicLabels: {},
  installPrompt: null,
};

const pathDefinitions = [
  { topic: "scrutini", icon: "✓", title: "Scrutini", subtitle: "Criteri, procedure e crediti" },
  { topic: "inclusione", icon: "◌", title: "Inclusione", subtitle: "PI, PEI, GLO e continuità" },
  { topic: "regolamenti", icon: "§", title: "Regolamenti", subtitle: "Regole comuni e responsabilità" },
  { topic: "ia", icon: "✦", title: "Intelligenza artificiale", subtitle: "Linee guida e piano d’istituto" },
  { topic: "sicurezza", icon: "△", title: "Sicurezza", subtitle: "Emergenze, piani e addetti" },
  { topic: "orientamento", icon: "↗", title: "Orientamento", subtitle: "Piano, moduli e relazioni" },
  { topic: "famiglie", icon: "◎", title: "Famiglie", subtitle: "Comunicazioni e corresponsabilità" },
  { topic: "collegialita", icon: "≋", title: "Organi collegiali", subtitle: "Consigli, dipartimenti e attività" },
];

function escapeHtml(value = "") {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function normalize(value = "") {
  return value
    .toLocaleLowerCase("it")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function tokens(value) {
  return normalize(value).split(" ").filter((token) => token.length > 1);
}

function isCurrent(document) {
  return normalize(document.status).includes("vigente") &&
    !normalize(document.status).includes("verificare");
}

function statusKind(document) {
  return normalize(document.status).includes("verificare") ? "verify" : "current";
}

function formatBytes(bytes) {
  if (!bytes) return "";
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1).replace(".", ",")} MB`;
}

function scoreDocument(document, queryTokens) {
  if (!queryTokens.length) return 1;
  const title = normalize(document.title);
  const description = normalize(`${document.description} ${document.operationalUse}`);
  const facets = normalize(
    `${document.topicLabels.join(" ")} ${document.schoolYear} ${document.format}`,
  );
  const body = normalize(document.fullText);

  let score = 0;
  for (const token of queryTokens) {
    let tokenScore = 0;
    if (title.includes(token)) tokenScore += 18;
    if (description.includes(token)) tokenScore += 10;
    if (facets.includes(token)) tokenScore += 7;
    if (body.includes(token)) tokenScore += 2;
    if (!tokenScore) return 0;
    score += tokenScore;
  }
  return score;
}

function createSnippet(document, queryTokens) {
  if (!queryTokens.length || !document.fullText) return "";
  const normalizedBody = normalize(document.fullText);
  let firstIndex = -1;
  let matchedToken = "";

  for (const token of queryTokens) {
    const index = normalizedBody.indexOf(token);
    if (index >= 0 && (firstIndex < 0 || index < firstIndex)) {
      firstIndex = index;
      matchedToken = token;
    }
  }
  if (firstIndex < 0) return "";

  // The normalized and original strings are close enough for a useful preview.
  const start = Math.max(0, firstIndex - 90);
  const end = Math.min(document.fullText.length, firstIndex + 190);
  let snippet = document.fullText.slice(start, end).replace(/\s+/g, " ").trim();
  if (start > 0) snippet = `…${snippet}`;
  if (end < document.fullText.length) snippet = `${snippet}…`;

  const safe = escapeHtml(snippet);
  if (!matchedToken) return safe;
  return safe.replace(
    new RegExp(`(${matchedToken.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})`, "i"),
    "<mark>$1</mark>",
  );
}

function filteredDocuments() {
  const queryTokens = tokens(state.query);
  return state.documents
    .map((document) => ({ document, score: scoreDocument(document, queryTokens) }))
    .filter(({ document, score }) => {
      if (!score) return false;
      if (state.role && !document.roles.includes(state.role)) return false;
      if (state.topic && !document.topics.includes(state.topic)) return false;
      if (state.status === "vigente" && !isCurrent(document)) return false;
      if (state.status === "verificare" && statusKind(document) !== "verify") return false;
      if (state.priority && document.priority !== state.priority) return false;
      if (state.favoritesOnly && !state.favorites.has(document.id)) return false;
      return true;
    })
    .sort((a, b) => {
      if (tokens(state.query).length && b.score !== a.score) return b.score - a.score;
      const priorityOrder = { Essenziale: 0, Alta: 1, Media: 2, Occasionale: 3 };
      return (priorityOrder[a.document.priority] ?? 4) -
        (priorityOrder[b.document.priority] ?? 4) ||
        a.document.title.localeCompare(b.document.title, "it");
    })
    .map(({ document }) => document);
}

function renderPaths() {
  elements.pathGrid.innerHTML = pathDefinitions
    .map((path) => {
      const count = state.documents.filter(
        (document) =>
          document.roles.includes(state.role) && document.topics.includes(path.topic),
      ).length;
      return `
        <button class="path-card" type="button" data-topic-path="${path.topic}">
          <span class="path-icon" aria-hidden="true">${path.icon}</span>
          <strong>${escapeHtml(path.title)}</strong>
          <small>${escapeHtml(path.subtitle)} · ${count}</small>
        </button>
      `;
    })
    .join("");

  elements.pathGrid.querySelectorAll("[data-topic-path]").forEach((button) => {
    button.addEventListener("click", () => {
      state.topic = button.dataset.topicPath;
      elements.topicFilter.value = state.topic;
      renderDocuments();
      document.querySelector("#archivio").scrollIntoView({ behavior: "smooth" });
    });
  });
}

function documentCard(document) {
  const favorite = state.favorites.has(document.id);
  const snippet = createSnippet(document, tokens(state.query));
  return `
    <article class="document-card">
      <div class="card-topline">
        <span class="format-badge">${escapeHtml(document.format)}</span>
        ${document.priority === "Essenziale" ? '<span class="priority-badge">Essenziale</span>' : ""}
        <button
          class="favorite-button ${favorite ? "active" : ""}"
          type="button"
          data-favorite="${document.id}"
          aria-label="${favorite ? "Rimuovi dai" : "Aggiungi ai"} preferiti"
          aria-pressed="${favorite}"
        >${favorite ? "★" : "☆"}</button>
      </div>
      <h3>${escapeHtml(document.title)}</h3>
      <p class="description">${escapeHtml(document.description)}</p>
      ${snippet ? `<p class="search-snippet">${snippet}</p>` : ""}
      <div class="card-footer">
        <span class="status-badge ${statusKind(document) === "verify" ? "verify" : ""}">
          ${statusKind(document) === "verify" ? "Da verificare" : "Vigente"}
        </span>
        <button class="card-open" type="button" data-open-document="${document.id}">
          Apri scheda
        </button>
      </div>
    </article>
  `;
}

function renderDocuments() {
  const documents = filteredDocuments();
  elements.documentGrid.innerHTML = documents.map(documentCard).join("");
  elements.documentGrid.hidden = !documents.length;
  elements.emptyState.hidden = Boolean(documents.length);
  elements.resultCount.textContent = documents.length;
  elements.activeContext.textContent =
    `Percorso ${state.role === "coordinatore" ? "coordinatore" : "docente"}` +
    (state.topic ? ` · ${state.topicLabels[state.topic]}` : "");

  elements.documentGrid.querySelectorAll("[data-open-document]").forEach((button) => {
    button.addEventListener("click", () => openDocument(Number(button.dataset.openDocument)));
  });
  elements.documentGrid.querySelectorAll("[data-favorite]").forEach((button) => {
    button.addEventListener("click", () => toggleFavorite(Number(button.dataset.favorite)));
  });

  updateUrl();
}

function toggleFavorite(id) {
  if (state.favorites.has(id)) state.favorites.delete(id);
  else state.favorites.add(id);
  localStorage.setItem("einaudi-favorites", JSON.stringify([...state.favorites]));
  elements.favoriteCount.textContent = state.favorites.size;
  renderDocuments();
}

function openDocument(id) {
  const document = state.documents.find((item) => item.id === id);
  if (!document) return;

  elements.dialogContent.innerHTML = `
    <div class="dialog-kicker">
      <span class="format-badge">${escapeHtml(document.format)} · ${formatBytes(document.sizeBytes)}</span>
      <span class="status-badge ${statusKind(document) === "verify" ? "verify" : ""}">
        ${escapeHtml(document.status)}
      </span>
    </div>
    <h2>${escapeHtml(document.title)}</h2>
    <p class="dialog-description">${escapeHtml(document.description)}</p>
    <div class="operational-box">
      <strong>Quando ti serve</strong>
      <p>${escapeHtml(document.operationalUse)}</p>
    </div>
    <div class="dialog-meta">
      <div><span>Anno</span><strong>${escapeHtml(document.schoolYear)}</strong></div>
      <div><span>Priorità</span><strong>${escapeHtml(document.priority)}</strong></div>
      <div><span>Ricerca nel testo</span><strong>${document.textIndexed ? "Disponibile" : "Solo metadati"}</strong></div>
    </div>
    <div class="topic-list">
      ${document.topicLabels.map((topic) => `<span class="topic-chip">${escapeHtml(topic)}</span>`).join("")}
    </div>
    <div class="dialog-actions">
      <a class="primary-action" href="${encodeURI(document.archivePath)}" target="_blank" rel="noopener">
        Apri copia in archivio
      </a>
      <a class="secondary-action" href="${escapeHtml(document.officialUrl)}" target="_blank" rel="noopener">
        Fonte ufficiale
      </a>
      <button class="secondary-action" id="offline-save" type="button">Salva per l’offline</button>
      <button class="secondary-action" id="dialog-favorite" type="button">
        ${state.favorites.has(document.id) ? "Rimuovi dai preferiti" : "Aggiungi ai preferiti"}
      </button>
    </div>
    <p class="source-note">
      Fonte catalogata: ${escapeHtml(document.sourceTitle || "sito istituzionale")}.<br />
      Impronta SHA-256: ${escapeHtml(document.sha256)}
    </p>
  `;

  elements.dialogContent.querySelector("#dialog-favorite").addEventListener("click", () => {
    toggleFavorite(document.id);
    elements.dialog.close();
  });
  elements.dialogContent.querySelector("#offline-save").addEventListener("click", () => {
    saveOffline(document);
  });

  if (!elements.dialog.open) elements.dialog.showModal();
  history.replaceState(null, "", `${location.pathname}${location.search}#doc=${document.id}`);
}

async function saveOffline(document) {
  if (!("caches" in window)) {
    showToast("Il salvataggio offline non è supportato da questo browser.");
    return;
  }
  const button = elements.dialogContent.querySelector("#offline-save");
  button.disabled = true;
  button.textContent = "Salvataggio…";
  try {
    const cache = await caches.open("einaudi-documents-v1");
    await cache.add(document.archivePath);
    button.textContent = "Disponibile offline";
    showToast("Documento salvato sul dispositivo.");
  } catch {
    button.disabled = false;
    button.textContent = "Riprova salvataggio";
    showToast("Salvataggio non riuscito. Controlla la connessione e lo spazio disponibile.");
  }
}

function showToast(message) {
  elements.toast.textContent = message;
  elements.toast.classList.add("show");
  clearTimeout(showToast.timeout);
  showToast.timeout = setTimeout(() => elements.toast.classList.remove("show"), 2600);
}

function setRole(role) {
  state.role = role;
  elements.roleButtons.forEach((button) => {
    const active = button.dataset.role === role;
    button.classList.toggle("active", active);
    button.setAttribute("aria-pressed", active);
  });
  renderPaths();
  renderDocuments();
}

function clearFilters() {
  state.query = "";
  state.topic = "";
  state.status = "";
  state.priority = "";
  state.favoritesOnly = false;
  elements.searchInput.value = "";
  elements.topicFilter.value = "";
  elements.statusFilter.value = "";
  elements.priorityFilter.value = "";
  elements.favoritesFilter.checked = false;
  renderDocuments();
}

function updateUrl() {
  if (elements.dialog.open) return;
  const params = new URLSearchParams();
  if (state.role !== "docente") params.set("role", state.role);
  if (state.query) params.set("q", state.query);
  if (state.topic) params.set("topic", state.topic);
  if (state.status) params.set("status", state.status);
  if (state.priority) params.set("priority", state.priority);
  if (state.favoritesOnly) params.set("favorites", "1");
  const query = params.toString();
  history.replaceState(null, "", `${location.pathname}${query ? `?${query}` : ""}`);
}

function restoreUrlState() {
  const params = new URLSearchParams(location.search);
  state.role = params.get("role") === "coordinatore" ? "coordinatore" : "docente";
  state.query = params.get("q") || "";
  state.topic = params.get("topic") || "";
  state.status = params.get("status") || "";
  state.priority = params.get("priority") || "";
  state.favoritesOnly = params.get("favorites") === "1";

  elements.searchInput.value = state.query;
  elements.topicFilter.value = state.topic;
  elements.statusFilter.value = state.status;
  elements.priorityFilter.value = state.priority;
  elements.favoritesFilter.checked = state.favoritesOnly;
}

function bindEvents() {
  elements.searchForm.addEventListener("submit", (event) => {
    event.preventDefault();
    state.query = elements.searchInput.value.trim();
    renderDocuments();
    document.querySelector("#archivio").scrollIntoView({ behavior: "smooth" });
  });

  elements.searchInput.addEventListener("input", () => {
    state.query = elements.searchInput.value.trim();
    renderDocuments();
  });

  elements.roleButtons.forEach((button) => {
    button.addEventListener("click", () => setRole(button.dataset.role));
  });

  elements.topicFilter.addEventListener("change", () => {
    state.topic = elements.topicFilter.value;
    renderDocuments();
  });
  elements.statusFilter.addEventListener("change", () => {
    state.status = elements.statusFilter.value;
    renderDocuments();
  });
  elements.priorityFilter.addEventListener("change", () => {
    state.priority = elements.priorityFilter.value;
    renderDocuments();
  });
  elements.favoritesFilter.addEventListener("change", () => {
    state.favoritesOnly = elements.favoritesFilter.checked;
    renderDocuments();
  });
  elements.clearFilters.addEventListener("click", clearFilters);
  elements.favoritesNav.addEventListener("click", () => {
    state.favoritesOnly = true;
    elements.favoritesFilter.checked = true;
    renderDocuments();
    document.querySelector("#archivio").scrollIntoView({ behavior: "smooth" });
  });

  elements.dialogClose.addEventListener("click", () => elements.dialog.close());
  elements.dialog.addEventListener("click", (event) => {
    if (event.target === elements.dialog) elements.dialog.close();
  });
  elements.dialog.addEventListener("close", () => updateUrl());

  window.addEventListener("online", updateNetworkStatus);
  window.addEventListener("offline", updateNetworkStatus);

  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    state.installPrompt = event;
    elements.installButton.hidden = false;
  });
  elements.installButton.addEventListener("click", async () => {
    if (!state.installPrompt) return;
    state.installPrompt.prompt();
    await state.installPrompt.userChoice;
    state.installPrompt = null;
    elements.installButton.hidden = true;
  });
}

function updateNetworkStatus() {
  const online = navigator.onLine;
  elements.networkStatus.textContent = online ? "Online" : "Offline";
  elements.networkStatus.classList.toggle("offline", !online);
}

async function init() {
  try {
    const initialHash = location.hash;
    const response = await fetch("data/documents.json");
    if (!response.ok) throw new Error("Archivio non disponibile");
    const data = await response.json();
    state.documents = data.documents;
    state.topicLabels = data.topicLabels;

    elements.totalStat.textContent = data.total;
    elements.indexedStat.textContent = data.indexed;
    elements.currentStat.textContent = data.documents.filter(isCurrent).length;
    elements.favoriteCount.textContent = state.favorites.size;

    for (const [key, label] of Object.entries(state.topicLabels)) {
      const option = document.createElement("option");
      option.value = key;
      option.textContent = label;
      elements.topicFilter.append(option);
    }

    restoreUrlState();
    bindEvents();
    updateNetworkStatus();
    setRole(state.role);

    const hashMatch = initialHash.match(/^#doc=(\d+)$/);
    if (hashMatch) openDocument(Number(hashMatch[1]));

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("service-worker.js");
    }
  } catch (error) {
    elements.documentGrid.innerHTML = `
      <div class="empty-state">
        <h3>Archivio non caricato</h3>
        <p>${escapeHtml(error.message)}. Ricarica la pagina oppure controlla la connessione.</p>
      </div>
    `;
  }
}

init();
