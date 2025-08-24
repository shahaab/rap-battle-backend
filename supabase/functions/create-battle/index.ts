import { corsHeaders, validateBattleRequest, handleError, successResponse } from '../_shared/utils.ts'
import { DatabaseService } from '../_shared/database.ts'
import { CreateBattleRequest, CreateBattleResponse } from '../_shared/types.ts'

Deno.serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    // Only allow POST requests
    if (req.method !== 'POST') {
      return new Response(
        JSON.stringify({ error: 'Method not allowed', code: 'METHOD_NOT_ALLOWED' }),
        { 
          status: 405,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        }
      )
    }

    // Parse request body
    const body = await req.json()
    
    // Validate request data
    validateBattleRequest(body)

    const requestData: CreateBattleRequest = {
      contestant_name: body.contestant_name,
      opponent_name: body.opponent_name,
      rounds: body.rounds,
      genre: body.genre
    }

    // Create battle in database
    const databaseService = new DatabaseService()
    const battle = await databaseService.createBattle(requestData)

    // Calculate estimated time (rough estimate: 2-3 minutes per round)
    const estimatedMinutes = Math.max(2, battle.rounds * 2)
    const estimatedTime = `${estimatedMinutes} minutes`

    const response: CreateBattleResponse = {
      id: battle.id,
      status: battle.status,
      estimated_time: estimatedTime,
      message: `Battle created successfully! ${battle.contestant_name} vs ${battle.opponent_name} in ${battle.genre} style. Estimated completion time: ${estimatedTime}.`
    }

    return successResponse(response, 201)

  } catch (error) {
    return handleError(error)
  }
})
