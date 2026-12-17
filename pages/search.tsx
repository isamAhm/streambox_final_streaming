import React, { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/router';
import Navbar from '@/components/Navbar';
import SearchMovieCard from '@/components/SearchMovieCard';
import Footer from '@/components/Footer';
import dynamic from 'next/dynamic';
import useInfoModalStore from '@/hooks/useInfoModalStore';
import axios from 'axios';

// Lazy load InfoModal
const InfoModal = dynamic(() => import('@/components/InfoModal'), {
    ssr: false,
});

// Allow guest access - no server-side auth check
export async function getServerSideProps() {
    return {
        props: {}
    }
}

interface SearchResult {
    id: string;
    title: string;
    description: string;
    thumbnailUrl: string;
    genre: string;
    duration: string;
    videoUrl: string;
    imdbId: string;
    tmdbId?: number;
    year?: number;
    rating?: number;
    type: string;
}

const Search = () => {
    const router = useRouter();
    const { q } = router.query;
    const [searchQuery, setSearchQuery] = useState<string>('');
    const [results, setResults] = useState<SearchResult[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [hasSearched, setHasSearched] = useState(false);
    const [currentPage, setCurrentPage] = useState(1);
    const [isLoadingMore, setIsLoadingMore] = useState(false);
    const { isOpen, closeModal } = useInfoModalStore();
    const abortControllerRef = React.useRef<AbortController | null>(null);
    const currentQueryRef = React.useRef<string>('');
    const isMountedRef = React.useRef(true);
    const activeRequestsRef = React.useRef<Set<Promise<any>>>(new Set());

    useEffect(() => {
        isMountedRef.current = true;

        return () => {
            isMountedRef.current = false;
            abortControllerRef.current = null;
            activeRequestsRef.current.clear();
        };
    }, []);

    useEffect(() => {
        if (q && typeof q === 'string') {
            setSearchQuery(q);
            setCurrentPage(1);
            performSearch(q, 1, true);
        }
    }, [q]);

    const performSearch = async (query: string, page: number = 1, replace: boolean = true) => {
        if (!query.trim()) return;

        // Cancel any ongoing requests only if component is still mounted
        if (abortControllerRef.current && isMountedRef.current) {
            try {
                abortControllerRef.current.abort();
            } catch (e) {
                // Ignore abort errors
            }
        }

        // Create new abort controller for this search
        abortControllerRef.current = new AbortController();
        currentQueryRef.current = query;

        if (replace) {
            setIsLoading(true);
            setResults([]);
        } else {
            setIsLoadingMore(true);
        }
        setHasSearched(true);

        try {
            // Request database first (fast) - track and handle cancellation
            const dbPromise = axios.get(
                `/api/movies/search?query=${encodeURIComponent(query)}&source=database&page=${page}&limit=20`,
                { signal: abortControllerRef.current.signal }
            );
            activeRequestsRef.current.add(dbPromise);
            dbPromise.catch(() => { }).finally(() => activeRequestsRef.current.delete(dbPromise));

            // Request TMDB in parallel (slower) - track and handle cancellation
            const tmdbPromise = axios.get(
                `/api/movies/search?query=${encodeURIComponent(query)}&source=tmdb&page=${page}&limit=20`,
                { signal: abortControllerRef.current.signal }
            );
            activeRequestsRef.current.add(tmdbPromise);
            tmdbPromise.catch(() => { }).finally(() => activeRequestsRef.current.delete(tmdbPromise));

            // Wait for database results first
            const dbResponse = await dbPromise;

            // Check if query is still current
            if (currentQueryRef.current !== query || !isMountedRef.current) {
                console.log('🚫 Ignoring stale database response');
                return;
            }

            const dbResults = dbResponse.data.results || [];
            console.log(`📊 [DB] Got ${dbResults.length} results for page ${page}`);

            if (replace) {
                setResults(dbResults);
            } else {
                // Deduplicate when loading more
                setResults(prev => {
                    const combined = [...prev, ...dbResults];
                    const seen = new Set();
                    return combined.filter(item => {
                        const key = item.id;
                        if (seen.has(key)) return false;
                        seen.add(key);
                        return true;
                    });
                });
            }

            // Wait for TMDB results and merge
            try {
                const tmdbResponse = await tmdbPromise;

                // Check again if query is still current
                if (currentQueryRef.current !== query || !isMountedRef.current) {
                    console.log('🚫 Ignoring stale TMDB response');
                    return;
                }

                const tmdbResults = tmdbResponse.data.results || [];
                console.log(`📊 [TMDB] Got ${tmdbResults.length} results for page ${page}`);

                if (!isMountedRef.current) return;

                setResults(prev => {
                    // Merge and deduplicate by ID and type+tmdbId
                    const merged = [...prev];
                    const seenIds = new Set(merged.map(r => r.id));
                    const seenKeys = new Set(
                        merged
                            .filter(r => r.tmdbId)
                            .map(r => `${r.type}_${r.tmdbId}`)
                    );

                    for (const tmdbItem of tmdbResults) {
                        // Skip if same ID
                        if (seenIds.has(tmdbItem.id)) continue;

                        // Skip if same type+tmdbId (anime wins over TV)
                        const key = `${tmdbItem.type}_${tmdbItem.tmdbId}`;
                        if (seenKeys.has(key)) {
                            // If existing is anime and new is TV, keep anime
                            const existing = merged.find(r => r.tmdbId === tmdbItem.tmdbId && r.type !== tmdbItem.type);
                            if (existing?.type === 'anime') continue;
                        }

                        merged.push(tmdbItem);
                        seenIds.add(tmdbItem.id);
                        seenKeys.add(key);
                    }

                    // Sort: Anime > Database > TMDB, exact matches first
                    const queryLower = query.toLowerCase();
                    return merged.sort((a, b) => {
                        // Exact match priority
                        const aExact = a.title.toLowerCase() === queryLower;
                        const bExact = b.title.toLowerCase() === queryLower;
                        if (aExact && !bExact) return -1;
                        if (!aExact && bExact) return 1;

                        // Type priority: anime > database > tmdb
                        if (a.type === 'anime' && b.type !== 'anime') return -1;
                        if (a.type !== 'anime' && b.type === 'anime') return 1;

                        const aIsDb = !a.id.startsWith('tmdb_') && !a.id.startsWith('anime_');
                        const bIsDb = !b.id.startsWith('tmdb_') && !b.id.startsWith('anime_');
                        if (aIsDb && !bIsDb) return -1;
                        if (!aIsDb && bIsDb) return 1;

                        // Rating
                        return (b.rating || 0) - (a.rating || 0);
                    });
                });

            } catch (tmdbError: any) {
                if (axios.isCancel(tmdbError)) {
                    console.log('TMDB request cancelled');
                    return;
                }
                console.error('TMDB search failed, keeping database results', tmdbError);
            }

        } catch (error: any) {
            if (axios.isCancel(error)) {
                console.log('Database request cancelled');
                return;
            }
            console.error('Search error:', error);
            if (isMountedRef.current) {
                setResults([]);
            }
        } finally {
            if (isMountedRef.current) {
                setIsLoading(false);
                setIsLoadingMore(false);
            }
        }
    };

    const handleLoadMore = () => {
        const nextPage = currentPage + 1;
        setCurrentPage(nextPage);
        performSearch(searchQuery, nextPage, false);
    };

    const handleSearch = (e: React.FormEvent) => {
        e.preventDefault();
        if (searchQuery.trim()) {
            setCurrentPage(1);
            router.push(`/search?q=${encodeURIComponent(searchQuery)}`);
        }
    };

    return (
        <div className="min-h-screen bg-black">
            {isOpen && <InfoModal visible={isOpen} onClose={closeModal} />}
            <Navbar />

            <div className="pt-24 px-4 md:px-12">
                {/* Search Bar */}
                <div className="max-w-4xl mx-auto mb-8">
                    <form onSubmit={handleSearch} className="relative">
                        <input
                            type="text"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Search for movies, TV shows and anime..."
                            className="w-full px-6 py-4 bg-transparent text-white rounded-lg border border-gray-700 focus:border-blue-500 focus:outline-none text-lg"
                            autoFocus
                        />
                        <button
                            type="submit"
                            className="absolute right-4 top-1/2 -translate-y-1/2 bg-blue-600 hover:bg-blue-700 text-white px-6 py-2 rounded-lg transition"
                        >
                            Search
                        </button>
                    </form>
                </div>

                {/* Loading State */}
                {isLoading && (
                    <div className="flex justify-center items-center py-20">
                        <div className="animate-spin rounded-full h-16 w-16 border-t-2 border-b-2 border-blue-500"></div>
                    </div>
                )}

                {/* Results */}
                {!isLoading && hasSearched && (
                    <>
                        {results.length > 0 ? (
                            <>
                                <div className="flex items-center justify-between mb-6">
                                    <h2 className="text-white text-2xl md:text-3xl font-semibold">
                                        Search Results for &quot;{q}&quot;
                                    </h2>
                                    <button
                                        onClick={() => router.back()}
                                        className="flex items-center gap-2 text-zinc-400 hover:text-white text-sm transition font-medium"
                                    >
                                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                                        </svg>
                                        Back
                                    </button>
                                </div>
                                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 md:gap-4 pb-8">
                                    {results.map((result) => (
                                        <SearchMovieCard
                                            key={result.id}
                                            data={{
                                                id: result.id,
                                                title: result.title,
                                                thumbnailUrl: result.thumbnailUrl,
                                                genre: result.genre,
                                                duration: result.duration,
                                                description: result.description,
                                                videoUrl: result.videoUrl,
                                                year: result.year?.toString() || '',
                                                type: result.type,
                                                rating: result.rating,
                                            }}
                                        />
                                    ))}
                                </div>

                                {/* Load More Button */}
                                {results.length >= 20 && (
                                    <div className="flex justify-center py-8">
                                        <button
                                            onClick={handleLoadMore}
                                            disabled={isLoadingMore}
                                            className="bg-zinc-800 hover:bg-zinc-700 text-white px-8 py-3 rounded-lg transition disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                                        >
                                            {isLoadingMore ? (
                                                <>
                                                    <div className="animate-spin rounded-full h-5 w-5 border-t-2 border-b-2 border-white"></div>
                                                    <span>Loading...</span>
                                                </>
                                            ) : (
                                                <span>Load More</span>
                                            )}
                                        </button>
                                    </div>
                                )}
                            </>
                        ) : (
                            <div className="text-center py-20">
                                <p className="text-gray-400 text-xl mb-4">No results found for &quot;{q}&quot;</p>
                                <p className="text-gray-500">Try searching with different keywords</p>
                            </div>
                        )}
                    </>
                )}

                {/* Initial State */}
                {!hasSearched && !isLoading && (
                    <div className="text-center py-20">
                        <p className="text-gray-400 text-xl">Search for your favorite movies, TV shows and anime</p>
                    </div>
                )}
            </div>
            <Footer />
        </div >
    );
};

export default Search;
