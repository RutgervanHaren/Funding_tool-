const startButton = document.querySelector("#start-questionnaire");
const deleteAllButton = document.querySelector("#delete-all");
const markdownButton = document.querySelector("#download-markdown");
const wordButton = document.querySelector("#download-word");
const copyAllButton = document.querySelector("#copy-all");
const status = document.querySelector("#status");
const questionsContainer = document.querySelector("#questions");
let session = { active: false, questions: [] };
const collectionStatus = () => `${session.questions.length} unique question${session.questions.length === 1 ? "" : "s"} collected.`;

function pageInspector() {
  const text = (value) => (value || "").replace(/\s+/g, " ").trim();
  const allElements = (root = document) => {
    const elements = [...root.querySelectorAll("*")];
    return elements.flatMap((element) => [element, ...(element.shadowRoot ? allElements(element.shadowRoot) : [])]);
  };
  const byIds = (ids) => text((ids || "").split(/\s+/).map((id) => document.getElementById(id)?.innerText || document.getElementById(id)?.textContent).join(" "));
  const labelFor = (element) => {
    if (element.labels?.length) return text([...element.labels].map((label) => label.innerText).join(" "));
    const labelledBy = element.getAttribute("aria-labelledby");
    return byIds(labelledBy) || text(element.getAttribute("aria-label") || element.getAttribute("title") || element.getAttribute("placeholder") || "");
  };
  const visible = (element) => {
    const style = getComputedStyle(element);
    return !element.closest("[aria-hidden=true]") && style.display !== "none" && style.visibility !== "hidden" && element.getClientRects().length > 0;
  };
  const role = (element) => element.getAttribute("role") || "";
  const controls = allElements().filter((element) => {
    const native = ["INPUT", "SELECT", "TEXTAREA"].includes(element.tagName) && !["hidden", "submit", "button", "reset", "image"].includes(element.type);
    const uploadZone = element.matches("[data-dropzone], [data-upload], [data-file-upload], .dropzone, .upload-zone, .file-upload, [role=button][aria-label*='upload' i], [role=button][aria-label*='file' i]");
    const custom = ["radio", "checkbox", "switch", "combobox", "listbox", "textbox", "slider", "spinbutton"].includes(role(element)) || uploadZone;
    const fileInput = element.tagName === "INPUT" && element.type === "file";
    return (native || custom) && !element.disabled && element.getAttribute("aria-disabled") !== "true" && (visible(element) || fileInput);
  });
  const rootFor = (element) => element.closest("fieldset, [role=radiogroup], [role=group], [role=listbox], [data-question], [data-question-id], .question, .form-group, [data-dropzone], [data-upload], [data-file-upload], .dropzone, .upload-zone, .file-upload") || element;
  const titleFor = (element, root) => {
    const legend = root.querySelector?.(":scope > legend");
    const labelled = byIds(root.getAttribute?.("aria-labelledby")) || text(root.getAttribute?.("aria-label"));
    const heading = root.querySelector?.("h1, h2, h3, h4, h5, h6, [role=heading], .question-title, .question-label, label");
    return text(legend?.innerText) || labelled || text(heading?.innerText) || labelFor(element) || "Untitled question";
  };
  const descriptionFor = (element, root) => {
    const described = byIds(`${element.getAttribute("aria-describedby") || ""} ${root.getAttribute?.("aria-describedby") || ""}`);
    if (described) return described;
    const helper = root.querySelector?.(".description, .help, .help-text, .hint, .field-description, [data-description]");
    return text(helper?.innerText || helper?.getAttribute("data-description"));
  };
  const questionnaireHeader = () => {
    const formControls = controls.filter((control) => control.closest("main, form, [role=main], .form-content, .form-step, [data-form-step]"));
    const anchor = (formControls.length ? formControls : controls).filter(visible).sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top)[0];
    const anchorRect = anchor?.getBoundingClientRect();
    const headings = [...document.querySelectorAll("h1, h2, h3, h4, h5, h6, [role=heading], .section-title, .section-heading")]
      .filter(visible)
      .filter((heading) => !anchor || !heading.contains(anchor));
    const closestHeading = anchorRect && headings
      .filter((heading) => heading.getBoundingClientRect().bottom <= anchorRect.top + 24)
      .map((heading) => {
        const rect = heading.getBoundingClientRect();
        const verticalGap = Math.max(0, anchorRect.top - rect.bottom);
        const horizontalGap = rect.right < anchorRect.left ? anchorRect.left - rect.right : rect.left > anchorRect.right ? rect.left - anchorRect.right : 0;
        const fontSize = Number.parseFloat(getComputedStyle(heading).fontSize) || 0;
        const level = Number((heading.tagName.match(/^H([1-6])$/)?.[1])) || Number(heading.getAttribute("aria-level")) || 6;
        return { heading, score: verticalGap + horizontalGap * 2 + level * 4 - Math.min(fontSize, 32) };
      })
      .sort((a, b) => a.score - b.score)[0]?.heading;
    const title = text(closestHeading?.innerText) || text(document.querySelector("h1")?.innerText) || text(document.querySelector("meta[property='og:title']")?.content) || text(document.title);
    const description = text(closestHeading?.parentElement?.querySelector(":scope > .description, :scope > .intro, :scope > .lead, :scope > .subtitle, :scope > p")?.innerText)
      || text(document.querySelector("meta[name='description']")?.content);
    return { section: title || "Current page", sectionDescription: description };
  };
  const pageHeader = questionnaireHeader();
  const uploadOptions = (element) => {
    const fileInput = element.matches?.("input[type=file]") ? element : element.querySelector?.("input[type=file]");
    const accepted = fileInput?.accept || element.getAttribute("accept") || element.getAttribute("data-accept") || "";
    const formats = accepted.split(",").map((format) => format.trim()).filter(Boolean).map((format) => {
      if (format === "*/*") return "Any file type";
      if (format.endsWith("/*")) return `${format.slice(0, -2).toUpperCase()} files`;
      return format;
    });
    if (!formats.length) formats.push("Any file type");
    if (fileInput?.multiple || element.hasAttribute("multiple") || element.getAttribute("data-multiple") === "true") formats.push("Multiple files allowed");
    const capture = fileInput?.capture || element.getAttribute("capture");
    if (capture) formats.push(`Capture: ${capture === "user" ? "front camera" : capture === "environment" ? "rear camera" : capture}`);
    return formats;
  };
  const limitationsFor = (element) => {
    const limits = [];
    const attr = (name) => element.getAttribute(name);
    if (element.required || attr("aria-required") === "true") limits.push("Required");
    if (element.hasAttribute("minlength")) limits.push(`Minimum ${attr("minlength")} characters`);
    if (element.hasAttribute("maxlength")) limits.push(`Maximum ${attr("maxlength")} characters`);
    if (element.hasAttribute("min")) limits.push(`Minimum: ${attr("min")}`);
    if (element.hasAttribute("max")) limits.push(`Maximum: ${attr("max")}`);
    if (element.hasAttribute("step") && attr("step") !== "any") limits.push(`Step: ${attr("step")}`);
    if (element.hasAttribute("pattern")) limits.push(`Must match: ${attr("pattern")}`);
    if (attr("aria-valuemin")) limits.push(`Minimum: ${attr("aria-valuemin")}`);
    if (attr("aria-valuemax")) limits.push(`Maximum: ${attr("aria-valuemax")}`);
    if (element.type === "file" || element.matches?.("[data-dropzone], [data-upload], [data-file-upload], .dropzone, .upload-zone, .file-upload")) {
      const fileInput = element.matches?.("input[type=file]") ? element : element.querySelector?.("input[type=file]");
      const maxFiles = attr("data-max-files") || attr("data-maximum-files") || fileInput?.getAttribute("data-max-files");
      const maxSize = attr("data-max-size") || attr("data-max-file-size") || fileInput?.getAttribute("data-max-size") || fileInput?.getAttribute("data-max-file-size");
      if (maxFiles) limits.push(`Maximum files: ${maxFiles}`);
      if (maxSize) limits.push(`Maximum file size: ${maxSize}`);
    }
    return [...new Set(limits)];
  };
  const optionText = (element) => labelFor(element) || text(element.innerText) || text(element.textContent) || text(element.value) || "Unlabelled option";
  const used = new Set();
  const questions = [];

  for (const element of controls) {
    const controlRole = role(element);
    const kind = element.type || controlRole;
    const uploadZone = element.matches("[data-dropzone], [data-upload], [data-file-upload], .dropzone, .upload-zone, .file-upload, [role=button][aria-label*='upload' i], [role=button][aria-label*='file' i]");
    const isUpload = element.type === "file" || uploadZone;
    const root = rootFor(element);
    const description = descriptionFor(element, root);
    const { section, sectionDescription } = pageHeader;
    const limitations = limitationsFor(element);
    const radioLike = kind === "radio" || controlRole === "radio";
    const checkLike = kind === "checkbox" || controlRole === "checkbox" || controlRole === "switch";
    const name = element.name || element.getAttribute("name");
    const groupKey = isUpload
      ? root
      : radioLike
      ? (name ? `${root === element ? element.form?.id || "document" : root.dataset.questionId || root.id || "group"}:${name}` : root)
      : checkLike
        ? (root !== element ? root : `${element.form?.id || "document"}:${name || element.id}`)
        : element;
    if (used.has(groupKey)) continue;
    used.add(groupKey);
    const groupControls = root === element ? [] : controls.filter((candidate) => {
      const sameKind = radioLike ? candidate.type === "radio" || role(candidate) === "radio" : candidate.type === "checkbox" || ["checkbox", "switch"].includes(role(candidate));
      const candidateName = candidate.name || candidate.getAttribute("name");
      return rootFor(candidate) === root && sameKind && (!radioLike || !name || candidateName === name);
    });

    if (radioLike) {
      const members = groupControls.length ? groupControls : controls.filter((candidate) => candidate !== element && (candidate.type === "radio" || role(candidate) === "radio") && (candidate.name || candidate.getAttribute("name")) === (element.name || element.getAttribute("name")));
      questions.push({ question: titleFor(element, root), description, section, sectionDescription, limitations, type: "radio", options: [element, ...members.filter((member) => member !== element)].map(optionText) });
    } else if (checkLike) {
      const members = groupControls.length ? groupControls : [element];
      questions.push({ question: titleFor(element, root), description, section, sectionDescription, limitations, type: members.length > 1 ? "multiple choice" : "boolean", options: members.length > 1 ? members.map(optionText) : ["Yes", "No"] });
    } else if (isUpload) {
      questions.push({ question: titleFor(element, root), description, section, sectionDescription, limitations, type: "file upload", options: uploadOptions(element) });
    } else if (element.tagName === "SELECT") {
      questions.push({ question: titleFor(element, root), description, section, sectionDescription, limitations, type: element.multiple ? "multiple choice" : "select", options: [...element.options].map((option) => text(option.text) || text(option.value)).filter(Boolean) });
    } else if (["combobox", "listbox"].includes(controlRole)) {
      const listId = element.getAttribute("aria-controls") || element.getAttribute("aria-owns");
      const list = (listId && document.getElementById(listId)) || root.querySelector?.("[role=listbox]");
      questions.push({ question: titleFor(element, root), description, section, sectionDescription, limitations, type: controlRole, options: list ? [...list.querySelectorAll("[role=option]")].map(optionText) : [] });
    } else {
      const type = controlRole || (element.tagName === "TEXTAREA" ? "long text" : element.type || "text");
      questions.push({ question: titleFor(element, root), description, section, sectionDescription, limitations, type, options: [] });
    }
  }
  return questions;
}

