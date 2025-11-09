import fs from "fs";
const DB_PATH = "./db.json";

export function loadDB() {
  if (!fs.existsSync(DB_PATH)) {
    const initial = { settings: { percentage: 30 }, users: {} };
    fs.writeFileSync(DB_PATH, JSON.stringify(initial, null, 2));
    return initial;
  }
  return JSON.parse(fs.readFileSync(DB_PATH, "utf8"));
}

export function saveDB(data) {
  fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2));
}
