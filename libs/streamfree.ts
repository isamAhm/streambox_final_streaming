/**
 * StreamFree API Client
 * Mobile-friendly sports streaming provider
 * API Docs: https://streamfree.top/api
 */

const STREAMFREE_BASE = 'https://streamfree.top';

export interface StreamFreeSource {
    name: string;
    category: string;
    league: string;
    stream_key: string;
    match_timestamp: number;
    sources: string[]; // Array of embed URLs
    thumbnail_url: string;
}

export interface StreamFreeResponse {
    count: number;
    streams: StreamFreeSource[];
}

export interface StreamFreeCategoriesResponse {
    categories: string[];
}

export interface StreamFreeSourcesResponse {
    stream_key: string;
    sources: string[];
}

/**
 * Fetch all live streams, optionally filtered by category
 */
export async function getStreams(category?: string): Promise<StreamFreeResponse> {
    const url = category
        ? `${STREAMFREE_BASE}/api/v1/streams?category=${encodeURIComponent(category)}`
        : `${STREAMFREE_BASE}/api/v1/streams`;

    const response = await fetch(url);
    if (!response.ok) {
        throw new Error(`StreamFree API error: ${response.status}`);
    }

    return response.json();
}

/**
 * Fetch a single stream by its key
 */
export async function getStream(streamKey: string): Promise<StreamFreeSource> {
    const url = `${STREAMFREE_BASE}/api/v1/streams/${encodeURIComponent(streamKey)}`;

    const response = await fetch(url);
    if (!response.ok) {
        if (response.status === 404) {
            throw new Error('Stream not found or not live');
        }
        throw new Error(`StreamFree API error: ${response.status}`);
    }

    return response.json();
}

/**
 * Fetch only the source URLs for a stream (lightweight, good for polling)
 */
export async function getSources(streamKey: string): Promise<StreamFreeSourcesResponse> {
    const url = `${STREAMFREE_BASE}/api/v1/sources/${encodeURIComponent(streamKey)}`;

    const response = await fetch(url);
    if (!response.ok) {
        if (response.status === 404) {
            throw new Error('Stream not found');
        }
        throw new Error(`StreamFree API error: ${response.status}`);
    }

    return response.json();
}

/**
 * Get available categories
 */
export async function getCategories(): Promise<string[]> {
    const url = `${STREAMFREE_BASE}/api/v1/categories`;

    const response = await fetch(url);
    if (!response.ok) {
        throw new Error(`StreamFree API error: ${response.status}`);
    }

    const data: StreamFreeCategoriesResponse = await response.json();
    return data.categories;
}

/**
 * Map StreamFree category names to our sport names
 */
export function mapCategoryToSport(category: string): string {
    const mapping: Record<string, string> = {
        'soccer': 'football',
        'football': 'american-football',
        'basketball': 'basketball',
        'hockey': 'hockey',
        'baseball': 'baseball',
        'tennis': 'tennis',
        'combat': 'mma',
        'racing': 'motor-sports',
        'cricket': 'cricket',
    };
    return mapping[category.toLowerCase()] || category.toLowerCase();
}

/**
 * Map our sport names to StreamFree categories
 */
export function mapSportToCategory(sport: string): string {
    const mapping: Record<string, string> = {
        'football': 'soccer',
        'american-football': 'football',
        'basketball': 'basketball',
        'hockey': 'hockey',
        'baseball': 'baseball',
        'tennis': 'tennis',
        'mma': 'combat',
        'boxing': 'combat',
        'fight': 'combat',
        'motor-sports': 'racing',
        'cricket': 'cricket',
    };
    return mapping[sport.toLowerCase()] || sport.toLowerCase();
}

/**
 * Extract quality from source URL
 * Example: "...ghana-vs-england720p" -> "720p"
 */
export function extractQuality(sourceUrl: string): string {
    const match = sourceUrl.match(/(1080p|720p|540p|480p|360p)/i);
    return match ? match[1].toUpperCase() : 'SD';
}

/**
 * Check if a source URL is HD quality
 */
export function isHD(sourceUrl: string): boolean {
    return /720p|1080p/i.test(sourceUrl);
}
