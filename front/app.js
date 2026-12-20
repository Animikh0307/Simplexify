const isLocal =
  window.location.hostname === "localhost" ||
  window.location.hostname === "127.0.0.1" ||
  window.location.protocol === "file:";

const BACKEND_URL = isLocal
  ? "http://localhost:5000/api/solve"
  : "/api/solve";

const HISTORY_LIMIT = 20;

const btnInit = document.getElementById("btn-init");
const btnCalculate = document.getElementById("btn-calculate");
const btnSample = document.getElementById("btn-sample");
const chkFractions = document.getElementById("chk-fractions");

const btnHistory = document.getElementById("btn-history");
const historyDropdown = document.getElementById("history-dropdown");
const historyList = document.getElementById("history-list");
const btnClearHistory = document.getElementById("btn-clear-history");
const btnAuthAction = document.getElementById("btn-auth-action");

const ICON_LOGOUT = `
  <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
    stroke-linecap="round" stroke-linejoin="round">
    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path>
    <polyline points="16 17 21 12 16 7"></polyline>
    <line x1="21" y1="12" x2="9" y2="12"></line>
  </svg>`;

const ICON_SIGNIN = `
  <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
    stroke-linecap="round" stroke-linejoin="round">
    <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"></path>
    <polyline points="10 17 15 12 10 7"></polyline>
    <line x1="15" y1="12" x2="3" y2="12"></line>
  </svg>`;

let currentUser = null;
let lastReport = null;

function decimalToFraction(value, tolerance = 1e-4) {
  if (typeof value !== "number" || !isFinite(value)) return String(value);
  const isNegative = value < 0;
  let x = Math.abs(value);
  if (x < tolerance) return "0";
  if (Math.abs(x - Math.round(x)) < tolerance) {
    const whole = Math.round(x);
    return isNegative && whole !== 0 ? `-${whole}` : `${whole}`;
  }
  let h1 = 1,
    h2 = 0,
    k1 = 0,
    k2 = 1,
    b = x;
  let num = 1,
    den = 1;
  for (let i = 0; i < 30; i++) {
    const a = Math.floor(b);
    const h = a * h1 + h2;
    const k = a * k1 + k2;
    h2 = h1;
    h1 = h;
    k2 = k1;
    k1 = k;
    num = h;
    den = k;
    if (Math.abs(x - num / den) < tolerance) break;
    const frac = b - a;
    if (frac < 1e-12) break;
    b = 1 / frac;
  }
  if (den === 1) {
    return isNegative ? `-${num}` : `${num}`;
  }
  const whole = Math.floor(num / den);
  const rem = num - whole * den;
  let result;
  if (whole === 0) {
    result = `${num}/${den}`;
  } else {
    result = `${whole} ${rem}/${den}`;
  }
  return isNegative ? `-${result}` : result;
}

// up1
function formatNum(n) {
  if (!chkFractions.checked) return n;
  const t = decimalToFraction(n);
  const m = t.match(/^(-?)(\d+) (\d+)\/(\d+)$/);
  return m ? `${m[1]}${+m[2] * +m[4] + +m[3]}/${m[4]}` : t;
}

// up2
function formatCoef(b) {
  const t = String(formatNum(b));
  return /[ /]/.test(t) ? `(${t})` : t;
}

// up3
function formatM(a, b) {
  const sign = b < 0 ? "-" : "";
  const mag = Math.abs(b);
  let out = mag === 1 ? `${sign}M` : `${sign}${formatCoef(mag)}M`;
  if (Math.abs(a) > 1e-9) {
    out += a < 0 ? ` - ${formatNum(Math.abs(a))}` : ` + ${formatNum(a)}`;
  }
  return out;
}

function isSymbolic(val) {
  return val !== null && typeof val === "object";
}

// up4
function cellSign(val) {
  if (isSymbolic(val)) return val.b !== 0 ? Math.sign(val.b) : Math.sign(val.a);
  return typeof val === "number" ? Math.sign(val) : 0;
}

function formatValue(val) {
  if (isSymbolic(val)) return formatM(val.a, val.b);
  if (typeof val !== "number") return val;
  return chkFractions.checked ? decimalToFraction(val) : val;
}

const matrixPanel = document.getElementById("matrix-panel");
const objWrapper = document.getElementById("obj-wrapper");
const consWrapper = document.getElementById("cons-wrapper");

let totalVars = 2;
let totalCons = 3;

const stepLinks = document.querySelectorAll(".step-link");
const contentPanels = document.querySelectorAll(".content-panel");

