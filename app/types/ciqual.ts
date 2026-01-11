export interface Food {
  id: string;
  name_fr: string;
  name_en: string;
  group_code: string;
}

export interface Nutrient {
  id: string;
  name_fr: string;
  name_en: string;
}

export interface Composition {
  food_id: string;
  nutrient_id: string;
  value_display: string;
  value_num: number;
}

export interface FoodWithNutrients extends Food {
  nutrients: Record<string, Composition>; // Map nutrient_id to composition
}

export interface SearchResult {
  foods: FoodWithNutrients[];
  totalCount: number;
}
