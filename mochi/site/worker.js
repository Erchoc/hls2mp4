export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/download/mochi.apk' || url.pathname === '/mochi.apk') {
      const key = 'mochi-latest.apk';
      if (request.method === 'HEAD') {
        const head = await env.RELEASES.head(key);
        if (!head) return new Response('APK is building, please try again shortly.', { status: 404 });
        return new Response(null, {
          headers: {
            'content-type': 'application/vnd.android.package-archive',
            'content-disposition': 'attachment; filename="Mochi-1.0.0.apk"',
            'content-length': String(head.size),
            'etag': head.httpEtag,
            'cache-control': 'public, max-age=3600',
          },
        });
      }
      const obj = await env.RELEASES.get(key);
      if (!obj) return new Response('APK is building, please try again shortly.', { status: 404 });
      return new Response(obj.body, {
        headers: {
          'content-type': 'application/vnd.android.package-archive',
          'content-disposition': 'attachment; filename="Mochi-1.0.0.apk"',
          'content-length': String(obj.size),
          'etag': obj.httpEtag,
          'cache-control': 'public, max-age=3600',
        },
      });
    }
    return env.ASSETS.fetch(request);
  },
};
