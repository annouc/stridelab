/* StrideLab app upgrade: add/edit/delete + shoes + backup/restore.
   Requires the original script.js to load first and storage.js before it. */
(() => {
  const $ = id => document.getElementById(id);
  const waitForDashboard = () => {
    if (typeof state === "undefined" || !$("yearSelect") || !$("yearSelect").options.length) {
      setTimeout(waitForDashboard, 80);
      return;
    }
    boot();
  };

  function rawData() {
    return {
      serverDate: state.serverDate || new Date().toISOString().slice(0, 10),
      types: state.types,
      activities: state.activities.map(a => ({
        id: a.id, date: a.date, type: a.type, completed: a.completed,
        details: a.details || "", durationSec: Number(a.durationSec || 0),
        calories: Number(a.calories || 0), mileage: Number(a.mileage || 0),
        paceSec: Number(a.paceSec || 0), elevation: Number(a.elevation || 0),
        subtype: a.subtype || "", shoe: a.shoe || ""
      })),
      shoes: state.shoes.map(s => ({
        name: s.name, base: Number(s.base || 0), lifespan: Number(s.lifespan || 800)
      }))
    };
  }

  function persist(message = "Saved on this browser.") {
    try {
      StrideLabStorage.write(rawData());
      rebuildShoes();
      populateShoeSelect();
      renderAll();
      toast(message);
    } catch (err) {
      toast("Could not save. Browser storage may be full.");
      console.error(err);
    }
  }

  function rebuildShoes() {
    state.shoes = state.shoes.map(s => {
      const yearly = {2024: 0, 2025: 0, 2026: 0};
      state.activities
        .filter(a => ["Run", "Walk"].includes(a.type) && a.shoe === s.name && a.completed)
        .forEach(a => {
          const y = String(a.date || "").slice(0, 4);
          if (yearly[y] !== undefined) yearly[y] += Number(a.mileage || 0);
        });
      const base = Number(s.base || 0);
      const lifespan = Number(s.lifespan || 800);
      const total = base + yearly[2024] + yearly[2025] + yearly[2026];
      const pct = lifespan > 0 ? total / lifespan : 0;
      return {
        ...s, base, lifespan,
        y2024: yearly[2024], y2025: yearly[2025], y2026: yearly[2026],
        total, pct, remaining: lifespan - total,
        status: pct < .25 ? "FRESH" : pct < .5 ? "IN USE" : pct < .75 ? "MID LIFE" : "NEAR RETIRE"
      };
    });
  }

  function refreshYearOptions() {
    const select = $("yearSelect");
    const current = select.value || String(new Date().getFullYear());
    const years = [...new Set(state.activities.map(a => String(a.date).slice(0, 4)))].sort();
    const list = years.length ? years : [String(new Date().getFullYear())];
    select.innerHTML = list.map(y => `<option value="${y}">${y}</option>`).join("");
    select.value = list.includes(current) ? current : list[list.length - 1];
  }

  function saveActivity(event) {
    event.preventDefault();
    try {
      const id = $("editId").value;
      const type = $("fType").value;
      const durationSec = parseDuration($("fDuration").value);
      const paceSec = parsePace($("fPace").value || "");
      const mileage = Number($("fMileage").value || 0);
      if (! $("fDate").value) throw new Error("Please select a workout date.");
      if (mileage < 0) throw new Error("Distance cannot be negative.");
      const activity = {
        id: id || (window.crypto && crypto.randomUUID ? crypto.randomUUID() : `workout-${Date.now()}`),
        date: $("fDate").value,
        type,
        completed: $("fCompleted").checked,
        details: $("fDetails").value.trim(),
        durationSec,
        calories: Number($("fCalories").value || 0),
        mileage: ["Run", "Walk"].includes(type) ? mileage : 0,
        paceSec: type === "Run" ? Number(paceSec || 0) : 0,
        elevation: ["Run", "Walk"].includes(type) ? Number($("fElevation").value || 0) : 0,
        shoe: ["Run", "Walk"].includes(type) ? $("fShoe").value : ""
      };
      if (id) {
        const index = state.activities.findIndex(a => a.id === id);
        if (index < 0) throw new Error("Workout not found.");
        state.activities[index] = activity;
      } else {
        state.activities.push(activity);
      }
      refreshYearOptions();
      persist(id ? "Workout updated." : "Workout added.");
      closeModal("activityModal");
    } catch (err) {
      toast(err.message || "Please check the workout details.");
    }
  }

  function deleteActivity(id) {
    const activity = state.activities.find(a => a.id === id);
    if (!activity) return;
    if (!confirm(`Delete workout on ${activity.date} (${activity.type})?`)) return;
    state.activities = state.activities.filter(a => a.id !== id);
    refreshYearOptions();
    persist("Workout deleted.");
  }

  function addShoe(event) {
    event.preventDefault();
    const name = $("shoeName").value.trim();
    const base = Number($("shoeBase").value || 0);
    const lifespan = Number($("shoeMax").value || 800);
    if (!name) return toast("Enter a shoe name.");
    if (state.shoes.some(s => s.name.toLowerCase() === name.toLowerCase())) {
      return toast("That shoe is already in your list.");
    }
    if (base < 0 || lifespan <= 0) return toast("Check the mileage values.");
    state.shoes.push({name, base, lifespan});
    $("shoeForm").reset();
    $("shoeBase").value = 0;
    $("shoeMax").value = 800;
    persist("Shoe added.");
    closeModal("shoeModal");
  }

  function updateShoe(name, currentLifespan) {
    const shoe = state.shoes.find(s => s.name === name);
    if (!shoe) return;
    const next = prompt(`Maximum lifespan for ${name} (km):`, String(currentLifespan));
    if (next === null) return;
    const value = Number(next);
    if (!Number.isFinite(value) || value <= 0) return toast("Enter a valid lifespan.");
    shoe.lifespan = value;
    persist("Shoe updated.");
  }

  function exportBackup() {
    const blob = new Blob([JSON.stringify(rawData(), null, 2)], {type: "application/json"});
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `stridelab-backup-${new Date().toISOString().slice(0,10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast("Backup exported.");
  }

  function importBackup(file) {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(reader.result);
        if (!data || !Array.isArray(data.activities) || !Array.isArray(data.shoes)) {
          throw new Error("This file is not a valid StrideLab backup.");
        }
        const types = Array.isArray(data.types) ? data.types : state.types;
        state.types = types;
        state.activities = data.activities.map((a, i) => ({
          id: a.id || `import-${Date.now()}-${i}`,
          date: a.date, type: a.type || "Uncategorized",
          completed: a.completed !== false, details: a.details || "",
          durationSec: Number(a.durationSec || 0), calories: Number(a.calories || 0),
          mileage: Number(a.mileage || 0), paceSec: Number(a.paceSec || 0),
          elevation: Number(a.elevation || 0), subtype: a.subtype || "", shoe: a.shoe || ""
        }));
        state.shoes = data.shoes.map(s => ({
          name: String(s.name || ""), base: Number(s.base || 0),
          lifespan: Number(s.lifespan || 800)
        })).filter(s => s.name);
        state.serverDate = data.serverDate || state.serverDate;
        StrideLabStorage.write(rawData());
        populateFilters();
        refreshYearOptions();
        $("startDate").value = `${$("yearSelect").value}-01-01`;
        $("endDate").value = `${$("yearSelect").value}-12-31`;
        renderAll();
        toast("Backup imported successfully.");
      } catch (err) {
        alert(err.message || "Could not import this file.");
      }
    };
    reader.readAsText(file);
  }

  function addButton(parent, id, label, className, handler) {
    if ($(id)) return;
    const button = document.createElement("button");
    button.id = id;
    button.type = "button";
    button.className = className;
    button.textContent = label;
    button.addEventListener("click", handler);
    parent.appendChild(button);
  }

  function boot() {
    // The first load is cached by storage.js; all later edits write to Local Storage.
    rebuildShoes();
    document.querySelectorAll("[data-close]").forEach(button => {
      button.addEventListener("click", () => closeModal(button.dataset.close));
    });
    $("fType").addEventListener("change", toggleRunFields);
    $("activityForm").addEventListener("submit", saveActivity);
    $("shoeForm").addEventListener("submit", addShoe);

    const logTitle = $("logPage").querySelector(".section-title");
    addButton(logTitle, "addWorkoutBtn", "+ Add Workout", "btn primary", () => openAdd());

    const shoeTitle = $("shoesPage").querySelector(".section-title");
    addButton(shoeTitle, "addShoeBtn", "+ Add Shoe", "btn primary", () => openModal("shoeModal"));

    const toolbar = document.querySelector(".toolbar");
    const backupGroup = document.createElement("div");
    backupGroup.style.cssText = "display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-left:auto";
    const exportBtn = document.createElement("button");
    exportBtn.className = "btn ghost";
    exportBtn.type = "button";
    exportBtn.textContent = "Export Backup";
    exportBtn.addEventListener("click", exportBackup);
    const importBtn = document.createElement("button");
    importBtn.className = "btn ghost";
    importBtn.type = "button";
    importBtn.textContent = "Import Backup";
    const fileInput = document.createElement("input");
    fileInput.type = "file";
    fileInput.accept = ".json,application/json";
    fileInput.hidden = true;
    fileInput.addEventListener("change", () => {
      if (fileInput.files && fileInput.files[0]) importBackup(fileInput.files[0]);
      fileInput.value = "";
    });
    importBtn.addEventListener("click", () => fileInput.click());
    backupGroup.append(exportBtn, importBtn, fileInput);
    toolbar.appendChild(backupGroup);

    // Replace the misleading read-only notice.
    const note = document.querySelector(".data-note");
    if (note) note.textContent = "LOCAL MODE · Workouts and shoes are saved in this browser. Export backups regularly.";

    // Replace the original read-only handlers.
    window.removeActivity = deleteActivity;
    window.editShoe = updateShoe;
    window.refresh = () => location.reload();

    populateShoeSelect();
    renderAll();
  }

  waitForDashboard();
})();
