# Anime Search Navigation Fix

## Issue
When clicking on an anime suggestion from the search bar, it wasn't navigating to the anime detail page.

## Root Cause
The search API was using `tmdbService.searchAnime()` which had incorrect parameters. The TMDB `/search/tv` endpoint doesn't support `with_genres` and `with_origin_country` filters (those only work with `/discover/tv`).

## Solution

### Fixed `/api/movies/search.ts`
Changed the anime search to use the existing `/api/anime/browse` endpoint which properly handles anime searches:

```typescript
// OLD - Direct TMDB search (didn't work properly)
const animeResponse = await tmdbService.searchAnime(query, 1);

// NEW - Use internal anime browse API
const protocol = req.headers['x-forwarded-proto'] || 'http';
const host = req.headers.host || 'localhost:3000';
const animeApiUrl = `${protocol}://${host}/api/anime/browse?query=${encodeURIComponent(query)}&page=1`;
const animeResponse = await fetch(animeApiUrl);
const animeData = await animeResponse.json();
```

This ensures:
- ✅ Anime search actually returns anime (Japanese animated shows)
- ✅ Results have proper `type: 'anime'` field
- ✅ Clicking suggestions navigates correctly to `/anime/[animeId]`

## How It Works Now

1. **User searches** → Types "naruto" in search bar
2. **API searches** → Calls `/api/anime/browse?query=naruto` internally
3. **Results formatted** → Each result gets `type: 'anime'` and ID as `anime_{tmdbId}`
4. **User clicks** → `handleSuggestionClick` detects anime type and routes to `/anime/85`
5. **User sees** → Anime detail page loads successfully

## Testing

✅ Search for anime titles (e.g., "naruto", "one piece", "demon slayer")  
✅ Click anime suggestions → Should go to anime detail page  
✅ Click movie suggestions → Should open info modal  
✅ Type badges show correctly (pink for anime)  

## Files Changed

- `pages/api/movies/search.ts` - Use anime browse API for anime search
- `components/Navbar.tsx` - Already had correct routing logic
- `components/SearchMovieCard.tsx` - Already had correct routing logic

## Benefits

- Uses existing, working anime browse API
- Consistent anime search results across the app
- Proper genre filtering (animation + Japanese origin)
- Correct navigation to anime pages
