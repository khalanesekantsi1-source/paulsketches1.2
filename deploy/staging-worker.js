// The Cloudflare Worker behind https://staging.paulsketches.dartcloud.tech. Cloudflare's free certificate only covers names
// one level deep (*.dartcloud.tech), but a Worker gets one for its own address. This one passes everything on to the
// tunnel's address for staging. main doesn't go through it.
const STAGING = "paulsketches-staging.dartcloud.tech";

export default {
  fetch(request) {
    const url = new URL(request.url);
    if (url.protocol === "http:") {
      url.protocol = "https:";
      return Response.redirect(url.href, 307);
    }
    const headers = new Headers(request.headers);
    headers.set("x-forwarded-host", url.host);
    url.hostname = STAGING;
    // Redirects are the visitor's to follow.
    return fetch(new Request(url, { method: request.method, headers, body: request.body, redirect: "manual" }));
  },
};
