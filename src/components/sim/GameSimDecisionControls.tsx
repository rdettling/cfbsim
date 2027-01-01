import { Box, Button, Typography } from '@mui/material';
import type { ReactNode } from 'react';
import type { DefensiveIntent } from '../../types/db';
import { CONCEPT_LABELS, PASS_CONCEPTS, RUN_CONCEPTS } from '../../domain/sim/concepts';
import { DEFENSIVE_INTENTS, DEFENSIVE_INTENT_LABELS } from '../../domain/sim/defensiveIntents';
import type { SimulationDecision, SimulationDecisionPrompt } from './gameSimTypes';

type GameSimDecisionControlsProps = {
  headerActions?: ReactNode;
  decisionPrompt: SimulationDecisionPrompt | null;
  disabled: boolean;
  onDecision: (decision: SimulationDecision) => void;
};

const DEFENSIVE_HINTS: Record<DefensiveIntent, string> = {
  base: 'Balanced',
  loaded_box: 'Stop the run',
  coverage: 'Cover the pass',
  pressure: 'Rush the passer',
};

const ChoiceGroup = ({ label, ariaLabel, layout, children }: {
  label: string;
  ariaLabel: string;
  layout: 'run' | 'pass' | 'kick';
  children: ReactNode;
}) => (
  <Box role="group" aria-label={ariaLabel} sx={{
    gridArea: layout,
    minWidth: 0,
    display: 'grid',
    gridTemplateRows: 'auto 1fr',
    gap: 0.5,
  }}>
    <Typography component="span" variant="caption" sx={{ fontWeight: 600, color: 'text.secondary' }}>
      {label}
    </Typography>
    <Box sx={{
      display: 'grid',
      gap: 0.5,
      gridTemplateColumns: {
        run: 'repeat(3, minmax(0, 1fr))',
        pass: 'minmax(max-content, 1fr) minmax(max-content, 1.45fr) minmax(max-content, 1fr) minmax(max-content, 1fr) minmax(min-content, 1.6fr)',
        kick: 'repeat(2, minmax(0, 1fr))',
      }[layout],
      '& > :only-child': { gridColumn: '1 / -1' },
      '@container (max-width: 18rem)': {
        '& .MuiButton-root': { px: 0.25, fontSize: '0.6875rem' },
      },
    }}>
      {children}
    </Box>
  </Box>
);

