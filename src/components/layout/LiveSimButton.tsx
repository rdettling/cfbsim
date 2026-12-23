import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import { Button } from '@mui/material';
import { createContext, useContext } from 'react';

export const LiveSimContext = createContext<{
  open: (gameId?: number) => void;
  busy: boolean;
} | null>(null);

type LiveSimButtonProps =
  | { mode: 'browse'; gameId?: never }
  | { mode: 'play' | 'watch'; gameId: number };

const labels = {
  browse: 'Browse Live Games',
  play: 'Play Live',
  watch: 'Watch Live',
};

export const LiveSimButton = ({ mode, gameId }: LiveSimButtonProps) => {
  const liveSim = useContext(LiveSimContext);
  if (!liveSim) return null;

  return (
    <Button
      fullWidth
      variant="contained"
      startIcon={<PlayArrowIcon />}
      aria-disabled={liveSim.busy || undefined}
      onClick={() => liveSim.open(gameId)}
    >
      {labels[mode]}
    </Button>
  );
};