stepLinks.forEach((link) => {
  link.addEventListener("click", () => {
    stepLinks.forEach((l) => l.classList.remove("active"));
    link.classList.add("active");

    contentPanels.forEach((p) => (p.style.display = "none"));
    const targetId = link.getAttribute("data-target");
    document.getElementById(targetId).style.display = "block";
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
});

btnInit.addEventListener("click", () => {
  const v = parseInt(document.getElementById("vars-count").value) || 2;
  const c = parseInt(document.getElementById("cons-count").value) || 3;
  buildMatrixInputs(v, c);
});

function buildMatrixInputs(v, c) {
  totalVars = v;
  totalCons = c;

  let objHTML = `<strong>Z = </strong>`;
  for (let j = 0; j < v; j++) {
    objHTML += `
      <div class="cell-group">
        <input type="number" step="any" class="in-matrix raw-obj" value="0">
        <span>x<sub>${j + 1}</sub></span>
        ${j < v - 1 ? "<span>+</span>" : ""}
      </div>`;
  }
  objWrapper.innerHTML = objHTML;

  let consHTML = "";
  for (let i = 0; i < c; i++) {
    consHTML += `<div class="matrix-row" data-row="${i}">`;
    for (let j = 0; j < v; j++) {
      consHTML += `
        <div class="cell-group">
          <input type="number" step="any" class="in-matrix raw-a" data-col="${j}" value="0">
          <span>x<sub>${j + 1}</sub></span>
          ${j < v - 1 ? "<span>+</span>" : ""}
        </div>`;
    }
    consHTML += `
      <select class="sel-sign raw-type">
        <option value="<=">&le;</option>
        <option value=">=">&ge;</option>
        <option value="=">=</option>
      </select>
      <input type="number" step="any" class="in-matrix raw-b rhs-input" value="0">
    </div>`;
  }
  consWrapper.innerHTML = consHTML;
}

btnSample.addEventListener("click", () => {
  document.getElementById("vars-count").value = 2;
  document.getElementById("cons-count").value = 3;
  document.getElementById("opt-goal").value = "max";
  buildMatrixInputs(2, 3);

  const objFields = document.querySelectorAll(".raw-obj");
  objFields[0].value = -7;
  objFields[1].value = 4;

  const dataset = [
    { a: [5, -2], t: ">=", b: 0 },
    { a: [1, -6], t: "<=", b: 0 },
    { a: [1, 1], t: "<=", b: 7 },
  ];

  const rows = consWrapper.querySelectorAll(".matrix-row");
  rows.forEach((row, idx) => {
    row
      .querySelectorAll(".raw-a")
      .forEach((el, colIdx) => (el.value = dataset[idx].a[colIdx]));
    row.querySelector(".raw-type").value = dataset[idx].t;
    row.querySelector(".raw-b").value = dataset[idx].b;
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// SOLVER & HISTORY SAVE
// ─────────────────────────────────────────────────────────────────────────────
async function runSolver(payload, saveToDb = true) {
  try {
    const response = await fetch(BACKEND_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const report = await response.json();
    lastReport = report;
    renderReport(report);

    if (saveToDb && currentUser && window.sb) {
      await saveCalculationToHistory(payload, report);
    }
  } catch (err) {
    alert(
      "Could not establish connection link with backend calculation instance.",
    );
  }
}

async function saveCalculationToHistory(payload, report) {
  const zPreview =
    report.status === "Optimal" && typeof report.z === "number"
      ? Number(report.z.toFixed(4)).toString()
      : "—";

  const { error } = await window.sb.from("calculations").insert({
    user_id: currentUser.id,
    n: payload.obj.length,
    m: payload.constraints.length,
    is_max: payload.isMax,
    obj: payload.obj,
    constraints: payload.constraints,
    rhs: payload.rhs,
    types: payload.types,
    status: report.status || "Unknown",
    z_preview: zPreview,
  });

  if (error) {
    console.error("Failed to save calculation:", error);
  }
}

btnCalculate.addEventListener("click", async () => {
  const isMax = document.getElementById("opt-goal").value === "max";
  const obj = Array.from(document.querySelectorAll(".raw-obj")).map(
    (el) => parseFloat(el.value) || 0,
  );
  const rhs = Array.from(document.querySelectorAll(".raw-b")).map(
    (el) => parseFloat(el.value) || 0,
  );
  const types = Array.from(document.querySelectorAll(".raw-type")).map(
    (el) => el.value,
  );

  const constraints = Array.from({ length: totalCons }, () =>
    new Array(totalVars).fill(0),
  );
  consWrapper.querySelectorAll(".matrix-row").forEach((row, i) => {
    row.querySelectorAll(".raw-a").forEach((el, j) => {
      constraints[i][j] = parseFloat(el.value) || 0;
    });
  });

  await runSolver({ obj, constraints, rhs, types, isMax }, true);
});

// ─────────────────────────────────────────────────────────────────────────────
// AUTH & HISTORY DROPDOWN
// ─────────────────────────────────────────────────────────────────────────────
function updateAuthUI(user) {
  currentUser = user || null;
  if (currentUser) {
    btnAuthAction.innerHTML = ICON_LOGOUT;
    btnAuthAction.classList.add("is-logout");
    btnAuthAction.title = `Log Out (${currentUser.email})`;
    btnAuthAction.setAttribute("aria-label", "Log Out");
  } else {
    btnAuthAction.innerHTML = ICON_SIGNIN;
    btnAuthAction.classList.remove("is-logout");
    btnAuthAction.title = "Sign In";
    btnAuthAction.setAttribute("aria-label", "Sign In");
    if (btnClearHistory) btnClearHistory.hidden = true;
  }
}

btnAuthAction.addEventListener("click", async () => {
  if (currentUser && window.sb) {
    await window.sb.auth.signOut();
    window.location.href = "login.html";
  } else {
    window.location.href = "login.html";
  }
});

function closeHistoryDropdown() {
  historyDropdown.hidden = true;
  btnHistory.setAttribute("aria-expanded", "false");
}

function formatHistoryDate(isoString) {
  const d = new Date(isoString);
  return d.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function loadHistoryRecord(item) {
  document.getElementById("vars-count").value = item.n;
  document.getElementById("cons-count").value = item.m;
  document.getElementById("opt-goal").value = item.is_max ? "max" : "min";
  buildMatrixInputs(item.n, item.m);

  const objFields = document.querySelectorAll(".raw-obj");
  item.obj.forEach((val, idx) => {
    if (objFields[idx]) objFields[idx].value = val;
  });

  const rows = consWrapper.querySelectorAll(".matrix-row");
  rows.forEach((row, i) => {
    row.querySelectorAll(".raw-a").forEach((el, j) => {
      el.value = item.constraints[i]?.[j] ?? 0;
    });
    row.querySelector(".raw-type").value = item.types[i] ?? "<=";
    row.querySelector(".raw-b").value = item.rhs[i] ?? 0;
  });

  closeHistoryDropdown();

  runSolver(
    {
      obj: item.obj,
      constraints: item.constraints,
      rhs: item.rhs,
      types: item.types,
      isMax: item.is_max,
    },
    false,
  );
}

async function clearCalculationHistory() {
  if (!currentUser || !window.sb || !btnClearHistory) return;

  const ok = window.confirm(
    "Delete all saved calculations from your history? This cannot be undone.",
  );
  if (!ok) return;

  btnClearHistory.disabled = true;
  btnClearHistory.textContent = "Clearing...";

  const { error } = await window.sb
    .from("calculations")
    .delete()
    .eq("user_id", currentUser.id);

  btnClearHistory.disabled = false;
  btnClearHistory.textContent = "Clear";

  if (error) {
    console.error("Failed to clear history:", error);
    historyList.innerHTML = `<p class="history-empty">Error: ${error.message}</p>`;
    return;
  }

  btnClearHistory.hidden = true;
  historyList.innerHTML = `
    <p class="history-empty">
      History cleared. Run a problem to save new calculations.
    </p>`;
}

if (btnClearHistory) {
  btnClearHistory.addEventListener("click", async (e) => {
    e.stopPropagation();
    await clearCalculationHistory();
  });
}

async function fetchAndRenderHistory() {
  if (btnClearHistory) btnClearHistory.hidden = true;

  if (!currentUser || !window.sb) {
    historyList.innerHTML = `
      <p class="history-empty">
        <a href="login.html">Sign in</a> to view and re-run your last ${HISTORY_LIMIT} calculations.
      </p>`;
    return;
  }

  historyList.innerHTML = `<p class="history-empty">Loading history...</p>`;

  const { data, error } = await window.sb
    .from("calculations")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(HISTORY_LIMIT);

  if (error) {
    console.error("History fetch error:", error);
    historyList.innerHTML = `<p class="history-empty">Error: ${error.message}</p>`;
    return;
  }

  if (!data || data.length === 0) {
    historyList.innerHTML = `
      <p class="history-empty">
        No saved calculations yet. Run a problem to see it here.
      </p>`;
    return;
  }

  if (btnClearHistory) btnClearHistory.hidden = false;

  historyList.innerHTML = "";
  data.forEach((item) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "history-item";

    const isOpt = item.status === "Optimal";
    const goalLabel = item.is_max ? "Max Z" : "Min Z";
    const titleText = isOpt ? `${goalLabel} = ${item.z_preview}` : goalLabel;

    btn.innerHTML = `
      <div class="history-item-top">
        <span>${titleText}</span>
        <span class="history-status ${isOpt ? "opt" : "fail"}">${item.status}</span>
      </div>
      <span class="history-item-meta">
        ${item.n} vars &bull; ${item.m} constraints &bull; ${formatHistoryDate(item.created_at)}
      </span>
    `;

    btn.addEventListener("click", () => loadHistoryRecord(item));
    historyList.appendChild(btn);
  });
}

btnHistory.addEventListener("click", async (e) => {
  e.stopPropagation();
  const willOpen = historyDropdown.hidden;
  if (willOpen) {
    historyDropdown.hidden = false;
    btnHistory.setAttribute("aria-expanded", "true");
    await fetchAndRenderHistory();
  } else {
    closeHistoryDropdown();
  }
});

document.addEventListener("click", (e) => {
  if (!historyDropdown.hidden && !e.target.closest(".history-wrapper")) {
    closeHistoryDropdown();
  }
});

(async function initAuth() {
  if (!window.sb) return;
  const { data } = await window.sb.auth.getSession();
  updateAuthUI(data?.session?.user);

  window.sb.auth.onAuthStateChange((_event, session) => {
    updateAuthUI(session?.user);
  });
})();

// ─────────────────────────────────────────────────────────────────────────────
// REPORT RENDERER
// ─────────────────────────────────────────────────────────────────────────────
function renderReport(report) {
  const tablesArea = document.getElementById("tables-display-area");
  const solutionArea = document.getElementById("solution-display-area");

  tablesArea.innerHTML = "";
  solutionArea.innerHTML = "";

  if (report.status === "Optimal") {
    solutionArea.innerHTML = `
      <span class="badge badge-opt">✦ Optimal Solution Found</span>
      <div class="solution-primary-grid">
        <div class="solution-z-card">
          <span class="sol-label">Optimal Value</span>
          <div class="sol-z-val">${formatValue(report.z)}</div>
          <span class="sol-sublabel">Z &mdash; Objective Function</span>
        </div>
      </div>
      <h4 class="sub-heading sol-vars-heading">Decision Variables</h4>
      <div class="solution-vars-grid">
        ${report.x
          .map(
            (val, idx) => `
          <div class="sol-var-card">
            <span class="sol-var-label">x<sub>${idx + 1}</sub></span>
            <div class="sol-var-val">${formatValue(val)}</div>
          </div>
        `,
          )
          .join("")}
      </div>
    `;

    if (report.history && report.history.length > 0) {
      report.history.forEach((step, stepIdx) => {
        const isInitial = step.title.includes("Initial");
        tablesArea.innerHTML += `
          <div class="tableau-step-container">
            <div class="tableau-step-header">
              <span class="tableau-step-badge ${isInitial ? "badge-initial" : "badge-iter"}">${isInitial ? "◈ Setup" : "⟳ Iter " + stepIdx}</span>
              <h5 class="tableau-step-title">${step.title}</h5>
            </div>
            <div class="tableau-scroll-wrapper">
              <table class="tableau-data-table">
                <thead>
                  <tr>
                    <th class="th-basis">Basis</th>
                    ${step.headers.map((h) => `<th>${h}</th>`).join("")}
                  </tr>
                </thead>
                <tbody>
                  ${step.matrix
                    .map((row, rIdx) => {
                      const isZRow = rIdx === step.matrix.length - 1;
                      return `
                      <tr class="${isZRow ? "tr-zrow" : ""}">
                        <td class="td-basis">${step.rowLabels[rIdx]}</td>
                        ${row
                          .map((val, cIdx) => {
                            const isRhs = cIdx === row.length - 1;
                            const sg = cellSign(val);
                            const isNeg = sg < 0;
                            const isPos = sg > 0 && val !== 1;
                            const isZero =
                              typeof val === "number" && val === 0;
                            let cls = isRhs ? "td-rhs" : "";
                            if (!isRhs) {
                              if (isNeg) cls += " td-neg";
                              else if (isZero) cls += " td-zero";
                              else if (isPos) cls += " td-pos";
                            }
                            return `<td class="${cls.trim()}">${formatValue(val)}</td>`;
                          })
                          .join("")}
                      </tr>`;
                    })
                    .join("")}
                </tbody>
              </table>
            </div>
          </div>
        `;
      });
    }

    document.getElementById("link-tables").click();
  } else {
    solutionArea.innerHTML = `
      <span class="badge badge-fail">&#x2715; Solution State: ${report.status}</span>
      <p class="no-solution-msg">No feasible solution exists for the given constraints.</p>
    `;
    tablesArea.innerHTML = `<p class="no-solution-msg">No tableau records &mdash; model is ${report.status.toLowerCase()}.</p>`;
    document.getElementById("link-solution").click();
  }
}

chkFractions.addEventListener("change", () => {
  if (lastReport) renderReport(lastReport);
});

buildMatrixInputs(2, 3);