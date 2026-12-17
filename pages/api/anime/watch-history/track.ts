import { NextApiRequest, NextApiResponse } from "next";
import prismadb from "@/libs/prismadb";
import serverAuth from "@/libs/serverAuth";

/**
 * API endpoint to track anime watch history
 * Creates or finds the Movie record for the anime and updates watch history
 * POST /api/anime/watch-history/track
 * Body: { tmdbId: number, imdbId?: string, title: string, progress: number, season: number, episode: number }
 */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
    try {
        if (req.method !== 'POST') {
            return res.status(405).json({ error: 'Method not allowed' });
        }

        const { currentUser } = await serverAuth(req);
        const { tmdbId, imdbId, title, progress, season, episode } = req.body;

        if (!tmdbId || !title) {
            return res.status(400).json({ error: 'TMDB ID and title are required' });
        }

        if (typeof progress !== 'number' || progress < 0 || progress > 100) {
            return res.status(400).json({ error: 'Progress must be a number between 0 and 100' });
        }

        // Try to find existing movie record by tmdbId
        let movie = await prismadb.movie.findFirst({
            where: { tmdbId: parseInt(tmdbId) }
        });

        // If movie doesn't exist, create it
        if (!movie) {
            // Generate a unique imdbId if one isn't provided
            const movieImdbId = imdbId || `anime-${tmdbId}`;

            // Check if this imdbId already exists
            const existingByImdb = await prismadb.movie.findFirst({
                where: { imdbId: movieImdbId }
            });

            if (existingByImdb) {
                movie = existingByImdb;
            } else {
                // Fetch additional details from TMDB
                let description = '';
                let thumbnailUrl = '';
                let backdropUrl = '';
                let genres: string[] = [];
                let rating = 0;
                let year = new Date().getFullYear();

                try {
                    const tmdbApiKey = process.env.TMDB_API_KEY;
                    if (tmdbApiKey) {
                        const tmdbRes = await fetch(
                            `https://api.themoviedb.org/3/tv/${tmdbId}?api_key=${tmdbApiKey}&language=en-US`
                        );
                        if (tmdbRes.ok) {
                            const tmdbData = await tmdbRes.json();
                            description = tmdbData.overview || `${title} - Anime series`;
                            thumbnailUrl = tmdbData.poster_path
                                ? `https://image.tmdb.org/t/p/w500${tmdbData.poster_path}`
                                : '';
                            backdropUrl = tmdbData.backdrop_path
                                ? `https://image.tmdb.org/t/p/original${tmdbData.backdrop_path}`
                                : '';
                            genres = tmdbData.genres?.map((g: any) => g.name) || ['Anime'];
                            rating = tmdbData.vote_average || 0;
                            if (tmdbData.first_air_date) {
                                year = parseInt(tmdbData.first_air_date.split('-')[0]);
                            }
                        }
                    }
                } catch (err) {
                    console.error('Failed to fetch TMDB details:', err);
                }

                // Create the movie record
                movie = await prismadb.movie.create({
                    data: {
                        title: title,
                        description: description || `${title} - Anime series`,
                        videoUrl: '', // Not used for anime
                        thumbnailUrl: thumbnailUrl || '',
                        backdropUrl: backdropUrl || '',
                        genre: genres.join(', ') || 'Anime',
                        duration: `S${season}E${episode}`, // Track current viewing
                        imdbId: movieImdbId,
                        tmdbId: parseInt(tmdbId),
                        year: year,
                        rating: rating,
                        type: 'tv',
                    }
                });
            }
        }

        // Update watch history
        const watchHistory = await prismadb.watchHistory.upsert({
            where: {
                userId_movieId: {
                    userId: currentUser.id,
                    movieId: movie.id
                }
            },
            update: {
                progress: progress,
                lastWatched: new Date(),
                completed: progress >= 95,
            },
            create: {
                userId: currentUser.id,
                movieId: movie.id,
                progress: progress,
                completed: progress >= 95,
            }
        });

        return res.status(200).json({
            movieId: movie.id,
            watchHistory: watchHistory
        });

    } catch (error: any) {
        console.error('Track anime watch history error:', error);
        return res.status(500).json({
            error: 'Failed to track watch history',
            message: error.message
        });
    }
}
