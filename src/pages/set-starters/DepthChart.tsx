import DragIndicatorIcon from '@mui/icons-material/DragIndicator';
import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown';
import KeyboardArrowUpIcon from '@mui/icons-material/KeyboardArrowUp';
import { Box, IconButton, Stack, Typography } from '@mui/material';
import { useState } from 'react';
import type { loadPreseasonLineup } from '../../domain/league/loaders/season/loadPreseasonLineup';
import { formatPlayerClass } from '../../domain/utils/playerClassLabel';

type PositionGroup = Awaited<ReturnType<typeof loadPreseasonLineup>>['positions'][number];

const columns = {
  xs: '18px 20px minmax(0, 1fr) 86px 32px 62px',
  sm: '24px 24px minmax(0, 1fr) 108px 44px 62px',
};

export const DepthChart = ({ group, saving, onMove }: {
  group: PositionGroup;
  saving: boolean;
  onMove: (from: number, to: number) => void;
}) => {
  const [drag, setDrag] = useState<{ from: number; to: number } | null>(null);
  const position = group.position.toUpperCase();

  return (
    <Box sx={{
      minHeight: 0, overflowY: { lg: 'auto' },
      overscrollBehaviorY: { lg: 'contain' }, scrollbarGutter: { lg: 'stable' },
    }}>
      <Box aria-hidden="true" sx={{
        display: 'grid', gridTemplateColumns: columns, alignItems: 'center',
        gap: 0.5, px: { xs: 1, sm: 2 }, py: 0.75,
        position: { lg: 'sticky' }, top: 0, zIndex: 1,
        bgcolor: 'background.default', borderBottom: 1, borderColor: 'divider',
      }}>
        <Typography variant="caption" sx={{ gridColumn: 3 }}>Player</Typography>
        <Typography variant="caption">Class</Typography>
        <Typography variant="caption">OVR</Typography>
      </Box>
      <Box component="ol" aria-label={`${position} depth chart`}
        aria-description={`The first ${group.starterCount} ${group.starterCount === 1 ? 'player starts' : 'players start'}.`}
        aria-busy={saving} sx={{ m: 0, p: 0, listStyle: 'none' }}>
        {group.players.map((player, index) => {
          const starter = index < group.starterCount;
          const target = drag?.to === index && drag.from !== index;
          const move = (direction: -1 | 1) => {
            const next = index + direction;
            if (!saving && next >= 0 && next < group.players.length) onMove(index, next);
          };
          const upDisabled = saving || index === 0;
          const downDisabled = saving || index === group.players.length - 1;
          return (
            <Box
              key={player.id}
              component="li"
              onDragOver={event => {
                if (!drag || saving) return;
                event.preventDefault();
                event.dataTransfer.dropEffect = 'move';
                if (drag.to !== index) setDrag({ ...drag, to: index });
              }}
              onDrop={event => {
                if (!drag || saving) return;
                event.preventDefault();
                setDrag(null);
                onMove(drag.from, index);
              }}
              sx={{
                position: 'relative', display: 'grid', gridTemplateColumns: columns,
                alignItems: 'center', gap: 0.5, minHeight: 38, px: { xs: 1, sm: 2 },
                py: 0.25, opacity: drag?.from === index ? 0.55 : 1,
                bgcolor: starter ? 'action.selected' : 'background.paper',
                borderBottom: 1, borderColor: 'divider',
                ...(target && {
                  '&::after': {
                    content: '""', position: 'absolute', left: 0, right: 0,
                    [drag.from < index ? 'bottom' : 'top']: 0,
                    height: 2, bgcolor: 'primary.main', pointerEvents: 'none',
                  },
                }),
              }}
            >
              <Box
                component="span"
                aria-hidden="true"
                draggable={!saving}
                onDragStart={event => {
                  event.dataTransfer.setData('text/plain', String(player.id));
                  event.dataTransfer.effectAllowed = 'move';
                  const row = event.currentTarget.closest('li');
                  if (row) event.dataTransfer.setDragImage(row, 16, 16);
                  setDrag({ from: index, to: index });
                }}
                onDragEnd={() => setDrag(null)}
                sx={{ display: 'inline-flex', color: 'text.secondary', cursor: saving ? 'default' : 'grab' }}
              >
                <DragIndicatorIcon fontSize="small" />
              </Box>
              <Typography component="span" aria-hidden="true" variant="caption" color="text.secondary">{index + 1}</Typography>
              <Typography variant="body2" sx={{ fontWeight: starter ? 600 : 400, overflowWrap: 'anywhere' }}>
                {player.name}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {formatPlayerClass(player.year, player.redshirtSeason !== null)}
              </Typography>
              <Typography variant="body2" sx={{ fontVariantNumeric: 'tabular-nums' }}>{player.rating}</Typography>
              <Stack direction="row" sx={{ justifyContent: 'flex-end' }}>
                <IconButton
                  size="small" aria-label={`Move ${player.name} up`} aria-disabled={upDisabled}
                  onClick={() => move(-1)} sx={{ p: 0.6, color: upDisabled ? 'text.disabled' : 'text.secondary' }}
                >
                  <KeyboardArrowUpIcon fontSize="small" />
                </IconButton>
                <IconButton
                  size="small" aria-label={`Move ${player.name} down`} aria-disabled={downDisabled}
                  onClick={() => move(1)} sx={{ p: 0.6, color: downDisabled ? 'text.disabled' : 'text.secondary' }}
                >
                  <KeyboardArrowDownIcon fontSize="small" />
                </IconButton>
              </Stack>
            </Box>
          );
        })}
      </Box>
    </Box>
  );
};
