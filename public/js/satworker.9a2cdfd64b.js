// Computes the real position of every active satellite (SGP4, satellite.js) off the main thread.
// Messages in:  {type:'init', tle:'line1\nline2\n...'}   then   {type:'tick', t:<ms since 1970>}
// Messages out: {type:'pos', t, pos:Float32Array(n*3)} in the globe's frame (Earth radius = 1,
//               same mapping as ll2v in core.js); satellites that can't be computed (decayed,
//               bad elements) are parked at the origin, hidden inside the Earth.
importScripts('/vendor/satellite-5.0.0.min.js');
let recs = [];
const D = Math.PI / 180, RE = 6371;
self.onmessage = e => {
  const m = e.data;
  if (m.type === 'init') {
    const L = m.tle.split('\n'); recs = [];
    for (let i = 0; i + 1 < L.length; i += 2) { try { recs.push(satellite.twoline2satrec(L[i], L[i + 1])); } catch (err) { recs.push(null); } }
    self.postMessage({ type: 'ready', n: recs.length });
  } else if (m.type === 'tick') {
    const date = new Date(m.t), gmst = satellite.gstime(date), n = recs.length, pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const r = recs[i]; if (!r) continue;
      const pv = satellite.propagate(r, date); const p = pv && pv.position;
      if (!p || !isFinite(p.x)) continue;
      const g = satellite.eciToGeodetic(p, gmst);
      if (!(g.height > 80)) continue;                     // below 80 km it has re-entered
      const lat = g.latitude / D, lon = satellite.degreesLong(g.longitude), rr = 1 + g.height / RE;
      const phi = (90 - lat) * D, th = (lon + 180) * D, s = Math.sin(phi);
      pos[i * 3] = -rr * s * Math.cos(th); pos[i * 3 + 1] = rr * Math.cos(phi); pos[i * 3 + 2] = rr * s * Math.sin(th);
    }
    self.postMessage({ type: 'pos', t: m.t, pos }, [pos.buffer]);
  }
};
