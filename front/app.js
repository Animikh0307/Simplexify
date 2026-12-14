const isLocal =
  window.location.hostname === "localhost" ||
  window.location.hostname === "127.0.0.1" ||
  window.location.protocol === "file:";

const BACKEND_URL = isLocal
  ? "http://localhost:5000/api/solve"
  : "/api/solve";

const btnInit = document.getElementById("btn-init");
const btnCalculate = document.getElementById("btn-calculate");
const btnSample = document.getElementById("btn-sample");
const chkFractions = document.getElementById("chk-fractions");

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
function formatValue(val) {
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
  totalVars = parseInt(document.getElementById("vars-count").value) || 2;
  totalCons = parseInt(document.getElementById("cons-count").value) || 3;
  buildMatrixInputs(totalVars, totalCons);
});

function buildMatrixInputs(v, c) {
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
  try {
    const response = await fetch(BACKEND_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ obj, constraints, rhs, types, isMax }),
    });
    const report = await response.json();
    lastReport = report;
    renderReport(report);
  } catch (err) {
    alert(
      "Could not establish connection link with backend calculation instance.",
    );
  }
});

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
                                        const isZRow =
                                          rIdx === step.matrix.length - 1;
                                        return `
                                        <tr class="${isZRow ? "tr-zrow" : ""}">
                                            <td class="td-basis">${step.rowLabels[rIdx]}</td>
                                            ${row
                                              .map((val, cIdx) => {
                                                const isRhs =
                                                  cIdx === row.length - 1;
                                                const isNeg =
                                                  typeof val === "number" &&
                                                  val < 0;
                                                const isPos =
                                                  typeof val === "number" &&
                                                  val > 0 &&
                                                  val !== 1;
                                                const isZero = val === 0;
                                                let cls = isRhs ? "td-rhs" : "";
                                                if (!isRhs) {
                                                  if (isNeg) cls += " td-neg";
                                                  else if (isZero)
                                                    cls += " td-zero";
                                                  else if (isPos)
                                                    cls += " td-pos";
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
