class SimplexEngine {
  constructor(objCoeffs, constraints, rhs, types, isMax = true) {
    this.originalObj = [...objCoeffs];
    this.constraints = constraints.map((row) => [...row]);
    this.rhs = [...rhs];
    this.types = [...types];
    this.isMax = isMax;

    this.n = objCoeffs.length;
    this.m = constraints.length;

    this.obj = isMax ? [...objCoeffs] : objCoeffs.map((c) => -c);

    this.tableau = [];
    this.basis = [];
    this.tableausHistory = [];
    this.zM = []; // Up1
  }

  solve() {
    try {
      for (let i = 0; i < this.m; i++) {
        if (this.rhs[i] < 0) {
          this.rhs[i] = -this.rhs[i];
          this.constraints[i] = this.constraints[i].map((x) => -x);
          if (this.types[i] === "<=") this.types[i] = ">=";
          else if (this.types[i] === ">=") this.types[i] = "<=";
        }
      }

      let slackCount = 0,
        artCount = 0,
        needsBigM = false;
      for (const t of this.types) {
        if (t === "<=") {
          slackCount++;
        } else if (t === ">=") {
          slackCount++;
          artCount++;
          needsBigM = true;
        } else if (t === "=") {
          artCount++;
          needsBigM = true;
        }
      }

      const totalCols = this.n + slackCount + artCount + 1;
      const rhsCol = totalCols - 1;

      this.tableau = Array.from({ length: this.m + 1 }, () =>
        Array(totalCols).fill(0),
      );
      this.basis = new Array(this.m).fill(-1);

      let nextSlack = this.n;
      let nextArt = this.n + slackCount;

      for (let i = 0; i < this.m; i++) {
        for (let j = 0; j < this.n; j++)
          this.tableau[i][j] = this.constraints[i][j];
        this.tableau[i][rhsCol] = this.rhs[i];

        if (this.types[i] === "<=") {
          this.tableau[i][nextSlack] = 1;
          this.basis[i] = nextSlack++;
        } else if (this.types[i] === ">=") {
          this.tableau[i][nextSlack] = -1;
          nextSlack++;
          this.tableau[i][nextArt] = 1;
          this.basis[i] = nextArt++;
        } else {
          this.tableau[i][nextArt] = 1;
          this.basis[i] = nextArt++;
        }
      }

      for (let j = 0; j < this.n; j++) {
        this.tableau[this.m][j] = -this.obj[j];
      }

      // up2
      this.zM = new Array(totalCols).fill(0);
      if (needsBigM) {
        // up3
        let artIdx = this.n + slackCount;
        for (let i = 0; i < this.m; i++) {
          if (this.types[i] === ">=" || this.types[i] === "=") {
            this.zM[artIdx] = 1;
            artIdx++;
          }
        }
        // up3
        for (let i = 0; i < this.m; i++) {
          if (this.types[i] === ">=" || this.types[i] === "=") {
            for (let j = 0; j < totalCols; j++) {
              this.zM[j] -= this.tableau[i][j];
            }
          }
        }
      }

      const headers = [];
      for (let j = 1; j <= this.n; j++) headers.push(`x${j}`);
      for (let j = 1; j <= slackCount; j++) headers.push(`s${j}`);
      for (let j = 1; j <= artCount; j++) headers.push(`A${j}`);
      headers.push("RHS");

      const label = needsBigM ? "Big-M Method" : "Standard Simplex";

      const status = this._optimize(label, headers);

      if (status === "Unbounded")
        return {
          status: "Unbounded",
          z: null,
          x: [],
          history: this.tableausHistory,
        };
      if (status === "IterLimit")
        return {
          status: "Iteration limit reached",
          z: null,
          x: [],
          history: this.tableausHistory,
        };

      if (needsBigM) {
        for (let i = 0; i < this.m; i++) {
          if (
            this.basis[i] >= this.n + slackCount &&
            this.tableau[i][rhsCol] > 1e-6
          ) {
            return {
              status: "Infeasible",
              z: null,
              x: [],
              history: this.tableausHistory,
            };
          }
        }
      }

      return this._extractResults(rhsCol);
    } catch (err) {
      return {
        status: "Error",
        message: err.message,
        z: null,
        x: [],
        history: [],
      };
    }
  }

