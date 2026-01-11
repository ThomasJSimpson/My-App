'use client';

import { useState, useEffect, useTransition, useCallback, useMemo, useRef } from 'react';
import { searchFoods, getNutrients } from '@/app/actions';
import { FoodWithNutrients, Nutrient } from '@/app/types/ciqual';

// Default nutrients to display (Energy, Protein, Carbs, Fat)
const DEFAULT_NUTRIENTS = ['328', '25000', '31000', '40000']; 

export default function CiqualTable() {
  const [foods, setFoods] = useState<FoodWithNutrients[]>([]);
  const [total, setTotal] = useState(0);
  const [nutrients, setNutrients] = useState<Nutrient[]>([]);
  const [selectedNutrientIds, setSelectedNutrientIds] = useState<string[]>(DEFAULT_NUTRIENTS);
  
  // Search & Filter State
  const [search, setSearch] = useState('');
  const [sortNutrient, setSortNutrient] = useState<string>(''); 
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(1);
  const [limit] = useState(50); // Increased limit for better table view
  
  // UI State
  const [isPending, startTransition] = useTransition();
  const [showColumnSelector, setShowColumnSelector] = useState(false);
  const [columnSearch, setColumnSearch] = useState('');
  const columnSelectorRef = useRef<HTMLDivElement>(null);

  // Load Nutrients
  useEffect(() => {
    getNutrients().then(allNutrients => {
      setNutrients(allNutrients);
      // Validate defaults exist, otherwise pick first 5
      const validDefaults = DEFAULT_NUTRIENTS.filter(id => allNutrients.some(n => n.id === id));
      if (validDefaults.length > 0) {
        setSelectedNutrientIds(validDefaults);
      } else {
        setSelectedNutrientIds(allNutrients.slice(0, 5).map(n => n.id));
      }
    });
  }, []);

  // Close column selector when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (columnSelectorRef.current && !columnSelectorRef.current.contains(event.target as Node)) {
        setShowColumnSelector(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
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

  const handleSort = (nutrientId: string) => {
    if (sortNutrient === nutrientId) {
      setSortOrder(prev => prev === 'asc' ? 'desc' : 'asc');
    } else {
      setSortNutrient(nutrientId);
      setSortOrder('desc'); // Default to desc for values usually
    }
    setPage(1);
  };

  const toggleNutrient = (id: string) => {
    setSelectedNutrientIds(prev => 
      prev.includes(id) 
        ? prev.filter(x => x !== id)
        : [...prev, id]
    );
  };

  const totalPages = Math.ceil(total / limit);

  // Derived state for display
  const visibleNutrients = useMemo(() => {
    return nutrients.filter(n => selectedNutrientIds.includes(n.id));
  }, [nutrients, selectedNutrientIds]);

  const filteredColumnNutrients = useMemo(() => {
    return nutrients.filter(n => 
      n.name_fr.toLowerCase().includes(columnSearch.toLowerCase()) || 
      n.id.includes(columnSearch)
    );
  }, [nutrients, columnSearch]);

  return (
    <div className="flex flex-col h-screen max-h-screen bg-gray-50 text-gray-900 font-sans">
      {/* Header Section */}
      <div className="bg-white border-b px-6 py-4 shadow-sm flex-none z-20">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-4">
          <h1 className="text-2xl font-bold bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">
            Ciqual Explorer
          </h1>
          <div className="text-sm text-gray-500">
            {total} items found
          </div>
        </div>

        <div className="flex flex-col md:flex-row gap-3 items-center">
          {/* Search Input */}
          <div className="relative w-full md:w-96 group">
             <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <svg className="h-5 w-5 text-gray-400 group-focus-within:text-blue-500 transition-colors" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
             </div>
             <input
              type="text"
              placeholder="Search foods..."
              value={search}
              onChange={handleSearch}
              className="pl-10 block w-full rounded-lg border-gray-200 bg-gray-50 border focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-200 transition-all text-sm py-2.5 outline-none"
            />
          </div>

          <div className="flex-1" />

          {/* Column Selector */}
          <div className="relative" ref={columnSelectorRef}>
            <button
              onClick={() => setShowColumnSelector(!showColumnSelector)}
              className="flex items-center gap-2 px-4 py-2.5 bg-white border border-gray-200 rounded-lg text-sm font-medium hover:bg-gray-50 hover:border-gray-300 transition-colors text-gray-700 shadow-sm"
            >
              <svg className="w-4 h-4 text-gray-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 17V7m0 10a2 2 0 01-2 2H5a2 2 0 01-2-2V7a2 2 0 012-2h2a2 2 0 012 2m0 10a2 2 0 002 2h2a2 2 0 002-2M9 7a2 2 0 012-2h2a2 2 0 012 2m0 10V7m0 10a2 2 0 002 2h2a2 2 0 002-2V7a2 2 0 00-2-2h-2a2 2 0 00-2 2" />
              </svg>
              Columns ({selectedNutrientIds.length})
            </button>

            {showColumnSelector && (
              <div className="absolute right-0 top-full mt-2 w-72 bg-white rounded-xl shadow-xl border border-gray-100 ring-1 ring-black/5 z-50 flex flex-col max-h-[400px]">
                <div className="p-3 border-b border-gray-100 bg-gray-50/50 rounded-t-xl">
                  <input
                    type="text"
                    placeholder="Find nutrient..."
                    value={columnSearch}
                    onChange={(e) => setColumnSearch(e.target.value)}
                    className="w-full px-3 py-1.5 text-sm border border-gray-200 rounded-md focus:outline-none focus:border-blue-500 bg-white"
                    autoFocus
                  />
                </div>
                <div className="overflow-y-auto flex-1 p-2 space-y-1">
                  {filteredColumnNutrients.map(n => (
                    <label key={n.id} className="flex items-center gap-3 px-2 py-2 hover:bg-gray-50 rounded-md cursor-pointer group">
                      <div className="relative flex items-center">
                        <input
                          type="checkbox"
                          checked={selectedNutrientIds.includes(n.id)}
                          onChange={() => toggleNutrient(n.id)}
                          className="peer h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                        />
                      </div>
                      <span className="text-sm text-gray-700 group-hover:text-gray-900">{n.name_fr}</span>
                    </label>
                  ))}
                  {filteredColumnNutrients.length === 0 && (
                    <div className="p-4 text-center text-sm text-gray-500">No nutrients found</div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Table Area */}
      <div className="flex-1 overflow-auto relative bg-gray-50/50">
        <div className="min-w-full inline-block align-middle">
          <table className="min-w-full divide-y divide-gray-200 border-separate border-spacing-0">
            <thead className="bg-gray-50">
              <tr>
                {/* Name Column - Sticky Left */}
                <th scope="col" className="sticky left-0 top-0 z-10 bg-gray-50 px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-200 shadow-[4px_0_8px_-4px_rgba(0,0,0,0.05)] w-[300px]">
                  <div className="flex items-center gap-2 cursor-pointer hover:text-gray-700" onClick={() => handleSort('')}>
                    Food Name
                    {sortNutrient === '' && (
                      <span className="text-blue-500">{sortOrder === 'asc' ? '↑' : '↓'}</span>
                    )}
                  </div>
                </th>
                
                {/* Nutrient Columns */}
                {visibleNutrients.map(nutrient => (
                  <th 
                    key={nutrient.id} 
                    scope="col" 
                    className="sticky top-0 z-0 bg-gray-50 px-4 py-3 text-right text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-200 min-w-[120px]"
                  >
                    <div className="flex items-center justify-end gap-2 cursor-pointer hover:text-gray-700 group" onClick={() => handleSort(nutrient.id)}>
                      <span className="truncate max-w-[150px]" title={nutrient.name_fr}>
                        {nutrient.name_fr}
                      </span>
                      {sortNutrient === nutrient.id ? (
                        <span className="text-blue-500">{sortOrder === 'asc' ? '↑' : '↓'}</span>
                      ) : (
                         <span className="text-gray-300 opacity-0 group-hover:opacity-100">↓</span>
                      )}
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 bg-white">
              {isPending ? (
                <tr>
                   <td colSpan={visibleNutrients.length + 1} className="px-6 py-24 text-center">
                      <div className="flex flex-col items-center justify-center gap-3">
                        <div className="w-8 h-8 border-4 border-blue-500/30 border-t-blue-500 rounded-full animate-spin" />
                        <span className="text-gray-500 font-medium">Loading data...</span>
                      </div>
                   </td>
                </tr>
              ) : foods.length > 0 ? (
                foods.map((food) => (
                  <tr key={food.id} className="hover:bg-blue-50/50 transition-colors group">
                    <td className="sticky left-0 bg-white group-hover:bg-blue-50/50 px-6 py-3 text-sm font-medium text-gray-900 border-r border-transparent group-hover:border-blue-100 shadow-[4px_0_8px_-4px_rgba(0,0,0,0.05)] whitespace-nowrap overflow-hidden text-ellipsis max-w-[300px]" title={food.name_fr}>
                      {food.name_fr}
                    </td>
                    {visibleNutrients.map(nutrient => {
                       const comp = food.nutrients[nutrient.id];
                       return (
                        <td key={nutrient.id} className="px-4 py-3 text-sm text-gray-600 text-right whitespace-nowrap">
                          {comp ? (
                            <span className="font-numeric tabular-nums">
                              {comp.value_display === '-' || comp.value_display === 'traces' ? (
                                <span className="text-gray-400 italic text-xs">{comp.value_display}</span>
                              ) : (
                                comp.value_display
                              )}
                            </span>
                          ) : (
                            <span className="text-gray-300">-</span>
                          )}
                        </td>
                       );
                    })}
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={visibleNutrients.length + 1} className="px-6 py-16 text-center text-gray-500">
                    No foods found matching "{search}"
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Footer / Pagination */}
      <div className="bg-white border-t border-gray-200 px-6 py-4 flex-none z-20">
        <div className="flex items-center justify-between">
          <div className="text-sm text-gray-500">
            Showing <span className="font-medium">{Math.min(total, (page - 1) * limit + 1)}</span> to <span className="font-medium">{Math.min(total, page * limit)}</span> of <span className="font-medium">{total}</span> results
          </div>
          
          <div className="flex items-center gap-2">
            <button
              onClick={() => setPage(p => Math.max(1, p - 1))}
              disabled={page === 1 || isPending}
              className="px-3 py-1.5 border border-gray-300 rounded-md text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              Previous
            </button>
            <span className="text-sm font-medium text-gray-700 min-w-[3rem] text-center">
              {page}
            </span>
            <button
              onClick={() => setPage(p => Math.min(totalPages, p + 1))}
              disabled={page >= totalPages || isPending}
              className="px-3 py-1.5 border border-gray-300 rounded-md text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              Next
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
