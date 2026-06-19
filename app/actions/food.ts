'use server'

export interface FoodMacroResults {
  label: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  image?: string;
}

export async function searchFood(query: string): Promise<FoodMacroResults[]> {
  const appId = process.env.EDAMAM_APP_ID;
  const appKey = process.env.EDAMAM_APP_KEY;

  if (!appId || !appKey) {
    throw new Error("Missing Edamam API credentials in environment variables.");
  }

  const cleanId = appId.replace(/['"-]/g, '').trim();
  const cleanKey = appKey.replace(/['"-]/g, '').trim();

  try {
    const headers = {
      'Accept': 'application/json',
      'Edamam-Account-User': 'sandbox_user_123'
    };

    // 1. Try the standard v2 public search endpoint
    let url = `https://api.edamam.com/api/recipes/v2?type=public&q=${encodeURIComponent(query)}&app_id=${cleanId}&app_key=${cleanKey}`;
    
    let response = await fetch(url, { 
      method: 'GET',
      headers: headers
    });

    // 2. Fallback: If it returns 401, remove the 'type=public' property. 
    // Certain custom subscriber tiers require omitting this parameter.
    if (!response.ok && response.status === 401) {
      const fallbackUrl = `https://api.edamam.com/api/recipes/v2?q=${encodeURIComponent(query)}&app_id=${cleanId}&app_key=${cleanKey}`;
      response = await fetch(fallbackUrl, { 
        method: 'GET',
        headers: headers
      });
    }

    // 3. Second Fallback: If it still returns 401, hit the classic v1 routing endpoint
    if (!response.ok && response.status === 401) {
      const v1Url = `https://api.edamam.com/search?q=${encodeURIComponent(query)}&app_id=${cleanId}&app_key=${cleanKey}&to=10`;
      response = await fetch(v1Url, { 
        method: 'GET',
        headers: headers
      });
    }

    if (!response.ok) {
      throw new Error(`Edamam API responded with status: ${response.status}`);
    }

    const data = await response.json();

    // Parse out data hits safely from either the V2 or V1 response object formats
    const hits = data.hits || [];
    if (hits.length === 0) return [];

    return hits.map((hit: any) => {
      const recipe = hit.recipe;
      return {
        label: recipe.label,
        calories: recipe.totalNutrients?.ENERC_KCAL?.quantity || recipe.calories || 0,
        protein: recipe.totalNutrients?.PROCNT?.quantity || 0,
        carbs: recipe.totalNutrients?.CHOCDF?.quantity || 0,
        fat: recipe.totalNutrients?.FAT?.quantity || 0,
        image: recipe.image || undefined,
      };
    });
  } catch (error) {
    console.error("Error fetching from Edamam:", error);
    return [];
  }
}