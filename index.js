import express from 'express';
import cors from 'cors';
import { nanoid } from 'nanoid';

const app = express();
const PORT = process.env.PORT || 8787;

app.use(cors());
app.use(express.json());

// tasksByUser = { userId: [ { id, title, done, createdAt } ] }
const tasksByUser = {};
// archiveByUser = { userId: [ { id, title, archivedAt } ] }
const archiveByUser = {};

function getUserId(req, res) {
  const uid = req.header('X-User-Id');
  if (!uid) {
    res.status(400).json({ error: 'Missing X-User-Id header' });
    return null;
  }
  if (!tasksByUser[uid]) tasksByUser[uid] = [];
  return uid;
}

function ensureArchive(uid) {
  if (!archiveByUser[uid]) archiveByUser[uid] = [];
  return archiveByUser[uid];
}

// GET /api/tasks  -> list tasks for this user
app.get('/api/tasks', (req, res) => {
  const uid = getUserId(req, res);
  if (!uid) return;
  res.json(tasksByUser[uid]);
});

// POST /api/tasks { title } -> create new task
app.post('/api/tasks', (req, res) => {
  const uid = getUserId(req, res);
  if (!uid) return;

  const { title } = req.body;
  if (!title || !title.trim()) {
    return res.status(400).json({ error: 'Title required' });
  }

  const task = {
    id: nanoid(10),
    title: title.trim(),
    done: false,
    createdAt: Date.now()
  };

  tasksByUser[uid].unshift(task);
  res.status(201).json(task);
});

// PATCH /api/tasks/:id { title?, done? } -> update task
app.patch('/api/tasks/:id', (req, res) => {
  const uid = getUserId(req, res);
  if (!uid) return;

  const { id } = req.params;
  const { title, done } = req.body;

  const tasks = tasksByUser[uid];
  const idx = tasks.findIndex(t => t.id === id);
  if (idx === -1) return res.status(404).json({ error: 'Not found' });

  if (typeof title === 'string') tasks[idx].title = title.trim();
  if (typeof done === 'boolean') tasks[idx].done = done;

  res.json(tasks[idx]);
});

// DELETE /api/tasks/:id -> delete one task
app.delete('/api/tasks/:id', (req, res) => {
  const uid = getUserId(req, res);
  if (!uid) return;

  const { id } = req.params;
  tasksByUser[uid] = tasksByUser[uid].filter(t => t.id !== id);

  res.status(204).end();
});

// DELETE /api/tasks?done=true -> clear completed
app.delete('/api/tasks', (req, res) => {
  const uid = getUserId(req, res);
  if (!uid) return;

  const { done } = req.query;
  if (done === 'true') {
    tasksByUser[uid] = tasksByUser[uid].filter(t => !t.done);
  }
  res.status(204).end();
});

// ===== Archive endpoints =====

app.get('/api/archive', (req, res) => {
  const uid = req.header('X-User-Id');
  if (!uid) return res.status(400).json({ error: 'Missing X-User-Id' });
  const archive = ensureArchive(uid);
  res.json(archive);
});

app.post('/api/archive', (req, res) => {
  const uid = req.header('X-User-Id');
  if (!uid) return res.status(400).json({ error: 'Missing X-User-Id' });

  const archive = ensureArchive(uid);
  const { id, title } = req.body;
  if (!id || !title) return res.status(400).json({ error: 'Missing id or title' });

  const item = {
    id,
    title,
    archivedAt: Date.now()
  };

  archive.unshift(item);
  res.status(201).json(item);
});

app.delete('/api/archive/:id', (req, res) => {
  const uid = req.header('X-User-Id');
  if (!uid) return res.status(400).json({ error: 'Missing X-User-Id' });

  const archive = ensureArchive(uid);
  archiveByUser[uid] = archive.filter(a => a.id !== req.params.id);

  res.status(204).end();
});

app.delete('/api/archive', (req, res) => {
  const uid = req.header('X-User-Id');
  if (!uid) return res.status(400).json({ error: 'Missing X-User-Id' });

  archiveByUser[uid] = [];
  res.status(204).end();
});

app.post('/api/archive/restore', (req, res) => {
  const uid = req.header('X-User-Id');
  if (!uid) return res.status(400).json({ error: 'Missing X-User-Id' });

  const { id } = req.body;
  if (!id) return res.status(400).json({ error: 'Missing id' });

  const archive = ensureArchive(uid);
  const item = archive.find(a => a.id === id);
  if (!item) return res.status(404).json({ error: 'Not found in archive' });

  archiveByUser[uid] = archive.filter(a => a.id !== id);

  res.json(item);
});

// Simple health check
app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

app.listen(PORT, () => {
  console.log(`Todo API listening on port ${PORT}`);
});
