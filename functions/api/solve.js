import SimplexEngine from "../../back/solver.mjs";

const JSON_HEADERS = {
  "Content-Type": "application/json",
};

export async function onRequestPost(context) {
  try {
    const body = await context.request.json();
    const { obj, constraints, rhs, types, isMax } = body || {};

    if (!obj || !constraints || !rhs || !types) {
      return new Response(
        JSON.stringify({
          status: "Error",
          message: "Missing structural parameters.",
        }),
        { status: 400, headers: JSON_HEADERS },
      );
    }

    const engine = new SimplexEngine(obj, constraints, rhs, types, isMax);
    const evaluation = engine.solve();

    return new Response(JSON.stringify(evaluation), {
      status: 200,
      headers: JSON_HEADERS,
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ status: "Error", message: err.message }),
      { status: 500, headers: JSON_HEADERS },
    );
  }
}

export async function onRequest() {
  return new Response(
    JSON.stringify({ status: "Error", message: "Method Not Allowed" }),
    { status: 405, headers: JSON_HEADERS },
  );
}