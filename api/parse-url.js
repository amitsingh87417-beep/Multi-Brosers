function parseYouTubeUrl(urlStr) {
  try {
    const parsed = new URL(urlStr);
    const host = parsed.hostname.replace('www.', '').toLowerCase();

    if (host === 'youtu.be') {
      const id = parsed.pathname.slice(1).split('/')[0];
      return id || null;
    }

    if (host === 'youtube.com' || host === 'm.youtube.com') {
      if (parsed.pathname === '/watch') {
        return parsed.searchParams.get('v');
      }
      if (parsed.pathname.startsWith('/shorts/')) {
        return parsed.pathname.split('/shorts/')[1].split('/')[0];
      }
      if (parsed.pathname.startsWith('/live/')) {
        return parsed.pathname.split('/live/')[1].split('/')[0];
      }
      if (parsed.pathname.startsWith('/embed/')) {
        return parsed.pathname.split('/embed/')[1].split('/')[0];
      }
    }
  } catch (e) {
    return null;
  }
  return null;
}

module.exports = (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  let { url, mute = true, autoplay = false, useProxy = false } = req.body || {};
  if (!url || typeof url !== 'string') {
    return res.status(400).json({ error: 'Valid URL is required' });
  }

  url = url.trim();
  if (!/^https?:\/\//i.test(url)) {
    url = 'https://' + url;
  }

  try {
    new URL(url);
  } catch (e) {
    return res.status(400).json({ error: 'Invalid URL format' });
  }

  const ytId = parseYouTubeUrl(url);
  if (ytId) {
    const params = new URLSearchParams({
      rel: '0',
      modestbranding: '1',
      mute: mute ? '1' : '0',
      autoplay: autoplay ? '1' : '0'
    });
    return res.status(200).json({
      type: 'youtube',
      videoId: ytId,
      originalUrl: url,
      embedUrl: `https://www.youtube.com/embed/${ytId}?${params.toString()}`
    });
  }

  const finalEmbedUrl = useProxy
    ? `/api/proxy?url=${encodeURIComponent(url)}`
    : url;

  return res.status(200).json({
    type: 'website',
    originalUrl: url,
    embedUrl: finalEmbedUrl
  });
};
