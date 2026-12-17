import { NextApiRequest, NextApiResponse } from "next";
import prismadb from "@/libs/prismadb";
import serverAuth from "@/libs/serverAuth";

/**
 * API endpoint to update watch history
 * POST /api/watch-history/update
 * Body: { movieId: string, progress: number, title?: string, type?: string }
 */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
    try {
        if (req.method !== 'POST') {
            return res.status(405).json({ error: 'Method not allowed' });
        }

        const { currentUser } = await serverAuth(req);
        const { movieId, progress, title, type } = req.body;

        if (!movieId) {
            return res.status(400).json({ error: 'Movie ID is required' });
        }

        if (typeof progress !== 'number' || progress < 0 || progress > 100) {
            return res.status(400).json({ error: 'Progress must be a number between 0 and 100' });
        }

        let actualMovieId = movieId;

        // Handle TMDB IDs (format: tmdb-movie-12345 or tmdb-tv-67890)
        if (movieId.startsWith('tmdb-')) {
            const parts = movieId.split('-');
            if (parts.length >= 3) {
                const mediaType = parts[1]; // 'movie' or 'tv'
                const tmdbId = parseInt(parts.slice(2).join('-'));

                if (isNaN(tmdbId)) {
                    return res.status(400).json({ error: 'Invalid TMDB ID' });
                }

                // Try to find existing movie by TMDB ID
                let movie = await prismadb.movie.findFirst({
                    where: { tmdbId: tmdbId }
                });

                // If movie doesn't exist, create it
                if (!movie) {
                    const movieTitle = title || `${mediaType === 'tv' ? 'TV Show' : 'Movie'} (TMDB ${tmdbId})`;

                    // Fetch details from TMDB
                    let description = '';
                    let thumbnailUrl = '';
                    let backdropUrl = '';
                    let genres: string[] = [];
                    let rating = 0;
                    let year = new Date().getFullYear();
                    let imdbId = `tmdb-${mediaType}-${tmdbId}`;

                    try {
                        const tmdbApiKey = process.env.TMDB_API_KEY;
                        if (tmdbApiKey) {
                            const endpoint = mediaType === 'tv' ? 'tv' : 'movie';
                            const tmdbRes = await fetch(
                                `https://api.themoviedb.org/3/${endpoint}/${tmdbId}?api_key=${tmdbApiKey}&language=en-US&append_to_response=external_ids`
                            );
                            if (tmdbRes.ok) {
                                const tmdbData = await tmdbRes.json();
                                description = tmdbData.overview || `${movieTitle}`;
                                thumbnailUrl = tmdbData.poster_path
                                    ? `https://image.tmdb.org/t/p/w500${tmdbData.poster_path}`
                                    : '';
                                backdropUrl = tmdbData.backdrop_path
                                    ? `https://image.tmdb.org/t/p/original${tmdbData.backdrop_path}`
                                    : '';
                                genres = tmdbData.genres?.map((g: any) => g.name) || [];
                                rating = tmdbData.vote_average || 0;

                                // Get year from release date
                                const releaseDate = mediaType === 'tv' ? tmdbData.first_air_date : tmdbData.release_date;
                                if (releaseDate) {
                                    year = parseInt(releaseDate.split('-')[0]);
                                }

                                // Get IMDB ID if available
                                if (tmdbData.external_ids?.imdb_id) {
                                    imdbId = tmdbData.external_ids.imdb_id;
                                } else if (tmdbData.imdb_id) {
                                    imdbId = tmdbData.imdb_id;
                                }
                            }
                        }
                    } catch (err) {
                        console.error('Failed to fetch TMDB details:', err);
                    }

                    // Create the movie record
                    movie = await prismadb.movie.create({
                        data: {
                            title: movieTitle,
                            description: description || `${movieTitle}`,
                            videoUrl: '', // Not used for TMDB movies
                            thumbnailUrl: thumbnailUrl || '',
                            backdropUrl: backdropUrl || '',
                            genre: genres.join(', ') || (mediaType === 'tv' ? 'TV Show' : 'Movie'),
                            duration: mediaType === 'tv' ? 'TV Series' : 'Movie',
                            imdbId: imdbId,
                            tmdbId: tmdbId,
                            year: year,
                            rating: rating,
                            type: mediaType === 'tv' ? 'tv' : 'movie',
                        }
                    });
                }

                actualMovieId = movie.id;
            } else {
                return res.status(400).json({ error: 'Invalid TMDB ID format' });
            }
        } else {
            // Validate MongoDB ObjectId format
            if (!/^[a-f\d]{24}$/i.test(movieId)) {
                return res.status(400).json({ error: 'Invalid movie ID format' });
            }

            // Check if movie exists
            const movie = await prismadb.movie.findUnique({
                where: { id: movieId }
            });

            if (!movie) {
                return res.status(404).json({ error: 'Movie not found' });
            }
        }

        // Upsert watch history
        const watchHistory = await prismadb.watchHistory.upsert({
            where: {
                userId_movieId: {
                    userId: currentUser.id,
                    movieId: actualMovieId
                }
            },
            update: {
                progress: progress,
                lastWatched: new Date(),
                completed: progress >= 95, // Mark as completed if 95% or more watched
            },
            create: {
                userId: currentUser.id,
                movieId: actualMovieId,
                progress: progress,
                completed: progress >= 95,
            }
        });

        return res.status(200).json(watchHistory);

    } catch (error: any) {
        console.error('Update watch history error:', error);
        return res.status(500).json({
            error: 'Failed to update watch history',
            message: error.message
        });
    }
}
