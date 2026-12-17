import React, { useCallback, useEffect, useState, useRef } from 'react';
import { BellIcon, MagnifyingGlassIcon, ChevronDownIcon, XMarkIcon } from '@heroicons/react/24/outline';
import { useRouter } from 'next/router';
import { useUser } from '@clerk/nextjs';
import axios from 'axios';

import AccountMenu from '@/components/AccountMenu';
import MobileMenu from '@/components/MobileMenu';
import NavbarItem from '@/components/NavbarItem';
import ProfileModal from '@/components/ProfileModal';
import NotificationCenter from '@/components/NotificationCenter';
import useNotifications from '@/hooks/useNotifications';
import useInfoModalStore from '@/hooks/useInfoModalStore';
import { useGuestMode } from '@/contexts/GuestModeContext';

const TOP_OFFSET = 66;

const Navbar = () => {
  const router = useRouter();
  const { user, isLoaded } = useUser();
  const { isGuestMode } = useGuestMode();
  const { openModal } = useInfoModalStore();
  const [showAccountMenu, setShowAccountMenu] = useState(false);
  const [showMobileMenu, setShowMobileMenu] = useState(false);
  const [showBackground, setShowBackground] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchSuggestions, setSearchSuggestions] = useState<any[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);
  const notificationRef = useRef<HTMLDivElement>(null);
  const debounceTimer = useRef<NodeJS.Timeout>();
  const searchQueryRef = useRef<string>(''); // Track current search query

  const { notifications, unreadCount, mutate: mutateNotifications } = useNotifications();

  // Get user profile image with guest mode consideration
  const profileImage = isGuestMode
    ? '/images/default-blue.png'
    : (isLoaded && user?.imageUrl ? user.imageUrl : '/images/default-blue.png');

  useEffect(() => {
    const handleScroll = () => {
      if (window.scrollY >= TOP_OFFSET) {
        setShowBackground(true);
      } else {
        setShowBackground(false);
      }
    };

    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const toggleAccountMenu = useCallback(() => setShowAccountMenu((current) => !current), []);
  const toggleMobileMenu = useCallback(() => setShowMobileMenu((current) => !current), []);
  const toggleNotifications = useCallback(() => setShowNotifications((current) => !current), []);
  const toggleSearch = useCallback(() => {
    setShowSearch((current) => !current);
    setSearchQuery('');
    setSearchSuggestions([]);
    setShowSuggestions(false);
  }, []);

  const handleMarkAsRead = useCallback(async (notificationId: string) => {
    try {
      await axios.patch('/api/notifications/mark-read', { notificationId });
      mutateNotifications();
    } catch (error) {
      console.error('Error marking notification as read:', error);
    }
  }, [mutateNotifications]);

  const handleMarkAllAsRead = useCallback(async () => {
    try {
      await axios.patch('/api/notifications/mark-read', { markAll: true });
      mutateNotifications();
    } catch (error) {
      console.error('Error marking all as read:', error);
    }
  }, [mutateNotifications]);

  const handleDeleteNotification = useCallback(async (notificationId: string) => {
    try {
      await axios.delete(`/api/notifications/delete?notificationId=${notificationId}`);
      mutateNotifications();
    } catch (error) {
      console.error('Error deleting notification:', error);
    }
  }, [mutateNotifications]);

  // Handle search input change with debounce
  const handleSearchChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setSearchQuery(value);
    searchQueryRef.current = value;

    if (debounceTimer.current) clearTimeout(debounceTimer.current);

    if (!value.trim()) {
      setSearchSuggestions([]);
      setShowSuggestions(false);
      return;
    }

    debounceTimer.current = setTimeout(async () => {
      setIsSearching(true);

      try {
        // Request database first (fast) - get more results for better sorting
        const dbPromise = axios.get(`/api/movies/search?query=${encodeURIComponent(value)}&source=database&limit=10`);

        // Request TMDB in parallel (slower) - get more results for better sorting
        const tmdbPromise = axios.get(`/api/movies/search?query=${encodeURIComponent(value)}&source=tmdb&limit=10`);

        // Wait for database results first
        const dbResponse = await dbPromise;

        // Check if query is still current
        if (value !== searchQueryRef.current) {
          console.log('🚫 Ignoring stale database response');
          return;
        }

        const dbResults = Array.isArray(dbResponse.data) ? dbResponse.data : dbResponse.data.results || [];

        // Show database results immediately
        setSearchSuggestions(dbResults.slice(0, 5));
        setShowSuggestions(true);
        console.log('🔍 [DB] Showing results:', dbResults.length);

        // Wait for TMDB results and merge
        try {
          const tmdbResponse = await tmdbPromise;

          // Check again if query is still current
          if (value !== searchQueryRef.current) {
            console.log('🚫 Ignoring stale TMDB response');
            return;
          }

          const tmdbResults = Array.isArray(tmdbResponse.data) ? tmdbResponse.data : tmdbResponse.data.results || [];

          // Merge and deduplicate by type + tmdbId
          const merged = [...dbResults];
          const seenKeys = new Set(
            dbResults
              .filter((r: any) => r.tmdbId)
              .map((r: any) => `${r.type}_${r.tmdbId}`)
          );

          for (const tmdbItem of tmdbResults) {
            const key = `${tmdbItem.type}_${tmdbItem.tmdbId}`;
            if (!seenKeys.has(key)) {
              merged.push(tmdbItem);
              seenKeys.add(key);
            }
          }

          // Sort by relevance: Exact match > Partial match > Type priority > Rating
          const queryLower = value.toLowerCase();
          const sorted = merged.sort((a: any, b: any) => {
            const aTitleLower = a.title.toLowerCase();
            const bTitleLower = b.title.toLowerCase();

            // 1. Exact match first
            const aExact = aTitleLower === queryLower;
            const bExact = bTitleLower === queryLower;
            if (aExact && !bExact) return -1;
            if (!aExact && bExact) return 1;

            // 2. Starts with query
            const aStarts = aTitleLower.startsWith(queryLower);
            const bStarts = bTitleLower.startsWith(queryLower);
            if (aStarts && !bStarts) return -1;
            if (!aStarts && bStarts) return 1;

            // 3. Contains query earlier in title
            const aIndex = aTitleLower.indexOf(queryLower);
            const bIndex = bTitleLower.indexOf(queryLower);
            if (aIndex !== bIndex) return aIndex - bIndex;

            // 4. Type priority: anime > database > tmdb
            if (a.type === 'anime' && b.type !== 'anime') return -1;
            if (a.type !== 'anime' && b.type === 'anime') return 1;

            const aIsDb = !a.id.startsWith('tmdb_') && !a.id.startsWith('anime_');
            const bIsDb = !b.id.startsWith('tmdb_') && !b.id.startsWith('anime_');
            if (aIsDb && !bIsDb) return -1;
            if (!aIsDb && bIsDb) return 1;

            // 5. Rating
            return (b.rating || 0) - (a.rating || 0);
          });

          setSearchSuggestions(sorted.slice(0, 5));
          console.log('🔍 [MERGED] Total results:', sorted.length);

        } catch (tmdbError) {
          console.error('TMDB search failed, keeping database results', tmdbError);
        }

      } catch (error) {
        console.error('Search failed:', error);
        setSearchSuggestions([]);
        setShowSuggestions(false);
      } finally {
        setIsSearching(false);
      }
    }, 300);
  }, []);

  // Close suggestions when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(event.target as Node)) {
        setShowSuggestions(false);
      }
      if (notificationRef.current && !notificationRef.current.contains(event.target as Node)) {
        setShowNotifications(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleEditProfile = useCallback(() => {
    setShowProfileModal(true);
    setShowAccountMenu(false);
  }, []);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;

    // Check if we're on an anime page
    const isAnimePage = router.pathname.startsWith('/anime');

    if (isAnimePage) {
      // Stay on anime page with search query
      router.push(`/anime?q=${encodeURIComponent(searchQuery)}`);
    } else {
      // Go to unified search page
      router.push(`/search?q=${encodeURIComponent(searchQuery)}`);
    }

    setShowSearch(false);
    setSearchQuery('');
    setSearchSuggestions([]);
    setShowSuggestions(false);
  };

  const handleSuggestionClick = async (id: string, itemType: string) => {
    console.log('🔍 Suggestion clicked:', { id, itemType, startsWithAnime: id.startsWith('anime_') });

    // Check ID pattern FIRST (most reliable)
    if (id.startsWith('anime_')) {
      const animeId = id.replace('anime_', '');
      console.log('✅ Routing to anime page (by ID):', `/anime/${animeId}`);
      router.push(`/anime/${animeId}`);
      setShowSearch(false);
      setSearchQuery('');
      setSearchSuggestions([]);
      setShowSuggestions(false);
      return;
    }
    // Then check type
    else if (itemType === 'anime') {
      console.log('✅ Routing to anime page (by type):', `/anime/${id}`);
      router.push(`/anime/${id}`);
      setShowSearch(false);
      setSearchQuery('');
      setSearchSuggestions([]);
      setShowSuggestions(false);
      return;
    }
    // Check if needs hydration
    else if (id.startsWith('tmdb_')) {
      try {
        // Extract type and tmdbId from id format: tmdb_{type}_{id}
        const parts = id.split('_');
        const type = parts[1];
        const tmdbId = parts[2];

        console.log(`💧 Hydrating: ${type} ${tmdbId}`);

        const response = await axios.post('/api/movies/hydrate', {
          type,
          tmdbId: parseInt(tmdbId)
        });

        // Open modal with the database ID
        openModal(response.data.id);
      } catch (error) {
        console.error('Hydration failed:', error);
      }
      setShowSearch(false);
      setSearchQuery('');
      setSearchSuggestions([]);
      setShowSuggestions(false);
      return;
    }
    // Default: open modal
    else {
      console.log('✅ Opening info modal for:', id);
      openModal(id);
      setShowSearch(false);
      setSearchQuery('');
      setSearchSuggestions([]);
      setShowSuggestions(false);
    }
  };

  return (
    <nav className="w-full fixed z-50">
      <div className={`px-4 md:px-16 py-6 flex flex-row items-center transition duration-500 ${showBackground ? 'bg-black bg-opacity-90' : ''}`}>
        <div className="flex justify-center content-center cursor-pointer items-center">
          <img src="/images/favicon1.png" className="h-10 w-10" alt="logo" />
          <p className="text-white pl-2 font-semibold justify-center content-center items-center">Stream<span className="text-blue-700">Box</span></p>
        </div>

        <div className="flex-row ml-8 gap-7 hidden lg:flex">
          <NavbarItem label="Home" href="/" active={router.pathname === '/'} />
          <NavbarItem label="Series" href="/series" active={router.pathname === '/series'} />
          <NavbarItem label="Movies" href="/movies" active={router.pathname === '/movies'} />
          {/* <NavbarItem label="New & Popular" href="/newPopular" active={router.pathname === '/newPopular'} /> */}
          <NavbarItem label="My List" href="/myList" active={router.pathname === '/myList'} />
          <NavbarItem label="Anime" href="/anime" active={router.pathname.startsWith('/anime')} />
          <NavbarItem label="Live Sports" href="/live-sports" active={router.pathname === '/live-sports'} />
          <NavbarItem label="Live TV" href="/live-tv" active={router.pathname === '/live-tv'} />
          <NavbarItem label="Cinema Room" href="/cinema-room" active={router.pathname.startsWith('/cinema-room')} />
          {/* <NavbarItem
            label="Browse by Languages"
            href="/languages"
            active={router.pathname === '/languages'}
          /> */}
        </div>

        <div onClick={toggleMobileMenu} className="lg:hidden flex flex-row items-center gap-2 ml-8 cursor-pointer relative">
          <p className="text-white text-sm">Browse</p>
          <ChevronDownIcon className={`w-4 text-white fill-white transition ${showMobileMenu ? 'rotate-180' : 'rotate-0'}`} />
          <MobileMenu visible={showMobileMenu} />
        </div>

        <div className="flex flex-row ml-auto gap-7 items-center">
          {/* Search Bar */}
          {showSearch ? (
            <div ref={searchRef} className="fixed inset-x-0 top-20 px-4 md:relative md:inset-auto md:top-auto md:px-0 z-50">
              <form onSubmit={handleSearch} className="flex items-center gap-2">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={handleSearchChange}
                  placeholder="Search movies, shows & anime..."
                  className="flex-1 md:flex-initial px-4 py-2 bg-black bg-opacity-70 text-white border border-gray-600 rounded-md focus:outline-none focus:border-white transition md:w-64"
                  autoFocus
                />
                <button
                  type="button"
                  onClick={toggleSearch}
                  className="text-gray-200 hover:text-gray-300 cursor-pointer transition"
                >
                  <XMarkIcon className="w-6" />
                </button>
              </form>

              {/* Search Suggestions Dropdown */}
              {showSuggestions && searchSuggestions.length > 0 && (
                <div className="absolute top-full left-4 right-4 md:left-0 md:right-0 mt-2 bg-black bg-opacity-95 border border-gray-700 rounded-md shadow-xl max-h-96 overflow-y-auto"
                  style={{ scrollbarWidth: 'thin', scrollbarColor: '#3f3f46 transparent' }}
                >
                  {searchSuggestions.map((item) => {
                    const isAnime = item.type === 'anime';
                    const id = String(item.id);
                    const thumb = item.thumbnailUrl;
                    const label = item.title;
                    const meta1 = item.year;
                    const meta2 = item.type === 'tv' ? 'TV Show' : item.type === 'anime' ? 'Anime' : item.type ? 'Movie' : null;
                    const rating = item.rating ? item.rating.toFixed(1) : null;

                    return (
                      <div
                        key={id}
                        onClick={() => handleSuggestionClick(id, item.type)}
                        className="flex items-center gap-3 p-3 hover:bg-zinc-800 cursor-pointer transition"
                      >
                        <img src={thumb} alt={label} className="w-12 h-16 object-cover rounded" />
                        <div className="flex-1">
                          <h4 className="text-white font-semibold text-sm">{label}</h4>
                          <div className="flex items-center gap-2 text-xs text-gray-400 mt-1">
                            {meta1 && <span>{meta1}</span>}
                            {meta2 && <span>• {meta2}</span>}
                            {rating && (
                              <span className="flex items-center gap-1">
                                • <span className="text-yellow-400">★</span> {rating}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                  <div className="p-3 border-t border-gray-700 text-center">
                    <button
                      onClick={handleSearch}
                      className="text-blue-400 hover:text-blue-300 text-sm font-medium"
                    >
                      See all results for &quot;{searchQuery}&quot;
                    </button>
                  </div>
                </div>
              )}

              {/* Loading indicator */}
              {isSearching && (
                <div className="absolute top-full left-4 right-4 md:left-0 md:right-0 mt-2 bg-black bg-opacity-95 border border-gray-700 rounded-md p-4 text-center">
                  <p className="text-gray-400 text-sm">Searching...</p>
                </div>
              )}

              {/* No results */}
              {showSuggestions && !isSearching && searchSuggestions.length === 0 && searchQuery.trim() && (
                <div className="absolute top-full left-4 right-4 md:left-0 md:right-0 mt-2 bg-black bg-opacity-95 border border-gray-700 rounded-md p-4 text-center">
                  <p className="text-gray-400 text-sm">No results found</p>
                </div>
              )}
            </div>
          ) : (
            <div onClick={toggleSearch} className="text-gray-200 hover:text-gray-300 cursor-pointer transition">
              <MagnifyingGlassIcon className="w-6" />
            </div>
          )}

          <div ref={notificationRef} className="relative">
            <div
              onClick={toggleNotifications}
              className="text-gray-200 hover:text-gray-300 cursor-pointer transition relative"
            >
              <BellIcon className="w-6" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 bg-red-600 text-white text-xs rounded-full w-5 h-5 flex items-center justify-center font-bold">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </div>

            <NotificationCenter
              visible={showNotifications}
              onClose={() => setShowNotifications(false)}
              notifications={notifications}
              onMarkAsRead={handleMarkAsRead}
              onMarkAllAsRead={handleMarkAllAsRead}
              onDelete={handleDeleteNotification}
            />
          </div>

          <div onClick={toggleAccountMenu} className="flex flex-row items-center gap-2 cursor-pointer relative">
            <div className="w-6 h-6 lg:w-10 lg:h-10 rounded-md overflow-hidden bg-gray-700">
              <img
                src={profileImage}
                alt="Profile"
                className="w-full h-full object-cover"
                onError={(e) => {
                  e.currentTarget.src = '/images/default-blue.png';
                }}
              />
            </div>
            <ChevronDownIcon className={`w-4 text-white fill-white transition ${showAccountMenu ? 'rotate-180' : 'rotate-0'}`} />
            <AccountMenu visible={showAccountMenu} onEditProfile={handleEditProfile} />
          </div>
        </div>
      </div>

      <ProfileModal
        visible={showProfileModal}
        onClose={() => setShowProfileModal(false)}
      />
    </nav>
  );
};

export default Navbar;
