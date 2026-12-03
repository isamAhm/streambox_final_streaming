# Debug: Anime Search Not Working

## Issue
When on the anime page, searching for anime (e.g., "naruto") and clicking suggestions opens the InfoModal instead of navigating to the anime detail page.

## Debugging Steps

### 1. Check Browser Console
I've added console logging to help identify the issue. When you search for anime:

1. Open browser DevTools (F12)
2. Go to Console tab  
3. Search for "naruto" on the anime page
4. Look for these logs:

```
🔍 Search results: [{...}, {...}]  // Shows what the API returns
🔍 Suggestion clicked: { id: "...", itemType: "..." }  // Shows what gets passed to click handler
✅ Routing to anime page: /anime/123  // OR
✅ Opening info modal for: 123  // Shows which path was taken
```

### 2. Expected vs Actual

**Expected:**
- Search results should include `type: 'anime'` for anime items
- ID should be `anime_12345` format
- Click should log "Routing to anime page"

**Actual (if broken):**
- Search results might not have anime items at all
- OR anime items don't have `type: 'anime'`
- OR ID doesn't start with `anime_`
- Click logs "Opening info modal"

### 3. Common Causes

#### A. Anime API Not Responding
Check the terminal/server logs for:
```
🎌 Searching anime for: "naruto"
🔗 Fetching anime from: http://...
📦 Anime API returned X results
```

If you don't see these, the anime browse API isn't being called.

**Fix:** Check if `/api/anime/browse` endpoint exists and works:
```bash
curl "http://localhost:3000/api/anime/browse?query=naruto"
```

#### B. Anime Results Missing 'type' Field
If console shows search results but they don't have `type: 'anime'`:

**Fix:** The mapping in `/api/movies/search.ts` might not be working. Check server logs for:
```
📺 Mapped anime: Naruto (type: anime)
```

#### C. TMDB API Key Missing
If anime browse API fails:

**Fix:** Ensure `TMDB_API_KEY` is set in `.env.local`:
```
TMDB_API_KEY=your_key_here
```

### 4. Quick Test

Test the anime browse API directly in browser:
```
http://localhost:3000/api/anime/browse?query=naruto
```

Expected response:
```json
{
  "results": [
    {
      "tmdbId": 46260,
      "title": "Naruto",
      "image": "https://...",
      "rating": 8.5,
      ...
    }
  ]
}
```

### 5. Manual Fix if Needed

If anime results are coming through but click detection fails, you can force it by ID pattern:

In `Navbar.tsx`, update `handleSuggestionClick`:
```typescript
const handleSuggestionClick = (id: string, itemType: string) => {
  console.log('🔍 Suggestion clicked:', { id, itemType, startsWithAnime: id.startsWith('anime_') });
  
  // Force anime routing if ID starts with anime_
  if (id.startsWith('anime_')) {
    const animeId = id.replace('anime_', '');
    console.log('✅ Routing to anime page (by ID pattern):', `/anime/${animeId}`);
    router.push(`/anime/${animeId}`);
    return; // Important!
  }
  
  // Check type as backup
  if (itemType === 'anime') {
    console.log('✅ Routing to anime page (by type):', `/anime/${id}`);
    router.push(`/anime/${id}`);
    return; // Important!
  }
  
  // Default to modal
  console.log('✅ Opening info modal for:', id);
  openModal(id);
  
  // ... rest of cleanup code
};
```

## Next Steps

1. Run the app: `npm run dev`
2. Navigate to `/anime` page
3. Open DevTools Console
4. Search for "naruto"
5. Share the console logs here

The logs will tell us exactly where the issue is!
