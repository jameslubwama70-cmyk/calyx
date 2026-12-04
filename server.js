const express = require('express');
const cors = require('cors');
require('dotenv').config();
const { pool, initDB } = require('./db');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors({
  origin: [
    'https://github.io',
    'http://localhost:3000',
    'http://127.0.0.1:5500'
  ]
}));

app.use(express.json());

app.get('/', (req, res) => {
  res.json({ status: 'Calx Backend is running' });
});

app.get('/search', async (req, res) => {
  const query = req.query.q || 'trending shorts';
  const apiKey = process.env.YOUTUBE_API_KEY;

  try {
    if (apiKey) {
      const ytUrl = `https://googleapis.com{encodeURIComponent(query)}&key=${apiKey}`;
      const response = await fetch(ytUrl);
      const data = await response.json();

      if (data.items) {
        const videos = data.items.map(item => ({
          id: item.id.videoId,
          videoId: item.id.videoId,
          title: item.snippet.title,
          channel: item.snippet.channelTitle,
          thumbnail: item.snippet.thumbnails?.high?.url || item.snippet.thumbnails?.default?.url
        }));
        return res.json({ videos });
      }
    }

    const dbResult = await pool.query('SELECT * FROM videos ORDER BY created_at DESC LIMIT 20');
    res.json({ videos: dbResult.rows });
  } catch (error) {
    console.error('Search error:', error);
    res.status(500).json({ error: 'Failed to load videos' });
  }
});

app.post('/videos', async (req, res) => {
  const { video_id, title, channel_title, thumbnail_url } = req.body;
  if (!video_id || !title) {
    return res.status(400).json({ error: 'video_id and title are required' });
  }

  try {
    const result = await pool.query(
      `INSERT INTO videos (video_id, title, channel_title, thumbnail_url)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (video_id) DO NOTHING
       RETURNING *`,
      [video_id, title, channel_title || 'Calx Creator', thumbnail_url || '']
    );
    res.status(201).json({ video: result.rows[0] });
  } catch (error) {
    console.error('Insert error:', error);
    res.status(500).json({ error: 'Could not save video' });
  }
});

app.post('/videos/:videoId/like', async (req, res) => {
  try {
    const result = await pool.query(
      'UPDATE videos SET likes = likes + 1 WHERE video_id = $1 RETURNING *',
      [req.params.videoId]
    );
    res.json({ video: result.rows[0] });
  } catch (error) {
    res.status(500).json({ error: 'Could not update likes' });
  }
});

initDB()
  .then(() => {
    app.listen(PORT, () => console.log(`Calx server listening on port ${PORT}`));
  })
  .catch(err => {
    console.error('Database initialization failed:', err);
    process.exit(1);
  });
