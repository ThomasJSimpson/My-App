'use client';

import { useState, useEffect, useTransition, useCallback } from 'react';
import { searchFoods, getNutrients } from '@/app/actions';
import { FoodWithNutrients, Nutrient } from '@/app/types/ciqual';

// Common nutrients to display in the table columns by default (Energy, Protein, Carbs, Fat)
// We'll try to find their IDs dynamically or fallback to generic display
const PREVIEW_NUTRIENTS = ['328', '25000', '31000', '40000']; // Kcal, Protein, Carbs, Fat (Estimated codes, user can sort to find others)

export default function CiqualTable() {
  const [foods, setFoods] = useState<FoodWithNutrients[]>([]);
  const [total, setTotal] = useState(0);
  const [nutrients, setNutrients] = useState<Nutrient[]>([]);
  
  const [search, setSearch] = useState('');
  const [sortNutrient, setSortNutrient] = useState<string>(''); 
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(1);
  const [limit] = useState(20);
  
  const [isPending, startTransition] = useTransition();

  // Load Nutrients
  useEffect(() => {
    getNutrients().then(setNutrients);
  }, []);

  // Fetch Data
  const fetchData = useCallback(() => {
    startTransition(async () => {
      const result = await searchFoods({ 
        query: search, 
        sortNutrientId: sortNutrient || undefined, 
        sortOrder, 
        page,
        limit
      });
      setFoods(result.foods);
      setTotal(result.total);
    });
  }, [search, sortNutrient, sortOrder, page, limit]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Handlers
  const handleSearch = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearch(e.target.value);
    setPage(1);
  };

  const handleSortChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setSortNutrient(e.target.value);
    setPage(1);
  };

  const toggleSortOrder = () => {
    setSortOrder(prev => prev === 'asc' ? 'desc' : 'asc');
    setPage(1); // Usually sorting doesn't reset page, but for safety in infinite lists it might. For pagination, it's safer to reset.
  };

  const totalPages = Math.ceil(total / limit);

  return (
    <div className="p-4 max-w-7xl mx-auto">
      <div className="mb-6 space-y-4">
        <h1 className="text-2xl font-bold">Ciqual Explorer</h1>
        
        <div className="flex flex-col md:flex-row gap-4">
          {/* Search */}
          <input
            type="text"
            placeholder="Search food (e.g. 'Pastis', 'Pomme')..."
            value={search}
            onChange={handleSearch}
            className="p-2 border rounded w-full md:w-1/3 text-black"
          />

          {/* Sort Selector */}
          <select 
            value={sortNutrient} 
            onChange={handleSortChange}
            className="p-2 border rounded w-full md:w-1/3 text-black"
          >
            <option value="">Sort by Name</option>
            {nutrients.map(n => (
              <option key={n.id} value={n.id}>
                {n.name_fr} ({n.id})
              </option>
            ))}
          </select>

          {/* Order Toggle */}
          <button 
            onClick={toggleSortOrder}
            className="p-2 border rounded bg-gray-100 hover:bg-gray-200 text-black px-4"
          >
            {sortOrder === 'asc' ? '↑ Asc' : '↓ Desc'}
          </button>
        </div>
        
        {isPending && <div className="text-blue-500">Loading...</div>}
      </div>

      <div className="overflow-x-auto shadow-md rounded-lg">
        <table className="min-w-full bg-white text-sm text-left text-gray-500">
          <thead className="text-xs text-gray-700 uppercase bg-gray-50">
            <tr>
              <th className="px-6 py-3">Code</th>
              <th className="px-6 py-3">Name (FR)</th>
              {/* If sorting by a nutrient, show it prominently */}
              {sortNutrient && (
                <th className="px-6 py-3 bg-blue-50">
                   {nutrients.find(n => n.id === sortNutrient)?.name_fr || sortNutrient}
                </th>
              )}
              {/* Show Kcal always if available (Code 328) */}
              {!sortNutrient || sortNutrient !== '328' ? (
                 <th className="px-6 py-3">Energy (kcal)</th>
              ) : null}
            </tr>
          </thead>
          <tbody>
            {foods.map((food) => {
              const sortedNutrientVal = sortNutrient ? food.nutrients[sortNutrient] : null;
              const energy = food.nutrients['328']; // 328 is usually Kcal

              return (
                <tr key={food.id} className="border-b hover:bg-gray-50 text-black">
                  <td className="px-6 py-4 font-medium text-gray-900 whitespace-nowrap">
                    {food.id}
                  </td>
                  <td className="px-6 py-4">
                    <div className="font-bold">{food.name_fr}</div>
                    <div className="text-xs text-gray-400">{food.name_en}</div>
                  </td>
                  
                  {sortNutrient && (
                    <td className="px-6 py-4 font-bold text-blue-600 bg-blue-50">
                      {sortedNutrientVal ? sortedNutrientVal.value_display : '-'}
                    </td>
                  )}
                  
                  {(!sortNutrient || sortNutrient !== '328') && (
                    <td className="px-6 py-4">
                      {energy ? energy.value_display : '-'}
                    </td>
                  )}
                </tr>
              );
            })}
            {foods.length === 0 && !isPending && (
              <tr>
                <td colSpan={4} className="px-6 py-4 text-center">
                  No results found.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="mt-4 flex justify-between items-center text-black">
        <button 
          disabled={page === 1} 
          onClick={() => setPage(p => p - 1)}
          className="p-2 border rounded disabled:opacity-50"
        >
          Previous
        </button>
        <span>Page {page} of {totalPages || 1} ({total} items)</span>
        <button 
          disabled={page >= totalPages} 
          onClick={() => setPage(p => p + 1)}
          className="p-2 border rounded disabled:opacity-50"
        >
          Next
        </button>
      </div>
    </div>
  );
}
