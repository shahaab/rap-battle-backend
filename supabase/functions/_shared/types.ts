// Database types
export interface Battle {
  id: string
  contestant_name: string
  opponent_name: string
  rounds: number
  genre: RapGenre
  status: BattleStatus
  progress: number
  error_message?: string
  created_at: string
  completed_at?: string
}

export interface BattleRound {
  id: string
  battle_id: string
  round_number: number
  contestant_lyrics: string
  contestant_music_url: string
  opponent_lyrics: string
  opponent_music_url: string
  generated_at: string
  generation_time_ms?: number
}

export type BattleStatus = 'pending' | 'generating' | 'completed' | 'failed'
export type RapGenre = 'hip-hop' | 'drill' | 'old-school' | 'trap' | 'battle-rap' | 'freestyle'

// API types
export interface CreateBattleRequest {
  contestant_name: string
  opponent_name?: string
  rounds?: number
  genre?: RapGenre
}

export interface CreateBattleResponse {
  id: string
  status: BattleStatus
  estimated_time: string
  message: string
}

export interface GetBattleResponse {
  id: string
  status: BattleStatus
  progress: number
  contestant_name: string
  opponent_name: string
  genre: RapGenre
  total_rounds: number
  rounds: BattleRoundResponse[]
  created_at: string
  completed_at?: string
  error_message?: string
}

export interface BattleRoundResponse {
  round_number: number
  contestant_rap: {
    lyrics: string
    music_url: string
    generated_at: string
  }
  opponent_rap: {
    lyrics: string
    music_url: string
    generated_at: string
  }
}

// Service interfaces
export interface AIServiceInterface {
  generateLyrics(rapper: string, opponent: string, genre: RapGenre, round: number): Promise<string>
}

export interface MusicServiceInterface {
  generateMusic(lyrics: string, genre: RapGenre): Promise<string>
}

export interface DatabaseServiceInterface {
  createBattle(data: CreateBattleRequest): Promise<Battle>
  getBattle(id: string): Promise<Battle | null>
  getBattleWithRounds(id: string): Promise<GetBattleResponse | null>
  saveBattleRound(battleId: string, roundNumber: number, roundData: Omit<BattleRound, 'id' | 'battle_id' | 'round_number' | 'generated_at'>): Promise<void>
  markBattleAsGenerating(id: string): Promise<void>
  markBattleAsFailed(id: string, error: string): Promise<void>
}

// Error types
export class AppError extends Error {
  constructor(
    message: string,
    public code: string,
    public statusCode: number = 500
  ) {
    super(message)
    this.name = 'AppError'
  }
}

export class ValidationError extends AppError {
  constructor(message: string) {
    super(message, 'VALIDATION_ERROR', 400)
  }
}

export class ExternalAPIError extends AppError {
  constructor(service: string, message: string) {
    super(`${service} API Error: ${message}`, 'EXTERNAL_API_ERROR', 502)
  }
}
