import { NextApiRequest, NextApiResponse } from "next";
import prismadb from "@/libs/prismadb";
import { tmdbService } from '@/libs/tmdb';

/**
 * Unified Search System for StreamBox
 * 
 * GET /api/movies/search?query=inception&source=database (fast, DB only)
 * GET /api/movies/search?query=inception&source=tmdb (slower, TMDB+Anime)
 * 
 * Flow:
 * 1. Client requests database source first (fast)
 * 2. Client requests tmdb source in parallel
 * 3. Client merges results, deduplicates, and sorts
 */

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
    const startTime = Date.now();

    try {
        if (req.method !== 'GET') {
            return res.status(405).json({ error: 'Method not allowed' });
        }

        const { query, source = 'database', page = '1', limit = '20' } = req.query;

        if (!query || typeof query !== 'string') {
            return res.status(400).json({ error: 'Query parameter is required' });
        }

        const pageNum = parseInt(page as string);
        const limitNum = parseInt(limit as string);
        const searchQuery = query.trim().toLowerCase();

        // ============================================
        // DATABASE SEARCH
        // ============================================
        if (source === 'database') {
            const dbSearchStart = Date.now();
            console.log(`🔍 [DB] Searching for: "${query}"`);

            const dbResults = await prismadb.movie.findMany({
                where: {
                    OR: [
                        { title: { contains: query, mode: 'insensitive' } },
                        { description: { contains: query, mode: 'insensitive' } }
                    ]
                },
                orderBy: [
                    { popularity: 'desc' },
                    { rating: 'desc' }
                ],
                take: limitNum * pageNum
            });

            // Sort: exact matches first
            const sorted = dbResults.sort((a, b) => {
                const aExact = a.title.toLowerCase() === searchQuery;
                const bExact = b.title.toLowerCase() === searchQuery;
                if (aExact && !bExact) return -1;
                if (!aExact && bExact) return 1;
                return 0;
            });

            const dbTime = Date.now() - dbSearchStart;
            console.log(`⚡ [DB] Found ${sorted.length} results in ${dbTime}ms`);

            return res.status(200).json({
                success: true,
                query,
                results: sorted,
                page: pageNum,
                count: sorted.length,
                source: 'database',
                performance: { totalTime: `${Date.now() - startTime}ms` }
            });
        }

        // ============================================
        // TMDB + ANIME SEARCH
        // ============================================
        if (source === 'tmdb') {
            const results: any[] = [];

            // Search Anime
            try {
                const protocol = req.headers['x-forwarded-proto'] || 'http';
                const host = req.headers.host || 'localhost:3000';
                const animeApiUrl = `${protocol}://${host}/api/anime/browse?query=${encodeURIComponent(query)}&page=${pageNum}`;

                const animeResponse = await fetch(animeApiUrl);
                if (animeResponse.ok) {
                    const animeData = await animeResponse.json();
                    if (animeData.results && animeData.results.length > 0) {
                        const mapped = animeData.results.map((anime: any) => ({
                            id: `anime_${anime.tmdbId}`,
                            title: anime.title,
                            description: anime.overview || '',
                            thumbnailUrl: anime.image || '/images/default-blue.png',
                            genre: anime.genres ? anime.genres.join(', ') : '',
                            duration: '',
                            videoUrl: '',
                            imdbId: `anime_${anime.tmdbId}`,
                            tmdbId: anime.tmdbId,
                            year: anime.year ? parseInt(anime.year) : undefined,
                            rating: anime.rating || 0,
                            type: 'anime',
                            source: 'tmdb'
                        }));
                        results.push(...mapped);
                        console.log(`⚡ [ANIME] Found ${mapped.length} results`);
                    }
                }
            } catch (error: any) {
                console.error('❌ Anime search error:', error.message);
            }

            // Search TMDB Movies
            try {
                const movieResults = await tmdbService.searchMovies(query, pageNum);
                const mapped = movieResults.results.slice(0, 10).map((movie: any) => ({
                    id: `tmdb_movie_${movie.id}`,
                    title: movie.title,
                    description: movie.overview || '',
                    thumbnailUrl: movie.poster_path
                        ? `https://image.tmdb.org/t/p/w500${movie.poster_path}`
                        : '/images/default-blue.png',
                    genre: '',
                    duration: '',
                    videoUrl: '',
                    imdbId: '',
                    tmdbId: movie.id,
                    year: movie.release_date ? new Date(movie.release_date).getFullYear() : undefined,
                    rating: movie.vote_average || 0,
                    type: 'movie',
                    source: 'tmdb'
                }));
                results.push(...mapped);
                console.log(`⚡ [TMDB Movies] Found ${mapped.length} results`);
            } catch (error: any) {
                console.error('❌ TMDB movie search error:', error.message);
            }

            // Search TMDB TV Shows
            try {
                const tvResults = await tmdbService.searchTVShows(query, pageNum);
                const mapped = tvResults.results.slice(0, 10).map((show: any) => ({
                    id: `tmdb_tv_${show.id}`,
                    title: show.name,
                    description: show.overview || '',
                    thumbnailUrl: show.poster_path
                        ? `https://image.tmdb.org/t/p/w500${show.poster_path}`
                        : '/images/default-blue.png',
                    genre: '',
                    duration: '',
                    videoUrl: '',
                    imdbId: '',
                    tmdbId: show.id,
                    year: show.first_air_date ? new Date(show.first_air_date).getFullYear() : undefined,
                    rating: show.vote_average || 0,
                    type: 'tv',
                    source: 'tmdb'
                }));
                results.push(...mapped);
                console.log(`⚡ [TMDB TV] Found ${mapped.length} results`);
            } catch (error: any) {
                console.error('❌ TMDB TV search error:', error.message);
            }

            // Sort: exact matches first, then by rating
            const sorted = results.sort((a, b) => {
                const aExact = a.title.toLowerCase() === searchQuery;
                const bExact = b.title.toLowerCase() === searchQuery;
                if (aExact && !bExact) return -1;
                if (!aExact && bExact) return 1;
                return (b.rating || 0) - (a.rating || 0);
            });

            console.log(`⚡ [TMDB+Anime] Total ${sorted.length} results`);

            return res.status(200).json({
                success: true,
                query,
                results: sorted,
                page: pageNum,
                count: sorted.length,
                source: 'tmdb',
                performance: { totalTime: `${Date.now() - startTime}ms` }
            });
        }

        return res.status(400).json({ error: 'Invalid source parameter' });

    } catch (error: any) {
        console.error('❌ Search error:', error);
        return res.status(500).json({
            error: 'Failed to search content',
            message: error.message
        });
    }
}