const GameSimDecisionControls = ({
  headerActions,
  decisionPrompt,
  disabled,
  onDecision,
}: GameSimDecisionControlsProps) => {
  const isKickoff = decisionPrompt?.type === 'kickoff';
  const playPrompt = isKickoff ? null : decisionPrompt;
  const isTry = playPrompt?.type === 'try';
  const showKick = !isTry || playPrompt.allowExtraPoint;
  const heading = isKickoff ? 'Kickoff'
    : playPrompt?.side === 'defense'
      ? isTry ? 'Defend the two-point try' : 'Defensive intent'
      : playPrompt ? isTry ? 'Try' : 'Offense' : 'Play calls';

  return (
    <Box component="section" aria-label="Current decision" sx={{
      display: 'grid',
      gridTemplateRows: '2.25rem 8rem',
      gap: 0.75,
      p: 1,
      '@container (min-width: 42rem)': { gridTemplateRows: '2.25rem 4rem', px: 1.25 },
    }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 0.5 }}>
        <Typography component="h3" variant="subtitle2" noWrap>{heading}</Typography>
        {headerActions}
      </Box>

      {!decisionPrompt && (
        <Typography variant="body2" sx={{ placeSelf: 'center', color: 'text.secondary' }}>
          No call required
        </Typography>
      )}

      {isKickoff && (
        <Box role="group" aria-label="Kickoff calls" sx={{
          display: 'grid',
          gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
          gap: 0.75,
          alignSelf: 'center',
        }}>
          <Button variant="outlined" size="small" disabled={disabled}
            onClick={() => onDecision({ kind: 'kickoff', attempt: 'deep' })}>
            Kick Deep
          </Button>
          <Button variant="outlined" size="small" disabled={disabled}
            onClick={() => onDecision({ kind: 'kickoff', attempt: 'onside' })}>
            Onside Kick
          </Button>
        </Box>
      )}

      {playPrompt?.side === 'offense' && (
        <Box sx={{
          display: 'grid',
          gridTemplateColumns: showKick ? 'minmax(0, 3fr) minmax(0, 2fr)' : 'minmax(0, 1fr)',
          gridTemplateAreas: showKick ? '"pass pass" "run kick"' : '"pass" "run"',
          gridTemplateRows: 'repeat(2, minmax(0, 1fr))',
          gap: 0.75,
          '@container (min-width: 42rem)': {
            gridTemplateColumns: showKick
              ? 'minmax(0, 6fr) minmax(0, 3.4fr) minmax(0, 2.3fr)'
              : 'minmax(0, 6fr) minmax(0, 3.4fr)',
            gridTemplateAreas: showKick ? '"pass run kick"' : '"pass run"',
            gridTemplateRows: 'minmax(0, 1fr)',
            gap: 1,
          },
        }}>
          <ChoiceGroup label="Pass" ariaLabel="Pass play calls" layout="pass">
            {PASS_CONCEPTS.map(concept => (
              <Button key={concept} variant="outlined" size="small" disabled={disabled}
                onClick={() => onDecision({ kind: isTry ? 'try_offense' : 'offense', concept })}>
                {CONCEPT_LABELS[concept]}
              </Button>
            ))}
          </ChoiceGroup>
          <ChoiceGroup label="Run" ariaLabel="Run play calls" layout="run">
            {RUN_CONCEPTS.map(concept => (
              <Button key={concept} variant="outlined" size="small" disabled={disabled}
                onClick={() => onDecision({ kind: isTry ? 'try_offense' : 'offense', concept })}>
                {CONCEPT_LABELS[concept]}
              </Button>
            ))}
          </ChoiceGroup>
          {!isTry && (
            <ChoiceGroup label="Kicking" ariaLabel="Special teams calls" layout="kick">
              <Button variant="outlined" size="small" disabled={disabled}
                onClick={() => onDecision({ kind: 'special_teams', concept: 'field_goal' })}>
                Field Goal
              </Button>
              {playPrompt.down === 4 && (
                <Button variant="outlined" size="small" disabled={disabled}
                  onClick={() => onDecision({ kind: 'special_teams', concept: 'punt' })}>
                  Punt
                </Button>
              )}
            </ChoiceGroup>
          )}
          {isTry && playPrompt.allowExtraPoint && (
            <ChoiceGroup label="Kick" ariaLabel="Kick calls" layout="kick">
              <Button variant="outlined" size="small" disabled={disabled}
                onClick={() => onDecision({ kind: 'try', attempt: 'extra_point' })}>
                Kick Extra Point
              </Button>
            </ChoiceGroup>
          )}
        </Box>
      )}

      {playPrompt?.side === 'defense' && (
        <Box role="group" aria-label="Defensive intent calls" sx={{
          display: 'grid',
          gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
          gridAutoRows: 'minmax(0, 1fr)',
          gap: 0.75,
          '@container (min-width: 42rem)': { gridTemplateColumns: 'repeat(4, minmax(0, 1fr))' },
        }}>
          {DEFENSIVE_INTENTS.map(intent => (
            <Button key={intent} variant="outlined" size="small" disabled={disabled}
              sx={{ flexDirection: 'column', gap: 0.25 }}
              onClick={() => onDecision({ kind: isTry ? 'try_defense' : 'defense', intent })}>
              {DEFENSIVE_INTENT_LABELS[intent]}
              <Box component="span" sx={{ fontSize: '0.6875rem', fontWeight: 400 }}>
                {DEFENSIVE_HINTS[intent]}
              </Box>
            </Button>
          ))}
        </Box>
      )}
    </Box>
  );
};

export default GameSimDecisionControls;
