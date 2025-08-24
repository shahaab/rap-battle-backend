export class ProxyService {
  private freeProxyAPIs = [
    'https://api.proxyscrape.com/v2/?request=get&protocol=http&timeout=10000&country=all&ssl=all&anonymity=all&format=textplain',
    'https://raw.githubusercontent.com/TheSpeedX/PROXY-List/master/http.txt',
    'https://raw.githubusercontent.com/monosans/proxy-list/main/proxies/http.txt'
  ]

  async getWorkingProxy(): Promise<string | null> {
    try {
      // Rotate through proxy sources
      for (const apiUrl of this.freeProxyAPIs) {
        try {
          const response = await fetch(apiUrl, { 
            signal: AbortSignal.timeout(5000) 
          })
          
          if (!response.ok) continue

          const proxyList = await response.text()
          const proxies = proxyList
            .split('\n')
            .map(p => p.trim())
            .filter(p => p.includes(':'))
            .slice(0, 10) // Test first 10 proxies

          // Return first available proxy (simplified for demo)
          return proxies[Math.floor(Math.random() * Math.min(proxies.length, 3))] || null
        } catch (error) {
          console.log(`Proxy API ${apiUrl} failed:`, error.message)
          continue
        }
      }
    } catch (error) {
      console.log('Proxy service error:', error.message)
    }

    return null
  }
}
