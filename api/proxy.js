module.exports = async (req, res) => {
  const targetUrl = req.query.url;
  if (!targetUrl || typeof targetUrl !== 'string') {
    return res.status(400).send('Missing ?url= parameter');
  }

  let parsedUrl;
  try {
    parsedUrl = new URL(targetUrl);
    if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
      return res.status(400).send('Only http and https URLs are allowed');
    }
  } catch (err) {
    return res.status(400).send('Invalid URL');
  }

  try {
    const response = await fetch(parsedUrl.href, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9'
      },
      redirect: 'follow'
    });

    const contentType = response.headers.get('content-type') || 'text/html; charset=utf-8';
    res.setHeader('Content-Type', contentType);
    // Do NOT forward X-Frame-Options or Content-Security-Policy so the page can load in iframe
    res.setHeader('X-Proxied-By', 'MultiView-Pro-v3');

    if (contentType.includes('text/html')) {
      let html = await response.text();
      const baseTag = `<base href="${parsedUrl.origin}${parsedUrl.pathname.endsWith('/') ? parsedUrl.pathname : parsedUrl.pathname.replace(/[^/]*$/, '')}" target="_self">`;

      if (/<head[^>]*>/i.test(html)) {
        html = html.replace(/<head[^>]*>/i, (match) => `${match}\n${baseTag}`);
      } else {
        html = `${baseTag}\n${html}`;
      }

      // Remove meta CSP or frame-busting meta tags if present
      html = html.replace(/<meta[^>]*http-equiv=["']?Content-Security-Policy["']?[^>]*>/gi, '');
      return res.status(response.status).send(html);
    }

    const buffer = Buffer.from(await response.arrayBuffer());
    return res.status(response.status).send(buffer);
  } catch (err) {
    return res.status(502).send(`
      <html>
        <body style="background:#0b0f19;color:#e8eefc;font-family:sans-serif;padding:24px;text-align:center;">
          <h3>Website Proxy Error</h3>
          <p style="color:#8b9bb8;font-size:14px;">Is website ne proxy request block kar di ya timeout ho gaya.</p>
          <a href="${parsedUrl.href}" target="_blank" rel="noopener noreferrer"
             style="display:inline-block;margin-top:12px;padding:8px 14px;background:#3b82f6;color:#fff;border-radius:6px;text-decoration:none;">
            Open Directly in New Tab ↗
          </a>
        </body>
      </html>
    `);
  }
};
