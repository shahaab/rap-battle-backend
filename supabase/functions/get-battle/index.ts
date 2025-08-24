import { corsHeaders, handleError, successResponse } from '../_shared/utils.ts'
import { DatabaseService } from '../_shared/database.ts'
import { AppError } from '../_shared/types.ts'

Deno.serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    // Only allow GET requests
    if (req.method !== 'GET') {
      return new Response(
        JSON.stringify({ error: 'Method not allowed', code: 'METHOD_NOT_ALLOWED' }),
        { 
          status: 405,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        }
      )
    }

    // Get battle ID from URL parameters
    const url = new URL(req.url)
    const battleId = url.searchParams.get('id')

    if (!battleId) {
      throw new AppError('battle_id query parameter is required', 'VALIDATION_ERROR', 400)
    }

    // Get battle with rounds from database
    const databaseService = new DatabaseService()
    const battle = await databaseService.getBattleWithRounds(battleId)

    if (!battle) {
      throw new AppError('Battle not found', 'NOT_FOUND', 404)
    }

    return successResponse(battle)

  } catch (error) {
    return handleError(error)
  }
})