function watchForQuestionChanges() {
  if (window.__fundingToolQuestionObserver) return;
  let timer;
  const notify = () => {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => chrome.runtime.sendMessage({ type: "funding-tool-page-changed" }).catch(() => {}), 600);
  };
  const observer = new MutationObserver((mutations) => {
    if (mutations.some((mutation) => mutation.type === "childList" || mutation.type === "attributes")) notify();
  });
  observer.observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ["aria-label", "aria-labelledby", "aria-describedby", "role", "type", "accept", "disabled", "hidden"] });
  window.__fundingToolQuestionObserver = observer;
}

function render() {
  questionsContainer.replaceChildren();
  deleteAllButton.disabled = !session.questions.length;
  markdownButton.disabled = !session.questions.length;
  wordButton.disabled = !session.questions.length;
  copyAllButton.disabled = !session.questions.length;
  const shownPageHeaders = new Set();
  for (const item of session.questions) {
    if (item.section && !shownPageHeaders.has(item.section)) {
      shownPageHeaders.add(item.section);
      const pageHeader = document.createElement("header");
      pageHeader.className = "page-questionnaire-header";
      const pageTitle = document.createElement("h2");
      pageTitle.textContent = item.section;
      pageHeader.append(pageTitle);
      if (item.sectionDescription) {
        const pageDescription = document.createElement("p");
        pageDescription.textContent = item.sectionDescription;
        pageHeader.append(pageDescription);
      }
      questionsContainer.append(pageHeader);
    }
    const card = document.createElement("article");
    card.className = "question";
    const title = document.createElement("p");
    title.className = "question-title";
    title.textContent = item.question;
    const type = document.createElement("p");
    type.className = "question-type";
    type.textContent = item.type;
    card.append(title, type);
    if (item.description) {
      const description = document.createElement("p");
      description.className = "question-description";
      description.textContent = item.description;
      card.append(description);
    }
    if (item.limitations?.length) {
      const limitations = document.createElement("p");
      limitations.className = "limitations";
      limitations.textContent = `Limits: ${item.limitations.join(" · ")}`;
      card.append(limitations);
    }
    if (item.options.length) {
      const options = document.createElement("ul");
      options.className = "options";
      for (const optionText of item.options) {
        const option = document.createElement("li");
        option.className = "option";
        option.textContent = optionText;
        options.append(option);
      }
      card.append(options);
    }
    const removeButton = document.createElement("button");
    removeButton.className = "delete-question";
    removeButton.type = "button";
    removeButton.dataset.questionId = item.id;
    removeButton.textContent = "Delete";
    card.append(removeButton);
    questionsContainer.append(card);
  }
}

