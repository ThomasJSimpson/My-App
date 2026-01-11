'use server'

import { db } from '@/lib/db';
import { Nutrient, FoodWithNutrients, Composition } from '@/app/types/ciqual';

export async function getNutrients(): Promise<Nutrient[]> {
  try {
    return db.prepare('SELECT * FROM nutrients ORDER BY name_fr').all() as Nutrient[];
  } catch (error) {
    console.error('Error fetching nutrients:', error);
    return [];
  }
}

interface SearchParams {
  query?: string;
  sortNutrientId?: string;
  sortOrder?: 'asc' | 'desc';
  page?: number;
  limit?: number;
}

export async function searchFoods({
  query,
  sortNutrientId,
  sortOrder = 'desc',
  page = 1,
  limit = 20
}: SearchParams): Promise<{ foods: FoodWithNutrients[], total: number }> {
  try {
    const offset = (page - 1) * limit;
    const searchTerm = query ? `%${query}%` : '%';
    
    // 1. Get Foods (with sort if needed)
    let sql = `SELECT f.* FROM foods f`;
    
    // If sorting by nutrient, we need to join on compositions
    if (sortNutrientId) {
      sql += ` LEFT JOIN compositions c ON f.id = c.food_id AND c.nutrient_id = ?`;
    }
    
    // Filter by name (French or English)
    sql += ` WHERE (f.name_fr LIKE ? OR f.name_en LIKE ?)`;
    
    // Apply Sorting
    if (sortNutrientId) {
      // Sort by the joined composition value
      // Use COALESCE to push nulls (foods without this nutrient info) to the bottom? 
      // Or just standard behavior (nulls first in ASC, last in DESC usually)
      sql += ` ORDER BY c.value_num ${sortOrder === 'asc' ? 'ASC' : 'DESC'}`;
    } else {
      // Default sort by name
      sql += ` ORDER BY f.name_fr ASC`;
    }
    
    sql += ` LIMIT ? OFFSET ?`;
  
    const params = sortNutrientId 
      ? [sortNutrientId, searchTerm, searchTerm, limit, offset]
      : [searchTerm, searchTerm, limit, offset];
  
    const foods = db.prepare(sql).all(...params) as any[];
    
    // 2. Get Total Count (for pagination)
    let countSql = `SELECT COUNT(*) as count FROM foods f`;
    if (sortNutrientId) {
       countSql += ` LEFT JOIN compositions c ON f.id = c.food_id AND c.nutrient_id = ?`;
    }
    countSql += ` WHERE (f.name_fr LIKE ? OR f.name_en LIKE ?)`;
    
    const countParams = sortNutrientId 
      ? [sortNutrientId, searchTerm, searchTerm]
      : [searchTerm, searchTerm];
      
    const totalResult = db.prepare(countSql).get(...countParams) as { count: number };
    const total = totalResult ? totalResult.count : 0;
  
    // 3. Hydrate with Nutrients
    // Fetch all nutrients for the displayed foods to allow showing them in the table
    const foodIds = foods.map(f => f.id);
    
    if (foodIds.length === 0) {
      return { foods: [], total: 0 };
    }
    
    const placeholders = foodIds.map(() => '?').join(',');
    const compSql = `SELECT * FROM compositions WHERE food_id IN (${placeholders})`;
    const compositions = db.prepare(compSql).all(...foodIds) as Composition[];
    
    // Map compositions to foods
    const foodsWithNutrients: FoodWithNutrients[] = foods.map(food => {
      const foodComps = compositions.filter(c => c.food_id === food.id);
      const nutrientMap: Record<string, Composition> = {};
      foodComps.forEach(c => nutrientMap[c.nutrient_id] = c);
      return { ...food, nutrients: nutrientMap };
    });
  
    return { foods: foodsWithNutrients, total };
  } catch (error) {
    console.error('Error searching foods:', error);
    return { foods: [], total: 0 };
  }
}
