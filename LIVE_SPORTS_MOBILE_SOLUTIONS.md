# Live Sports Mobile - Real Working Solutions

## Why Current Approach Doesn't Work on Mobile

The streaming provider **streamed.pk** blocks mobile devices by:
1. Detecting mobile User-Agent
2. Checking viewport/screen size with JavaScript
3. Blocking iframe embedding on mobile browsers

## Solutions That Actually Work

### ✅ Solution 1: Use Mobile-Friendly Streaming APIs (RECOMMENDED)

Replace streamed.pk with providers that have proper APIs and support mobile:

#### Option A: Sport Video API
```bash
npm install node-sport-video
```
- Provides direct HLS/M3U8 URLs
- Works on all devices
- Better reliability

#### Option B: StreamEast API
- Has unofficial API endpoints
- Returns direct video URLs
- Mobile-friendly

#### Option C: Build Your Own Aggregator
Use multiple sources and fallback:
1. Primary: CDN Live TV (already working)
2. Secondary: SportSurge API
3. Tertiary: Weak Streams

### ✅ Solution 2: Mobile App Native Video Player

Since you have a Capacitor Android app, use **native video player** instead of iframe:

```typescript
// Install capacitor video player
npm install capacitor-video-player

// In your code
import { CapacitorVideoPlayer } from 'capacitor-video-player';

// Play stream natively (bypasses iframe restrictions)
await CapacitorVideoPlayer.initPlayer({
  mode: 'fullscreen',
  url: streamUrl,
  playerId: 'sports-player',
  componentTag: 'app-live-sports'
});
```

**Pros:**
- ✅ Bypasses all iframe restrictions
- ✅ Better performance
- ✅ Native controls
- ✅ Works with HLS/M3U8 streams

**Cons:**
- Only works in Android app, not website
- Requires direct stream URLs (not embed URLs)

### ✅ Solution 3: Desktop User-Agent Spoofing (Quick Fix)

Detect mobile and show desktop site in webview:

```typescript
// In pages/live-sports.tsx
useEffect(() => {
  // Only on mobile
  if (/Android|iPhone/i.test(navigator.userAgent)) {
    // Request desktop site
    const meta = document.createElement('meta');
    meta.name = 'viewport';
    meta.content = 'width=1024';
    document.head.appendChild(meta);
  }
}, []);
```

**This might trick some providers but won't work on all**

### ✅ Solution 4: Accept Desktop-Only + Add Warning

Most practical for now:

```typescript
// Add to pages/live-sports.tsx
const MobileWarning = () => {
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    setIsMobile(/Android|iPhone|iPad/i.test(navigator.userAgent));
  }, []);

  if (!isMobile) return null;

  return (
    <div className="bg-yellow-500/10 border border-yellow-500/50 rounded-lg p-4 mb-6 mx-4">
      <div className="flex items-start gap-3">
        <span className="text-2xl">📱</span>
        <div>
          <h3 className="text-yellow-300 font-semibold mb-1">
            Limited Mobile Support
          </h3>
          <p className="text-gray-300 text-sm">
            Some live sports streams may not work on mobile due to provider restrictions. 
            For the best experience, try:
          </p>
          <ul className="text-gray-400 text-sm mt-2 space-y-1">
            <li>• Using a desktop browser</li>
            <li>• Switching to Server 2 if available</li>
            <li>• Trying different games (some work on mobile)</li>
          </ul>
        </div>
      </div>
    </div>
  );
};
```

## Recommended Action Plan

### Phase 1: Quick Fix (Today)
1. Add mobile warning banner
2. Test which games work on mobile (some CDN streams might work)
3. Document which servers/games are mobile-friendly

### Phase 2: Better Solution (This Week)
1. Research mobile-friendly streaming APIs
2. Integrate at least one alternative provider
3. Auto-switch mobile users to working streams

### Phase 3: Native Solution (Long-term)
1. Implement native video player for Android app
2. Extract direct stream URLs instead of using embeds
3. Full mobile support

## Why Vercel Proxy Won't Work

❌ **10-second timeout** - Vercel functions timeout after 10 seconds  
❌ **No websocket support** - Live streams need persistent connections  
❌ **Memory limits** - Can't buffer video data  
❌ **CORS still applies** - Video player checks origin  
❌ **JavaScript still runs** - Provider's mobile detection JavaScript runs in iframe

## What WILL Work on Vercel

✅ **API proxying** - Fetch stream metadata/URLs (not video itself)  
✅ **HLS playlist proxying** - Modify .m3u8 playlists  
✅ **Alternative providers** - Use APIs that return direct URLs  
✅ **Native players** - Let client handle video (Android app)

## Example: Working Mobile Solution

```typescript
// 1. Extract stream URL (backend)
async function getDirectStreamUrl(gameId: string) {
  // Call provider API
  const response = await fetch(`https://api.provider.com/stream/${gameId}`);
  const data = await response.json();
  return data.streamUrl; // Direct HLS URL
}

// 2. Play directly (frontend)
<video 
  src={streamUrl} 
  controls 
  autoPlay 
  className="w-full h-full"
/>
```

This works because:
- ✅ No iframe = No iframe blocking
- ✅ Direct URL = No provider page loaded
- ✅ Standard video tag = Works everywhere

## Bottom Line

**Short-term:** Add warning, accept some games won't work on mobile  
**Long-term:** Find providers with actual APIs or use native video player

HTML/iframe proxy won't work due to Vercel limitations and how streaming works.
