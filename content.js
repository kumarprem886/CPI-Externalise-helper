/************************************************
 * CPI Externalization Helper
 * - Content Modifier
 * - Adapter Connection Tab
 ************************************************/

console.log("✅ CPI Externalizer loaded");

/* ---------------------------------------------
   Load predefined externalized names
--------------------------------------------- */
let predefinedMap = {};

if (chrome?.storage?.sync) {
  chrome.storage.sync.get("predefinedMap", res => {
    predefinedMap = res.predefinedMap || {};
  });
}

/* ---------------------------------------------
   Observe DOM (CPI UI5 is dynamic)
--------------------------------------------- */
const observer = new MutationObserver(() => {
  detectContentModifierNameFields();
  detectAdapterParameterKeys();
});

observer.observe(document.body, { childList: true, subtree: true });

/* =========================================================
   CONTENT MODIFIER SUPPORT
   ========================================================= */

/* Detect Name field (column index 3) */
function detectContentModifierNameFields() {
  document.querySelectorAll("input.sapMInputBaseInner").forEach(input => {
    if (input.dataset.extBound) return;

    if (isContentModifierNameField(input)) {
      input.dataset.extBound = "true";
      input.addEventListener("focusout", () =>
        handleContentModifierName(input)
      );
    }
  });
}

function isContentModifierNameField(input) {
  const td = input.closest("td");
  return td && td.getAttribute("aria-colindex") === "3";
}

/* Handle Name input */
function handleContentModifierName(nameInput) {
  const name = nameInput.value.trim();
  if (!name) return;

  const valueInput = findContentModifierValueInput(nameInput);
  if (!valueInput) return;

  showContentModifierDialog(nameInput, valueInput, name);
}

/* Find Value field (column index 5) */
function findContentModifierValueInput(nameInput) {
  const row = nameInput.closest("tr");
  if (!row) return null;

  const valueTd = row.querySelector('td[aria-colindex="5"]');
  if (!valueTd) return null;

  return valueTd.querySelector("input.sapMInputBaseInner");
}

/* Dialog for Content Modifier */
function showContentModifierDialog(nameInput, valueInput, name) {
  removeExistingDialog();

  const predefined = predefinedMap[name];

  const dialog = document.createElement("div");
  dialog.className = "ext-dialog";

  dialog.innerHTML = `
    <b>Externalize this value?</b><br/><br/>

    ${
      predefined
        ? `<label>
             <input type="radio" name="ext" value="pre" checked>
             Use ${predefined}
           </label><br/>`
        : ""
    }

    <label>
      <input type="radio" name="ext" value="same" ${
        predefined ? "" : "checked"
      }>
      Use same name
    </label><br/><br/>

    <button class="ext-apply">Externalize</button>
    <button class="ext-cancel">Ignore</button>
  `;

  document.body.appendChild(dialog);
  positionDialog(dialog, nameInput);

  dialog.querySelector(".ext-apply").onclick = () => {
    const choice = dialog.querySelector(
      "input[name='ext']:checked"
    ).value;

    const finalName = choice === "pre" ? predefined : name;
    setCpiMultiInputValue(valueInput, `{{${finalName}}}`);

    dialog.remove();
  };

  dialog.querySelector(".ext-cancel").onclick = () => dialog.remove();
}
/* =========================================================
   ADAPTER CONNECTION TAB SUPPORT (COPY-BASED)
   ========================================================= */

/* Detect "Define Parameter" fields */
function detectAdapterParameterKeys() {
  document
    .querySelectorAll(
      'input.sapMInputBaseInner[placeholder="Define Parameter"]'
    )
    .forEach(input => {
      if (input.dataset.adapterBound) return;

      input.dataset.adapterBound = "true";
      input.addEventListener("focusin", () => handleAdapterFocus(input));
    });
}

/* Show dialog once per adapter panel */
function handleAdapterFocus(input) {
  const panel = input.closest(".cpides-iflowPropertyViewerUiOuter");
  if (!panel || panel.dataset.extDialogShown) return;

  panel.dataset.extDialogShown = "true";
  showAdapterPatternDialog(panel);
}