  _optimize(label, headers) {
    const MAX_ITER = 200;
    this._logTableau(`${label} – Initial Tableau`, headers);

    for (let iter = 1; iter <= MAX_ITER; iter++) {
      const col = this._choosePivotCol();
      if (col === -1) return "Optimal";

      const row = this._choosePivotRow(col);
      if (row === -1) return "Unbounded";

      this._pivot(row, col);
      this._logTableau(`${label} – Iteration ${iter}`, headers);
    }
    return "IterLimit";
  }

  // up4
  _choosePivotCol() {
    const EPS = 1e-8;
    let col = -1,
      bestA = 0,
      bestB = 0;
    const len = this.tableau[0].length - 1;
    for (let j = 0; j < len; j++) {
      const a = this.tableau[this.m][j];
      const b = this.zM[j];
      const negative = b < -EPS || (Math.abs(b) <= EPS && a < -EPS);
      if (!negative) continue;
      const better =
        col === -1 ||
        b < bestB - EPS ||
        (Math.abs(b - bestB) <= EPS && a < bestA);
      if (better) {
        col = j;
        bestA = a;
        bestB = b;
      }
    }
    return col;
  }

  _choosePivotRow(col) {
    let minRatio = Infinity,
      row = -1;
    const rhsCol = this.tableau[0].length - 1;
    for (let i = 0; i < this.m; i++) {
      if (this.tableau[i][col] > 1e-8) {
        const ratio = this.tableau[i][rhsCol] / this.tableau[i][col];
        if (ratio < minRatio - 1e-10) {
          minRatio = ratio;
          row = i;
        } else if (Math.abs(ratio - minRatio) <= 1e-10) {
          if (row === -1 || this.basis[i] < this.basis[row]) row = i;
        }
      }
    }
    return row;
  }

  _pivot(r, c) {
    const pivot = this.tableau[r][c];
    const cols = this.tableau[0].length;
    for (let j = 0; j < cols; j++) this.tableau[r][j] /= pivot;
    for (let i = 0; i < this.m; i++) {
      if (i === r) continue;
      const f = this.tableau[i][c];
      if (Math.abs(f) < 1e-14) continue;
      for (let j = 0; j < cols; j++)
        this.tableau[i][j] -= f * this.tableau[r][j];
    }
    // up5
    const fa = this.tableau[this.m][c];
    const fb = this.zM[c];
    for (let j = 0; j < cols; j++) {
      this.tableau[this.m][j] -= fa * this.tableau[r][j];
      this.zM[j] -= fb * this.tableau[r][j];
    }
    this.basis[r] = c;
  }

  _logTableau(title, headers) {
    const rowLabels = this.basis.map((idx) =>
      idx >= 0 && headers[idx] ? headers[idx] : `v${idx}`,
    );
    rowLabels.push("Z");

    this.tableausHistory.push({
      title,
      headers: [...headers],
      rowLabels,
      matrix: this.tableau.map((row, i) =>
        row.map((val, j) => {
          const clean = (v) => {
            if (!isFinite(v) || Math.abs(v) > 1e8) return "∞";
            const r = Number(v.toFixed(4));
            return r === 0 ? 0 : r;
          };
          if (i === this.m && Math.abs(this.zM[j]) > 1e-9) {
            // up6
            return { a: clean(val), b: clean(this.zM[j]) };
          }
          return clean(val);
        }),
      ),
    });
  }

  _extractResults(rhsCol) {
    const x = new Array(this.n).fill(0);
    for (let i = 0; i < this.m; i++) {
      const b = this.basis[i];
      if (b >= 0 && b < this.n) x[b] = this.tableau[i][rhsCol];
    }
    for (let j = 0; j < this.n; j++) if (Math.abs(x[j]) < 1e-8) x[j] = 0;
    let trueZ = 0;
    for (let j = 0; j < this.n; j++) trueZ += this.originalObj[j] * x[j];
    return {
      status: "Optimal",
      z: Number(trueZ.toFixed(4)),
      x: x.map((v) => Number(v.toFixed(4))),
      history: this.tableausHistory,
    };
  }
}

module.exports = SimplexEngine;