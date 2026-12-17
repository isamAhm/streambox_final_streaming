import { NextApiRequest, NextApiResponse } from "next";
import prismadb from "@/libs/prismadb";

/**
 * API endpoint to find a movie by TMDB ID
 * GET /api/movies/by-tmdb/[tmdbId] - Get movie by TMDB ID
 */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
    try {
        if (req.method !== 'GET') {
            return res.status(405).json({ error: 'Method not allowed' });
        }

        const { tmdbId } = req.query;

        if (!tmdbId) {
            return res.status(400).json({ error: 'TMDB ID is required' });
        }

        const tmdbIdNum = parseInt(tmdbId as string);
        if (isNaN(tmdbIdNum)) {
            return res.status(400).json({ error: 'Invalid TMDB ID' });
        }

        // Find movie by TMDB ID
        const movie = await prismadb.movie.findFirst({
            where: {
                tmdbId: tmdbIdNum
            }
        });

        if (!movie) {
            return res.status(404).json({ error: 'Movie not found' });
        }

        return res.status(200).json(movie);

    } catch (error: any) {
        console.error('Get movie by TMDB ID error:', error);
        return res.status(500).json({
            error: 'Failed to fetch movie',
            message: error.message
        });
    }
}