const questionId = (question) => JSON.stringify([question.section || "", question.question, question.description || "", question.type, question.options, question.limitations || []].map((value) => typeof value === "string" ? value.replace(/\s+/g, " ").trim().toLowerCase() : value.map((option) => option.replace(/\s+/g, " ").trim().toLowerCase())));

async function saveSession() {
  await chrome.storage.local.set({ questionnaireSession: session });
}

const groups = () => [...session.questions.reduce((result, question) => {
  const key = question.section || "Questionnaire";
  if (!result.has(key)) result.set(key, { description: question.sectionDescription, questions: [] });
  result.get(key).questions.push(question);
  return result;
}, new Map())];
const questionMarkdown = (question) => [
  `### ${question.question}`,
  `**Type:** ${question.type}`,
  question.description && `**Description:** ${question.description}`,
  question.limitations?.length && `**Limits:** ${question.limitations.join("; ")}`,
  question.options?.length && question.options.map((option) => `- ${option}`).join("\n"),
].filter(Boolean).join("\n\n");
const markdownDocument = () => ["# Questionnaire", ...groups().flatMap(([header, group]) => [`## ${header}`, group.description, ...group.questions.map(questionMarkdown)]).filter(Boolean)].join("\n\n") + "\n";
const xml = (value) => String(value || "").replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[character]);
const docxParagraph = (value, style = "Normal") => `<w:p><w:pPr><w:pStyle w:val="${style}"/></w:pPr><w:r><w:t xml:space="preserve">${xml(value)}</w:t></w:r></w:p>`;
const crc32 = (bytes) => {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
};
const zip = (files) => {
  const encoder = new TextEncoder();
  const chunks = [], central = [];
  let offset = 0;
  const write = (size, set) => { const bytes = new Uint8Array(size); set(new DataView(bytes.buffer)); return bytes; };
  for (const [name, content] of Object.entries(files)) {
    const nameBytes = encoder.encode(name), contentBytes = encoder.encode(content), crc = crc32(contentBytes);
    const local = write(30 + nameBytes.length + contentBytes.length, (view) => {
      view.setUint32(0, 0x04034b50, true); view.setUint16(4, 20, true); view.setUint32(14, crc, true); view.setUint32(18, contentBytes.length, true); view.setUint32(22, contentBytes.length, true); view.setUint16(26, nameBytes.length, true);
    });
    local.set(nameBytes, 30); local.set(contentBytes, 30 + nameBytes.length); chunks.push(local);
    const entryOffset = offset; offset += local.length;
    const directory = write(46 + nameBytes.length, (view) => {
      view.setUint32(0, 0x02014b50, true); view.setUint16(4, 20, true); view.setUint16(6, 20, true); view.setUint32(16, crc, true); view.setUint32(20, contentBytes.length, true); view.setUint32(24, contentBytes.length, true); view.setUint16(28, nameBytes.length, true); view.setUint32(42, entryOffset, true);
    });
    directory.set(nameBytes, 46); central.push(directory);
  }
  const centralSize = central.reduce((size, entry) => size + entry.length, 0);
  const end = write(22, (view) => { view.setUint32(0, 0x06054b50, true); view.setUint16(8, files ? Object.keys(files).length : 0, true); view.setUint16(10, Object.keys(files).length, true); view.setUint32(12, centralSize, true); view.setUint32(16, offset, true); });
  return new Blob([...chunks, ...central, end], { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" });
};
const wordDocument = () => {
  const body = [docxParagraph("Questionnaire", "Title"), ...groups().flatMap(([header, group]) => [
    docxParagraph(header, "Heading1"),
    group.description && docxParagraph(group.description),
    ...group.questions.flatMap((question) => [
      docxParagraph(question.question, "Heading2"), docxParagraph(`Type: ${question.type}`),
      question.description && docxParagraph(`Description: ${question.description}`),
      question.limitations?.length && docxParagraph(`Limits: ${question.limitations.join("; ")}`),
      ...(question.options || []).map((option) => docxParagraph(`• ${option}`)),
    ].filter(Boolean)),
  ].filter(Boolean))].join("");
  const document = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440"/></w:sectPr></w:body></w:document>`;
  const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri"/><w:sz w:val="22"/></w:rPr></w:rPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style><w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/><w:rPr><w:b/><w:sz w:val="32"/></w:rPr></w:style><w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:rPr><w:b/><w:sz w:val="28"/></w:rPr></w:style><w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/><w:rPr><w:b/><w:sz w:val="24"/></w:rPr></w:style></w:styles>`;
  return zip({ "[Content_Types].xml": "<?xml version=\"1.0\" encoding=\"UTF-8\"?><Types xmlns=\"http://schemas.openxmlformats.org/package/2006/content-types\"><Default Extension=\"rels\" ContentType=\"application/vnd.openxmlformats-package.relationships+xml\"/><Default Extension=\"xml\" ContentType=\"application/xml\"/><Override PartName=\"/word/document.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml\"/><Override PartName=\"/word/styles.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml\"/></Types>", "_rels/.rels": "<?xml version=\"1.0\" encoding=\"UTF-8\"?><Relationships xmlns=\"http://schemas.openxmlformats.org/package/2006/relationships\"><Relationship Id=\"rId1\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument\" Target=\"word/document.xml\"/></Relationships>", "word/document.xml": document, "word/styles.xml": styles, "word/_rels/document.xml.rels": "<?xml version=\"1.0\" encoding=\"UTF-8\"?><Relationships xmlns=\"http://schemas.openxmlformats.org/package/2006/relationships\"><Relationship Id=\"rId1\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles\" Target=\"styles.xml\"/></Relationships>" });
};
const plainTextDocument = () => [
  "QUESTIONNAIRE",
  ...groups().flatMap(([header, group]) => [
    "",
    `  ${header}`,
    group.description && `    ${group.description}`,
    ...group.questions.flatMap((question) => [
      `    ${question.question}`,
      `      Type: ${question.type}`,
      question.description && `      Description: ${question.description}`,
      question.limitations?.length && `      Limits: ${question.limitations.join("; ")}`,
      question.options?.length && "      Options:",
      ...(question.options || []).map((option) => `        - ${option}`),
      "",
    ]).filter(Boolean),
  ]).filter(Boolean),
].join("\n");
const download = (content, filename, type) => {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
};

async function collectFromTab(tabId, tab, { quiet = false } = {}) {
  if (!quiet) status.textContent = "Reading page…";
  try {
    const frameResults = await chrome.scripting.executeScript({ target: { tabId }, func: pageInspector });
    const questions = frameResults.flatMap(({ result }) => result || []);
    const existing = new Set(session.questions.map((question) => question.id));
    let added = 0;
    for (const question of questions) {
      const id = questionId(question);
      if (existing.has(id)) continue;
      existing.add(id);
      session.questions.push({ ...question, id, sources: [tab.url].filter(Boolean) });
      added += 1;
    }
    await saveSession();
    render();
    status.textContent = collectionStatus();
  } catch (error) {
    if (!quiet) status.textContent = "This page cannot be read. Try a regular website page.";
    console.error("Could not inspect page", error);
  }
}

async function scanActiveTab({ quiet = false } = {}) {
  if (!session.active) return;
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab?.id) {
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: watchForQuestionChanges }).catch(() => {});
    await collectFromTab(tab.id, tab, { quiet });
  }
}

