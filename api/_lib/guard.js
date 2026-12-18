// Shared protection for every /api endpoint. (Files in folders starting with _ are not turned into endpoints.)
//  - Read-only: anything but GET or HEAD is refused.
//  - No query strings: /api/craft?x=123 is redirected to /api/craft. Otherwise anyone could add
//    random ?x= values to skip the CDN cache and make the function hammer NASA JPL, CelesTrak
//    and Launch Library 2 (which would get this site rate-limited or blocked).
//  - Responses are plain JSON that browsers must not reinterpret, and never embeddable as a page.
export function guard(req, res){
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'");
  res.setHeader('Access-Control-Allow-Origin', '*');
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD'); res.setHeader('Cache-Control', 'no-store');
    res.status(405).json({ error: 'Method not allowed' }); return false;
  }
  const url = req.url || '';
  const q = url.indexOf('?');
  if (q !== -1) {
    res.setHeader('Location', url.slice(0, q)); res.setHeader('Cache-Control', 'public, max-age=86400');
    res.status(308).end(); return false;
  }
  return true;
}
