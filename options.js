console.log("OPTIONS PAGE LOADED");
document.addEventListener("DOMContentLoaded", () => {
  const table = document.getElementById("mapTable");
  const keyInput = document.getElementById("key");
  const valInput = document.getElementById("val");
  const addBtn = document.getElementById("add");

  let predefinedMap = {};

  // INITIAL LOAD
  chrome.storage.sync.get("predefinedMap", result => {
    predefinedMap = result.predefinedMap || {};
    renderTable();
  });

  // ADD BUTTON
  addBtn.addEventListener("click", () => {
    const key = keyInput.value.trim();
    const val = valInput.value.trim();

    if (!key || !val) {
      alert("Both fields are required");
      return;
    }

    // update local map
    predefinedMap[key] = val;

    // persist
    chrome.storage.sync.set({ predefinedMap }, () => {
      keyInput.value = "";
      valInput.value = "";
      renderTable();
    });
  });

  // RENDER TABLE
  function renderTable() {
    table.innerHTML = `
      <tr>
        <th>Name</th>
        <th>Externalized Name</th>
        <th>Action</th>
      </tr>
    `;

    Object.keys(predefinedMap).forEach(key => {
      const row = table.insertRow();
      row.insertCell().textContent = key;
      row.insertCell().textContent = predefinedMap[key];

      const actionCell = row.insertCell();
      const delBtn = document.createElement("button");
      delBtn.textContent = "Delete";

      delBtn.addEventListener("click", () => {
        delete predefinedMap[key];
        chrome.storage.sync.set({ predefinedMap }, renderTable);
      });

      actionCell.appendChild(delBtn);
    });
  }
});
