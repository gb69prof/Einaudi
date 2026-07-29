import fs from "node:fs";
import path from "node:path";

const workspace = path.resolve("..");
const archiveRoot = path.join(workspace, "Archivio_Docente_Einaudi_Foggia");
const extractedRoot = path.join(workspace, "work", "extracted_text");
const records = JSON.parse(
  fs.readFileSync(path.join(workspace, "catalog_records.json"), "utf8"),
);

const topicLabels = {
  regolamenti: "Regolamenti",
  organizzazione: "Organizzazione",
  ptof: "PTOF e strategia",
  inclusione: "Inclusione, BES e disabilità",
  valutazione: "Valutazione",
  didattica: "Didattica e programmazione",
  orientamento: "Orientamento",
  famiglie: "Rapporti con le famiglie",
  sicurezza: "Sicurezza",
  privacy: "Privacy",
  viaggi: "Viaggi e uscite",
  personale: "Personale e incarichi",
  scrutini: "Scrutini e crediti",
  ia: "Intelligenza artificiale",
  collegialita: "Organi collegiali",
};

const topicIds = {
  regolamenti: [1, 2, 3, 4, 5, 6],
  organizzazione: [7, 8, 19, 44, 48],
  ptof: [8],
  inclusione: [9, 20, 21, 22, 23, 24, 25, 29, 46],
  valutazione: [6, 10, 11, 45, 47],
  didattica: [5, 8, 11, 12, 13, 14, 15, 41, 42, 43],
  orientamento: [12, 13, 14, 15],
  famiglie: [2, 6, 16, 17, 18, 23, 26, 29, 46],
  sicurezza: [1, 33, 34, 35, 36, 37, 38, 39, 40],
  privacy: [26, 27, 28, 29, 43],
  viaggi: [4, 30, 31],
  personale: [24, 27, 32, 44],
  scrutini: [10, 45, 47],
  ia: [41, 42, 43],
  collegialita: [7, 9, 18, 20, 22, 45, 46, 47, 48],
};

const coordinatorIds = new Set([
  1, 2, 3, 4, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20,
  21, 22, 23, 24, 25, 26, 29, 30, 31, 33, 34, 35, 36, 37, 38, 39, 40,
  41, 42, 43, 44, 45, 46, 47, 48,
]);

const teacherIds = new Set([
  1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 19, 20, 21, 23,
  24, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41,
  42, 43, 44, 45, 46, 47, 48,
]);

const essentialActions = {
  1: "Da consultare per regole generali, responsabilità, convivenza scolastica e procedure d’istituto.",
  2: "Utile quando occorre chiarire impegni reciproci fra scuola, studente e famiglia.",
  3: "Riferimento operativo per cellulari e dispositivi elettronici durante l’attività scolastica.",
  7: "Permette di verificare riunioni, scadenze e impegni collegiali dell’anno.",
  8: "Descrive identità, priorità strategiche e offerta formativa dell’istituto.",
  9: "Quadro di riferimento per inclusione, BES, disabilità e azioni del GLI.",
  10: "Da usare nella preparazione degli scrutini e nelle decisioni valutative collegiali.",
  11: "Riferimento disciplinare per obiettivi minimi di Italiano e Storia; la vigenza va verificata.",
  12: "Guida la progettazione e la documentazione delle attività di orientamento.",
  16: "Modello operativo per registrare comunicazioni telefoniche con le famiglie.",
  19: "Calendario di riferimento per l’organizzazione dell’anno scolastico 2026/27.",
  33: "Istruzioni essenziali da conoscere prima di un’emergenza.",
  34: "Istruzioni specifiche per l’emergenza incendio.",
  35: "Piano di evacuazione della sede di Via Napoli.",
  36: "Piano di evacuazione della sede di Piazza Göppingen.",
  37: "Piano di evacuazione della sede di Torre di Lama.",
  41: "Quadro ministeriale per un uso responsabile dell’IA nella scuola.",
  43: "Regole e orientamenti interni dell’Einaudi per l’impiego dell’intelligenza artificiale.",
  45: "Procedura operativa per scrutini intermedi, inserimenti AXIOS, verbali e archiviazione.",
  46: "Scadenze e compiti dei consigli di classe di maggio, inclusi monitoraggi BES e documentazione.",
  47: "Convocazione degli scrutini finali; integrare con le istruzioni presenti nell’area riservata.",
};

function topicsFor(id) {
  return Object.entries(topicIds)
    .filter(([, ids]) => ids.includes(id))
    .map(([key]) => key);
}

function textFilename(localPath) {
  return `${localPath.replaceAll("/", "__")}.txt`;
}

function normalizeExtractedText(text) {
  return text
    .replace(/\u0000/g, "")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

const documents = [];

for (const record of records) {
  const extractedPath = path.join(extractedRoot, textFilename(record.local_path));
  let fullText = "";

  if (fs.existsSync(extractedPath)) {
    fullText = fs.readFileSync(extractedPath, "utf8");
  } else if (record.format === "DOCX") {
    // DOCX is a ZIP of XML. Extracting the text here keeps search independent
    // from server-side software.
    const xml = await import("node:child_process").then(({ execFileSync }) => {
      try {
        return execFileSync(
          "unzip",
          [
            "-p",
            path.join(archiveRoot, record.local_path),
            "word/document.xml",
          ],
          { encoding: "utf8", maxBuffer: 10 * 1024 * 1024 },
        );
      } catch {
        return "";
      }
    });
    fullText = xml
      .replace(/<w:tab\/>/g, " ")
      .replace(/<\/w:p>/g, "\n")
      .replace(/<[^>]+>/g, "")
      .replaceAll("&amp;", "&")
      .replaceAll("&lt;", "<")
      .replaceAll("&gt;", ">")
      .replaceAll("&quot;", '"')
      .replaceAll("&apos;", "'");
  }

  const roles = [];
  if (teacherIds.has(record.number)) roles.push("docente");
  if (coordinatorIds.has(record.number)) roles.push("coordinatore");

  const topics = topicsFor(record.number);
  const cleanText = normalizeExtractedText(fullText);
  const archivePath =
    record.number === 8
      ? "documents/10_PTOF_RAV_E_MIGLIORAMENTO/Strategia_PTOF_2025-2028_aggiornamento_2025-2026.pdf"
      : `documents/${record.local_path}`;

  documents.push({
    id: record.number,
    title: record.title,
    description: record.use,
    operationalUse: essentialActions[record.number] || record.use,
    priority: record.priority,
    status: record.status,
    schoolYear: record.school_year || "Non indicato",
    format: record.format,
    sizeBytes: record.size_bytes,
    roles,
    topics,
    topicLabels: topics.map((topic) => topicLabels[topic]),
    archivePath,
    officialUrl: record.url,
    sourcePage: record.source_page,
    sourceTitle: record.source_title,
    sha256: record.sha256,
    fullText: cleanText,
    textIndexed: Boolean(cleanText),
  });
}

const output = {
  generatedAt: "2026-07-29",
  total: documents.length,
  indexed: documents.filter((doc) => doc.textIndexed).length,
  topicLabels,
  documents,
};

fs.mkdirSync("data", { recursive: true });
fs.writeFileSync("data/documents.json", JSON.stringify(output));

console.log(
  `Indicizzati ${output.indexed}/${output.total} documenti; JSON ${(fs.statSync("data/documents.json").size / 1024 / 1024).toFixed(2)} MB.`,
);
