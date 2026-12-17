import React from 'react';
import { PlayIcon } from '@heroicons/react/24/solid';
import { useRouter } from 'next/router';
import useMovie from '@/hooks/useMovie';

interface PlayButtonProps {
  movieId: string;
}

const PlayButton: React.FC<PlayButtonProps> = ({ movieId }) => {
  const router = useRouter();
  const { data } = useMovie(movieId);

  // Check if content can be played
  const canPlay = data?.tmdbId || data?.imdbId;

  if (!canPlay) {
    return (
      <button
        disabled
        className="
          bg-gray-600
          rounded-md 
          py-1 md:py-2 
          px-2 md:px-4
          w-auto 
          text-xs lg:text-lg 
          font-semibold
          flex
          flex-row
          items-center
          cursor-not-allowed
          opacity-50
          "
        title="This title isn&apos;t available to watch yet"
      >
        <PlayIcon className="w-4 md:w-7 text-black mr-1" />
        Not Available
      </button>
    );
  }

  return (
    <button
      onClick={() => router.push(`/watch/${movieId}`)}
      className="
        bg-white 
        rounded-md 
        py-1 md:py-2 
        px-2 md:px-4
        w-auto 
        text-xs lg:text-lg 
        font-semibold
        flex
        flex-row
        items-center
        hover:bg-neutral-300
        transition
        "
    >
      <PlayIcon className="w-4 md:w-7 text-black mr-1" />
      Play
    </button>
  );
}

export default PlayButton;
