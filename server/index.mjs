import express from 'express';
import cors from 'cors';
import { spawn } from 'node:child_process';

const app = express();
app.use(cors());
app.use(express.json());

function runYtDlp(args, timeoutMs = 30000) {
  return new Promise((resolve, reject) => {
    const proc = spawn('yt-dlp', args, { windowsHide: true });
    let stdout = '';
    let stderr = '';
    const timer = setTimeout(() => {
      proc.kill();
      reject(new Error('yt-dlp timed out'));
    }, timeoutMs);

    proc.stdout.on('data', (d) => (stdout += d));
    proc.stderr.on('data', (d) => (stderr += d));

    proc.on('close', (code) => {
      clearTimeout(timer);
      if (code === 0) resolve(stdout);
      else reject(new Error(stderr.trim().split('\n').pop() || `yt-dlp exited ${code}`));
    });
    proc.on('error', (err) => {
      clearTimeout(timer);
      reject(new Error(`yt-dlp not found: ${err.message}. Run: pip install yt-dlp`));
    });
  });
}

// ---- Search ----
app.post('/api/youtube/search', async (req, res) => {
  try {
    const { query } = req.body;
    if (!query) return res.status(400).json({ error: 'Missing query' });

    const out = await runYtDlp([
      `ytsearch12:${query}`,
      '--dump-json',
      '--flat-playlist',
      '--no-warnings',
      '--skip-download',
    ]);

    const lines = out.trim().split('\n').filter(Boolean);
    const results = lines.map((line) => {
      const v = JSON.parse(line);
      return {
        title: v.title ?? 'Unknown',
        url: `https://www.youtube.com/watch?v=${v.id}`,
        duration: v.duration ?? 0,
        thumbnail: v.thumbnails?.[0]?.url,
        channel: v.channel ?? v.uploader ?? 'YouTube',
      };
    });

    res.json({ results });
  } catch (err) {
    console.error('[search] error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// ---- Resolve metadata ----
app.post('/api/youtube/resolve', async (req, res) => {
  try {
    const { url } = req.body;
    if (!url) return res.status(400).json({ error: 'Missing url' });

    const out = await runYtDlp(['--dump-json', '--no-warnings', '--skip-download', url]);
    const info = JSON.parse(out);

    res.json({
      title: info.title ?? 'Unknown',
      duration: info.duration ?? 0,
      // Stream via our own endpoint — no CORS, no expiring URLs
      streamUrl: `/api/youtube/audio?url=${encodeURIComponent(url)}`,
    });
  } catch (err) {
    console.error('[resolve] error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// ---- Stream audio bytes ----
app.get('/api/youtube/audio', (req, res) => {
  const url = req.query.url;
  if (!url) return res.status(400).send('missing url');

  const proc = spawn('yt-dlp', [
    '-f', 'bestaudio',
    '-o', '-',
    '--no-warnings',
    url,
  ], { windowsHide: true });

  res.setHeader('Content-Type', 'audio/webm');
  res.setHeader('Accept-Ranges', 'none');

  proc.stdout.pipe(res);

  proc.stderr.on('data', (d) => {
    // silent — yt-dlp writes progress to stderr
  });

  proc.on('error', (err) => {
    console.error('[audio] spawn error:', err.message);
    if (!res.headersSent) res.status(500).send(err.message);
    else res.end();
  });

  req.on('close', () => {
    // Client disconnected — kill yt-dlp
    if (!proc.killed) proc.kill();
  });
});

app.get('/health', (_req, res) => res.json({ ok: true }));

const PORT = 3001;
app.listen(PORT, () => {
  console.log(`Vibe DJ helper server: http://localhost:${PORT}`);
});
