const SimplexEngine = require("../../back/solver");

exports.handler = async (event) => {
  if (event.httpMethod !== "POST") {
    return {
      statusCode: 405,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "Error", message: "Method Not Allowed" }),
    };
  }

  try {
    const { obj, constraints, rhs, types, isMax } = JSON.parse(
      event.body || "{}",
    );

    if (!obj || !constraints || !rhs || !types) {
      return {
        statusCode: 400,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: "Error",
          message: "Missing structural parameters.",
        }),
      };
    }

    const engine = new SimplexEngine(obj, constraints, rhs, types, isMax);
    const evaluation = engine.solve();

    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(evaluation),
    };
  } catch (err) {
    return {
      statusCode: 500,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "Error", message: err.message }),
    };
  }
};