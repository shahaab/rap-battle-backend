import { MusicServiceInterface, RapGenre, ExternalAPIError } from './types.ts'
import { ProxyService } from './proxy-service.ts'

export class MusicService implements MusicServiceInterface {
  private proxyService: ProxyService
  private baseUrl = 'https://api.elevenlabs.io/v1/music/detailed/anonymous'

  constructor() {
    this.proxyService = new ProxyService()
  }

  async generateMusic(lyrics: string, genre: RapGenre): Promise<string> {
    const prompt = this.buildMusicPrompt(lyrics, genre)
    
    // Try with proxy first, fallback to direct request
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        if (attempt === 1) {
          // Try with proxy
          return await this.makeRequestWithProxy(prompt)
        } else {
          // Fallback to direct request
          return await this.makeDirectRequest(prompt)
        }
      } catch (error) {
        console.log(`Music generation attempt ${attempt} failed:`, error.message)
        
        if (attempt === 3) {
          throw new ExternalAPIError('ElevenLabs', `Failed after 3 attempts: ${error.message}`)
        }
        
        // Wait before retry
        await new Promise(resolve => setTimeout(resolve, 2000 * attempt))
      }
    }

    throw new ExternalAPIError('ElevenLabs', 'All attempts failed')
  }

  private async makeRequestWithProxy(prompt: string): Promise<string> {
    const proxy = await this.proxyService.getWorkingProxy()
    
    // Note: Deno fetch doesn't support HTTP proxy directly
    // Using direct request for now, but proxy logic is prepared
    return await this.makeDirectRequest(prompt)
  }

  private async makeDirectRequest(prompt: string): Promise<string> {
    const response = await fetch(this.baseUrl, {
      method: 'POST',
      headers: {
        'accept': '*/*',
        'accept-language': 'en-GB,en;q=0.6',
        'content-type': 'application/json',
        'origin': 'https://elevenlabs.io',
        'referer': 'https://elevenlabs.io/',
        'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Safari/537.36',
        'sec-ch-ua': '"Not)A;Brand";v="8", "Chromium";v="138", "Brave";v="138"',
        'sec-ch-ua-mobile': '?0',
        'sec-ch-ua-platform': '"macOS"',
        'sec-fetch-dest': 'empty',
        'sec-fetch-mode': 'cors',
        'sec-fetch-site': 'same-site',
        'sec-gpc': '1',
        'priority': 'u=1, i'
      },
      body: JSON.stringify({ prompt })
    })

    if (!response.ok) {
      const errorText = await response.text()
      throw new ExternalAPIError('ElevenLabs', `HTTP ${response.status}: ${errorText}`)
    }

    const result = await response.json()
    
    if (!result.download_url) {
      throw new ExternalAPIError('ElevenLabs', 'No download URL in response')
    }

    return result.download_url
  }

  private buildMusicPrompt(lyrics: string, genre: RapGenre): string {
    const genreDescriptions = {
      'hip-hop': 'classic hip hop with boom bap drums, deep bass, and vinyl scratches',
      'drill': 'drill music with 808 drums, dark melodies, and aggressive beats',
      'old-school': 'old school rap with funky breaks, turntable scratches, and classic samples',
      'trap': 'trap music with heavy 808s, hi-hats, and atmospheric synths',
      'battle-rap': 'battle rap with hard-hitting drums, minimal melody, and aggressive energy',
      'freestyle': 'freestyle rap with dynamic beats, smooth flow, and creative energy'
    }

    return `Generate a ${genreDescriptions[genre] || genreDescriptions['hip-hop']} rap song with background beats, music\n\`\`\`\n${lyrics}\n\`\`\``
  }
}