startButton.addEventListener("click", async () => {
  const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
  session = { active: true, questions: [] };
  await saveSession();
  render();
  status.textContent = collectionStatus();
  await scanActiveTab({ quiet: true });
  status.textContent = collectionStatus();
});

markdownButton.addEventListener("click", () => {
  download(markdownDocument(), "questionnaire.md", "text/markdown;charset=utf-8");
});

wordButton.addEventListener("click", () => {
  download(wordDocument(), "questionnaire.docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document");
});

copyAllButton.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(plainTextDocument());
    status.textContent = collectionStatus();
  } catch (error) {
    status.textContent = "Could not copy the questions. Please try again.";
    console.error("Could not copy questionnaire", error);
  }
});

deleteAllButton.addEventListener("click", async () => {
  session.questions = [];
  await saveSession();
  render();
  status.textContent = collectionStatus();
});

questionsContainer.addEventListener("click", async (event) => {
  const button = event.target.closest(".delete-question");
  if (!button) return;
  session.questions = session.questions.filter((question) => question.id !== button.dataset.questionId);
  await saveSession();
  render();
  status.textContent = collectionStatus();
});

let refreshTimer;
const refreshWhenReady = (tabId, changeInfo, tab) => {
  if (!session.active || changeInfo.status !== "complete" || !tab.active) return;
  window.clearTimeout(refreshTimer);
  refreshTimer = window.setTimeout(() => collectFromTab(tabId, tab, { quiet: true }), 150);
};

chrome.tabs.onUpdated.addListener(refreshWhenReady);
chrome.tabs.onActivated.addListener(() => scanActiveTab({ quiet: true }));
chrome.runtime.onMessage.addListener((message, sender) => {
  if (message?.type === "funding-tool-page-changed" && session.active && sender.tab?.active) scanActiveTab({ quiet: true });
});

chrome.storage.local.get("questionnaireSession").then(({ questionnaireSession }) => {
  if (questionnaireSession?.questions) session = questionnaireSession;
  render();
  status.textContent = collectionStatus();
  if (session.active) {
    scanActiveTab({ quiet: true });
  }
});
