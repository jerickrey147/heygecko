// Lets Blink clients turn a normal HeyGecko link (/analysis?q=...) into the token-check Action.
const HEADERS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET,POST,PUT,OPTIONS", "Access-Control-Allow-Headers": "Content-Type, Authorization, Content-Encoding, Accept-Encoding" };

export const GET = () =>
  Response.json({ rules: [{ pathPattern: "/analysis", apiPath: "/api/actions/check" }, { pathPattern: "/api/actions/**", apiPath: "/api/actions/**" }] }, { headers: HEADERS });
export const OPTIONS = () => new Response(null, { status: 204, headers: HEADERS });
