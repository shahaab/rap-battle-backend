import { createClient, SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { Battle, BattleRound, CreateBattleRequest, GetBattleResponse, DatabaseServiceInterface, AppError } from './types.ts'

export class DatabaseService implements DatabaseServiceInterface {
  private supabase: SupabaseClient

  constructor() {
    this.supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )
  }

  async createBattle(data: CreateBattleRequest): Promise<Battle> {
    const { data: battle, error } = await this.supabase
      .from('battles')
      .insert({
        contestant_name: data.contestant_name.trim(),
        opponent_name: data.opponent_name?.trim() || 'AI Challenger',
        rounds: data.rounds || 3,
        genre: data.genre || 'hip-hop'
      })
      .select()
      .single()

    if (error) {
      throw new AppError(`Failed to create battle: ${error.message}`, 'DATABASE_ERROR')
    }

    return battle
  }

  async getBattle(id: string): Promise<Battle | null> {
    const { data: battle, error } = await this.supabase
      .from('battles')
      .select('*')
      .eq('id', id)
      .single()

    if (error) {
      if (error.code === 'PGRST116') return null // Not found
      throw new AppError(`Failed to get battle: ${error.message}`, 'DATABASE_ERROR')
    }

    return battle
  }

  async getBattleWithRounds(id: string): Promise<GetBattleResponse | null> {
    // Get battle
    const battle = await this.getBattle(id)
    if (!battle) return null

    // Get rounds
    const { data: rounds, error } = await this.supabase
      .from('battle_rounds')
      .select('*')
      .eq('battle_id', id)
      .order('round_number')

    if (error) {
      throw new AppError(`Failed to get battle rounds: ${error.message}`, 'DATABASE_ERROR')
    }

    // Format response
    return {
      id: battle.id,
      status: battle.status,
      progress: battle.progress,
      contestant_name: battle.contestant_name,
      opponent_name: battle.opponent_name,
      genre: battle.genre,
      total_rounds: battle.rounds,
      rounds: rounds.map(round => ({
        round_number: round.round_number,
        contestant_rap: {
          lyrics: round.contestant_lyrics,
          music_url: round.contestant_music_url,
          generated_at: round.generated_at
        },
        opponent_rap: {
          lyrics: round.opponent_lyrics,
          music_url: round.opponent_music_url,
          generated_at: round.generated_at
        }
      })),
      created_at: battle.created_at,
      completed_at: battle.completed_at,
      error_message: battle.error_message
    }
  }

  async saveBattleRound(
    battleId: string, 
    roundNumber: number, 
    roundData: Omit<BattleRound, 'id' | 'battle_id' | 'round_number' | 'generated_at'>
  ): Promise<void> {
    const { error } = await this.supabase
      .from('battle_rounds')
      .insert({
        battle_id: battleId,
        round_number: roundNumber,
        ...roundData
      })

    if (error) {
      throw new AppError(`Failed to save battle round: ${error.message}`, 'DATABASE_ERROR')
    }
  }

  async markBattleAsGenerating(id: string): Promise<void> {
    const { error } = await this.supabase
      .from('battles')
      .update({ status: 'generating' })
      .eq('id', id)

    if (error) {
      throw new AppError(`Failed to update battle status: ${error.message}`, 'DATABASE_ERROR')
    }
  }

  async markBattleAsFailed(id: string, errorMessage: string): Promise<void> {
    const { error } = await this.supabase
      .from('battles')
      .update({ 
        status: 'failed', 
        error_message: errorMessage 
      })
      .eq('id', id)

    if (error) {
      throw new AppError(`Failed to mark battle as failed: ${error.message}`, 'DATABASE_ERROR')
    }
  }
}
