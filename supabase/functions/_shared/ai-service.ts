import { AIServiceInterface, RapGenre, ExternalAPIError } from './types.ts'

export class AIService implements AIServiceInterface {
  private apiKey: string
  private baseUrl = 'https://api.openai.com/v1/chat/completions'

  constructor() {
    this.apiKey = Deno.env.get('OPENAI_API_KEY') ?? ''
    if (!this.apiKey) {
      throw new Error('OPENAI_API_KEY environment variable is required')
    }
  }

  async generateLyrics(
    rapper: string, 
    opponent: string, 
    genre: RapGenre, 
    round: number
  ): Promise<string> {
    const prompt = this.buildLyricsPrompt(rapper, opponent, genre, round)

    try {
      const response = await fetch(this.baseUrl, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          model: 'gpt-3.5-turbo',
          messages: [
            {
              role: 'system',
              content: `You are a professional ${genre} rapper and battle rap expert. Create authentic, competitive rap verses with clever wordplay, metaphors, and punchlines. Keep content clean but hard-hitting.`
            },
            {
              role: 'user',
              content: prompt
            }
          ],
          max_tokens: 250,
          temperature: 0.9,
          presence_penalty: 0.6,
          frequency_penalty: 0.3
        })
      })

      if (!response.ok) {
        const error = await response.json()
        throw new ExternalAPIError('OpenAI', `${response.status}: ${error.error?.message || 'Unknown error'}`)
      }

      const data = await response.json()
      const lyrics = data.choices?.[0]?.message?.content?.trim()

      if (!lyrics) {
        throw new ExternalAPIError('OpenAI', 'No lyrics generated')
      }

      return lyrics
    } catch (error) {
      if (error instanceof ExternalAPIError) throw error
      throw new ExternalAPIError('OpenAI', error.message)
    }
  }

  private buildLyricsPrompt(rapper: string, opponent: string, genre: RapGenre, round: number): string {
    const intensity = ['warm-up', 'heated', 'fire', 'nuclear'][Math.min(round - 1, 3)]
    
    return `Generate a ${genre} rap verse for ${rapper} battling against ${opponent} in round ${round}.

Context: This is round ${round} - ${intensity} level intensity.

Requirements:
- 10-14 bars (lines)
- Include clever wordplay using "${rapper}" and "${opponent}" names
- ${round > 1 ? `Escalate from previous rounds - this is round ${round}!` : 'Set the tone strong from the start'}
- Use ${genre} style conventions and flow patterns
- Include at least 3 strong punchlines/disses
- Make it competitive but clean
- End with a knockout bar

Style: ${this.getGenreStyleGuide(genre)}

Return ONLY the rap lyrics, no explanations or extra text.`
  }

  private getGenreStyleGuide(genre: RapGenre): string {
    const styles = {
      'hip-hop': 'Classic boom-bap flow with strong metaphors and wordplay',
      'drill': 'Aggressive, direct bars with street credibility and hard-hitting punchlines',
      'old-school': 'Smooth flow with storytelling elements and classic hip-hop references',
      'trap': 'Triplet flows, ad-libs, and modern slang with catchy hooks',
      'battle-rap': 'Pure lyrical warfare with complex wordplay, flips, and devastating punchlines',
      'freestyle': 'Off-the-dome feel with spontaneous wordplay and creative flows'
    }
    return styles[genre] || styles['hip-hop']
  }
}
