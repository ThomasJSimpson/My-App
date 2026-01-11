const Database = require('better-sqlite3');
const { XMLParser } = require('fast-xml-parser');
const fs = require('fs');
const path = require('path');

const dbPath = path.join(__dirname, '../ciqual.db');
const db = new Database(dbPath);

// Configure XML Parser
const parser = new XMLParser();

// Nutrient Whitelist
const NUTRIENT_WHITELIST = new Set([
  '328',   // Énergie (kcal/100g)
  '25000', // Protéines (g/100g)
  '31000', // Glucides (g/100g)
  '32000', // Sucres (g/100g)
  '34100', // Fibres alimentaires (g/100g)
  '40000', // Lipides / Graisses totales (g/100g)
  '40302', // Acides Gras Saturés (g/100g)
  '10004', // Sel (g/100g)
  '60000', // Alcool (g/100g)
  '10260', // Fer (mg)
  '10200', // Calcium (mg)
  '10120', // Magnésium (mg)
  '10190', // Potassium (mg)
  '10300', // Zinc (mg)
  '55100', // Vitamine C (mg)
  '52100', // Vitamine D (µg)
  '56600', // Vitamine B12 (µg)
  '56700', // Vitamine B9 / Folates totaux (µg)
  '51104', // Vitamine A (µg - Équivalents Rétinol)
  '53100', // Vitamine E (mg)
  '40303', // AG Mono-insaturés (g/100g)
  '40304', // AG Poly-insaturés (g/100g)
  '75100'  // Cholestérol (mg/100g)
]);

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
  let insertedCount = 0;
  const transaction = db.transaction((items) => {
    for (const item of items) {
      const code = String(item.const_code).trim();
      if (NUTRIENT_WHITELIST.has(code)) {
        insert.run(
          code,
          item.const_nom_fr,
          item.const_nom_eng
        );
        insertedCount++;
      }
    }
  });

  transaction(rows);
  console.log(`Inserted ${insertedCount} nutrients (filtered from ${rows.length}).`);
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

  let insertedCount = 0;
  const transaction = db.transaction((items) => {
    for (const item of items) {
      const code = String(item.const_code).trim();
      if (NUTRIENT_WHITELIST.has(code)) {
        const valDisplay = String(item.teneur);
        const valNum = parseValue(item.teneur);
        insert.run(
          String(item.alim_code),
          code,
          valDisplay,
          valNum
        );
        insertedCount++;
      }
    }
  });

  transaction(rows);
  console.log(`Inserted ${insertedCount} composition records (filtered from ${rows.length}).`);
}

init();
