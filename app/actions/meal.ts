'use server'

import prisma from '@/prisma/client'
import { revalidatePath } from 'next/cache'

// We will use a standard test email to auto-provision a profile
const TEST_EMAIL = 'testuser@example.com'

/**
 * Gets or creates the default test user in the database.
 */
export async function getOrCreateUser() {
  try {
    let user = await prisma.user.findUnique({
      where: { email: TEST_EMAIL },
    })

    if (!user) {
      user = await prisma.user.create({
        data: { email: TEST_EMAIL },
      })
      console.log('Created test user:', user.email)
    }

    return user
  } catch (error) {
    console.error('Failed to get or create test user:', error)
    throw new Error('Database connection failed. Please make sure the database is up.')
  }
}

/**
 * Retrieves all meals logged by the test user.
 * Optional filter for only today's meals.
 */
export async function getLoggedMeals(onlyToday: boolean = true) {
  try {
    const user = await getOrCreateUser()
    if (!user) return []

    let whereClause: any = { userId: user.id }

    if (onlyToday) {
      const startOfDay = new Date()
      startOfDay.setHours(0, 0, 0, 0)
      
      const endOfDay = new Date()
      endOfDay.setHours(23, 59, 59, 999)

      whereClause.loggedAt = {
        gte: startOfDay,
        lte: endOfDay,
      }
    }

    const meals = await prisma.loggedMeal.findMany({
      where: whereClause,
      orderBy: { loggedAt: 'desc' },
    })

    return meals
  } catch (error) {
    console.error('Failed to retrieve logged meals:', error)
    return []
  }
}

export interface LogMealInput {
  recipeName: string;
  edamamId: string;
  mealType: string; // Breakfast, Lunch, Dinner, Snack
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  servings?: number; // multiplier
}

/**
 * Logs a new meal into the database for the test user.
 */
export async function logMeal(input: LogMealInput) {
  try {
    const user = await getOrCreateUser()
    if (!user) {
      return { success: false, error: 'User could not be loaded' }
    }

    const multiplier = input.servings || 1;

    const loggedMeal = await prisma.loggedMeal.create({
      data: {
        userId: user.id,
        recipeName: input.recipeName,
        edamamId: input.edamamId || 'generic',
        mealType: input.mealType,
        calories: input.calories * multiplier,
        protein: input.protein * multiplier,
        carbs: input.carbs * multiplier,
        fat: input.fat * multiplier,
      },
    })

    revalidatePath('/')
    return { success: true, meal: loggedMeal }
  } catch (error) {
    console.error('Failed to log meal:', error)
    return { success: false, error: String(error) }
  }
}

/**
 * Deletes a logged meal by ID.
 */
export async function deleteMeal(mealId: string) {
  try {
    const user = await getOrCreateUser()
    if (!user) {
      return { success: false, error: 'User could not be loaded' }
    }

    await prisma.loggedMeal.delete({
      where: {
        id: mealId,
        userId: user.id, // Security check
      },
    })

    revalidatePath('/')
    return { success: true }
  } catch (error) {
    console.error('Failed to delete meal:', error)
    return { success: false, error: String(error) }
  }
}
