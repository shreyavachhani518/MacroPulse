'use client';

import { useState, useEffect, useTransition } from 'react';
import { searchFood, FoodMacroResults } from '@/app/actions/food';
import { getLoggedMeals, logMeal, deleteMeal, LogMealInput } from '@/app/actions/meal';

interface LoggedMealType {
  id: string;
  recipeName: string;
  edamamId: string;
  mealType: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  loggedAt: Date;
}

export default function Home() {
  // Search state
  const [query, setQuery] = useState('');
  const [searchResults, setSearchResults] = useState<FoodMacroResults[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState('');

  // Daily target state
  const [targets, setTargets] = useState({
    calories: 2000,
    protein: 140,
    carbs: 220,
    fat: 65,
  });
  const [isEditingTargets, setIsEditingTargets] = useState(false);

  // Db State
  const [loggedMeals, setLoggedMeals] = useState<LoggedMealType[]>([]);
  const [isPending, startTransition] = useTransition();
  const [dbLoading, setDbLoading] = useState(true);

  // Modal / Logger State
  const [selectedFood, setSelectedFood] = useState<FoodMacroResults | null>(null);
  const [logServings, setLogServings] = useState(1);
  const [logMealType, setLogMealType] = useState('Breakfast');
  const [isLoggingInProgress, setIsLoggingInProgress] = useState(false);

  // Toast notifications state
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(null);

  // Quick search keywords
  const quickSearchTags = ['Avocado', 'Egg', 'Salmon', 'Chicken Breast', 'Oats', 'Sweet Potato', 'Greek Yogurt'];

  // Load database items on mount
  useEffect(() => {
    fetchLoggedMeals();
  }, []);

  const showToast = (message: string, type: 'success' | 'error' | 'info' = 'success') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast(null);
    }, 3500);
  };

  const fetchLoggedMeals = async () => {
    setDbLoading(true);
    try {
      const data = await getLoggedMeals(true); // true = only today's meals
      // Cast loggedAt correctly
      const parsedData = data.map(item => ({
        ...item,
        loggedAt: new Date(item.loggedAt),
      }));
      setLoggedMeals(parsedData);
    } catch (err) {
      console.error('Failed to load logged meals:', err);
      showToast('Database connection failed. Please try again.', 'error');
    } finally {
      setDbLoading(false);
    }
  };

  const handleSearch = async (e?: React.FormEvent, searchQuery?: string) => {
    if (e) e.preventDefault();
    const finalQuery = searchQuery !== undefined ? searchQuery : query;
    if (!finalQuery.trim()) return;

    setSearchLoading(true);
    setSearchError('');
    try {
      const foodData = await searchFood(finalQuery);
      setSearchResults(foodData);
      if (foodData.length === 0) {
        setSearchError('No recipes or foods found. Try a different keyword!');
      }
    } catch (error) {
      console.error("Search failed:", error);
      setSearchError('Failed to fetch from Edamam API. Check credentials or query.');
    } finally {
      setSearchLoading(false);
    }
  };

  const handleQuickSearch = (tag: string) => {
    setQuery(tag);
    handleSearch(undefined, tag);
  };

  const openLogModal = (food: FoodMacroResults) => {
    setSelectedFood(food);
    setLogServings(1);
    setLogMealType('Breakfast');
  };

  const confirmLogMeal = async () => {
    if (!selectedFood) return;

    setIsLoggingInProgress(true);
    try {
      const result = await logMeal({
        recipeName: selectedFood.label,
        edamamId: selectedFood.label.toLowerCase().replace(/\s+/g, '-'),
        mealType: logMealType,
        calories: selectedFood.calories,
        protein: selectedFood.protein,
        carbs: selectedFood.carbs,
        fat: selectedFood.fat,
        servings: logServings,
      });

      if (result.success) {
        showToast(`Successfully logged ${logServings}x serving(s) of ${selectedFood.label} to ${logMealType}!`);
        setSelectedFood(null);
        // Refresh db logs
        await fetchLoggedMeals();
      } else {
        showToast(result.error || 'Failed to log meal.', 'error');
      }
    } catch (error) {
      console.error('Error logging meal:', error);
      showToast('An unexpected error occurred.', 'error');
    } finally {
      setIsLoggingInProgress(false);
    }
  };

  const handleDeleteMeal = async (id: string, name: string) => {
    startTransition(async () => {
      try {
        const result = await deleteMeal(id);
        if (result.success) {
          showToast(`Deleted ${name} from your logs.`);
          // Refresh locally
          setLoggedMeals(prev => prev.filter(m => m.id !== id));
        } else {
          showToast(result.error || 'Failed to delete meal.', 'error');
        }
      } catch (error) {
        console.error('Error deleting meal:', error);
        showToast('Could not reach server to delete meal.', 'error');
      }
    });
  };

  // Calculations
  const totals = loggedMeals.reduce((acc, curr) => {
    acc.calories += curr.calories;
    acc.protein += curr.protein;
    acc.carbs += curr.carbs;
    acc.fat += curr.fat;
    return acc;
  }, { calories: 0, protein: 0, carbs: 0, fat: 0 });

  const progressPercent = {
    calories: Math.min(Math.round((totals.calories / targets.calories) * 100), 100),
    protein: Math.min(Math.round((totals.protein / targets.protein) * 100), 100),
    carbs: Math.min(Math.round((totals.carbs / targets.carbs) * 100), 100),
    fat: Math.min(Math.round((totals.fat / targets.fat) * 100), 100),
  };

  // SVG Progress Ring calculations
  const radius = 80;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (progressPercent.calories / 100) * circumference;

  return (
    <main className="min-h-screen p-4 md:p-8 max-w-7xl mx-auto space-y-8 animate-fade-in-up">
      {/* Toast Notification */}
      {toast && (
        <div className={`fixed bottom-5 right-5 z-50 flex items-center gap-3 px-5 py-4 rounded-xl shadow-2xl transition duration-300 transform translate-y-0 glass-panel border-l-4 ${
          toast.type === 'success' ? 'border-l-emerald-500' : toast.type === 'error' ? 'border-l-rose-500' : 'border-l-cyan-500'
        }`}>
          <span className="text-xl">
            {toast.type === 'success' ? '✨' : toast.type === 'error' ? '🚨' : 'ℹ️'}
          </span>
          <p className="text-sm font-medium text-slate-100">{toast.message}</p>
        </div>
      )}

      {/* Glassmorphic Navbar / Header */}
      <header className="glass-panel rounded-2xl px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-emerald-500 to-cyan-500 flex items-center justify-center shadow-lg shadow-emerald-500/20">
            <svg className="w-6 h-6 text-slate-950" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
            </svg>
          </div>
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight bg-gradient-to-r from-emerald-400 via-cyan-400 to-violet-400 bg-clip-text text-transparent">
              MacroPulse
            </h1>
            <p className="text-xs text-slate-400">Professional Fitness & Nutrition Tracker</p>
          </div>
        </div>
        
        <div className="flex items-center gap-4">
          {/* DB Indicator */}
          <div className="flex items-center gap-2 bg-slate-900/60 border border-slate-800 rounded-full px-3.5 py-1.5 text-xs text-slate-300">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
            </span>
            <span>Database: Connected</span>
          </div>

          <div className="hidden md:flex flex-col text-right text-xs">
            <span className="text-slate-200 font-medium">testuser@example.com</span>
            <span className="text-slate-500">Default Sandbox Profile</span>
          </div>
        </div>
      </header>

      {/* Edit Targets Form (Slide Down Panel) */}
      {isEditingTargets && (
        <section className="glass-panel rounded-2xl p-6 border-emerald-500/30 animate-fade-in-up">
          <h3 className="text-lg font-semibold text-slate-100 mb-4 flex items-center gap-2">
            ⚙️ Edit Daily Nutrition Targets
          </h3>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-400 mb-1.5">Calories (kcal)</label>
              <input
                type="number"
                value={targets.calories}
                onChange={(e) => setTargets({ ...targets, calories: Math.max(1, parseInt(e.target.value) || 0) })}
                className="w-full glass-input text-slate-100 rounded-xl px-4 py-2.5 text-sm font-semibold"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-400 mb-1.5">Protein (g)</label>
              <input
                type="number"
                value={targets.protein}
                onChange={(e) => setTargets({ ...targets, protein: Math.max(1, parseInt(e.target.value) || 0) })}
                className="w-full glass-input text-slate-100 rounded-xl px-4 py-2.5 text-sm font-semibold"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-400 mb-1.5">Carbs (g)</label>
              <input
                type="number"
                value={targets.carbs}
                onChange={(e) => setTargets({ ...targets, carbs: Math.max(1, parseInt(e.target.value) || 0) })}
                className="w-full glass-input text-slate-100 rounded-xl px-4 py-2.5 text-sm font-semibold"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-400 mb-1.5">Fat (g)</label>
              <input
                type="number"
                value={targets.fat}
                onChange={(e) => setTargets({ ...targets, fat: Math.max(1, parseInt(e.target.value) || 0) })}
                className="w-full glass-input text-slate-100 rounded-xl px-4 py-2.5 text-sm font-semibold"
              />
            </div>
          </div>
          <div className="mt-4 flex justify-end">
            <button
              onClick={() => {
                setIsEditingTargets(false);
                showToast('Nutrition targets updated!');
              }}
              className="bg-emerald-500 hover:bg-emerald-600 text-slate-950 px-5 py-2 rounded-xl text-sm font-bold shadow-lg shadow-emerald-500/10 transition"
            >
              Save Targets
            </button>
          </div>
        </section>
      )}

      {/* Dashboard Section */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Progress Ring Card */}
        <div className="glass-panel rounded-3xl p-6 flex flex-col items-center justify-between min-h-[300px]">
          <div className="w-full flex items-center justify-between mb-2">
            <h2 className="text-lg font-bold text-slate-200">Daily Calorie Balance</h2>
            <button
              onClick={() => setIsEditingTargets(!isEditingTargets)}
              className="text-xs text-emerald-400 hover:text-emerald-300 font-semibold flex items-center gap-1 bg-emerald-500/10 hover:bg-emerald-500/20 px-2.5 py-1 rounded-lg transition"
            >
              ✏️ {isEditingTargets ? 'Close' : 'Adjust Target'}
            </button>
          </div>

          {/* SVG Progress Ring */}
          <div className="relative flex items-center justify-center my-4">
            <svg className="w-48 h-48 transform -rotate-90">
              {/* Back Circle */}
              <circle
                cx="96"
                cy="96"
                r={radius}
                className="stroke-slate-800"
                strokeWidth="12"
                fill="transparent"
              />
              {/* Progress Circle */}
              <circle
                cx="96"
                cy="96"
                r={radius}
                className="stroke-emerald-400 transition-all duration-500 ease-out"
                strokeWidth="12"
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                strokeLinecap="round"
                fill="transparent"
              />
            </svg>
            <div className="absolute flex flex-col items-center justify-center text-center">
              <span className="text-4xl font-extrabold tracking-tight text-slate-50">
                {Math.round(totals.calories)}
              </span>
              <span className="text-xs text-slate-400 uppercase tracking-widest mt-1">
                / {targets.calories} kcal
              </span>
              <span className="text-xs font-semibold px-2 py-0.5 bg-emerald-500/10 text-emerald-300 border border-emerald-500/20 rounded-md mt-2">
                {progressPercent.calories}% Met
              </span>
            </div>
          </div>

          <p className="text-xs text-slate-400 text-center px-4">
            Consuming balanced macros directly supports continuous muscular energy and daily performance output.
          </p>
        </div>

        {/* Macros Summary Grid */}
        <div className="lg:col-span-2 glass-panel rounded-3xl p-6 flex flex-col justify-between">
          <div className="w-full">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-lg font-bold text-slate-200">Daily Macro Breakdown</h2>
              <span className="text-xs text-slate-400 font-mono">Today's Intake Status</span>
            </div>

            <div className="space-y-6">
              {/* Protein */}
              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="flex items-center gap-2 font-semibold text-slate-200">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 shadow-md shadow-emerald-400/50"></span>
                    Protein
                  </span>
                  <span className="font-semibold text-slate-300">
                    {Math.round(totals.protein)}g / <span className="text-slate-500">{targets.protein}g</span>
                  </span>
                </div>
                <div className="w-full h-3 bg-slate-900 rounded-full overflow-hidden border border-slate-800/40">
                  <div
                    className="h-full bg-gradient-to-r from-emerald-500 to-emerald-400 rounded-full transition-all duration-500 ease-out shadow-lg shadow-emerald-500/20"
                    style={{ width: `${progressPercent.protein}%` }}
                  ></div>
                </div>
                <div className="flex justify-between text-[11px] text-slate-500">
                  <span>{progressPercent.protein}% complete</span>
                  <span>{Math.max(0, targets.protein - Math.round(totals.protein))}g remaining</span>
                </div>
              </div>

              {/* Carbs */}
              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="flex items-center gap-2 font-semibold text-slate-200">
                    <span className="w-2.5 h-2.5 rounded-full bg-cyan-400 shadow-md shadow-cyan-400/50"></span>
                    Carbohydrates
                  </span>
                  <span className="font-semibold text-slate-300">
                    {Math.round(totals.carbs)}g / <span className="text-slate-500">{targets.carbs}g</span>
                  </span>
                </div>
                <div className="w-full h-3 bg-slate-900 rounded-full overflow-hidden border border-slate-800/40">
                  <div
                    className="h-full bg-gradient-to-r from-cyan-500 to-cyan-400 rounded-full transition-all duration-500 ease-out shadow-lg shadow-cyan-500/20"
                    style={{ width: `${progressPercent.carbs}%` }}
                  ></div>
                </div>
                <div className="flex justify-between text-[11px] text-slate-500">
                  <span>{progressPercent.carbs}% complete</span>
                  <span>{Math.max(0, targets.carbs - Math.round(totals.carbs))}g remaining</span>
                </div>
              </div>

              {/* Fat */}
              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="flex items-center gap-2 font-semibold text-slate-200">
                    <span className="w-2.5 h-2.5 rounded-full bg-rose-400 shadow-md shadow-rose-400/50"></span>
                    Fats
                  </span>
                  <span className="font-semibold text-slate-300">
                    {Math.round(totals.fat)}g / <span className="text-slate-500">{targets.fat}g</span>
                  </span>
                </div>
                <div className="w-full h-3 bg-slate-900 rounded-full overflow-hidden border border-slate-800/40">
                  <div
                    className="h-full bg-gradient-to-r from-rose-500 to-rose-400 rounded-full transition-all duration-500 ease-out shadow-lg shadow-rose-500/20"
                    style={{ width: `${progressPercent.fat}%` }}
                  ></div>
                </div>
                <div className="flex justify-between text-[11px] text-slate-500">
                  <span>{progressPercent.fat}% complete</span>
                  <span>{Math.max(0, targets.fat - Math.round(totals.fat))}g remaining</span>
                </div>
              </div>
            </div>
          </div>

          {/* Ratios bar */}
          <div className="mt-6 pt-4 border-t border-slate-800/50 flex flex-col md:flex-row items-center justify-between gap-4">
            <span className="text-xs font-semibold text-slate-400">Target Macro Split: 30% Protein / 45% Carbs / 25% Fats</span>
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-medium bg-emerald-500/10 text-emerald-300 px-2 py-0.5 rounded border border-emerald-500/10">High Protein</span>
              <span className="text-[11px] font-medium bg-cyan-500/10 text-cyan-300 px-2 py-0.5 rounded border border-cyan-500/10">Clean Carbs</span>
            </div>
          </div>
        </div>
      </section>

      {/* Logged Foods List */}
      <section className="glass-panel rounded-3xl p-6 space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-200">Today's Meal Register</h2>
            <p className="text-xs text-slate-400">All foods logged to your active fitness database for today.</p>
          </div>
          <button
            onClick={fetchLoggedMeals}
            disabled={dbLoading}
            className="text-slate-300 hover:text-white bg-slate-900 hover:bg-slate-800 border border-slate-850 p-2.5 rounded-xl transition disabled:opacity-50"
            title="Refresh database entries"
          >
            🔄
          </button>
        </div>

        {dbLoading ? (
          <div className="py-12 flex flex-col items-center justify-center gap-3">
            <div className="w-8 h-8 rounded-full border-2 border-emerald-500 border-t-transparent animate-spin"></div>
            <p className="text-xs text-slate-500">Polling Neon PostgreSQL database...</p>
          </div>
        ) : loggedMeals.length === 0 ? (
          <div className="text-center py-16 border-2 border-dashed border-slate-850 rounded-2xl">
            <span className="text-3xl">🍽️</span>
            <p className="text-sm font-semibold text-slate-300 mt-3">No meals logged for today yet!</p>
            <p className="text-xs text-slate-500 max-w-sm mx-auto mt-1">
              Search for ingredients or recipes below to establish your daily caloric records.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {['Breakfast', 'Lunch', 'Dinner', 'Snack'].map((category) => {
              const meals = loggedMeals.filter(m => m.mealType === category);
              return (
                <div key={category} className="bg-slate-900/40 border border-slate-850 rounded-2xl p-4.5 space-y-3.5">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-850">
                    <h3 className="text-sm font-bold text-slate-200 flex items-center gap-2">
                      {category === 'Breakfast' && '🍳'}
                      {category === 'Lunch' && '🥗'}
                      {category === 'Dinner' && '🥩'}
                      {category === 'Snack' && '🍇'}
                      {category}
                    </h3>
                    <span className="text-xs font-semibold px-2 py-0.5 bg-slate-800 text-slate-400 rounded">
                      {meals.length} item(s)
                    </span>
                  </div>

                  <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1">
                    {meals.length === 0 ? (
                      <p className="text-xs text-slate-600 italic py-2">No items logged to {category}.</p>
                    ) : (
                      meals.map((meal) => (
                        <div
                          key={meal.id}
                          className="flex items-center justify-between p-3 rounded-xl bg-slate-950/60 border border-slate-850/60 hover:border-slate-800 transition"
                        >
                          <div className="space-y-1 pr-4">
                            <span className="block text-xs font-semibold text-slate-100 capitalize line-clamp-1">
                              {meal.recipeName}
                            </span>
                            {/* Micro macro pills */}
                            <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
                              <span className="text-amber-400">{Math.round(meal.calories)} kcal</span>
                              <span className="text-slate-600">•</span>
                              <span className="text-emerald-400">P: {Math.round(meal.protein)}g</span>
                              <span className="text-slate-600">•</span>
                              <span className="text-cyan-400">C: {Math.round(meal.carbs)}g</span>
                              <span className="text-slate-600">•</span>
                              <span className="text-rose-400">F: {Math.round(meal.fat)}g</span>
                            </div>
                          </div>
                          
                          <button
                            onClick={() => handleDeleteMeal(meal.id, meal.recipeName)}
                            className="p-2 text-rose-400 hover:text-slate-100 bg-rose-500/10 hover:bg-rose-500 rounded-lg transition"
                            title="Remove meal"
                          >
                            🗑️
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Advanced Food Finder (Edamam Search Engine) */}
      <section className="glass-panel rounded-3xl p-6 space-y-6">
        <div>
          <h2 className="text-lg font-bold text-slate-200">Global Edamam Nutrient Search</h2>
          <p className="text-xs text-slate-400">Query over 2.3 million recipes and food items for full breakdown.</p>
        </div>

        {/* Input Form */}
        <form onSubmit={(e) => handleSearch(e)} className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Enter ingredients or recipe name (e.g., Avocado Toast, Pan-Seared Salmon)..."
            className="flex-1 glass-input rounded-xl px-4 py-3 text-sm text-slate-100 placeholder-slate-500"
          />
          <button
            type="submit"
            disabled={searchLoading}
            className="bg-emerald-500 hover:bg-emerald-600 disabled:bg-emerald-700 text-slate-950 font-bold px-6 py-3 rounded-xl shadow-lg shadow-emerald-500/10 transition flex items-center justify-center gap-2"
          >
            {searchLoading ? (
              <>
                <div className="w-4 h-4 border-2 border-slate-950 border-t-transparent rounded-full animate-spin"></div>
                Searching...
              </>
            ) : (
              'Search Database'
            )}
          </button>
        </form>

        {/* Quick Suggestion Tags */}
        <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-dashed border-slate-850">
          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mr-1">Quick Suggestions:</span>
          {quickSearchTags.map(tag => (
            <button
              key={tag}
              onClick={() => handleQuickSearch(tag)}
              className="text-xs px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-300 hover:bg-slate-800 hover:text-emerald-300 transition"
            >
              {tag}
            </button>
          ))}
        </div>

        {/* Search Results Display */}
        {searchError && (
          <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/20 text-xs text-rose-300 text-center">
            ⚠️ {searchError}
          </div>
        )}

        {searchResults.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 animate-fade-in-up">
            {searchResults.map((food, index) => (
              <div
                key={index}
                className="glass-panel rounded-2xl overflow-hidden flex flex-col justify-between hover:border-emerald-500/30 transition-all duration-300 hover:-translate-y-1 shadow-md"
              >
                {/* Food Image */}
                <div className="relative h-44 bg-slate-900 overflow-hidden group">
                  {food.image ? (
                    <img
                      src={food.image}
                      alt={food.label}
                      className="w-full h-full object-cover group-hover:scale-105 transition-all duration-500"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-slate-600 bg-slate-950">
                      <span className="text-3xl">🍲</span>
                      <span className="text-[10px] uppercase font-bold tracking-widest">No Image Found</span>
                    </div>
                  )}
                  <span className="absolute top-3 right-3 bg-slate-950/80 backdrop-blur-md text-[11px] font-bold px-2.5 py-1 text-amber-400 rounded-lg border border-slate-800/80">
                    {Math.round(food.calories)} kcal
                  </span>
                </div>

                {/* Card Details */}
                <div className="p-4 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-1.5">
                    <h3 className="font-bold text-[14px] text-slate-100 capitalize line-clamp-1">
                      {food.label}
                    </h3>
                    <p className="text-[11px] text-slate-500">Macros per recipe portion size</p>
                  </div>

                  {/* Macros breakdown grid */}
                  <div className="grid grid-cols-3 gap-1.5 text-center">
                    <div className="bg-slate-950/70 p-2 rounded-xl border border-slate-850">
                      <span className="block text-[10px] font-bold text-slate-500 uppercase">Protein</span>
                      <span className="text-xs font-bold text-emerald-400">{Math.round(food.protein)}g</span>
                    </div>
                    <div className="bg-slate-950/70 p-2 rounded-xl border border-slate-850">
                      <span className="block text-[10px] font-bold text-slate-500 uppercase">Carbs</span>
                      <span className="text-xs font-bold text-cyan-400">{Math.round(food.carbs)}g</span>
                    </div>
                    <div className="bg-slate-950/70 p-2 rounded-xl border border-slate-850">
                      <span className="block text-[10px] font-bold text-slate-500 uppercase">Fat</span>
                      <span className="text-xs font-bold text-rose-400">{Math.round(food.fat)}g</span>
                    </div>
                  </div>

                  {/* Add Button */}
                  <button
                    onClick={() => openLogModal(food)}
                    className="w-full bg-slate-900 border border-slate-800 text-slate-350 hover:bg-emerald-500 hover:text-slate-950 font-bold py-2.5 rounded-xl text-xs transition-all duration-300 flex items-center justify-center gap-1.5"
                  >
                    <span>➕</span> Log to Schedule
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Log Portions Modal (Glass Overlay) */}
      {selectedFood && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="glass-panel border-emerald-500/20 max-w-md w-full rounded-3xl p-6 space-y-6 shadow-2xl relative animate-fade-in-up">
            
            {/* Close Button */}
            <button
              onClick={() => setSelectedFood(null)}
              className="absolute top-4 right-4 text-slate-400 hover:text-white text-lg p-1 bg-slate-900 rounded-full w-8 h-8 flex items-center justify-center border border-slate-800"
            >
              ✕
            </button>

            {/* Modal Header */}
            <div className="space-y-1">
              <span className="text-[10px] font-extrabold uppercase tracking-widest text-emerald-400">Macro Calculator</span>
              <h3 className="text-lg font-extrabold text-slate-100 capitalize line-clamp-1">{selectedFood.label}</h3>
            </div>

            {/* dynamic projection card */}
            <div className="bg-slate-950/80 border border-slate-900 p-4 rounded-2xl space-y-3.5">
              <span className="text-[11px] font-semibold text-slate-400 block pb-1.5 border-b border-slate-900">
                Adjust serving multiplier to recalculate macros:
              </span>
              <div className="grid grid-cols-4 gap-2 text-center">
                <div>
                  <span className="block text-[10px] text-slate-500 font-bold uppercase">Calories</span>
                  <span className="text-sm font-extrabold text-amber-400">
                    {Math.round(selectedFood.calories * logServings)}
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] text-slate-500 font-bold uppercase">Protein</span>
                  <span className="text-sm font-extrabold text-emerald-400">
                    {Math.round(selectedFood.protein * logServings)}g
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] text-slate-500 font-bold uppercase">Carbs</span>
                  <span className="text-sm font-extrabold text-cyan-400">
                    {Math.round(selectedFood.carbs * logServings)}g
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] text-slate-500 font-bold uppercase">Fat</span>
                  <span className="text-sm font-extrabold text-rose-400">
                    {Math.round(selectedFood.fat * logServings)}g
                  </span>
                </div>
              </div>
            </div>

            {/* serving input */}
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1.5">Portions / Servings (Multiplier)</label>
                <div className="flex gap-2 items-center">
                  <button 
                    onClick={() => setLogServings(prev => Math.max(0.25, prev - 0.25))}
                    className="bg-slate-900 border border-slate-800 text-slate-300 w-10 h-10 rounded-xl flex items-center justify-center font-bold hover:bg-slate-850"
                  >
                    -
                  </button>
                  <input
                    type="number"
                    step="0.25"
                    value={logServings}
                    onChange={(e) => setLogServings(Math.max(0.1, parseFloat(e.target.value) || 1))}
                    className="flex-1 glass-input text-center rounded-xl py-2 text-sm font-semibold"
                  />
                  <button 
                    onClick={() => setLogServings(prev => prev + 0.25)}
                    className="bg-slate-900 border border-slate-800 text-slate-300 w-10 h-10 rounded-xl flex items-center justify-center font-bold hover:bg-slate-850"
                  >
                    +
                  </button>
                </div>
              </div>

              {/* Meal Type Select */}
              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1.5">Log to Category</label>
                <div className="grid grid-cols-2 gap-2">
                  {['Breakfast', 'Lunch', 'Dinner', 'Snack'].map((type) => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => setLogMealType(type)}
                      className={`py-2 px-3 rounded-xl text-xs font-bold transition border ${
                        logMealType === type
                          ? 'bg-emerald-500/10 border-emerald-500 text-emerald-400'
                          : 'bg-slate-900 border-slate-800 text-slate-300 hover:bg-slate-850'
                      }`}
                    >
                      {type}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Confirm buttons */}
            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => setSelectedFood(null)}
                className="flex-1 bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-400 font-bold py-3 rounded-xl text-xs transition"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isLoggingInProgress}
                onClick={confirmLogMeal}
                className="flex-1 bg-emerald-500 hover:bg-emerald-600 disabled:bg-emerald-700 text-slate-950 font-bold py-3 rounded-xl text-xs shadow-lg shadow-emerald-500/10 transition flex items-center justify-center gap-1.5"
              >
                {isLoggingInProgress ? (
                  <>
                    <div className="w-3.5 h-3.5 border-2 border-slate-950 border-t-transparent rounded-full animate-spin"></div>
                    Saving...
                  </>
                ) : (
                  'Confirm & Log'
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}