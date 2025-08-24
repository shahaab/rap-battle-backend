import { corsHeaders, handleError, successResponse } from '../_shared/utils.ts'
import { DatabaseService } from '../_shared/database.ts'
import { AIService } from '../_shared/ai-service.ts'
import { MusicService } from '../_shared/music-service.ts'
import { AppError } from '../_shared/types.ts'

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
    
    if (!body.battle_id || typeof body.battle_id !== 'string') {
      throw new AppError('battle_id is required and must be a string', 'VALIDATION_ERROR', 400)
    }

    const battleId = body.battle_id

    // Get battle from database
    const databaseService = new DatabaseService()
    const battle = await databaseService.getBattle(battleId)

    if (!battle) {
      throw new AppError('Battle not found', 'NOT_FOUND', 404)
    }

    if (battle.status !== 'pending') {
      throw new AppError(`Battle is already ${battle.status}`, 'INVALID_STATUS', 400)
    }

    // Mark battle as generating
    await databaseService.markBattleAsGenerating(battleId)

    // Initialize services
    const aiService = new AIService()
    const musicService = new MusicService()

    // Process each round
    for (let round = 1; round <= battle.rounds; round++) {
      try {
        console.log(`Processing round ${round} for battle ${battleId}`)
        
        const startTime = Date.now()

        // Generate contestant lyrics
        const contestantLyrics = await aiService.generateLyrics(
          battle.contestant_name,
          battle.opponent_name,
          battle.genre,
          round
        )

        // Generate opponent lyrics
        const opponentLyrics = await aiService.generateLyrics(
          battle.opponent_name,
          battle.contestant_name,
          battle.genre,
          round
        )

        // Generate music for contestant
        const contestantMusicUrl = await musicService.generateMusic(
          contestantLyrics,
          battle.genre
        )

        // Generate music for opponent
        const opponentMusicUrl = await musicService.generateMusic(
          opponentLyrics,
          battle.genre
        )

        const generationTime = Date.now() - startTime

        // Save round to database
        await databaseService.saveBattleRound(battleId, round, {
          contestant_lyrics: contestantLyrics,
          contestant_music_url: contestantMusicUrl,
          opponent_lyrics: opponentLyrics,
          opponent_music_url: opponentMusicUrl,
          generation_time_ms: generationTime
        })

        console.log(`Round ${round} completed in ${generationTime}ms`)

        // Update progress
        const progress = Math.round((round / battle.rounds) * 100)
        await databaseService.supabase
          .from('battles')
          .update({ progress })
          .eq('id', battleId)

      } catch (error) {
        console.error(`Error processing round ${round}:`, error)
        
        // Mark battle as failed
        await databaseService.markBattleAsFailed(
          battleId, 
          `Failed at round ${round}: ${error.message}`
        )
        
        throw error
      }
    }

    // Mark battle as completed
    await databaseService.supabase
      .from('battles')
      .update({ 
        status: 'completed',
        completed_at: new Date().toISOString(),
        progress: 100
      })
      .eq('id', battleId)

    console.log(`Battle ${battleId} completed successfully`)

    return successResponse({
      message: 'Battle processed successfully',
      battle_id: battleId,
      status: 'completed',
      rounds_processed: battle.rounds
    })

  } catch (error) {
    return handleError(error)
  }
})
