'use server'

import prisma from '@/prisma/client'

export async function createTestUser() {
  try {
    const user = await prisma.user.create({
      data: {
        email: 'testuser@example.com',
      },
    })
    return { success: true, user }
  } catch (error) {
    console.error('Database insertion error:', error)
    return { success: false, error }
  }
}