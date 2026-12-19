import CheckIcon from '@mui/icons-material/Check';
import { Box, Button, ButtonBase, Typography } from '@mui/material';
import type { PhaseStep } from './leagueCalendar';

type PhaseProgressStep = PhaseStep<string> & {
  actionLabel?: string;
  onSelect?: () => void;
};

export const PhaseProgressNavigation = ({
  title,
  stagesLabel,
  steps,
  action,
}: {
  title: string;
  stagesLabel: string;
  steps: PhaseProgressStep[];
  action: { label: string; disabled: boolean; onClick: () => void };
}) => (
  <Box
    sx={{
      display: 'grid',
      gridTemplateAreas: { xs: '"title action" "steps steps"', lg: '"title steps action"' },
      gridTemplateColumns: { xs: 'minmax(0, 1fr) auto', lg: 'auto minmax(0, 1fr) auto' },
      alignItems: 'center',
      columnGap: { xs: 1, lg: 1.5 },
      rowGap: 0.75,
      width: { xs: '100%', lg: 'max-content' },
      marginInlineStart: { lg: 'auto' },
      minWidth: 0,
    }}
  >
    <Typography
      variant="body2"
      sx={{ gridArea: 'title', fontWeight: 700, whiteSpace: { lg: 'nowrap' } }}
    >
      {title}
    </Typography>
    <Box
      component="ol"
      aria-label={stagesLabel}
      sx={{
        gridArea: 'steps',
        display: 'grid',
        gridTemplateColumns: {
          xs: `repeat(${Math.min(steps.length, 3)}, minmax(0, 1fr))`,
          lg: `repeat(${steps.length}, minmax(0, 1fr))`,
        },
        gap: 0.5,
        listStyle: 'none',
        m: 0,
        p: 0,
      }}
    >
      {steps.map((step, index) => {
        const current = step.state === 'current';
        const completed = step.state === 'completed';
        return (
          <Box component="li" key={step.id} sx={{ minWidth: 0 }}>
            <ButtonBase
              aria-current={current ? 'step' : undefined}
              aria-label={step.actionLabel ?? (completed ? `${step.label}, complete` : step.label)}
              disabled={!step.onSelect}
              onClick={step.onSelect}
              sx={{
                display: 'flex',
                justifyContent: 'flex-start',
                width: '100%',
                minHeight: { xs: 38, lg: 34 },
                gap: 0.6,
                px: 0.55,
                py: 0.4,
                textAlign: 'left',
                border: 1,
                borderColor: current ? 'primary.main' : 'divider',
                borderRadius: 1,
                bgcolor: current ? 'action.selected' : 'background.paper',
                color: current ? 'primary.main' : 'text.primary',
                '&:hover': { bgcolor: 'action.hover' },
                '&.Mui-focusVisible': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: 1 },
              }}
            >
              <Box
                component="span"
                aria-hidden="true"
                sx={{
                  display: 'grid',
                  placeItems: 'center',
                  flexShrink: 0,
                  width: 19,
                  height: 19,
                  border: 1,
                  borderRadius: '50%',
                  borderColor: current ? 'primary.main' : completed ? 'success.main' : 'divider',
                  bgcolor: current ? 'primary.main' : 'background.paper',
                  color: current ? 'primary.contrastText' : completed ? 'success.main' : 'text.secondary',
                  fontSize: '0.7rem',
                  fontWeight: 700,
                }}
              >
                {completed ? <CheckIcon sx={{ fontSize: 13 }} /> : index + 1}
              </Box>
              <Typography
                component="span"
                variant="caption"
                sx={{ lineHeight: 1.15, fontWeight: current ? 700 : 500, overflowWrap: 'anywhere' }}
              >
                {step.label}
              </Typography>
            </ButtonBase>
          </Box>
        );
      })}
    </Box>
    <Button
      variant="contained"
      size="small"
      disabled={action.disabled}
      onClick={action.onClick}
      sx={{ gridArea: 'action', justifySelf: 'end', whiteSpace: 'nowrap' }}
    >
      {action.label}
    </Button>
  </Box>
);
