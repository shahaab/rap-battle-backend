import { ValidationError } from './types.ts'

export const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS'
}

export function validateBattleRequest(data: any): void {
  if (!data.contestant_name || typeof data.contestant_name !== 'string') {
    throw new ValidationError('contestant_name is required and must be a string')
  }

  if (data.contestant_name.trim().length === 0) {
    throw new ValidationError('contestant_name cannot be empty')
  }

  if (data.contestant_name.length > 100) {
    throw new ValidationError('contestant_name must be 100 characters or less')
  }

  if (data.opponent_name && typeof data.opponent_name !== 'string') {
    throw new ValidationError('opponent_name must be a string')
  }

  if (data.opponent_name && data.opponent_name.length > 100) {
    throw new ValidationError('opponent_name must be 100 characters or less')
  }

  if (data.rounds && (!Number.isInteger(data.rounds) || data.rounds < 1 || data.rounds > 5)) {
    throw new ValidationError('rounds must be an integer between 1 and 5')
  }

  const validGenres = ['hip-hop', 'drill', 'old-school', 'trap', 'battle-rap', 'freestyle']
  if (data.genre && !validGenres.includes(data.genre)) {
    throw new ValidationError(`genre must be one of: ${validGenres.join(', ')}`)
  }
}

export function handleError(error: any): Response {
  console.error('Function error:', error)

  if (error.name === 'ValidationError' || error.name === 'AppError') {
    return new Response(
      JSON.stringify({ 
        error: error.message,
        code: error.code || 'VALIDATION_ERROR'
      }),
      { 
        status: error.statusCode || 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    )
  }

  return new Response(
    JSON.stringify({ 
      error: 'Internal server error',
      code: 'INTERNAL_ERROR'
    }),
    { 
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    }
  )
}

export function successResponse(data: any, status: number = 200): Response {
  return new Response(
    JSON.stringify(data),
    { 
      status,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    }
  )
}
