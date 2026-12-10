export const runtime = "nodejs";

function paused() {
  return Response.json({ error: "Website copy sync is paused for repair" }, { status: 503, headers: { "Cache-Control": "no-store" } });
}

export const GET = paused;
export const POST = paused;
