const fs = require('fs');
const path = require('path');
const { buildInitialData } = require('./seed');

const DEFAULT_DB_PATH = path.join(__dirname, 'data', 'db.json');

class JsonStore {
  constructor(filePath = DEFAULT_DB_PATH) {
    this.filePath = filePath;
    this.writeQueue = Promise.resolve();
    this.data = this._loadOrSeed();
  }

  _loadOrSeed() {
    const dir = path.dirname(this.filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    if (fs.existsSync(this.filePath)) {
      try {
        const raw = fs.readFileSync(this.filePath, 'utf8');
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.farmers) && Array.isArray(parsed.buyers)) {
          if (!Array.isArray(parsed.sellInquiries)) parsed.sellInquiries = [];
          return parsed;
        }
      } catch (err) {
        console.warn('Failed to parse existing db.json, re-seeding:', err.message);
      }
    }
    const seeded = buildInitialData();
    fs.writeFileSync(this.filePath, JSON.stringify(seeded, null, 2), 'utf8');
    return seeded;
  }

  getState() {
    return this.data;
  }

  async update(mutator) {
    const task = this.writeQueue.then(async () => {
      const result = await mutator(this.data);
      const tmpPath = `${this.filePath}.tmp`;
      fs.writeFileSync(tmpPath, JSON.stringify(this.data, null, 2), 'utf8');
      fs.renameSync(tmpPath, this.filePath);
      return result;
    });
    this.writeQueue = task.catch(() => {});
    return task;
  }
}

let defaultStore = null;

function getStore(customPath) {
  if (customPath) {
    return new JsonStore(customPath);
  }
  if (!defaultStore) {
    defaultStore = new JsonStore(DEFAULT_DB_PATH);
  }
  return defaultStore;
}

module.exports = {
  JsonStore,
  getStore,
  DEFAULT_DB_PATH,
};
