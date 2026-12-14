# Simplexify

A web-based Linear Programming solver that shows its work. Enter an objective function and constraints, and Simplexify solves the problem with the **Simplex** or **Big-M** method, displaying every tableau along the way.

## Features

- **Maximization and minimization** problems
- **Mixed constraints** (`≤`, `≥`, `=`), including negative right-hand sides
- **Automatic method selection**: Standard Simplex when all constraints are `≤` (after normalization), Big-M otherwise
- **Step-by-step tableaus** from the initial setup through each pivot
- **Fraction view** to switch between decimals and mixed fractions
- **Built-in demo problem** for a quick trial
- **Outcome detection** for optimal, infeasible and unbounded models

## Tech Stack

| Layer    | Technology                   |
|----------|------------------------------|
| Frontend | HTML, CSS, vanilla JavaScript |
| Backend  | Node.js, Express 5, CORS     |
| Solver   | Custom JavaScript class (no external math libraries) |

## Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) 18 or later
- npm
- A modern web browser

### Installation

```bash
cd Simplexify/back
npm install
```

### Running the application

1. Start the backend:

   ```bash
   npm start
   ```

   The API listens on `http://localhost:5000`.

2. Open `front/index.html` in your browser. No build step is needed.

> **Changing the port:** the server reads the `PORT` environment variable. If you change it, also update `BACKEND_URL` in `front/app.js`. On macOS, AirPlay Receiver may already be using port 5000.

## Usage

1. Choose the number of decision variables (2–3), the number of constraints (2–3) and the goal (maximize or minimize).
2. Click **Generate Workspace**.
3. Enter the coefficients, constraint signs and right-hand side values.
4. Click **Execute Big M/Simplex**.
5. Review the iterations under **The Tables** and the result under **Solution**.

All variables are assumed to be non-negative (`xᵢ ≥ 0`).

### Example

The **Inject Demo Suite** button loads this problem:

```
Maximize   Z = -7x1 + 4x2
Subject to 5x1 - 2x2 >= 0
            x1 - 6x2 <= 0
            x1 +  x2 <= 7
            x1, x2   >= 0
```

**Solution:** `Z = 6` at `x1 = 2`, `x2 = 5`

## API Reference

### `POST /api/solve`

**Request body**

| Field         | Type         | Description |
|---------------|--------------|-------------|
| `obj`         | `number[]`   | Objective function coefficients |
| `constraints` | `number[][]` | Constraint coefficient matrix, one row per constraint |
| `rhs`         | `number[]`   | Right-hand side values |
| `types`       | `string[]`   | `"<="`, `">="` or `"="` for each constraint |
| `isMax`       | `boolean`    | `true` to maximize (default), `false` to minimize |

**Example**

```bash
curl -X POST http://localhost:5000/api/solve \
  -H "Content-Type: application/json" \
  -d '{"obj":[3,5],"constraints":[[1,0],[0,2],[3,2]],"rhs":[4,12,18],"types":["<=","<=","<="],"isMax":true}'
```

**Response** (`history` shortened)

```json
{
  "status": "Optimal",
  "z": 36,
  "x": [2, 6],
  "history": [
    {
      "title": "Standard Simplex – Initial Tableau",
      "headers": ["x1", "x2", "s1", "s2", "s3", "RHS"],
      "rowLabels": ["s1", "s2", "s3", "Z"],
      "matrix": [[1, 0, 1, 0, 0, 4], [0, 2, 0, 1, 0, 12], [3, 2, 0, 0, 1, 18], [-3, -5, 0, 0, 0, 0]]
    }
  ]
}
```

`status` is one of `Optimal`, `Infeasible`, `Unbounded`, `Iteration limit reached` or `Error`. A request missing `obj`, `constraints`, `rhs` or `types` returns HTTP `400`.

## Project Structure

```
Simplexify/
├── back/
│   ├── server.js       # Express server and API route
│   ├── solver.js       # SimplexEngine: Simplex and Big-M logic
│   └── package.json
└── front/
    ├── index.html      # Application layout
    ├── app.js          # Input handling, API calls, rendering
    └── style.css       # Styling
```

## How It Works

1. Rows with a negative right-hand side are multiplied by −1.
2. Slack, surplus and artificial variables are added as required.
3. Artificial variables are penalized with `M = 1,000,000`.
4. The most negative value in the Z-row selects the entering column, and the minimum ratio test selects the leaving row.
5. Pivoting repeats until the solution is optimal or unbounded, or 200 iterations are reached.

Minimization is handled by negating the objective and maximizing.

## Limitations

- The interface supports up to 3 variables and 3 constraints.
- Big-M uses a fixed numeric penalty, so very large coefficients may cause precision problems. Tableau values above 10⁸ in magnitude are shown as `∞`.
- There is no dedicated anti-cycling rule, and alternative optimal solutions are not reported.
- The API does not validate array dimensions or value types, and accepts requests from any origin. Harden it before public deployment.
- There are no automated tests yet.

## Contributing

Contributions are welcome. Fork the repository, create a feature branch and open a pull request describing your change.

## License

`back/package.json` declares the ISC license.
