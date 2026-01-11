const Database = require('better-sqlite3');
const { XMLParser } = require('fast-xml-parser');
const fs = require('fs');
const path = require('path');

const dbPath = path.join(__dirname, '../ciqual.db');
const db = new Database(dbPath);

// Configure XML Parser
const parser = new XMLParser();

// Define Paths
const dataDir = path.join(__dirname, '../app/data');
const files = {
  alim: 'alim_2025_11_03.xml',
  compo: 'compo_2025_11_03.xml',
  const: 'const_2025_11_03.xml',
};

function init() {
  console.log('Initializing database...');

  // Create Tables
  db.exec(`
    DROP TABLE IF EXISTS compositions;
    DROP TABLE IF EXISTS nutrients;
    DROP TABLE IF EXISTS foods;

    CREATE TABLE foods (
      id TEXT PRIMARY KEY,
      name_fr TEXT,
      name_en TEXT,
      group_code TEXT
    );

    CREATE TABLE nutrients (
      id TEXT PRIMARY KEY,
      name_fr TEXT,
      name_en TEXT
    );

    CREATE TABLE compositions (
      food_id TEXT,
      nutrient_id TEXT,
      value_display TEXT,
      value_num REAL,
      PRIMARY KEY (food_id, nutrient_id),
      FOREIGN KEY(food_id) REFERENCES foods(id),
      FOREIGN KEY(nutrient_id) REFERENCES nutrients(id)
    );
  `);

  // Process Foods (ALIM)
  processFoods();
  
  // Process Nutrients (CONST)
  processNutrients();

  // Process Compositions (COMPO)
  processCompositions();

  console.log('Database initialization complete.');
}

function processFoods() {
  const filePath = path.join(dataDir, files.alim);
  if (!fs.existsSync(filePath)) {
    console.error(`File not found: ${filePath}`);
    return;
  }

  console.log(`Processing ${files.alim}...`);
  const xmlData = fs.readFileSync(filePath, 'utf8');
  const result = parser.parse(xmlData);
  
  // Handle case where root might be different or single item
  const items = result.TABLE?.ALIM || [];
  const rows = Array.isArray(items) ? items : [items];

  const insert = db.prepare('INSERT INTO foods (id, name_fr, name_en, group_code) VALUES (?, ?, ?, ?)');
  const transaction = db.transaction((items) => {
    for (const item of items) {
      insert.run(
        String(item.alim_code),
        item.alim_nom_fr,
        item.alim_nom_eng,
        String(item.alim_grp_code)
      );
    }
  });

  transaction(rows);
  console.log(`Inserted ${rows.length} foods.`);
}

function processNutrients() {
  const filePath = path.join(dataDir, files.const);
  if (!fs.existsSync(filePath)) {
    console.error(`File not found: ${filePath}`);
    return;
  }

  console.log(`Processing ${files.const}...`);
  const xmlData = fs.readFileSync(filePath, 'utf8');
  const result = parser.parse(xmlData);

  const items = result.TABLE?.CONST || [];
  const rows = Array.isArray(items) ? items : [items];

  const insert = db.prepare('INSERT INTO nutrients (id, name_fr, name_en) VALUES (?, ?, ?)');
  const transaction = db.transaction((items) => {
    for (const item of items) {
      insert.run(
        String(item.const_code),
        item.const_nom_fr,
        item.const_nom_eng
      );
    }
  });

  transaction(rows);
  console.log(`Inserted ${rows.length} nutrients.`);
}

function processCompositions() {
  const filePath = path.join(dataDir, files.compo);
  if (!fs.existsSync(filePath)) {
    console.error(`File not found: ${filePath}`);
    return;
  }

  console.log(`Processing ${files.compo}...`);
  // Reading large file might be heavy, but standard Node buffer is usually fine for <100MB
  const xmlData = fs.readFileSync(filePath, 'utf8');
  const result = parser.parse(xmlData);

  const items = result.TABLE?.COMPO || [];
  const rows = Array.isArray(items) ? items : [items];

  const insert = db.prepare('INSERT INTO compositions (food_id, nutrient_id, value_display, value_num) VALUES (?, ?, ?, ?)');
  
  const parseValue = (val) => {
    if (typeof val === 'number') return val;
    if (!val) return 0;
    val = String(val).replace(',', '.').replace('<', '').replace('>', '').trim();
    if (val === 'Tr' || val === '-') return 0;
    return parseFloat(val) || 0;
  };

  const transaction = db.transaction((items) => {
    for (const item of items) {
      const valDisplay = String(item.teneur);
      const valNum = parseValue(item.teneur);
      insert.run(
        String(item.alim_code),
        String(item.const_code),
        valDisplay,
        valNum
      );
    }
  });

  transaction(rows);
  console.log(`Inserted ${rows.length} composition records.`);
}

init();
