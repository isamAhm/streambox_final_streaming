import { NextApiRequest, NextApiResponse } from "next";
import prismadb from "@/libs/prismadb";
import { tmdbService } from '@/libs/tmdb';
import { streamingService } from '@/libs/streaming';

/**
 * Hydrate a TMDB title into the database
 * 
 * POST /api/movies/hydrate
 * Body: { type: 'movie' | 'tv', tmdbId: number }
 * 
 * Returns: { id: string } - Database ID to use with InfoModal
 */

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
    try {
        if (req.method !== 'POST') {
            return res.status(405).json({ error: 'Method not allowed' });
        }

        const { type, tmdbId } = req.body;

        if (!type || !tmdbId) {
            return res.status(400).json({ error: 'type and tmdbId are required' });
        }

        if (type !== 'movie' && type !== 'tv') {
            return res.status(400).json({ error: 'type must be movie or tv' });
        }

        const tmdbIdNum = parseInt(tmdbId);
        if (isNaN(tmdbIdNum)) {
            return res.status(400).json({ error: 'tmdbId must be a number' });
        }

        console.log(`🔄 Hydrating ${type} with TMDB ID: ${tmdbIdNum}`);

        // Check if already in database by type + tmdbId
        const existing = await prismadb.movie.findFirst({
            where: {
                tmdbId: tmdbIdNum,
                type: type
            }
        });

        if (existing) {
            console.log(`✅ Already in database: ${existing.title} (${existing.id})`);
            return res.status(200).json({
                id: existing.id,
                title: existing.title,
                cached: true
            });
        }

        // Fetch details from TMDB
        let movieData: any;
        let imdbId: string | null = null;

        if (type === 'movie') {
            const details = await tmdbService.getMovieDetails(tmdbIdNum);
            movieData = tmdbService.convertToMovie(details);
            imdbId = details.imdb_id || null;
        } else {
            const details = await tmdbService.getTVShowDetails(tmdbIdNum);
            movieData = tmdbService.convertToTVShow(details);
            imdbId = details.external_ids?.imdb_id || null;
        }

        // Generate fallback key if no IMDB ID
        const uniqueKey = imdbId || `tmdb_${type}_${tmdbIdNum}`;

        // Generate streaming URL (may work even without IMDB ID if TMDB ID present)
        let videoUrl = '';
        try {
            if (type === 'movie') {
                videoUrl = streamingService.getMovieStreamUrl(imdbId || '', tmdbIdNum);
            } else {
                videoUrl = streamingService.getTVShowStreamUrl(imdbId || '', 1, 1, tmdbIdNum);
            }
        } catch (error) {
            console.warn(`⚠️ Could not generate stream URL for ${uniqueKey}`);
            videoUrl = '';
        }

        // Save to database
        const created = await prismadb.movie.create({
            data: {
                title: movieData.title,
                description: movieData.description,
                thumbnailUrl: movieData.thumbnailUrl,
                backdropUrl: movieData.backdropUrl || null,
                genre: movieData.genre,
                duration: movieData.duration,
                videoUrl: videoUrl,
                imdbId: uniqueKey, // Use unique key (IMDB ID or fallback)
                tmdbId: tmdbIdNum,
                year: movieData.year && !isNaN(movieData.year) ? movieData.year : null,
                rating: movieData.rating || 0,
                popularity: movieData.popularity || 0,
                type: type,
            }
        });

        console.log(`✅ Hydrated: ${created.title} (${created.id})`);

        return res.status(200).json({
            id: created.id,
            title: created.title,
            cached: false
        });

    } catch (error: any) {
        console.error('❌ Hydrate error:', error);
        return res.status(500).json({
            error: 'Failed to hydrate content',
            message: error.message
        });
    }
}
