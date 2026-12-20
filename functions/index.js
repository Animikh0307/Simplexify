export async function onRequestGet(context) {
  const url = new URL(context.request.url);

  // Only intercept the exact root path; leave /index.html, /app.js, etc. alone
  if (url.pathname !== "/") {
    return context.next();
  }

  // Fetch the static login.html asset via context.env.ASSETS
  const loginUrl = new URL("/login.html", context.request.url);
  const response = await context.env.ASSETS.fetch(loginUrl.toString());

  // Return 200 directly so the browser stays on "/" without a 302/308 loop
  return new Response(response.body, {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}