/* Pattern dialog */
function showAdapterPatternDialog(panel) {
  removeExistingDialog();

  const dialog = document.createElement("div");
  dialog.className = "ext-dialog";

  dialog.innerHTML = `
    <b>Externalize adapter connection</b><br/><br/>
    Pattern:<br/>
    <input class="ext-pattern" value="S4_OData_{NAME}" /><br/><br/>
    <button class="ext-apply">OK</button>
    <button class="ext-cancel">Cancel</button>
  `;

  panel.prepend(dialog);

  dialog.querySelector(".ext-apply").onclick = () => {
    const pattern = dialog.querySelector(".ext-pattern").value.trim();
    if (!pattern) return;

    dialog.remove();
    showAdapterResultPane(panel, pattern);
  };

  dialog.querySelector(".ext-cancel").onclick = () => dialog.remove();
}

/* Result pane with Copy buttons */
function showAdapterResultPane(panel, pattern) {
  removeExistingDialog();

  const values = buildAdapterExternalizedValues(panel, pattern);

  const dialog = document.createElement("div");
  dialog.className = "ext-dialog ext-result";

  dialog.innerHTML = `
    <b>Generated externalized parameters</b><br/><br/>
    <div class="ext-list">
      ${values
        .map(
          v => `
          <div class="ext-row">
            <span class="ext-label">${v.label}</span>
            <code class="ext-value">${v.value}</code>
            <button class="ext-copy" data-copy="${v.value}">Copy</button>
          </div>
        `
        )
        .join("")}
    </div>
    <br/>
    <button class="ext-copy-all">Copy All</button>
    <button class="ext-close">Close</button>
  `;

  panel.prepend(dialog);

  dialog.querySelectorAll(".ext-copy").forEach(btn => {
    btn.onclick = () => {
      navigator.clipboard.writeText(btn.dataset.copy);
      btn.textContent = "Copied";
      setTimeout(() => (btn.textContent = "Copy"), 1200);
    };
  });

  dialog.querySelector(".ext-copy-all").onclick = () => {
    navigator.clipboard.writeText(
      values.map(v => v.value).join("\n")
    );
  };

  dialog.querySelector(".ext-close").onclick = () => dialog.remove();
}

/* Build adapter values from labels */
function buildAdapterExternalizedValues(panel, pattern) {
  const result = [];

  panel
    .querySelectorAll(
      'input.sapMInputBaseInner[placeholder="Define Parameter"]'
    )
    .forEach(input => {
      const label = getAdapterLabelFromInput(input);
      if (!label) return;

      const normalized = label.replace(/\s+/g, "_");
      const param = pattern.replace("{NAME}", normalized);

      result.push({
        label,
        value: `{{${param}}}`
      });
    });

  return result;
}

/* Extract label text using aria-labelledby */
function getAdapterLabelFromInput(input) {
  const labelId = input.getAttribute("aria-labelledby");
  if (!labelId) return null;

  const label = document.getElementById(labelId);
  if (!label) return null;

  return label.textContent.replace(/\*/g, "").trim();
}


/* =========================================================
   SAP UI5 MULTIINPUT HANDLER
   ========================================================= */

function setCpiMultiInputValue(input, value) {
  input.focus();
  input.value = value;

  input.dispatchEvent(new Event("input", { bubbles: true }));
  input.dispatchEvent(new Event("change", { bubbles: true }));

  input.dispatchEvent(
    new KeyboardEvent("keydown", {
      bubbles: true,
      cancelable: true,
      key: "Enter",
      code: "Enter",
      keyCode: 13,
      which: 13
    })
  );
}

function setCpiAdapterKeyValue(input, value) {
  // Step 1: focus
  input.focus();

  // Step 2: clear first (important for CPI)
  input.value = "";
  input.dispatchEvent(new Event("input", { bubbles: true }));

  // Step 3: set value
  input.value = value;

  // Step 4: keyboard simulation (CPI listens to this)
  input.dispatchEvent(
    new KeyboardEvent("keydown", {
      bubbles: true,
      cancelable: true,
      key: "Enter",
      code: "Enter",
      keyCode: 13,
      which: 13
    })
  );

  input.dispatchEvent(
    new KeyboardEvent("keyup", {
      bubbles: true,
      cancelable: true,
      key: "Enter",
      code: "Enter",
      keyCode: 13,
      which: 13
    })
  );

  // Step 5: final change
  input.dispatchEvent(new Event("change", { bubbles: true }));
}


/* =========================================================
   UTILS
   ========================================================= */

function positionDialog(dialog, target) {
  const rect = target.getBoundingClientRect();
  dialog.style.top = rect.bottom + window.scrollY + 6 + "px";
  dialog.style.left = rect.left + window.scrollX + "px";
}

function removeExistingDialog() {
  document.querySelectorAll(".ext-dialog").forEach(d => d.remove());
}
