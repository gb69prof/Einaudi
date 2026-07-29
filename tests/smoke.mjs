import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(".");
const data = JSON.parse(fs.readFileSync(path.join(root, "data/documents.json"), "utf8"));
const manifest = JSON.parse(fs.readFileSync(path.join(root, "manifest.webmanifest"), "utf8"));

assert.equal(data.total, 48, "Il catalogo deve contenere 48 documenti");
assert.equal(data.documents.length, 48, "Il totale dichiarato deve coincidere con le schede");
assert.ok(data.indexed >= 40, "Almeno 40 documenti devono avere testo indicizzato");
assert.ok(data.documents.every((document) => document.roles.length > 0), "Ogni documento deve avere almeno un ruolo");
assert.ok(data.documents.every((document) => document.topics.length > 0), "Ogni documento deve avere almeno un argomento");

for (const document of data.documents) {
  assert.ok(
    fs.existsSync(path.join(root, document.archivePath)),
    `File mancante: ${document.archivePath}`,
  );
  assert.match(document.officialUrl, /^https:\/\//, `URL ufficiale non valido per D${document.id}`);
}

for (const icon of manifest.icons) {
  assert.ok(fs.existsSync(path.join(root, icon.src)), `Icona mancante: ${icon.src}`);
}

for (const asset of [
  "index.html",
  "styles.css",
  "app.js",
  "service-worker.js",
  "guides/MANUALE_OPERATIVO_COORDINATORE.pdf",
  "guides/CATALOGO_DOCUMENTI.pdf",
  "guides/REPORT_ANALISI_SITO.pdf",
]) {
  assert.ok(fs.existsSync(path.join(root, asset)), `Risorsa mancante: ${asset}`);
}

const coordinator = data.documents.filter((document) => document.roles.includes("coordinatore"));
const teacher = data.documents.filter((document) => document.roles.includes("docente"));
assert.ok(coordinator.length >= 35, "Il percorso coordinatore è troppo scarno");
assert.ok(teacher.length >= 35, "Il percorso docente è troppo scarno");

const fullCorpus = data.documents
  .map((document) => `${document.title} ${document.description} ${document.fullText}`.toLowerCase())
  .join(" ");
for (const term of ["scrutini", "intelligenza artificiale", "inclusione", "evacuazione"]) {
  assert.ok(fullCorpus.includes(term), `Termine di prova non trovato: ${term}`);
}

console.log(
  `Smoke test superato: ${data.total} documenti, ${data.indexed} testi, ` +
  `${teacher.length} schede docente, ${coordinator.length} schede coordinatore.`,
);
