# Testing Watch History Fix

## What Was Fixed

The Continue Watching feature wasn't working for movies and TV shows because the API was rejecting TMDB-formatted IDs (e.g., `tmdb-movie-12345`). The system uses two types of IDs:

1. **MongoDB ObjectIds** - 24 character hex strings for movies stored in the database
2. **TMDB IDs** - Format like `tmdb-movie-12345` or `tmdb-tv-67890` for content from TMDB

The watch history update endpoint only accepted MongoDB ObjectIds and would reject TMDB IDs, preventing those items from appearing in Continue Watching.

## Changes Made

### 1. Updated `/pages/api/watch-history/update.ts`
- Now detects and handles TMDB-formatted IDs
- Automatically creates Movie records for TMDB content when first watched
- Fetches metadata from TMDB API (title, poster, backdrop, genres, rating, etc.)
- Maintains backward compatibility with MongoDB ObjectIds

### 2. Updated `/pages/watch/[movieId].tsx`
- Now passes title and media type to the watch history API
- Helps create better database records for TMDB content
- Determines type from the movieId format or data

## How to Test

### Test 1: Regular Movies from Database
1. Navigate to a movie that's already in your database
2. Click play/watch
3. Check the browser console for any errors
4. Navigate back to home page
5. Verify the movie appears in Continue Watching section

### Test 2: TMDB Movies (tmdb-movie-*)
1. Find a movie with ID format `tmdb-movie-12345`
2. Click play/watch
3. Browser console should show successful API calls
4. Navigate back to home
5. Movie should appear in Continue Watching

### Test 3: TMDB TV Shows (tmdb-tv-*)
1. Find a TV show with ID format `tmdb-tv-67890`
2. Click play/watch
3. Check browser console
4. Navigate back to home
5. TV show should appear in Continue Watching

### Test 4: Anime
1. Navigate to an anime series
2. Start watching an episode
3. Check browser console
4. Navigate back to home
5. Anime should appear in Continue Watching

### Test 5: Progress Tracking
1. Start watching any content
2. Wait 30 seconds
3. Check browser console for progress update API calls
4. Progress should increment
5. Continue Watching should show updated progress

### Test 6: Guest Mode
1. Open site in incognito/private window
2. Browse as guest
3. Watch any content
4. Check sessionStorage in DevTools
5. Should see `guest-continue-watching` entry
6. Navigate to home
7. Guest Continue Watching should display

## Expected Behavior

### For All Content Types:
- ✅ Appears in Continue Watching immediately when you start watching
- ✅ Progress updates every 30 seconds
- ✅ Shows progress bar on the thumbnail
- ✅ Most recently watched items appear first
- ✅ Items marked as "completed" (95%+) are removed from Continue Watching

### For TMDB Content (First Time Watching):
- ✅ Movie/TV record is automatically created in database
- ✅ Poster, backdrop, and metadata are fetched from TMDB
- ✅ No duplicate records created on subsequent views

### For Guest Users:
- ✅ Watch history stored in sessionStorage
- ✅ Persists across page navigation during session
- ✅ Cleared when browser session ends

## Debugging

### Check Browser Console
Look for these log messages:
```
Fetching watch history for user: {userId}
Found {N} watch history entries
Returning {N} unique movies
```

### Check Network Tab
Watch history API calls should return:
- Status: 200 OK
- Response includes movieId and progress

### Check Database
Query WatchHistory collection:
```javascript
db.WatchHistory.find({ userId: "your-user-id" })
```

Should show records with:
- movieId (MongoDB ObjectId)
- progress (0-100)
- lastWatched (recent timestamp)
- completed (false for active items)

### Common Issues

**Issue**: TMDB movies not appearing
- **Check**: Browser console for 400/404 errors
- **Fix**: Ensure TMDB_API_KEY is set in .env

**Issue**: Progress not updating
- **Check**: Network tab for failed API calls
- **Fix**: Verify authentication token is valid

**Issue**: Guest mode not working
- **Check**: sessionStorage in DevTools
- **Fix**: Ensure guest mode is enabled in app settings

**Issue**: Duplicates in Continue Watching
- **Check**: Database for multiple WatchHistory records with same movieId
- **Fix**: Run deduplication script (if available)

## API Endpoints Used

### GET /api/watch-history
Returns list of incomplete watch history items with movie details

### POST /api/watch-history/update
Updates or creates watch history record
- Accepts MongoDB ObjectId or TMDB format IDs
- Auto-creates Movie records for new TMDB content

### POST /api/anime/watch-history/track
Specific endpoint for anime content
- Similar to watch-history/update but anime-optimized
- Fetches TV show details from TMDB

## Success Criteria

✅ All content types (movies, TV shows, anime) appear in Continue Watching
✅ Progress tracking works for all content types
✅ No console errors during playback
✅ Guest mode tracking works
✅ TMDB content auto-creates database records
✅ No duplicate entries in Continue Watching
✅ Progress updates every 30 seconds
✅ Completed items (95%+) don't show in Continue Watching
