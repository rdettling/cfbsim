import { Box, Button, Typography } from '@mui/material';
import type { ReactNode } from 'react';
import {
  CONCEPT_LABELS,
  PASS_CONCEPTS,
  RUN_CONCEPTS,
} from '../../domain/sim/concepts';
import {
  DEFENSIVE_INTENTS,
  DEFENSIVE_INTENT_LABELS,
} from '../../domain/sim/defensiveIntents';
import type {
  SimulationDecision,
  SimulationDecisionPrompt,
} from './gameSimTypes';

type GameSimDecisionControlsProps = {
  decisionPrompt: SimulationDecisionPrompt | null;
  disabled: boolean;
  onDecision: (decision: SimulationDecision) => void;
};

const ChoiceGroup = ({ label, ariaLabel, layout, children }: {
  label: string;
  ariaLabel: string;
  layout: 'run' | 'pass' | 'defense' | 'kick';
  children: ReactNode;
}) => (
  <Box
    role="group"
    aria-label={ariaLabel}
    sx={{
      gridArea: layout,
      minWidth: 0,
      display: 'grid',
      alignContent: 'start',
      gap: 0.5,
      ...(layout === 'kick' && {
        gridTemplateColumns: { xs: 'auto minmax(0, 1fr)', lg: 'minmax(0, 1fr)' },
        alignItems: 'center',
        columnGap: 1,
      }),
    }}
  >
    <Typography component="span" variant="caption" sx={{ fontWeight: 700, color: 'text.secondary' }}>
      {label}
    </Typography>
    <Box sx={{
      display: 'grid',
      gap: 0.5,
      gridTemplateColumns: {
        xs: layout === 'run' ? 'minmax(0, 1fr)' : 'repeat(2, minmax(0, 1fr))',
        lg: {
          run: 'repeat(3, minmax(0, 1fr))',
          pass: '1fr minmax(max-content, 1.45fr) 1fr 1fr minmax(max-content, 1.35fr)',
          defense: 'repeat(4, minmax(0, 1fr))',
          kick: 'repeat(auto-fit, minmax(68px, 1fr))',
        }[layout],
      },
      ...(layout === 'pass' && { '& > :last-child': { gridColumn: { xs: '1 / -1', lg: 'auto' } } }),
      ...(layout === 'kick' && { '& > :only-child': { gridColumn: '1 / -1' } }),
    }}>
      {children}
    </Box>
  </Box>
);

const GameSimDecisionControls = ({
  decisionPrompt,
  disabled,
  onDecision,
}: GameSimDecisionControlsProps) => {
  const isTry = decisionPrompt?.type === 'try';
  const showDecisionHeading = !decisionPrompt || (isTry && decisionPrompt.side === 'defense');

  return (
    <Box component="section" aria-label="Current decision" sx={{ p: 1.25 }}>
    {showDecisionHeading && (
      <Box>
        <Typography variant="subtitle2" sx={{ mb: decisionPrompt ? 0.75 : 0 }}>
          {decisionPrompt?.side === 'defense'
            ? 'Defend the two-point try'
            : 'No call required'}
        </Typography>
      </Box>
    )}

    {decisionPrompt?.side === 'offense' && (
      <Box
        aria-label="Offensive play calls"
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: 'minmax(0, 1fr) minmax(0, 2fr)', lg: 'minmax(145px, 3fr) minmax(0, 6.5fr) minmax(90px, 2fr)' },
          gridTemplateAreas: { xs: '"run pass" "kick kick"', lg: '"run pass kick"' },
          gap: 1,
          alignItems: 'start',
        }}
      >
        <ChoiceGroup
          label="Run"
          ariaLabel="Run play calls" layout="run"
        >
          {RUN_CONCEPTS.map(concept => (
            <Button
              key={concept}
              variant="outlined"
              size="small"
              disabled={disabled}
              onClick={() => onDecision(isTry
                ? { kind: 'try_offense', concept }
                : { kind: 'offense', concept })}
            >
              {CONCEPT_LABELS[concept]}
            </Button>
          ))}
        </ChoiceGroup>
        <ChoiceGroup
          label="Pass"
          ariaLabel="Pass play calls" layout="pass"
        >
          {PASS_CONCEPTS.map(concept => (
            <Button
              key={concept}
              variant="outlined"
              size="small"
              disabled={disabled}
              onClick={() => onDecision(isTry
                ? { kind: 'try_offense', concept }
                : { kind: 'offense', concept })}
            >
              {CONCEPT_LABELS[concept]}
            </Button>
          ))}
        </ChoiceGroup>
        {!isTry && (
          <ChoiceGroup
            label="Kicking"
            ariaLabel="Special teams calls"
            layout="kick"
          >
            {decisionPrompt.down === 4 && (
              <Button
                variant="outlined"
                size="small"
                disabled={disabled}
                onClick={() => onDecision({ kind: 'special_teams', concept: 'punt' })}
              >
                Punt
              </Button>
            )}
            <Button
              variant="outlined"
              size="small"
              disabled={disabled}
              onClick={() => onDecision({ kind: 'special_teams', concept: 'field_goal' })}
            >
              Field Goal
            </Button>
          </ChoiceGroup>
        )}
        {isTry && decisionPrompt.allowExtraPoint && (
          <ChoiceGroup label="Kick" ariaLabel="Kick calls" layout="kick">
            <Button
              variant="outlined"
              size="small"
              disabled={disabled}
              onClick={() => onDecision({ kind: 'try', attempt: 'extra_point' })}
            >
              Kick Extra Point
            </Button>
          </ChoiceGroup>
        )}
      </Box>
    )}

    {decisionPrompt?.side === 'defense' && (
      <ChoiceGroup label="Defensive intent" ariaLabel="Defensive intent calls" layout="defense">
        {DEFENSIVE_INTENTS.map(intent => (
          <Button
            key={intent}
            variant="outlined"
            size="small"
            disabled={disabled}
            onClick={() => onDecision(isTry
              ? { kind: 'try_defense', intent }
              : { kind: 'defense', intent })}
          >
            {DEFENSIVE_INTENT_LABELS[intent]}
          </Button>
        ))}
      </ChoiceGroup>
    )}
    </Box>
  );
};

export default GameSimDecisionControls;
